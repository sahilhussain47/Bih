import { ArrowRight, Award, CheckCircle2, Compass, MessageSquarePlus, Swords, Trophy } from 'lucide-react';
import {
  AchievementItem,
  AppPage,
  FinalBossInfo,
  InteractionRecord,
  LeaderboardEntry,
  PublicProfile,
} from '../types/game';
import { AnimatedCounter } from '../components/AnimatedCounter';
import { PlayerAvatar } from '../components/PlayerAvatar';

interface DashboardPageProps {
  profile: PublicProfile;
  finalBoss: FinalBossInfo | null;
  interactions: InteractionRecord[];
  achievements: AchievementItem[];
  leaderboard: LeaderboardEntry[];
  onNavigate: (page: AppPage) => void;
  onRespondInteraction: (id: string, action: 'confirm' | 'decline') => Promise<void>;
  respondingId: string | null;
}

function getTierInfo(bci: number) {
  const tiers = [
    { name: 'Freshman Spark', min: 0, max: 100 },
    { name: 'Campus Connector', min: 100, max: 350 },
    { name: 'Social Vanguard', min: 350, max: 800 },
    { name: 'Quad Tactician', min: 800, max: 1600 },
    { name: 'Campus Legend', min: 1600, max: 3000 },
  ];
  const current = tiers.find((t) => bci < t.max) || tiers[tiers.length - 1];
  const pct = Math.min(100, Math.max(4, ((bci - current.min) / (current.max - current.min)) * 100));
  return { ...current, pct };
}

export function DashboardPage({
  profile,
  finalBoss,
  interactions,
  achievements,
  leaderboard,
  onNavigate,
  onRespondInteraction,
  respondingId,
}: DashboardPageProps) {
  const tier = getTierInfo(Number(profile.bci));
  const unlockedCount = achievements.filter((a) => a.unlocked).length;
  const incomingPending = interactions.filter(
    (i) => i.receiver_id === profile.id && i.status === 'PENDING'
  );
  const recentActivity = interactions.slice(0, 5);
  const leaderboardPreview = leaderboard.slice(0, 5);

  return (
    <div className="space-y-8">
      {/* Welcome Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#38BDF8]">{profile.college_name}</p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#F8FAFC] mt-0.5">
            WELCOME BACK, {profile.username}
          </h1>
        </div>
        <button
          onClick={() => onNavigate('interact')}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <MessageSquarePlus className="w-4 h-4" />
          <span>Log an Interaction</span>
        </button>
      </div>

      {/* Pending Verification Alerts */}
      {incomingPending.length > 0 && (
        <div className="surface-card rounded-2xl p-5 border-[#8B5CF6]/40 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-[#F8FAFC]">
              Pending Verification Requests ({incomingPending.length})
            </h2>
            <button
              onClick={() => onNavigate('interact')}
              className="text-xs text-[#38BDF8] hover:underline cursor-pointer"
            >
              Open Interaction Centre
            </button>
          </div>
          <div className="divide-y divide-white/8">
            {incomingPending.slice(0, 3).map((req) => (
              <div
                key={req.id}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-sm text-[#F8FAFC]">
                    <span className="font-semibold">{req.sender_username}</span> claims that they
                    interacted with you. Did this interaction actually happen?
                  </p>
                  {req.is_final_boss_attempt && (
                    <p className="text-xs text-[#EC4899] mt-0.5">
                      Final Boss challenge (+100 BC for challenger on confirmation)
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    disabled={respondingId === req.id}
                    onClick={() => onRespondInteraction(req.id, 'confirm')}
                    className="px-3.5 py-2 rounded-lg bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-xs font-semibold disabled:opacity-60 cursor-pointer"
                  >
                    YES, CONFIRM
                  </button>
                  <button
                    disabled={respondingId === req.id}
                    onClick={() => onRespondInteraction(req.id, 'decline')}
                    className="px-3.5 py-2 rounded-lg bg-[#121225] hover:bg-white/10 border border-white/15 text-[#A1A1AA] hover:text-[#F8FAFC] text-xs font-semibold disabled:opacity-60 cursor-pointer"
                  >
                    NO, DECLINE
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Primary BCI Hero + Final Boss Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Prominent BCI Card */}
        <div className="lg:col-span-7 surface-card rounded-2xl p-6 sm:p-7 flex flex-col justify-between gap-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-[#A1A1AA]">BisCashing Index (BCI)</p>
              <div className="mt-1 flex items-baseline gap-3">
                <AnimatedCounter
                  value={Number(profile.bci)}
                  decimals={1}
                  className="text-4xl sm:text-5xl font-bold text-[#F8FAFC]"
                />
                <span className="text-sm font-mono text-[#38BDF8]">BCI</span>
              </div>
            </div>
            <div className="text-right">
              <p className="text-xs text-[#A1A1AA]">Global Rank</p>
              <p className="font-mono tabular-nums text-2xl font-bold text-[#FACC15] mt-0.5">
                #{profile.rank ?? '—'}
              </p>
            </div>
          </div>

          {/* Journey Progress */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#F8FAFC] font-medium">
                Tier: <span className="text-[#8B5CF6]">{tier.name}</span>
              </span>
              <span className="font-mono tabular-nums text-[#A1A1AA]">
                {Number(profile.bci).toFixed(0)} / {tier.max} BCI
              </span>
            </div>
            <div className="h-2.5 rounded-full bg-[#121225] overflow-hidden border border-white/5">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#8B5CF6] via-[#38BDF8] to-[#EC4899] transition-all duration-500"
                style={{ width: `${tier.pct}%` }}
              />
            </div>
          </div>

          {/* Key Statistics Row */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-white/10">
            <div>
              <p className="text-xs text-[#A1A1AA]">Total BC Points</p>
              <p className="font-mono tabular-nums text-lg font-bold text-[#F8FAFC] mt-0.5">
                <AnimatedCounter value={profile.bc_points} />
              </p>
            </div>
            <div>
              <p className="text-xs text-[#A1A1AA]">Verified</p>
              <p className="font-mono tabular-nums text-lg font-bold text-[#38BDF8] mt-0.5">
                {profile.verified_interactions_count}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#A1A1AA]">Boss Defeats</p>
              <p className="font-mono tabular-nums text-lg font-bold text-[#EC4899] mt-0.5">
                {profile.final_boss_defeats_count}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#A1A1AA]">Achievements</p>
              <p className="font-mono tabular-nums text-lg font-bold text-[#FACC15] mt-0.5">
                {unlockedCount}/{achievements.length}
              </p>
            </div>
          </div>
        </div>

        {/* Final Boss Card */}
        <div className="lg:col-span-5 surface-card rounded-2xl p-6 sm:p-7 flex flex-col justify-between gap-5 relative overflow-hidden">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-medium text-[#EC4899]">YOUR FINAL BOSS</p>
              <h2 className="font-display text-xl font-bold text-[#F8FAFC]">
                {finalBoss ? finalBoss.boss_username : 'No Target Locked'}
              </h2>
            </div>
            <img
              src="/src/assets/images/final_boss_emblem_1797171162996.jpg"
              alt="Final Boss crest"
              referrerPolicy="no-referrer"
              className="w-12 h-12 rounded-xl object-cover border border-white/15 shrink-0"
            />
          </div>

          {finalBoss ? (
            <div className="space-y-3 text-sm">
              <div className="flex items-center justify-between py-2 border-b border-white/8">
                <span className="text-[#A1A1AA]">Status</span>
                <span
                  className={`font-mono font-semibold inline-flex items-center gap-1.5 ${
                    finalBoss.status === 'DEFEATED' ? 'text-[#38BDF8]' : 'text-[#FACC15]'
                  }`}
                >
                  {finalBoss.status === 'DEFEATED' ? (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  ) : (
                    <Swords className="w-3.5 h-3.5" />
                  )}
                  {finalBoss.status.replace('_', ' ')}
                </span>
              </div>
              <div className="flex items-center justify-between py-2 border-b border-white/8">
                <span className="text-[#A1A1AA]">Reward</span>
                <span className="font-mono font-semibold text-[#FACC15]">+100 BC</span>
              </div>
              <div className="flex items-center justify-between py-1">
                <span className="text-[#A1A1AA]">Campus</span>
                <span className="text-[#F8FAFC] truncate max-w-[180px]">{finalBoss.boss_college}</span>
              </div>
            </div>
          ) : (
            <p className="text-sm text-[#A1A1AA] leading-relaxed">
              Select one registered campus student as your Final Boss. Confirming a real-world
              interaction with them grants a one-time +100 BC bounty.
            </p>
          )}

          <button
            onClick={() => onNavigate('final-boss')}
            className="w-full py-2.5 px-4 rounded-xl bg-[#121225] hover:bg-white/10 border border-white/15 text-sm font-semibold text-[#F8FAFC] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <span>{finalBoss ? 'Manage Final Boss' : 'Select Your Final Boss'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Recent Activity & Leaderboard Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Recent Activity */}
        <div className="lg:col-span-6 surface-card rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold">Recent Activity</h2>
            <button
              onClick={() => onNavigate('interact')}
              className="text-xs font-medium text-[#8B5CF6] hover:underline cursor-pointer"
            >
              View history
            </button>
          </div>

          {recentActivity.length === 0 ? (
            <div className="py-8 text-center space-y-3">
              <p className="text-sm text-[#A1A1AA]">No interactions logged yet.</p>
              <button
                onClick={() => onNavigate('interact')}
                className="px-4 py-2 rounded-lg bg-[#8B5CF6] text-white text-xs font-semibold cursor-pointer"
              >
                Log First Interaction
              </button>
            </div>
          ) : (
            <div className="divide-y divide-white/8">
              {recentActivity.map((item) => {
                const isSender = item.sender_id === profile.id;
                const partner = isSender ? item.receiver_username : item.sender_username;
                const earned = isSender ? item.sender_points_awarded : item.receiver_points_awarded;
                return (
                  <div key={item.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#F8FAFC] truncate">
                        {isSender ? `Sent to ${partner}` : `From ${partner}`}
                      </p>
                      <p className="text-xs text-[#A1A1AA]">
                        {item.status} · {new Date(item.created_at).toLocaleDateString()}
                      </p>
                    </div>
                    <span className="font-mono tabular-nums text-xs font-semibold text-[#38BDF8] shrink-0">
                      {item.status === 'VERIFIED' ? `+${earned} BC` : item.status}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Leaderboard Preview */}
        <div className="lg:col-span-6 surface-card rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold flex items-center gap-2">
              <Trophy className="w-4 h-4 text-[#FACC15]" />
              <span>Top Standings</span>
            </h2>
            <button
              onClick={() => onNavigate('leaderboard')}
              className="text-xs font-medium text-[#8B5CF6] hover:underline cursor-pointer"
            >
              Full leaderboard
            </button>
          </div>

          <div className="divide-y divide-white/8">
            {leaderboardPreview.map((entry) => (
              <div key={entry.id} className="py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`font-mono tabular-nums text-xs font-bold w-6 ${
                      entry.rank === 1 ? 'text-[#FACC15]' : 'text-[#A1A1AA]'
                    }`}
                  >
                    #{entry.rank}
                  </span>
                  <PlayerAvatar
                    username={entry.username}
                    avatarUrl={entry.avatar_url}
                    isUnknown={entry.is_unknown}
                    size="sm"
                  />
                  <span className="text-sm font-medium text-[#F8FAFC] truncate">
                    {entry.username}
                  </span>
                </div>
                <span className="font-mono tabular-nums text-xs font-semibold text-[#38BDF8] shrink-0">
                  {entry.bci === 'INFINITY' ? '∞ BCI' : `${Number(entry.bci).toLocaleString()} BCI`}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Mystery Hunt Promotional Card */}
      <div className="surface-card rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5 bg-gradient-to-r from-[#19192F] via-[#19192F] to-[#8B5CF6]/15">
        <div className="flex items-center gap-4">
          <PlayerAvatar username="THE UNKNOWN" isUnknown size="lg" />
          <div>
            <p className="text-xs font-medium text-[#EC4899]">THE HUNT IS ON</p>
            <h3 className="font-display text-lg sm:text-xl font-bold text-[#F8FAFC]">
              Find THE UNKNOWN on campus
            </h3>
            <p className="text-xs sm:text-sm text-[#A1A1AA] mt-0.5">
              Read live clues, scan their expiring QR code in person, and earn Legend Hunter (+250 BC).
            </p>
          </div>
        </div>
        <button
          onClick={() => onNavigate('mystery-hunt')}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#EC4899] text-white text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Compass className="w-4 h-4" />
          <span>Open Mystery Hunt</span>
        </button>
      </div>

      {/* Achievements Teaser */}
      <div className="flex items-center justify-between px-1 text-xs text-[#A1A1AA]">
        <span className="inline-flex items-center gap-1.5">
          <Award className="w-4 h-4 text-[#FACC15]" />
          <span>
            {unlockedCount} of {achievements.length} campus badges unlocked
          </span>
        </span>
        <button
          onClick={() => onNavigate('achievements')}
          className="text-[#38BDF8] hover:underline cursor-pointer"
        >
          Inspect all badges
        </button>
      </div>
    </div>
  );
}
