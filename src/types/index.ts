export type UserRole = 'student' | 'committee' | 'admin';
export type MealType = 'breakfast' | 'lunch' | 'snacks' | 'dinner';

export type SuggestionCategory =
  | 'food_breakfast' | 'food_lunch' | 'food_dinner' | 'food_snacks'
  | 'facilities_cleanliness' | 'facilities_staff' | 'facilities_infrastructure'
  | 'facilities_water' | 'other';

export type SuggestionStatus = 'pending' | 'under_review' | 'accepted' | 'rejected' | 'implemented';
export type IssueSeverity = 'low' | 'medium' | 'high' | 'critical';
export type IssueStatus =
  | 'reported' | 'verified' | 'committee_reviewing'
  | 'vendor_contacted' | 'fix_in_progress' | 'completed' | 'rejected';
export type VoteType = 'up' | 'down';

export interface AppUser {
  id: string;
  email: string;
  name: string;
  roll_number: string | null;
  hostel: string | null;
  year: number | null;
  branch: string | null;
  avatar_url: string | null;
  role: UserRole;
  is_banned: boolean;
  points: number;
  created_at: string;
}

export interface Vendor {
  id: string;
  name: string;
  is_active: boolean;
}

export interface Venue {
  id: string;
  name: string;
  is_active: boolean;
}

export interface MenuItem {
  id: string;
  name: string;
  description: string | null;
  photo_url: string | null;
  nutrition: Record<string, number> | null;
  is_special: boolean;
  tags: string[];
}

export interface MenuDay {
  id: string;
  menu_date: string;
  meal: MealType;
  is_available: boolean;
  is_festival: boolean;
  qr_token: string;
  venue_id: string | null;
  venue?: Pick<Venue, 'id' | 'name'>;
  items?: MenuItem[];
}

/** One uploaded file that is the menu for a week, at one venue. */
export interface WeekMenu {
  id: string;
  week_start: string;
  venue_id: string;
  venue: Pick<Venue, 'id' | 'name'> | null;
  file_path: string;
  file_name: string;
  pages: string[];
  created_at: string;
}

export interface Rating {
  id: string;
  user_id: string;
  menu_day_id: string;
  rating: number;
  comment: string | null;
  created_at: string;
}

export interface Suggestion {
  id: string;
  title: string;
  description: string | null;
  category: SuggestionCategory;
  status: SuggestionStatus;
  /** Empty for anonymous posts. */
  author?: Pick<AppUser, 'id' | 'name' | 'avatar_url'> | null;
  vendor?: Pick<Vendor, 'id' | 'name'> | null;
  venue?: Pick<Venue, 'id' | 'name'> | null;
  is_anonymous: boolean;
  upvote_count: number;
  downvote_count: number;
  comment_count: number;
  is_pinned: boolean;
  merged_into: string | null;
  implemented_at?: string | null;
  ai_sentiment?: 'positive' | 'neutral' | 'negative' | null;
  created_at: string;
  updated_at: string;
}

export interface Issue {
  id: string;
  title: string;
  description: string | null;
  category: string;
  photo_url: string | null;
  location: string | null;
  meal: MealType | null;
  severity: IssueSeverity;
  status: IssueStatus;
  vendor?: Pick<Vendor, 'id' | 'name'> | null;
  venue?: Pick<Venue, 'id' | 'name'> | null;
  created_at: string;
}

export interface IssueTimelineEntry {
  id: string;
  issue_id: string;
  status: IssueStatus;
  note: string | null;
  created_at: string;
}

export interface Comment {
  id: string;
  suggestion_id: string | null;
  issue_id: string | null;
  parent_comment_id: string | null;
  user_id: string;
  author?: Pick<AppUser, 'id' | 'name' | 'avatar_url' | 'role'>;
  content: string;
  is_pinned: boolean;
  like_count: number;
  created_at: string;
}

export interface Announcement {
  id: string;
  title: string;
  body: string;
  is_highlighted: boolean;
  event_date: string | null;
  starts_at: string;
  ends_at: string | null;
  created_at: string;
}

export interface Poll {
  id: string;
  question: string;
  options: string[];
  starts_at: string;
  ends_at: string;
  vote_counts?: number[];
  my_vote_index?: number | null;
}

export interface AppNotification {
  id: string;
  type: string;
  title: string;
  body: string | null;
  link_url: string | null;
  is_read: boolean;
  created_at: string;
}
