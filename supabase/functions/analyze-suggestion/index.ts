// Supabase Edge Function: analyze-suggestion
//
// Invoked (fire-and-forget) right after a student posts a suggestion.
// Asks Claude whether the student's chosen category actually fits the
// text, and what the sentiment of the wording is, then writes both back
// onto the suggestion row. This is deliberately a *confidence check* on
// the student's own category choice rather than an auto-recategorization —
// silently moving someone's post to a different category without telling
// them is a worse experience than a human occasionally mis-tagging.
//
// Deploy:   supabase functions deploy analyze-suggestion
// Secret:   supabase secrets set ANTHROPIC_API_KEY=sk-ant-...
// Invoke (from the client, after insert):
//   supabase.functions.invoke('analyze-suggestion', { body: { suggestionId } })

import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from '../_shared/cors.ts';

const ANTHROPIC_API_KEY = Deno.env.get('ANTHROPIC_API_KEY');
const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

interface AnalysisResult {
  category_confidence: number; // 0–1: how well the chosen category fits
  sentiment: 'positive' | 'neutral' | 'negative';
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
    if (!(await callerCan(req, 'is_member'))) return json({ error: 'Not allowed' }, 403);
    const { suggestionId } = await req.json();
    if (!suggestionId) return json({ error: 'suggestionId is required' }, 400);
    if (!ANTHROPIC_API_KEY) return json({ error: 'ANTHROPIC_API_KEY not configured' }, 500);

    const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);

    const { data: suggestion, error: fetchError } = await supabase
      .from('suggestions')
      .select('id, title, description, category')
      .eq('id', suggestionId)
      .single();
    if (fetchError || !suggestion) return json({ error: 'Suggestion not found' }, 404);

    const analysis = await analyzeSuggestion(suggestion.title, suggestion.description ?? '', suggestion.category);

    const { error: updateError } = await supabase
      .from('suggestions')
      .update({ ai_sentiment: analysis.sentiment, ai_category_confidence: analysis.category_confidence })
      .eq('id', suggestionId);
    if (updateError) return json({ error: updateError.message }, 500);

    return json({ ok: true, analysis });
  } catch (err) {
    return json({ error: String(err) }, 500);
  }
});

async function analyzeSuggestion(title: string, description: string, category: string): Promise<AnalysisResult> {
  const prompt = `A student submitted this suggestion to a college mess (dining hall) committee.

Title: ${title}
Description: ${description || '(none)'}
Category they picked: ${category}

Respond with ONLY a JSON object, no other text, in exactly this shape:
{"category_confidence": <number 0 to 1, how well the picked category actually fits the content>, "sentiment": <"positive" | "neutral" | "negative", the emotional tone of how it's written>}`;

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': ANTHROPIC_API_KEY!,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 100,
      messages: [{ role: 'user', content: prompt }],
    }),
  });

  if (!res.ok) throw new Error(`Anthropic API error: ${res.status} ${await res.text()}`);
  const data = await res.json();
  const text = data.content?.[0]?.text ?? '{}';

  try {
    const parsed = JSON.parse(text.trim());
    return {
      category_confidence: typeof parsed.category_confidence === 'number' ? parsed.category_confidence : 0.5,
      sentiment: ['positive', 'neutral', 'negative'].includes(parsed.sentiment) ? parsed.sentiment : 'neutral',
    };
  } catch {
    return { category_confidence: 0.5, sentiment: 'neutral' };
  }
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
}
