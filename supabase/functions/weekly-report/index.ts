// Supabase Edge Function: weekly-report
//
// Pulls the last 7 days of suggestions, comments, and issues, asks Claude
// to summarize the most discussed topics, most-requested foods, and most
// common complaints, renders a one-page PDF, uploads it to the `reports`
// storage bucket, and records everything in `weekly_reports`.
//
// Deploy:   supabase functions deploy weekly-report
// Secret:   supabase secrets set ANTHROPIC_API_KEY=sk-ant-...
// Storage:  create a public bucket named `reports`
// Invoke:   supabase.functions.invoke('weekly-report')   (from the admin UI)
// Schedule: optionally run automatically every Monday via pg_cron + pg_net,
//           or a Supabase scheduled Edge Function — see README for pg_cron
//           notes (same pattern as award_top_contributors).

import { createClient } from 'npm:@supabase/supabase-js@2';
import { PDFDocument, StandardFonts, rgb } from 'npm:pdf-lib@1.17.1';
import { corsHeaders } from '../_shared/cors.ts';

const ANTHROPIC_API_KEY = Deno.env.get('ANTHROPIC_API_KEY');
const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

interface Summary {
  headline: string;
  topTopics: string[];
  topRequestedFoods: string[];
  commonComplaints: string[];
  sentimentBreakdown: { positive: number; neutral: number; negative: number };
}

/** Runs a permission check as the caller, using the login token they sent. */
async function callerCan(req: Request, check: 'is_member' | 'is_staff') {
  const caller = createClient(SUPABASE_URL, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
  });
  const { data } = await caller.rpc(check);
  return data === true;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const scheduled = req.headers.get('Authorization') === `Bearer ${SERVICE_ROLE_KEY}`;
    if (!scheduled && !(await callerCan(req, 'is_staff'))) return json({ error: 'Not allowed' }, 403);
    if (!ANTHROPIC_API_KEY) return json({ error: 'ANTHROPIC_API_KEY not configured' }, 500);
    const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);

    // Accepts { days?: number } in the request body — defaults to 7 (weekly).
    // Pass 30 for a monthly report, or any custom window. The underlying
    // table just stores a start/end date pair, so this was always flexible;
    // it just wasn't exposed until now.
    let periodDays = 7;
    try {
      const body = await req.json();
      if (typeof body?.days === 'number' && body.days > 0) periodDays = body.days;
    } catch {
      // no body / not JSON — fall back to the default 7-day window
    }

    const weekEnd = new Date();
    const weekStart = new Date(weekEnd.getTime() - periodDays * 24 * 60 * 60 * 1000);
    const weekStartStr = weekStart.toISOString().slice(0, 10);
    const weekEndStr = weekEnd.toISOString().slice(0, 10);

    const [{ data: suggestions }, { data: issues }, { data: comments }] = await Promise.all([
      supabase.from('suggestions').select('title, description, category, upvote_count, ai_sentiment').gte('created_at', weekStart.toISOString()),
      supabase.from('issues').select('title, category, severity').gte('created_at', weekStart.toISOString()),
      supabase.from('comments').select('content').gte('created_at', weekStart.toISOString()).limit(200),
    ]);

    const sentimentBreakdown = { positive: 0, neutral: 0, negative: 0 };
    (suggestions ?? []).forEach((s) => {
      const key = (s.ai_sentiment ?? 'neutral') as keyof typeof sentimentBreakdown;
      sentimentBreakdown[key] = (sentimentBreakdown[key] ?? 0) + 1;
    });

    const summary = await summarizeWeek(suggestions ?? [], issues ?? [], comments ?? [], sentimentBreakdown, periodDays);

    const pdfBytes = await renderPdf(summary, weekStartStr, weekEndStr, periodDays);
    const pdfPath = `weekly-${weekStartStr}-to-${weekEndStr}.pdf`;
    const { error: uploadError } = await supabase.storage.from('reports').upload(pdfPath, pdfBytes, {
      contentType: 'application/pdf',
      upsert: true,
    });
    if (uploadError) return json({ error: uploadError.message }, 500);

    const { data: publicUrl } = supabase.storage.from('reports').getPublicUrl(pdfPath);

    const { data: report, error: insertError } = await supabase
      .from('weekly_reports')
      .upsert(
        { week_start: weekStartStr, week_end: weekEndStr, summary, pdf_url: publicUrl.publicUrl },
        { onConflict: 'week_start,week_end' }
      )
      .select()
      .single();
    if (insertError) return json({ error: insertError.message }, 500);

    return json({ ok: true, report });
  } catch (err) {
    return json({ error: String(err) }, 500);
  }
});

async function summarizeWeek(
  suggestions: { title: string; description: string | null; category: string; upvote_count: number }[],
  issues: { title: string; category: string; severity: string }[],
  comments: { content: string }[],
  sentimentBreakdown: Summary['sentimentBreakdown'],
  periodDays: number
): Promise<Summary> {
  if (!suggestions.length && !issues.length && !comments.length) {
    return { headline: 'A quiet period — no new suggestions, issues, or comments.', topTopics: [], topRequestedFoods: [], commonComplaints: [], sentimentBreakdown };
  }

  const periodLabel = periodDays <= 7 ? 'week' : periodDays <= 31 ? 'month' : `${periodDays}-day period`;

  const prompt = `You're preparing a digest for a college mess (dining hall) committee covering the last ${periodLabel}. Summarize this raw student activity into a short, actionable report.

Suggestions (title — category — upvotes):
${suggestions.map((s) => `- ${s.title} — ${s.category} — ${s.upvote_count} upvotes`).join('\n') || '(none)'}

Issues reported (title — category — severity):
${issues.map((i) => `- ${i.title} — ${i.category} — ${i.severity}`).join('\n') || '(none)'}

Sample comments:
${comments.slice(0, 40).map((c) => `- ${c.content}`).join('\n') || '(none)'}

Respond with ONLY a JSON object, no other text, in exactly this shape:
{
  "headline": "<one sentence summarizing the week>",
  "topTopics": [<up to 5 short phrases, most-discussed topics>],
  "topRequestedFoods": [<up to 5 specific dish names students are asking for, or empty array if none>],
  "commonComplaints": [<up to 5 short phrases, most common complaints from issues/comments>]
}`;

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-api-key': ANTHROPIC_API_KEY!, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ model: 'claude-sonnet-5', max_tokens: 500, messages: [{ role: 'user', content: prompt }] }),
  });
  if (!res.ok) throw new Error(`Anthropic API error: ${res.status} ${await res.text()}`);
  const data = await res.json();
  const text = data.content?.[0]?.text ?? '{}';

  try {
    const parsed = JSON.parse(text.trim());
    return {
      headline: parsed.headline ?? 'Weekly summary',
      topTopics: parsed.topTopics ?? [],
      topRequestedFoods: parsed.topRequestedFoods ?? [],
      commonComplaints: parsed.commonComplaints ?? [],
      sentimentBreakdown,
    };
  } catch {
    return { headline: 'Weekly summary (raw AI response could not be parsed)', topTopics: [], topRequestedFoods: [], commonComplaints: [], sentimentBreakdown };
  }
}

async function renderPdf(summary: Summary, weekStart: string, weekEnd: string, periodDays: number): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const primary = rgb(0.145, 0.388, 0.922); // #2563EB
  const margin = 50;
  const pageHeight = 842; // A4
  const pageWidth = 595;
  const bottomLimit = 60;

  let page = doc.addPage([pageWidth, pageHeight]);
  let y = 800;

  function ensureSpace(needed: number) {
    if (y - needed < bottomLimit) {
      page = doc.addPage([pageWidth, pageHeight]);
      y = 800;
    }
  }

  function line(text: string, opts: { size?: number; f?: typeof font; color?: ReturnType<typeof rgb>; gap?: number } = {}) {
    const { size = 11, f = font, color = rgb(0.1, 0.1, 0.1), gap = 18 } = opts;
    ensureSpace(gap);
    page.drawText(text, { x: margin, y, size, font: f, color, maxWidth: pageWidth - margin * 2 });
    y -= gap;
  }

  function section(title: string, items: string[]) {
    ensureSpace(22 + 16 * Math.max(items.length, 1) + 10);
    line(title, { size: 14, f: bold, color: primary, gap: 22 });
    if (!items.length) {
      line('None this week.', { color: rgb(0.5, 0.5, 0.5) });
    } else {
      items.forEach((item) => line(`•  ${item}`, { gap: 16 }));
    }
    y -= 10;
  }

  const periodLabel = periodDays <= 7 ? 'Weekly' : periodDays <= 31 ? 'Monthly' : `${periodDays}-Day`;
  line(`MessConnect — ${periodLabel} Committee Report`, { size: 18, f: bold, color: primary, gap: 26 });
  line(`${weekStart} to ${weekEnd}`, { size: 10, color: rgb(0.5, 0.5, 0.5), gap: 26 });
  line(summary.headline, { size: 12, f: bold, gap: 26 });

  section('Top Discussed Topics', summary.topTopics);
  section('Most Requested Dishes', summary.topRequestedFoods);
  section('Most Common Complaints', summary.commonComplaints);

  line('Sentiment Breakdown (AI-analyzed suggestions)', { size: 14, f: bold, color: primary, gap: 22 });
  line(`Positive: ${summary.sentimentBreakdown.positive}   Neutral: ${summary.sentimentBreakdown.neutral}   Negative: ${summary.sentimentBreakdown.negative}`);

  return doc.save();
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
}
