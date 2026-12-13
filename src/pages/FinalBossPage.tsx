import { FormEvent, useEffect, useState } from 'react';
import { CheckCircle2, Clock, Search, ShieldOff, Swords } from 'lucide-react';
import { apiRequest } from '../lib/firebase';
import { FinalBossInfo, PublicProfile } from '../types/game';
import { PlayerAvatar } from '../components/PlayerAvatar';

interface FinalBossPageProps {
  profile: PublicProfile;
  finalBoss: FinalBossInfo | null;
  onRefreshState: () => Promise<void>;
}

interface Candidate {
  id: string;
  username: string;
  college_name: string;
  avatar_url: string | null;
  bci: number;
  allow_final_boss_selection: boolean;
}

export function FinalBossPage({ profile, finalBoss, onRefreshState }: FinalBossPageProps) {
  const [query, setQuery] = useState('');
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [selected, setSelected] = useState<Candidate | null>(null);
  const [saving, setSaving] = useState(false);
  const [challenging, setChallenging] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setCandidates([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await apiRequest<{
          users: {
            id: string;
            username: string;
            collegeName: string;
            avatarUrl: string | null;
            bci: number;
            allowFinalBossSelection: boolean;
          }[];
        }>(`/api/users/search?q=${encodeURIComponent(trimmed)}`);
        setCandidates(
          (res.users || []).map((u) => ({
            id: u.id,
            username: u.username,
            college_name: u.collegeName,
            avatar_url: u.avatarUrl,
            bci: Number(u.bci || 0),
            allow_final_boss_selection: Boolean(u.allowFinalBossSelection),
          }))
        );
      } catch (err: any) {
        setCandidates([]);
        if (err?.message) {
          setFeedback({ type: 'error', text: err.message });
        }
      }
    }, 220);
    return () => clearTimeout(timer);
  }, [query]);

  const handleLockBoss = async (e: FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setSaving(true);
    setFeedback(null);
    try {
      await apiRequest('/api/final-boss/select', {
        method: 'POST',
        body: { bossUsername: selected.username },
      });
      setFeedback({
        type: 'success',
        text: `${selected.username} is now locked in as your Final Boss (+100 BC bounty).`,
      });
      setSelected(null);
      setQuery('');
      setCandidates([]);
      await onRefreshState();
    } catch (err: any) {
      setFeedback({ type: 'error', text: err?.message || 'Could not select Final Boss.' });
    } finally {
      setSaving(false);
    }
  };

  const handleChallengeBoss = async () => {
    if (!finalBoss) return;
    setChallenging(true);
    setFeedback(null);
    try {
      await apiRequest('/api/interactions/create', {
        method: 'POST',
        body: {
          receiverUsername: finalBoss.boss_username,
          note: 'Final Boss Interaction Challenge',
        },
      });
      setFeedback({
        type: 'success',
        text: `Final Boss interaction request sent to ${finalBoss.boss_username}. Once they confirm, +100 BC unlocks!`,
      });
      await onRefreshState();
    } catch (err: any) {
      setFeedback({ type: 'error', text: err?.message || 'Failed to send Final Boss challenge.' });
    } finally {
      setChallenging(false);
    }
  };

  const handleToggleOptOut = async () => {
    setFeedback(null);
    try {
      await apiRequest('/api/final-boss/opt-out', {
        method: 'POST',
        body: {
          allow: !profile.allow_final_boss_selection,
        },
      });
      setFeedback({
        type: 'success',
        text: !profile.allow_final_boss_selection
          ? 'You are now eligible to be selected as a Final Boss.'
          : 'You opted out of Final Boss targeting. Any active selections targeting you have been revoked.',
      });
      await onRefreshState();
    } catch (err: any) {
      setFeedback({ type: 'error', text: err?.message || 'Could not update opt-out preference.' });
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs font-medium text-[#EC4899]">High-Stakes Target</p>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#F8FAFC]">
          FINAL BOSS SYSTEM
        </h1>
      </div>

      {feedback && (
        <div
          className={`rounded-xl p-4 border text-sm ${
            feedback.type === 'success'
              ? 'bg-[#38BDF8]/10 border-[#38BDF8]/40 text-[#F8FAFC]'
              : 'bg-[#EC4899]/10 border-[#EC4899]/40 text-[#F8FAFC]'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Active Final Boss Card */}
      <div className="surface-card rounded-2xl p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        <div className="lg:col-span-4 flex justify-center">
          <img
            src="/src/assets/images/final_boss_emblem_1797171162996.jpg"
            alt="Final Boss Trophy Emblem"
            referrerPolicy="no-referrer"
            className="w-44 h-44 rounded-2xl object-cover border border-white/15"
          />
        </div>

        <div className="lg:col-span-8 space-y-5">
          {finalBoss ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-medium text-[#EC4899]">YOUR FINAL BOSS</p>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#F8FAFC] mt-0.5">
                    {finalBoss.boss_username}
                  </h2>
                  <p className="text-xs text-[#A1A1AA] mt-0.5">{finalBoss.boss_college}</p>
                </div>

                <div className="text-right">
                  <p className="text-xs text-[#A1A1AA]">Bounty Reward</p>
                  <p className="font-mono tabular-nums text-2xl font-bold text-[#FACC15]">+100 BC</p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 py-4 border-y border-white/10 text-sm">
                <div>
                  <p className="text-xs text-[#A1A1AA]">Status</p>
                  <p
                    className={`font-mono font-bold mt-1 inline-flex items-center gap-1.5 ${
                      finalBoss.status === 'DEFEATED' ? 'text-[#38BDF8]' : 'text-[#FACC15]'
                    }`}
                  >
                    {finalBoss.status === 'DEFEATED' ? (
                      <CheckCircle2 className="w-4 h-4" />
                    ) : (
                      <Swords className="w-4 h-4" />
                    )}
                    {finalBoss.status.replace('_', ' ')}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#A1A1AA]">Target BCI</p>
                  <p className="font-mono tabular-nums font-bold text-[#F8FAFC] mt-1">
                    {finalBoss.boss_bci.toLocaleString()}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#A1A1AA]">Re-selection Cooldown</p>
                  <p className="font-mono tabular-nums text-xs text-[#A1A1AA] mt-1.5 inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    {finalBoss.can_change_now
                      ? 'Ready to change'
                      : `Locked until ${new Date(finalBoss.cooldown_ends_at).toLocaleDateString()}`}
                  </p>
                </div>
              </div>

              {finalBoss.status === 'NOT_DEFEATED' ? (
                <button
                  onClick={handleChallengeBoss}
                  disabled={challenging}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#EC4899] text-white text-sm font-semibold disabled:opacity-60 cursor-pointer"
                >
                  <Swords className="w-4 h-4" />
                  <span>
                    {challenging
                      ? 'Sending Challenge...'
                      : `Verify Interaction with ${finalBoss.boss_username}`}
                  </span>
                </button>
              ) : (
                <p className="text-xs sm:text-sm text-[#38BDF8]">
                  Defeated on {new Date(finalBoss.defeated_at!).toLocaleDateString()}. To prevent
                  point farming, normal interactions with a defeated Final Boss do not award extra points.
                </p>
              )}
            </>
          ) : (
            <div className="space-y-3">
              <p className="text-xs font-medium text-[#EC4899]">YOUR FINAL BOSS</p>
              <h2 className="font-display text-2xl font-bold text-[#F8FAFC]">
                Choose your rival target
              </h2>
              <p className="text-sm text-[#A1A1AA] leading-relaxed">
                Pick one registered student below. Meet them in person, log the interaction, and once
                they confirm, you unlock +100 BC and the FEARLESS achievement.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Select / Change Final Boss */}
      <div className="surface-card rounded-2xl p-6 space-y-5">
        <div className="space-y-1">
          <h2 className="font-display text-lg font-semibold text-[#F8FAFC]">
            {finalBoss ? 'Change Final Boss Target' : 'Lock In Your Final Boss'}
          </h2>
          <p className="text-xs sm:text-sm text-[#A1A1AA]">
            A 7-day cooldown applies between target changes. Only one +100 BC reward can be earned per target.
          </p>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-[#A1A1AA] absolute left-3.5 top-3.5" />
          <input
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelected(null);
            }}
            placeholder="Search registered username..."
            className="w-full pl-10 pr-4 py-3 rounded-xl bg-[#121225] border border-white/10 text-sm text-[#F8FAFC] placeholder:text-[#A1A1AA]/50 focus:outline-none focus:border-[#EC4899]"
          />
        </div>

        {candidates.length > 0 && !selected && (
          <div className="rounded-xl bg-[#121225] border border-white/10 divide-y divide-white/8 max-h-60 overflow-y-auto">
            {candidates.map((c) => (
              <button
                key={c.id}
                type="button"
                disabled={!c.allow_final_boss_selection}
                onClick={() => setSelected(c)}
                className="w-full px-4 py-3 flex items-center justify-between gap-3 hover:bg-white/5 disabled:opacity-50 text-left cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <PlayerAvatar username={c.username} avatarUrl={c.avatar_url} size="sm" />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#F8FAFC] truncate">{c.username}</p>
                    <p className="text-xs text-[#A1A1AA] truncate">
                      {c.allow_final_boss_selection ? c.college_name : 'Opted out of Final Boss targeting'}
                    </p>
                  </div>
                </div>
                <span className="font-mono tabular-nums text-xs text-[#38BDF8] shrink-0">
                  {c.bci.toLocaleString()} BCI
                </span>
              </button>
            ))}
          </div>
        )}

        {selected && (
          <form
            onSubmit={handleLockBoss}
            className="rounded-xl p-4 bg-[#121225] border border-[#EC4899]/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="flex items-center gap-3">
              <PlayerAvatar username={selected.username} avatarUrl={selected.avatar_url} size="md" />
              <div>
                <p className="text-sm font-semibold text-[#F8FAFC]">{selected.username}</p>
                <p className="text-xs text-[#A1A1AA]">{selected.college_name}</p>
              </div>
            </div>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-xl bg-[#EC4899] hover:bg-[#DB2777] text-white text-xs font-semibold cursor-pointer"
            >
              {saving ? 'Locking Target...' : 'Confirm Final Boss'}
            </button>
          </form>
        )}
      </div>

      {/* Consent & Opt-Out Control */}
      <div className="surface-card rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h3 className="font-display text-base font-semibold text-[#F8FAFC] flex items-center gap-2">
            <ShieldOff className="w-4 h-4 text-[#A1A1AA]" />
            <span>Final Boss Targeting Consent</span>
          </h3>
          <p className="text-xs sm:text-sm text-[#A1A1AA]">
            {profile.allow_final_boss_selection
              ? 'Other students can currently select you as their Final Boss.'
              : 'You have opted out. Nobody can select you as a Final Boss.'}
          </p>
        </div>
        <button
          onClick={handleToggleOptOut}
          className="px-4 py-2.5 rounded-xl bg-[#121225] hover:bg-white/10 border border-white/15 text-xs font-semibold text-[#F8FAFC] whitespace-nowrap shrink-0 cursor-pointer"
        >
          {profile.allow_final_boss_selection ? 'Opt Out of Final Boss' : 'Allow Selection'}
        </button>
      </div>
    </div>
  );
}
