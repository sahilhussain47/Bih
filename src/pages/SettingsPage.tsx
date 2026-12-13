import { FormEvent, useState } from 'react';
import { Save, Shield, UserX } from 'lucide-react';
import { apiRequest } from '../lib/firebase';
import { updatePlayerPreferences } from '../lib/gameService';
import { AVATAR_PRESETS } from '../lib/avatars';
import { PlayerAvatar } from '../components/PlayerAvatar';
import { PublicProfile } from '../types/game';

interface SettingsPageProps {
  profile: PublicProfile;
  blockedUsers: { id: string; username: string; college_name: string }[];
  onRefreshState: () => Promise<void>;
}

export function SettingsPage({ profile, blockedUsers, onRefreshState }: SettingsPageProps) {
  const [collegeName, setCollegeName] = useState(profile.college_name);
  const [realName, setRealName] = useState(profile.real_name || '');
  const [avatarUrl, setAvatarUrl] = useState(profile.avatar_url || '');
  const [isPublic, setIsPublic] = useState(profile.is_public);
  const [showRealName, setShowRealName] = useState(profile.show_real_name);
  const [showAvatar, setShowAvatar] = useState(profile.show_avatar);
  const [allowBoss, setAllowBoss] = useState(profile.allow_final_boss_selection);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const finalAvatar = avatarUrl.trim() || null;

      await updatePlayerPreferences(profile.id, {
        collegeName: collegeName.trim(),
        realName: realName.trim() || null,
        avatarUrl: finalAvatar,
        isPublic,
        showRealName,
        showAvatar,
        allowFinalBossSelection: allowBoss,
      });

      if (!allowBoss && profile.allow_final_boss_selection) {
        try {
          await apiRequest('/api/final-boss/opt-out', {
            method: 'POST',
            body: { allow: false },
          });
        } catch {
          // Preference saved directly to Firestore; server cleanup runs when Admin SDK env vars are configured.
        }
      }

      setFeedback({ type: 'success', text: 'Profile and privacy settings saved.' });
      await onRefreshState();
    } catch (err: any) {
      setFeedback({ type: 'error', text: err?.message || 'Failed to save settings.' });
    } finally {
      setSaving(false);
    }
  };

  const handleUnblock = async (targetId: string) => {
    setFeedback(null);
    try {
      await apiRequest('/api/users/unblock', {
        method: 'POST',
        body: { targetId },
      });
      await onRefreshState();
    } catch (err: any) {
      setFeedback({ type: 'error', text: err?.message || 'Failed to unblock user.' });
    }
  };

  return (
    <div className="space-y-8 max-w-3xl">
      <div>
        <p className="text-xs font-medium text-[#8B5CF6]">Account & Privacy</p>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#F8FAFC]">
          SETTINGS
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

      <form onSubmit={handleSave} className="surface-card rounded-2xl p-6 space-y-5">
        <h2 className="font-display text-lg font-semibold flex items-center gap-2">
          <Shield className="w-4 h-4 text-[#38BDF8]" />
          <span>Public Visibility & Identity</span>
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs text-[#A1A1AA]">Username (Permanent)</label>
            <input
              type="text"
              disabled
              value={profile.username}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#090914] border border-white/10 text-sm text-[#A1A1AA]"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs text-[#A1A1AA]" htmlFor="settingsCollege">
              College Name
            </label>
            <input
              id="settingsCollege"
              type="text"
              required
              value={collegeName}
              onChange={(e) => setCollegeName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#121225] border border-white/10 text-sm text-[#F8FAFC] focus:outline-none focus:border-[#8B5CF6]"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs text-[#A1A1AA]" htmlFor="settingsRealName">
              Optional Real Name
            </label>
            <input
              id="settingsRealName"
              type="text"
              value={realName}
              onChange={(e) => setRealName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#121225] border border-white/10 text-sm text-[#F8FAFC] focus:outline-none focus:border-[#8B5CF6]"
            />
          </div>
          <div className="space-y-2">
            <label className="text-xs text-[#A1A1AA]" htmlFor="settingsAvatar">
              Avatar Preset or URL
            </label>
            <input
              id="settingsAvatar"
              type="text"
              value={avatarUrl}
              onChange={(e) => setAvatarUrl(e.target.value)}
              placeholder="preset:violet or https://..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#121225] border border-white/10 text-sm text-[#F8FAFC] focus:outline-none focus:border-[#8B5CF6]"
            />
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <PlayerAvatar
                username={profile.username}
                avatarUrl={avatarUrl.trim() || null}
                size="sm"
              />
              <button
                type="button"
                onClick={() => setAvatarUrl('')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer ${
                  avatarUrl.trim() === ''
                    ? 'bg-[#8B5CF6]/20 border-[#8B5CF6] text-[#F8FAFC]'
                    : 'bg-[#121225] border-white/10 text-[#A1A1AA] hover:text-[#F8FAFC]'
                }`}
              >
                Initials
              </button>
              {AVATAR_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setAvatarUrl(preset.id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer ${
                    avatarUrl.trim() === preset.id
                      ? 'bg-[#8B5CF6]/20 border-[#8B5CF6] text-[#F8FAFC]'
                      : 'bg-[#121225] border-white/10 text-[#A1A1AA] hover:text-[#F8FAFC]'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-3 pt-2 border-t border-white/10 text-sm">
          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={isPublic}
              onChange={(e) => setIsPublic(e.target.checked)}
              className="accent-[#8B5CF6]"
            />
            <span>Show my profile and rank on the public global leaderboard</span>
          </label>
          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={showRealName}
              onChange={(e) => setShowRealName(e.target.checked)}
              className="accent-[#8B5CF6]"
            />
            <span>Allow my optional real name to be publicly visible</span>
          </label>
          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={showAvatar}
              onChange={(e) => setShowAvatar(e.target.checked)}
              className="accent-[#8B5CF6]"
            />
            <span>Display my profile picture publicly</span>
          </label>
          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={allowBoss}
              onChange={(e) => setAllowBoss(e.target.checked)}
              className="accent-[#EC4899]"
            />
            <span>Allow other students to select me as their Final Boss</span>
          </label>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-sm font-semibold cursor-pointer"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? 'Saving...' : 'Save Settings'}</span>
        </button>
      </form>

      {/* Blocked Users */}
      <div className="surface-card rounded-2xl p-6 space-y-4">
        <h2 className="font-display text-lg font-semibold flex items-center gap-2">
          <UserX className="w-4 h-4 text-[#EC4899]" />
          <span>Blocked Users ({blockedUsers.length})</span>
        </h2>

        {blockedUsers.length === 0 ? (
          <p className="text-sm text-[#A1A1AA]">You have not blocked any accounts.</p>
        ) : (
          <div className="divide-y divide-white/8">
            {blockedUsers.map((u) => (
              <div key={u.id} className="py-3 flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-[#F8FAFC]">{u.username}</p>
                  <p className="text-xs text-[#A1A1AA]">{u.college_name}</p>
                </div>
                <button
                  onClick={() => handleUnblock(u.id)}
                  className="px-3 py-1.5 rounded-lg bg-[#121225] border border-white/15 text-xs font-medium text-[#F8FAFC] hover:bg-white/10 cursor-pointer"
                >
                  Unblock
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
