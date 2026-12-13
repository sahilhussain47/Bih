import { Award, ShieldCheck, Swords } from 'lucide-react';
import {
  AchievementItem,
  AppPage,
  FinalBossInfo,
  InteractionRecord,
  PublicProfile,
} from '../types/game';
import { PlayerAvatar } from '../components/PlayerAvatar';

interface ProfilePageProps {
  profile: PublicProfile;
  finalBoss: FinalBossInfo | null;
  achievements: AchievementItem[];
  interactions: InteractionRecord[];
  onNavigate: (page: AppPage) => void;
}

export function ProfilePage({
  profile,
  finalBoss,
  achievements,
  interactions,
  onNavigate,
}: ProfilePageProps) {
  const unlocked = achievements.filter((a) => a.unlocked);

  return (
    <div className="space-y-8">
      <div className="surface-card rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div className="flex items-center gap-5">
          <PlayerAvatar
            username={profile.username}
            avatarUrl={profile.show_avatar ? profile.avatar_url : null}
            size="xl"
          />
          <div className="space-y-1">
            <p className="text-xs font-medium text-[#38BDF8]">{profile.college_name}</p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F8FAFC]">
              {profile.username}
            </h1>
            {profile.show_real_name && profile.real_name && (
              <p className="text-sm text-[#A1A1AA]">{profile.real_name}</p>
            )}
            <p className="text-xs text-[#A1A1AA] inline-flex items-center gap-1.5 pt-1">
              <ShieldCheck className="w-3.5 h-3.5 text-[#8B5CF6]" />
              <span>
                {profile.is_public ? 'Public Leaderboard Profile' : 'Private Profile'} · Email hidden
              </span>
            </p>
          </div>
        </div>

        <button
          onClick={() => onNavigate('settings')}
          className="px-4 py-2.5 rounded-xl bg-[#121225] hover:bg-white/10 border border-white/15 text-xs font-semibold text-[#F8FAFC] self-start sm:self-center cursor-pointer"
        >
          Privacy & Settings
        </button>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="surface-card rounded-2xl p-5">
          <p className="text-xs text-[#A1A1AA]">BisCashing Index</p>
          <p className="font-mono tabular-nums text-2xl font-bold text-[#38BDF8] mt-1">
            {Number(profile.bci).toLocaleString()}
          </p>
        </div>
        <div className="surface-card rounded-2xl p-5">
          <p className="text-xs text-[#A1A1AA]">Total BC Points</p>
          <p className="font-mono tabular-nums text-2xl font-bold text-[#F8FAFC] mt-1">
            {profile.bc_points.toLocaleString()}
          </p>
        </div>
        <div className="surface-card rounded-2xl p-5">
          <p className="text-xs text-[#A1A1AA]">Current Rank</p>
          <p className="font-mono tabular-nums text-2xl font-bold text-[#FACC15] mt-1">
            #{profile.rank ?? '—'}
          </p>
        </div>
        <div className="surface-card rounded-2xl p-5">
          <p className="text-xs text-[#A1A1AA]">Verified Interactions</p>
          <p className="font-mono tabular-nums text-2xl font-bold text-[#EC4899] mt-1">
            {profile.verified_interactions_count}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 surface-card rounded-2xl p-6 space-y-4">
          <h2 className="font-display text-lg font-semibold flex items-center gap-2">
            <Swords className="w-4 h-4 text-[#EC4899]" />
            <span>Final Boss Status</span>
          </h2>
          {finalBoss ? (
            <div className="space-y-2 text-sm">
              <p className="text-[#F8FAFC] font-semibold">{finalBoss.boss_username}</p>
              <p className="font-mono text-xs text-[#38BDF8]">
                {finalBoss.status.replace('_', ' ')}
              </p>
            </div>
          ) : (
            <p className="text-sm text-[#A1A1AA]">No Final Boss selected yet.</p>
          )}

          <div className="pt-4 border-t border-white/10 space-y-3">
            <h3 className="font-display text-base font-semibold flex items-center gap-2">
              <Award className="w-4 h-4 text-[#FACC15]" />
              <span>Unlocked Badges ({unlocked.length})</span>
            </h3>
            {unlocked.length === 0 ? (
              <p className="text-xs text-[#A1A1AA]">No achievements unlocked yet.</p>
            ) : (
              <div className="space-y-2">
                {unlocked.map((a) => (
                  <div key={a.id} className="flex items-center justify-between text-xs">
                    <span className="text-[#F8FAFC] font-medium">{a.title}</span>
                    <span className="font-mono text-[#38BDF8]">{a.rarity}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-7 surface-card rounded-2xl p-6 space-y-4">
          <h2 className="font-display text-lg font-semibold">Recent Activity</h2>
          {interactions.length === 0 ? (
            <p className="text-sm text-[#A1A1AA]">No recorded interactions yet.</p>
          ) : (
            <div className="divide-y divide-white/8">
              {interactions.slice(0, 8).map((item) => {
                const isSender = item.sender_id === profile.id;
                const partner = isSender ? item.receiver_username : item.sender_username;
                return (
                  <div key={item.id} className="py-3 flex items-center justify-between text-sm">
                    <span className="text-[#F8FAFC]">
                      {isSender ? `Outbound to ${partner}` : `Inbound from ${partner}`}
                    </span>
                    <span className="font-mono tabular-nums text-xs text-[#A1A1AA]">
                      {item.status} · {new Date(item.created_at).toLocaleDateString()}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
