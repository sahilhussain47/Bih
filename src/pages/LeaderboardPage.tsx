import { useState } from 'react';
import { Award, Compass, Crown, X } from 'lucide-react';
import { fetchPublicPlayerProfile } from '../lib/gameService';
import { AppPage, LeaderboardEntry, PublicProfile } from '../types/game';
import { PlayerAvatar } from '../components/PlayerAvatar';

interface LeaderboardPageProps {
  leaderboard: LeaderboardEntry[];
  period: 'overall' | 'weekly' | 'monthly';
  onChangePeriod: (period: 'overall' | 'weekly' | 'monthly') => void;
  loading: boolean;
  currentProfile: PublicProfile | null;
  onNavigate: (page: AppPage) => void;
}

export function LeaderboardPage({
  leaderboard,
  period,
  onChangePeriod,
  loading,
  currentProfile,
  onNavigate,
}: LeaderboardPageProps) {
  const [showUnknownDossier, setShowUnknownDossier] = useState(false);
  const [inspectedUser, setInspectedUser] = useState<{
    profile: PublicProfile;
    achievements: { id: string; title: string; rarity: string }[];
  } | null>(null);
  const [inspectError, setInspectError] = useState<string | null>(null);

  const handleInspect = async (entry: LeaderboardEntry) => {
    if (entry.is_unknown) {
      setShowUnknownDossier(true);
      return;
    }
    setInspectError(null);
    try {
      const data = await fetchPublicPlayerProfile(entry.username);
      setInspectedUser(data);
    } catch (err: any) {
      setInspectError(err?.message || 'Unable to inspect player profile.');
    }
  };

  const myRow = currentProfile
    ? leaderboard.find((r) => r.id === currentProfile.id)
    : undefined;

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#FACC15]">Campus Rankings</p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#F8FAFC]">
            GLOBAL LEADERBOARD
          </h1>
        </div>

        {/* Period Filters */}
        <div className="flex items-center gap-1 p-1 rounded-xl bg-[#121225] border border-white/10 self-start">
          {(['overall', 'weekly', 'monthly'] as const).map((p) => (
            <button
              key={p}
              onClick={() => onChangePeriod(p)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold capitalize transition-colors cursor-pointer whitespace-nowrap ${
                period === p
                  ? 'bg-[#8B5CF6] text-white'
                  : 'text-[#A1A1AA] hover:text-[#F8FAFC]'
              }`}
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      {/* Own Current Position Banner */}
      {currentProfile && (
        <div className="surface-card rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4 border-[#8B5CF6]/35">
          <div className="flex items-center gap-3.5">
            <PlayerAvatar
              username={currentProfile.username}
              avatarUrl={currentProfile.show_avatar ? currentProfile.avatar_url : null}
              size="md"
            />
            <div>
              <p className="text-xs text-[#A1A1AA]">Your Current Position ({period})</p>
              <p className="font-display text-base font-bold text-[#F8FAFC]">
                {currentProfile.username}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-6">
            <div className="text-right">
              <p className="text-xs text-[#A1A1AA]">Rank</p>
              <p className="font-mono tabular-nums font-bold text-lg text-[#FACC15]">
                #{myRow ? myRow.rank : period === 'overall' ? currentProfile.rank ?? '—' : 'Unranked'}
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs text-[#A1A1AA]">BCI</p>
              <p className="font-mono tabular-nums font-bold text-lg text-[#38BDF8]">
                {(myRow ? Number(myRow.bci) : Number(currentProfile.bci)).toLocaleString()}
              </p>
            </div>
          </div>
        </div>
      )}

      {inspectError && (
        <div className="rounded-xl p-3.5 bg-[#EC4899]/10 border border-[#EC4899]/40 text-xs sm:text-sm">
          {inspectError}
        </div>
      )}

      {/* Leaderboard List */}
      <div className="surface-card rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-14 rounded-xl bg-white/5 animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="divide-y divide-white/8">
            {leaderboard.map((entry) => {
              const isMe = currentProfile?.id === entry.id;
              const rankColor =
                entry.rank === 1
                  ? 'text-[#FACC15]'
                  : entry.rank === 2
                  ? 'text-slate-200'
                  : entry.rank === 3
                  ? 'text-amber-500'
                  : 'text-[#A1A1AA]';

              const topBorder =
                entry.rank === 1
                  ? 'bg-gradient-to-r from-[#8B5CF6]/20 via-[#19192F] to-[#EC4899]/15'
                  : entry.rank === 2
                  ? 'bg-gradient-to-r from-slate-300/10 via-[#19192F] to-transparent'
                  : entry.rank === 3
                  ? 'bg-gradient-to-r from-amber-500/10 via-[#19192F] to-transparent'
                  : '';

              return (
                <button
                  key={entry.id}
                  onClick={() => handleInspect(entry)}
                  className={`w-full text-left px-5 py-4 flex items-center justify-between gap-4 hover:bg-white/[0.03] transition-colors cursor-pointer ${topBorder} ${
                    isMe ? 'ring-1 ring-inset ring-[#8B5CF6]/50' : ''
                  }`}
                >
                  <div className="flex items-center gap-4 min-w-0">
                    <div className={`w-10 font-mono tabular-nums font-bold text-sm sm:text-base flex items-center gap-1 ${rankColor}`}>
                      {entry.rank <= 3 && <Crown className="w-4 h-4 shrink-0" />}
                      <span>#{entry.rank}</span>
                    </div>

                    <PlayerAvatar
                      username={entry.username}
                      avatarUrl={entry.avatar_url}
                      isUnknown={entry.is_unknown}
                      size="md"
                    />

                    <div className="min-w-0">
                      <p className="font-display font-semibold text-sm sm:text-base text-[#F8FAFC] truncate">
                        {entry.username}
                        {isMe ? ' (You)' : ''}
                      </p>
                      <p className="text-xs text-[#A1A1AA] truncate">
                        {entry.is_unknown
                          ? 'Hidden profile · Click to inspect mystery'
                          : `${entry.college_name} · ${entry.verified_interactions_count} verified`}
                      </p>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <p
                      className={`font-mono tabular-nums font-bold text-sm sm:text-base ${
                        entry.is_unknown ? 'text-[#EC4899]' : 'text-[#38BDF8]'
                      }`}
                    >
                      {entry.bci === 'INFINITY'
                        ? '∞ BCI'
                        : `${Number(entry.bci).toLocaleString()} BCI`}
                    </p>
                    <p className="font-mono tabular-nums text-xs text-[#A1A1AA]">
                      {entry.bc_points === 'INFINITY'
                        ? 'INFINITY (∞) BC'
                        : `${entry.bc_points.toLocaleString()} BC`}
                    </p>
                  </div>
                </button>
              );
            })}

            {leaderboard.length <= 1 && (
              <div className="p-8 text-center text-sm text-[#A1A1AA]">
                No ranked human players in this window yet. Verify interactions to claim Rank #2!
              </div>
            )}
          </div>
        )}
      </div>

      {/* THE UNKNOWN Mystery Profile Modal */}
      {showUnknownDossier && (
        <div
          className="fixed inset-0 z-50 bg-[#090914]/85 backdrop-blur-md flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="surface-card rounded-2xl max-w-md w-full p-7 text-center space-y-6 relative border-[#8B5CF6]/50">
            <button
              onClick={() => setShowUnknownDossier(false)}
              aria-label="Close modal"
              className="absolute top-4 right-4 p-1.5 rounded-lg text-[#A1A1AA] hover:text-[#F8FAFC] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex justify-center">
              <PlayerAvatar username="THE UNKNOWN" isUnknown size="xl" />
            </div>

            <div className="space-y-1">
              <p className="font-mono text-xs text-[#FACC15]">RANK #1 · INFINITY (∞) BC</p>
              <h2 className="font-display text-2xl font-bold text-[#F8FAFC] unknown-glitch">
                THE UNKNOWN
              </h2>
            </div>

            <div className="space-y-2 text-sm text-[#A1A1AA]">
              <p>Nobody knows who they are.</p>
              <p>Nobody knows how they got here.</p>
              <p className="text-[#F8FAFC] font-medium">Can you find them?</p>
            </div>

            <button
              onClick={() => {
                setShowUnknownDossier(false);
                onNavigate('mystery-hunt');
              }}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#EC4899] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Compass className="w-4 h-4" />
              <span>FIND THE LEGEND</span>
            </button>
          </div>
        </div>
      )}

      {/* Inspected Player Public Profile Modal */}
      {inspectedUser && (
        <div
          className="fixed inset-0 z-50 bg-[#090914]/85 backdrop-blur-md flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="surface-card rounded-2xl max-w-md w-full p-6 space-y-5 relative">
            <button
              onClick={() => setInspectedUser(null)}
              aria-label="Close player modal"
              className="absolute top-4 right-4 p-1.5 rounded-lg text-[#A1A1AA] hover:text-[#F8FAFC] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-4">
              <PlayerAvatar
                username={inspectedUser.profile.username}
                avatarUrl={inspectedUser.profile.avatar_url}
                size="lg"
              />
              <div>
                <h2 className="font-display text-xl font-bold text-[#F8FAFC]">
                  {inspectedUser.profile.username}
                </h2>
                {inspectedUser.profile.real_name && (
                  <p className="text-xs text-[#F8FAFC]">{inspectedUser.profile.real_name}</p>
                )}
                <p className="text-xs text-[#A1A1AA]">{inspectedUser.profile.college_name}</p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 py-3 border-y border-white/10 text-center">
              <div>
                <p className="text-xs text-[#A1A1AA]">Rank</p>
                <p className="font-mono tabular-nums font-bold text-[#FACC15]">
                  #{inspectedUser.profile.rank}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#A1A1AA]">BCI</p>
                <p className="font-mono tabular-nums font-bold text-[#38BDF8]">
                  {inspectedUser.profile.bci.toLocaleString()}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#A1A1AA]">Verified</p>
                <p className="font-mono tabular-nums font-bold text-[#F8FAFC]">
                  {inspectedUser.profile.verified_interactions_count}
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-medium text-[#A1A1AA] flex items-center gap-1.5">
                <Award className="w-3.5 h-3.5 text-[#8B5CF6]" />
                <span>Unlocked Achievements ({inspectedUser.achievements.length})</span>
              </p>
              {inspectedUser.achievements.length === 0 ? (
                <p className="text-xs text-[#A1A1AA]">No achievements unlocked yet.</p>
              ) : (
                <div className="space-y-1.5">
                  {inspectedUser.achievements.map((a) => (
                    <div key={a.id} className="text-xs text-[#F8FAFC] flex justify-between">
                      <span>{a.title}</span>
                      <span className="font-mono text-[#38BDF8]">{a.rarity}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
