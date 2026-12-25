import type { IssueSeverity, IssueStatus, SuggestionCategory, SuggestionStatus } from '@/types';

const NEUTRAL = 'badge-neutral';
const AMBER = 'bg-warning-50 text-warning-700 dark:bg-warning-500/15 dark:text-warning-300';
const PLUM = 'bg-primary-50 text-primary-700 dark:bg-primary-400/15 dark:text-primary-200';
const GREEN = 'bg-success-50 text-success-700 dark:bg-success-500/15 dark:text-success-300';
const RED = 'bg-danger-50 text-danger-700 dark:bg-danger-500/15 dark:text-danger-300';

export const SUGGESTION_STATUS: Record<SuggestionStatus, { label: string; color: string }> = {
  pending: { label: 'Pending', color: NEUTRAL },
  under_review: { label: 'Under review', color: AMBER },
  accepted: { label: 'Accepted', color: PLUM },
  implemented: { label: 'Done', color: GREEN },
  rejected: { label: 'Not taken up', color: RED },
};

export const ISSUE_STATUS: Record<IssueStatus, { label: string; color: string }> = {
  reported: { label: 'Reported', color: NEUTRAL },
  verified: { label: 'Verified', color: AMBER },
  committee_reviewing: { label: 'Committee reviewing', color: AMBER },
  vendor_contacted: { label: 'Vendor contacted', color: PLUM },
  fix_in_progress: { label: 'Fix in progress', color: PLUM },
  completed: { label: 'Resolved', color: GREEN },
  rejected: { label: 'Not actionable', color: RED },
};

/** The normal path of an issue, in order. */
export const ISSUE_STEPS: IssueStatus[] = ['reported', 'verified', 'committee_reviewing', 'vendor_contacted', 'fix_in_progress', 'completed'];

export const SEVERITY: Record<IssueSeverity, { label: string; color: string }> = {
  low: { label: 'Low', color: NEUTRAL },
  medium: { label: 'Medium', color: AMBER },
  high: { label: 'High', color: RED },
  critical: { label: 'Critical', color: 'bg-danger-600 text-white' },
};

export const CATEGORY: Record<SuggestionCategory, string> = {
  food_breakfast: 'Breakfast',
  food_lunch: 'Lunch',
  food_snacks: 'Snacks',
  food_dinner: 'Dinner',
  facilities_cleanliness: 'Cleanliness',
  facilities_staff: 'Staff',
  facilities_infrastructure: 'Infrastructure',
  facilities_water: 'Water',
  other: 'Other',
};
export const CATEGORIES = Object.entries(CATEGORY) as [SuggestionCategory, string][];
