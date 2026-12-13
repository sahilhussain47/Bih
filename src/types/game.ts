export type AppPage =
  | 'landing'
  | 'auth'
  | 'dashboard'
  | 'leaderboard'
  | 'interact'
  | 'final-boss'
  | 'mystery-hunt'
  | 'achievements'
  | 'profile'
  | 'notifications'
  | 'settings'
  | 'admin';

export type InteractionStatus = 'PENDING' | 'VERIFIED' | 'DECLINED' | 'CANCELLED';

export type AchievementRarity = 'COMMON' | 'RARE' | 'EPIC' | 'LEGENDARY';

export interface PublicProfile {
  id: string;
  username: string;
  real_name: string | null;
  college_name: string;
  avatar_url: string | null;
  bc_points: number;
  bci: number;
  verified_interactions_count: number;
  final_boss_defeats_count: number;
  is_public: boolean;
  show_real_name: boolean;
  show_avatar: boolean;
  allow_final_boss_selection: boolean;
  is_admin?: boolean;
  is_suspended?: boolean;
  created_at: string;
  rank?: number;
}

export interface LeaderboardEntry {
  rank: number;
  id: string;
  username: string;
  college_name: string;
  avatar_url: string | null;
  bc_points: number | 'INFINITY';
  bci: number | 'INFINITY';
  verified_interactions_count: number;
  is_unknown?: boolean;
}

export interface InteractionRecord {
  id: string;
  sender_id: string;
  receiver_id: string;
  sender_username: string;
  receiver_username: string;
  sender_avatar?: string | null;
  receiver_avatar?: string | null;
  status: InteractionStatus;
  is_final_boss_attempt: boolean;
  note: string | null;
  sender_points_awarded: number;
  receiver_points_awarded: number;
  responded_at: string | null;
  created_at: string;
}

export interface FinalBossInfo {
  id: string;
  boss_id: string;
  boss_username: string;
  boss_college: string;
  boss_avatar: string | null;
  boss_bci: number;
  status: 'NOT_DEFEATED' | 'DEFEATED';
  defeated_at: string | null;
  last_changed_at: string;
  cooldown_ends_at: string;
  can_change_now: boolean;
}

export interface AchievementItem {
  id: string;
  title: string;
  description: string;
  icon_name: string;
  target_count: number;
  rarity: AchievementRarity;
  unlocked: boolean;
  unlocked_at: string | null;
  progress: number;
}

export interface NotificationItem {
  id: string;
  user_id: string;
  type:
    | 'INTERACTION_REQUEST'
    | 'INTERACTION_CONFIRMED'
    | 'INTERACTION_DECLINED'
    | 'POINTS_AWARDED'
    | 'FINAL_BOSS_DEFEATED'
    | 'ACHIEVEMENT_UNLOCKED'
    | 'LEADERBOARD_RANK'
    | 'MYSTERY_ANNOUNCEMENT'
    | 'MYSTERY_ENCOUNTER_REQUEST';
  title: string;
  message: string;
  related_entity_id: string | null;
  is_read: boolean;
  created_at: string;
}

export interface MysteryClue {
  id: string;
  clue_number: number;
  title: string;
  content: string;
  created_at: string;
}

export interface AnnouncementItem {
  id: string;
  title: string;
  body: string;
  created_at: string;
}

export interface MysteryPendingEncounter {
  token_id: string;
  hunter_id: string;
  hunter_username: string;
  hunter_college: string;
  created_at: string;
}

export interface FirebaseHealth {
  configured: boolean;
  adminConfigured?: boolean;
  projectId: string;
  databaseId: string;
  missing: string[];
  missingAdminVars?: string[];
}
