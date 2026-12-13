import { FormEvent, useEffect, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  Clock,
  Flag,
  Search,
  Send,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import { apiRequest } from '../lib/firebase';
import { InteractionRecord, InteractionStatus, PublicProfile } from '../types/game';
import { PlayerAvatar } from '../components/PlayerAvatar';

interface SearchCandidate {
  id: string;
  username: string;
  college_name: string;
  avatar_url: string | null;
  bci: number;
  bc_points: number;
}

interface InteractionCentrePageProps {
  profile: PublicProfile;
  interactions: InteractionRecord[];
  dailyRewardsUsed: number;
  dailyRewardCap: number;
  onRefreshState: () => Promise<void>;
  onRespondInteraction: (id: string, action: 'confirm' | 'decline') => Promise<void>;
  respondingId: string | null;
}

export function InteractionCentrePage({
  profile,
  interactions,
  dailyRewardsUsed,
  dailyRewardCap,
  onRefreshState,
  onRespondInteraction,
  respondingId,
}: InteractionCentrePageProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchCandidate[]>([]);
  const [searching, setSearching] = useState(false);
  const [selectedUser, setSelectedUser] = useState<SearchCandidate | null>(null);
  const [note, setNote] = useState('');
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [filter, setFilter] = useState<'ALL' | InteractionStatus>('ALL');
  const [reportTarget, setReportTarget] = useState<{ username: string; interactionId?: string } | null>(
    null
  );
  const [reportReason, setReportReason] = useState('');
  const [submittingReport, setSubmittingReport] = useState(false);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setResults([]);
      return;
    }

    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const data = await apiRequest<{
          users: {
            id: string;
            username: string;
            collegeName: string;
            avatarUrl: string | null;
            bci: number;
            bcPoints: number;
          }[];
        }>(`/api/users/search?q=${encodeURIComponent(trimmed)}`);
        setResults(
          (data.users || []).map((u) => ({
            id: u.id,
            username: u.username,
            college_name: u.collegeName,
            avatar_url: u.avatarUrl,
            bci: Number(u.bci || 0),
            bc_points: Number(u.bcPoints || 0),
          }))
        );
      } catch (err: any) {
        setResults([]);
        if (err?.message) {
          setFeedback({ type: 'error', text: err.message });
        }
      } finally {
        setSearching(false);
      }
    }, 220);

    return () => clearTimeout(timer);
  }, [query]);

  const handleSend = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedUser) return;
    setSending(true);
    setFeedback(null);
    try {
      await apiRequest('/api/interactions/create', {
        method: 'POST',
        body: {
          receiverUsername: selectedUser.username,
          note: note.trim() || null,
        },
      });
      setFeedback({
        type: 'success',
        text: `Verification request sent to ${selectedUser.username}. Points are awarded once they confirm.`,
      });
      setSelectedUser(null);
      setQuery('');
      setResults([]);
      setNote('');
      await onRefreshState();
    } catch (err: any) {
      setFeedback({ type: 'error', text: err?.message || 'Failed to send request.' });
    } finally {
      setSending(false);
    }
  };

  const handleBlock = async (username: string) => {
    setFeedback(null);
    try {
      await apiRequest('/api/users/block', {
        method: 'POST',
        body: { username },
      });
      setFeedback({ type: 'success', text: `Blocked ${username}. They can no longer send you requests.` });
      await onRefreshState();
    } catch (err: any) {
      setFeedback({ type: 'error', text: err?.message || 'Could not block user.' });
    }
  };

  const handleReportSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!reportTarget) return;
    setSubmittingReport(true);
    setFeedback(null);
    try {
      await apiRequest('/api/users/report', {
        method: 'POST',
        body: {
          reportedUsername: reportTarget.username,
          interactionRequestId: reportTarget.interactionId || null,
          reason: reportReason.trim(),
        },
      });
      setFeedback({ type: 'success', text: `Report submitted for administrator review.` });
      setReportTarget(null);
      setReportReason('');
    } catch (err: any) {
      setFeedback({ type: 'error', text: err?.message || 'Failed to submit report.' });
    } finally {
      setSubmittingReport(false);
    }
  };

  const incomingPending = interactions.filter(
    (i) => i.receiver_id === profile.id && i.status === 'PENDING'
  );

  const filteredHistory =
    filter === 'ALL' ? interactions : interactions.filter((i) => i.status === filter);

  const renderStatus = (status: InteractionStatus) => {
    if (status === 'VERIFIED') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#38BDF8]">
          <CheckCircle2 className="w-3.5 h-3.5" />
          VERIFIED
        </span>
      );
    }
    if (status === 'PENDING') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#FACC15]">
          <Clock className="w-3.5 h-3.5" />
          PENDING
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#EC4899]">
        <XCircle className="w-3.5 h-3.5" />
        {status}
      </span>
    );
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#8B5CF6]">Interaction Centre</p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#F8FAFC]">
            LOG AN INTERACTION
          </h1>
        </div>
        <p className="font-mono tabular-nums text-xs text-[#A1A1AA]">
          Daily reward quota: <span className="text-[#F8FAFC]">{dailyRewardsUsed}</span> /{' '}
          {dailyRewardCap}
        </p>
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

      {/* Step 1-3: Search & Send Verification Request */}
      <div className="surface-card rounded-2xl p-6 space-y-5">
        <div className="space-y-1">
          <h2 className="font-display text-lg font-semibold text-[#F8FAFC]">
            Step 1. Find a registered student
          </h2>
          <p className="text-xs sm:text-sm text-[#A1A1AA]">
            Search by unique username. Pairs earn points once every 24 hours after mutual confirmation.
          </p>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-[#A1A1AA] absolute left-3.5 top-3.5" />
          <input
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedUser(null);
            }}
            placeholder="Search username (e.g. Shadow_07)..."
            className="w-full pl-10 pr-4 py-3 rounded-xl bg-[#121225] border border-white/10 text-sm text-[#F8FAFC] placeholder:text-[#A1A1AA]/50 focus:outline-none focus:border-[#8B5CF6]"
          />
        </div>

        {searching && <p className="text-xs text-[#A1A1AA]">Searching campus roster...</p>}

        {results.length > 0 && !selectedUser && (
          <div className="rounded-xl bg-[#121225] border border-white/10 divide-y divide-white/8 max-h-60 overflow-y-auto">
            {results.map((u) => (
              <button
                key={u.id}
                type="button"
                onClick={() => setSelectedUser(u)}
                className="w-full px-4 py-3 flex items-center justify-between gap-3 hover:bg-white/5 text-left transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <PlayerAvatar username={u.username} avatarUrl={u.avatar_url} size="sm" />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#F8FAFC] truncate">{u.username}</p>
                    <p className="text-xs text-[#A1A1AA] truncate">{u.college_name}</p>
                  </div>
                </div>
                <span className="font-mono tabular-nums text-xs text-[#38BDF8] shrink-0">
                  {u.bci.toLocaleString()} BCI
                </span>
              </button>
            ))}
          </div>
        )}

        {query.trim() && !searching && results.length === 0 && !selectedUser && (
          <p className="text-xs text-[#A1A1AA]">No matching active students found.</p>
        )}

        {selectedUser && (
          <form onSubmit={handleSend} className="rounded-xl p-4 bg-[#121225] border border-[#8B5CF6]/40 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <PlayerAvatar
                  username={selectedUser.username}
                  avatarUrl={selectedUser.avatar_url}
                  size="md"
                />
                <div>
                  <p className="text-sm font-semibold text-[#F8FAFC]">{selectedUser.username}</p>
                  <p className="text-xs text-[#A1A1AA]">{selectedUser.college_name}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedUser(null)}
                className="text-xs text-[#A1A1AA] hover:text-[#F8FAFC] cursor-pointer"
              >
                Change
              </button>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="interactionNote" className="text-xs text-[#A1A1AA]">
                Optional context (e.g. "Met at Student Union café")
              </label>
              <input
                id="interactionNote"
                type="text"
                maxLength={200}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Where did you talk?"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#090914] border border-white/10 text-sm text-[#F8FAFC] placeholder:text-[#A1A1AA]/50 focus:outline-none focus:border-[#8B5CF6]"
              />
            </div>

            <button
              type="submit"
              disabled={sending}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#8B5CF6] hover:bg-[#7C3AED] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span>{sending ? 'Sending...' : 'Send Verification Request'}</span>
            </button>
          </form>
        )}
      </div>

      {/* Incoming Requests */}
      <div className="surface-card rounded-2xl p-6 space-y-4">
        <h2 className="font-display text-lg font-semibold text-[#F8FAFC]">
          Incoming Verification Requests
        </h2>

        {incomingPending.length === 0 ? (
          <p className="text-sm text-[#A1A1AA]">
            No pending requests waiting for your confirmation.
          </p>
        ) : (
          <div className="divide-y divide-white/8">
            {incomingPending.map((req) => (
              <div key={req.id} className="py-4 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <PlayerAvatar
                      username={req.sender_username}
                      avatarUrl={req.sender_avatar}
                      size="md"
                    />
                    <div>
                      <p className="text-sm text-[#F8FAFC]">
                        <span className="font-semibold">{req.sender_username}</span> claims that they
                        interacted with you. Did this interaction actually happen?
                      </p>
                      {req.note && (
                        <p className="text-xs text-[#A1A1AA] mt-1">Note: "{req.note}"</p>
                      )}
                      {req.is_final_boss_attempt && (
                        <p className="text-xs text-[#EC4899] mt-1">
                          They selected you as their Final Boss!
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      disabled={respondingId === req.id}
                      onClick={() => onRespondInteraction(req.id, 'confirm')}
                      className="px-4 py-2 rounded-lg bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-xs font-semibold cursor-pointer"
                    >
                      YES, CONFIRM
                    </button>
                    <button
                      disabled={respondingId === req.id}
                      onClick={() => onRespondInteraction(req.id, 'decline')}
                      className="px-4 py-2 rounded-lg bg-[#121225] hover:bg-white/10 border border-white/15 text-[#F8FAFC] text-xs font-semibold cursor-pointer"
                    >
                      NO, DECLINE
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setReportTarget({ username: req.sender_username, interactionId: req.id })
                      }
                      aria-label={`Report ${req.sender_username}`}
                      className="p-2 rounded-lg text-[#A1A1AA] hover:text-[#FACC15] hover:bg-white/5 cursor-pointer"
                      title="Report suspicious request"
                    >
                      <Flag className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleBlock(req.sender_username)}
                      aria-label={`Block ${req.sender_username}`}
                      className="p-2 rounded-lg text-[#A1A1AA] hover:text-[#EC4899] hover:bg-white/5 cursor-pointer"
                      title="Block user"
                    >
                      <Ban className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Inline Report Dialog */}
      {reportTarget && (
        <form
          onSubmit={handleReportSubmit}
          className="surface-card rounded-2xl p-5 border-[#FACC15]/40 space-y-3"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-semibold flex items-center gap-2 text-[#FACC15]">
              <ShieldAlert className="w-4 h-4" />
              <span>Report {reportTarget.username}</span>
            </h3>
            <button
              type="button"
              onClick={() => setReportTarget(null)}
              className="text-xs text-[#A1A1AA] hover:text-[#F8FAFC] cursor-pointer"
            >
              Cancel
            </button>
          </div>
          <textarea
            required
            rows={2}
            value={reportReason}
            onChange={(e) => setReportReason(e.target.value)}
            placeholder="Describe suspicious farming, spam, or impersonation..."
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#121225] border border-white/10 text-sm text-[#F8FAFC] focus:outline-none focus:border-[#FACC15]"
          />
          <button
            type="submit"
            disabled={submittingReport}
            className="px-4 py-2 rounded-lg bg-[#FACC15] text-[#090914] text-xs font-bold cursor-pointer"
          >
            {submittingReport ? 'Submitting...' : 'Submit Report'}
          </button>
        </form>
      )}

      {/* Interaction History */}
      <div className="surface-card rounded-2xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="font-display text-lg font-semibold text-[#F8FAFC]">Interaction History</h2>
          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#121225] border border-white/10 self-start">
            {(['ALL', 'VERIFIED', 'PENDING', 'DECLINED'] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setFilter(tab)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  filter === tab
                    ? 'bg-[#8B5CF6] text-white'
                    : 'text-[#A1A1AA] hover:text-[#F8FAFC]'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        {filteredHistory.length === 0 ? (
          <p className="text-sm text-[#A1A1AA] py-6 text-center">
            No interactions match this filter yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/10 text-xs text-[#A1A1AA]">
                  <th className="py-3 pr-4 font-medium">Student</th>
                  <th className="py-3 px-4 font-medium">Date</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 pl-4 font-medium text-right">Points Earned</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/8 text-sm">
                {filteredHistory.map((item) => {
                  const isSender = item.sender_id === profile.id;
                  const partner = isSender ? item.receiver_username : item.sender_username;
                  const points = isSender ? item.sender_points_awarded : item.receiver_points_awarded;
                  return (
                    <tr key={item.id} className="hover:bg-white/[0.02]">
                      <td className="py-3.5 pr-4">
                        <p className="font-semibold text-[#F8FAFC]">{partner}</p>
                        <p className="text-xs text-[#A1A1AA]">
                          {isSender ? 'Outbound request' : 'Inbound request'}
                          {item.is_final_boss_attempt ? ' · Final Boss' : ''}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums text-xs text-[#A1A1AA] whitespace-nowrap">
                        {new Date(item.created_at).toLocaleString()}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">{renderStatus(item.status)}</td>
                      <td className="py-3.5 pl-4 text-right font-mono tabular-nums font-semibold text-[#F8FAFC] whitespace-nowrap">
                        {item.status === 'VERIFIED' ? `+${points} BC` : '0 BC'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
