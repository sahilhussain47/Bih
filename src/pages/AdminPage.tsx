import { FormEvent, useEffect, useState } from 'react';
import { Award, Ban, Eye, Megaphone, ShieldAlert, Sparkles } from 'lucide-react';
import { apiRequest } from '../lib/firebase';

interface AdminUserRow {
  id: string;
  username: string;
  collegeName: string;
  bcPoints: number;
  bci: number;
  verifiedInteractionsCount: number;
  isAdmin: boolean;
  isSuspended: boolean;
  suspensionReason: string | null;
}

interface AdminReportRow {
  id: string;
  reporterId: string;
  reportedUserId: string;
  reportedUsername: string;
  reason: string;
  status: string;
  createdAt: string;
}

interface AdminOverview {
  users: AdminUserRow[];
  reports: AdminReportRow[];
  clues: { id: string; clueNumber: number; title: string; content: string }[];
  unknownUserId: string | null;
}

export function AdminPage() {
  const [data, setData] = useState<AdminOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [unknownUsername, setUnknownUsername] = useState('');
  const [clueNum, setClueNum] = useState('1');
  const [clueTitle, setClueTitle] = useState('');
  const [clueContent, setClueContent] = useState('');
  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');
  const [achId, setAchId] = useState('');
  const [achTitle, setAchTitle] = useState('');
  const [achDesc, setAchDesc] = useState('');

  const loadOverview = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<AdminOverview>('/api/admin/overview');
      setData(res);
    } catch (err: any) {
      setError(err?.message || 'Access denied or failed to load admin console.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOverview();
  }, []);

  const handleSuspend = async (id: string, currentlySuspended: boolean) => {
    setFeedback(null);
    try {
      await apiRequest('/api/admin/suspend', {
        method: 'POST',
        body: {
          targetId: id,
          suspend: !currentlySuspended,
          reason: !currentlySuspended ? 'Abusive or automated farming activity' : null,
        },
      });
      setFeedback(!currentlySuspended ? 'User suspended.' : 'User unsuspended.');
      await loadOverview();
    } catch (err: any) {
      setError(err?.message);
    }
  };

  const handleResolveReport = async (id: string, status: 'REVIEWED' | 'DISMISSED') => {
    try {
      await apiRequest('/api/admin/resolve-report', {
        method: 'POST',
        body: { reportId: id, status },
      });
      await loadOverview();
    } catch (err: any) {
      setError(err?.message);
    }
  };

  const handleDesignateUnknown = async (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      const res = await apiRequest<{ designatedUsername: string }>('/api/admin/designate-unknown', {
        method: 'POST',
        body: { username: unknownUsername.trim() },
      });
      setFeedback(`${res.designatedUsername} is now designated as THE UNKNOWN.`);
      setUnknownUsername('');
      await loadOverview();
    } catch (err: any) {
      setError(err?.message);
    }
  };

  const handlePublishClue = async (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      await apiRequest('/api/admin/publish-clue', {
        method: 'POST',
        body: {
          clueNumber: Number(clueNum),
          title: clueTitle,
          content: clueContent,
        },
      });
      setFeedback('Mystery clue published.');
      setClueTitle('');
      setClueContent('');
      await loadOverview();
    } catch (err: any) {
      setError(err?.message);
    }
  };

  const handleAnnouncement = async (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      await apiRequest('/api/admin/publish-announcement', {
        method: 'POST',
        body: { title: annTitle, body: annBody },
      });
      setFeedback('Announcement broadcast to active players.');
      setAnnTitle('');
      setAnnBody('');
    } catch (err: any) {
      setError(err?.message);
    }
  };

  const handleCreateAchievement = async (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      await apiRequest('/api/admin/upsert-achievement', {
        method: 'POST',
        body: {
          id: achId,
          title: achTitle,
          description: achDesc,
          rarity: 'EPIC',
        },
      });
      setFeedback('Custom achievement saved.');
      setAchId('');
      setAchTitle('');
      setAchDesc('');
    } catch (err: any) {
      setError(err?.message);
    }
  };

  if (loading) {
    return <div className="p-8 text-sm text-[#A1A1AA]">Verifying administrator credentials...</div>;
  }

  if (error && !data) {
    return (
      <div className="surface-card rounded-2xl p-6 border-[#EC4899]/40 text-sm text-[#F8FAFC]">
        {error}
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs font-medium text-[#EC4899]">Protected Server-Validated Console</p>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#F8FAFC] flex items-center gap-2.5">
          <ShieldAlert className="w-6 h-6 text-[#EC4899]" />
          <span>ADMIN PANEL</span>
        </h1>
      </div>

      {feedback && (
        <div className="rounded-xl p-4 bg-[#38BDF8]/10 border border-[#38BDF8]/40 text-sm">
          {feedback}
        </div>
      )}
      {error && (
        <div className="rounded-xl p-4 bg-[#EC4899]/10 border border-[#EC4899]/40 text-sm">
          {error}
        </div>
      )}

      {/* Designate THE UNKNOWN & Publish Clues */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form onSubmit={handleDesignateUnknown} className="surface-card rounded-2xl p-6 space-y-4">
          <h2 className="font-display text-lg font-semibold flex items-center gap-2">
            <Eye className="w-4 h-4 text-[#8B5CF6]" />
            <span>Designate THE UNKNOWN</span>
          </h2>
          <p className="text-xs text-[#A1A1AA]">
            Select an active registered volunteer. Their identity stays hidden from ordinary players.
          </p>
          <div className="flex gap-2">
            <input
              type="text"
              required
              value={unknownUsername}
              onChange={(e) => setUnknownUsername(e.target.value)}
              placeholder="Volunteer username"
              className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#121225] border border-white/10 text-sm text-[#F8FAFC]"
            />
            <button
              type="submit"
              className="px-4 py-2.5 rounded-xl bg-[#8B5CF6] text-white text-xs font-semibold cursor-pointer"
            >
              Designate
            </button>
          </div>
        </form>

        <form onSubmit={handlePublishClue} className="surface-card rounded-2xl p-6 space-y-3">
          <h2 className="font-display text-lg font-semibold flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#EC4899]" />
            <span>Publish Mystery Clue</span>
          </h2>
          <div className="grid grid-cols-4 gap-2">
            <input
              type="number"
              min={1}
              value={clueNum}
              onChange={(e) => setClueNum(e.target.value)}
              placeholder="#"
              className="col-span-1 px-3 py-2 rounded-xl bg-[#121225] border border-white/10 text-sm"
            />
            <input
              type="text"
              required
              value={clueTitle}
              onChange={(e) => setClueTitle(e.target.value)}
              placeholder="Clue title"
              className="col-span-3 px-3 py-2 rounded-xl bg-[#121225] border border-white/10 text-sm"
            />
          </div>
          <textarea
            required
            rows={2}
            value={clueContent}
            onChange={(e) => setClueContent(e.target.value)}
            placeholder="Clue hint (never include private location tracking)..."
            className="w-full px-3 py-2 rounded-xl bg-[#121225] border border-white/10 text-sm"
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-[#EC4899] text-white text-xs font-semibold cursor-pointer"
          >
            Publish Clue
          </button>
        </form>
      </div>

      {/* Announcements & Custom Achievements */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form onSubmit={handleAnnouncement} className="surface-card rounded-2xl p-6 space-y-3">
          <h2 className="font-display text-lg font-semibold flex items-center gap-2">
            <Megaphone className="w-4 h-4 text-[#38BDF8]" />
            <span>Broadcast Announcement</span>
          </h2>
          <input
            type="text"
            required
            value={annTitle}
            onChange={(e) => setAnnTitle(e.target.value)}
            placeholder="Announcement title"
            className="w-full px-3 py-2 rounded-xl bg-[#121225] border border-white/10 text-sm"
          />
          <textarea
            required
            rows={2}
            value={annBody}
            onChange={(e) => setAnnBody(e.target.value)}
            placeholder="Broadcast message..."
            className="w-full px-3 py-2 rounded-xl bg-[#121225] border border-white/10 text-sm"
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-[#38BDF8] text-[#090914] text-xs font-bold cursor-pointer"
          >
            Send Broadcast
          </button>
        </form>

        <form onSubmit={handleCreateAchievement} className="surface-card rounded-2xl p-6 space-y-3">
          <h2 className="font-display text-lg font-semibold flex items-center gap-2">
            <Award className="w-4 h-4 text-[#FACC15]" />
            <span>Manage Achievements</span>
          </h2>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              required
              value={achId}
              onChange={(e) => setAchId(e.target.value)}
              placeholder="ID (e.g. NIGHT_OWL)"
              className="px-3 py-2 rounded-xl bg-[#121225] border border-white/10 text-sm font-mono"
            />
            <input
              type="text"
              required
              value={achTitle}
              onChange={(e) => setAchTitle(e.target.value)}
              placeholder="Title"
              className="px-3 py-2 rounded-xl bg-[#121225] border border-white/10 text-sm"
            />
          </div>
          <input
            type="text"
            required
            value={achDesc}
            onChange={(e) => setAchDesc(e.target.value)}
            placeholder="Achievement description"
            className="w-full px-3 py-2 rounded-xl bg-[#121225] border border-white/10 text-sm"
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-[#FACC15] text-[#090914] text-xs font-bold cursor-pointer"
          >
            Save Achievement
          </button>
        </form>
      </div>

      {/* User Reports */}
      <div className="surface-card rounded-2xl p-6 space-y-4">
        <h2 className="font-display text-lg font-semibold">
          User Reports ({data?.reports.length ?? 0})
        </h2>
        {!data || data.reports.length === 0 ? (
          <p className="text-sm text-[#A1A1AA]">No abuse reports filed.</p>
        ) : (
          <div className="divide-y divide-white/8">
            {data.reports.map((r) => {
              const reporter = data.users.find((u) => u.id === r.reporterId);
              return (
                <div
                  key={r.id}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-sm text-[#F8FAFC]">
                      <span className="font-semibold">{reporter?.username || r.reporterId}</span> reported{' '}
                      <span className="font-semibold text-[#EC4899]">{r.reportedUsername}</span>
                    </p>
                    <p className="text-xs text-[#A1A1AA] mt-0.5">
                      {r.reason} · Status: {r.status}
                    </p>
                  </div>
                  {r.status === 'OPEN' && (
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleResolveReport(r.id, 'REVIEWED')}
                        className="px-3 py-1.5 rounded-lg bg-[#8B5CF6] text-white text-xs font-semibold cursor-pointer"
                      >
                        Mark Reviewed
                      </button>
                      <button
                        onClick={() => handleResolveReport(r.id, 'DISMISSED')}
                        className="px-3 py-1.5 rounded-lg bg-[#121225] border border-white/15 text-xs cursor-pointer"
                      >
                        Dismiss
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Registered Users Management */}
      <div className="surface-card rounded-2xl p-6 space-y-4">
        <h2 className="font-display text-lg font-semibold">
          Registered Users ({data?.users.length ?? 0})
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/10 text-xs text-[#A1A1AA]">
                <th className="py-2.5 pr-4">Username</th>
                <th className="py-2.5 px-4">College</th>
                <th className="py-2.5 px-4 text-right">BCI</th>
                <th className="py-2.5 px-4 text-right">Verified</th>
                <th className="py-2.5 pl-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/8 text-sm">
              {(data?.users || []).map((u) => (
                <tr key={u.id}>
                  <td className="py-3 pr-4 font-semibold text-[#F8FAFC]">
                    {u.username}
                    {u.isAdmin ? ' (Admin)' : ''}
                    {u.isSuspended ? ' [Suspended]' : ''}
                    {data?.unknownUserId === u.id ? ' [THE UNKNOWN]' : ''}
                  </td>
                  <td className="py-3 px-4 text-xs text-[#A1A1AA]">{u.collegeName}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-[#38BDF8]">
                    {Number(u.bci || 0).toLocaleString()}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">
                    {u.verifiedInteractionsCount || 0}
                  </td>
                  <td className="py-3 pl-4 text-right">
                    {!u.isAdmin && (
                      <button
                        onClick={() => handleSuspend(u.id, u.isSuspended)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#121225] border border-white/15 text-xs hover:bg-white/10 cursor-pointer"
                      >
                        <Ban className="w-3 h-3 text-[#EC4899]" />
                        <span>{u.isSuspended ? 'Unsuspend' : 'Suspend'}</span>
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
