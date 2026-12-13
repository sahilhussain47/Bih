import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import {
  apiRequest,
  auth,
  firebaseDatabaseId,
  firebaseProjectId,
  isFirebaseConfigured,
} from './lib/firebase';
import {
  fetchLeaderboardForPeriod,
  markNotificationsRead,
  subscribePublicStreams,
  subscribeUserStreams,
  THE_UNKNOWN_ENTRY,
} from './lib/gameService';
import {
  AchievementItem,
  AnnouncementItem,
  AppPage,
  FinalBossInfo,
  FirebaseHealth,
  InteractionRecord,
  LeaderboardEntry,
  MysteryClue,
  MysteryPendingEncounter,
  NotificationItem,
  PublicProfile,
} from './types/game';
import { AppShell } from './components/AppShell';
import { CelebrationOverlay } from './components/CelebrationOverlay';
import { LandingPage } from './pages/LandingPage';
import { AuthPage } from './pages/AuthPage';
import { DashboardPage } from './pages/DashboardPage';
import { InteractionCentrePage } from './pages/InteractionCentrePage';
import { LeaderboardPage } from './pages/LeaderboardPage';
import { FinalBossPage } from './pages/FinalBossPage';
import { MysteryHuntPage } from './pages/MysteryHuntPage';
import { AchievementsPage } from './pages/AchievementsPage';
import { ProfilePage } from './pages/ProfilePage';
import { NotificationsPage } from './pages/NotificationsPage';
import { SettingsPage } from './pages/SettingsPage';
import { AdminPage } from './pages/AdminPage';

const initialFirebaseHealth: FirebaseHealth = {
  configured: isFirebaseConfigured,
  projectId: firebaseProjectId,
  databaseId: firebaseDatabaseId,
  missing: isFirebaseConfigured ? [] : ['VITE_FIREBASE_API_KEY', 'VITE_FIREBASE_PROJECT_ID'],
};

export default function App() {
  const [firebaseHealth, setFirebaseHealth] = useState<FirebaseHealth>(initialFirebaseHealth);
  const [currentPage, setCurrentPage] = useState<AppPage>('landing');
  const [authMode, setAuthMode] = useState<'signup' | 'login'>('signup');

  const [leaderboardPeriod, setLeaderboardPeriod] = useState<'overall' | 'weekly' | 'monthly'>('overall');
  const periodRef = useRef<'overall' | 'weekly' | 'monthly'>('overall');
  const [overallLeaderboard, setOverallLeaderboard] = useState<LeaderboardEntry[]>([THE_UNKNOWN_ENTRY]);
  const [periodLeaderboard, setPeriodLeaderboard] = useState<LeaderboardEntry[]>([THE_UNKNOWN_ENTRY]);
  const [leaderboardLoading, setLeaderboardLoading] = useState(false);

  const [clues, setClues] = useState<MysteryClue[]>([]);
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);
  const [seasonTitle, setSeasonTitle] = useState('Season 1: The Campus Phantom');
  const [publicStats, setPublicStats] = useState({
    totalPlayers: 0,
    totalVerifiedInteractions: 0,
  });

  const [sessionUserId, setSessionUserId] = useState<string | null>(null);
  const [needsEmailVerification, setNeedsEmailVerification] = useState(false);
  const [needsProfile, setNeedsProfile] = useState(false);
  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [finalBoss, setFinalBoss] = useState<FinalBossInfo | null>(null);
  const [interactions, setInteractions] = useState<InteractionRecord[]>([]);
  const [achievements, setAchievements] = useState<AchievementItem[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [blockedUsers, setBlockedUsers] = useState<
    { id: string; username: string; college_name: string }[]
  >([]);
  const [dailyRewardsUsed, setDailyRewardsUsed] = useState(0);
  const [mysteryStatus, setMysteryStatus] = useState<{
    isCallerUnknown: boolean;
    pendingEncounters: MysteryPendingEncounter[];
  }>({
    isCallerUnknown: false,
    pendingEncounters: [],
  });

  const [respondingId, setRespondingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [celebrationBoss, setCelebrationBoss] = useState<string | null>(null);
  const [celebrationAchievements, setCelebrationAchievements] = useState<string[]>([]);

  const catalogBootstrappedRef = useRef(false);

  useEffect(() => {
    periodRef.current = leaderboardPeriod;
  }, [leaderboardPeriod]);

  useEffect(() => {
    let active = true;
    apiRequest<{
      adminConfigured?: boolean;
      missingAdminVars?: string[];
      projectId?: string;
      databaseId?: string;
    }>('/api/health', { requireAuth: false })
      .then((res) => {
        if (!active) return;
        setFirebaseHealth((prev) => ({
          ...prev,
          adminConfigured: Boolean(res.adminConfigured),
          missingAdminVars: res.missingAdminVars || [],
          projectId: prev.projectId || res.projectId || '',
          databaseId: prev.databaseId || res.databaseId || '(default)',
        }));
      })
      .catch(() => {
        // Non-blocking health check
      });
    return () => {
      active = false;
    };
  }, []);

  // Real-time public Firestore streams (leaderboard, clues, announcements, season title)
  useEffect(() => {
    if (!isFirebaseConfigured) return;

    const unsub = subscribePublicStreams({
      onLeaderboard: (rows, totalPlayers) => {
        setOverallLeaderboard(rows);
        const totalVerified = rows.reduce(
          (sum, r) => sum + (r.is_unknown ? 0 : Number(r.verified_interactions_count || 0)),
          0
        );
        setPublicStats({
          totalPlayers,
          totalVerifiedInteractions: totalVerified,
        });
      },
      onClues: setClues,
      onAnnouncements: setAnnouncements,
      onSeasonTitle: setSeasonTitle,
    });

    return () => unsub();
  }, []);

  // Load weekly / monthly leaderboard via Serverless API when selected
  useEffect(() => {
    if (!isFirebaseConfigured || leaderboardPeriod === 'overall') return;
    let active = true;
    setLeaderboardLoading(true);
    fetchLeaderboardForPeriod(leaderboardPeriod)
      .then((rows) => {
        if (active) setPeriodLeaderboard(rows);
      })
      .catch((err) => {
        console.error('Failed to load period leaderboard:', err);
        if (active) setPeriodLeaderboard(overallLeaderboard);
      })
      .finally(() => {
        if (active) setLeaderboardLoading(false);
      });
    return () => {
      active = false;
    };
  }, [leaderboardPeriod, overallLeaderboard]);

  const refreshMysteryStatus = useCallback(async () => {
    if (!auth.currentUser || !auth.currentUser.emailVerified) return;
    try {
      const res = await apiRequest<{
        isCallerUnknown: boolean;
        pendingEncounters: {
          tokenId: string;
          hunterId: string;
          hunterUsername: string;
          hunterCollege: string;
          createdAt: string;
        }[];
      }>('/api/mystery/status');
      setMysteryStatus({
        isCallerUnknown: Boolean(res.isCallerUnknown),
        pendingEncounters: (res.pendingEncounters || []).map((enc) => ({
          token_id: enc.tokenId,
          hunter_id: enc.hunterId,
          hunter_username: enc.hunterUsername,
          hunter_college: enc.hunterCollege,
          created_at: enc.createdAt,
        })),
      });
    } catch {
      // Non-blocking if Server Admin SDK is not configured yet
    }
  }, []);

  const syncAuthUser = useCallback(async () => {
    const user = auth.currentUser;
    if (!user) {
      setSessionUserId(null);
      setNeedsEmailVerification(false);
      setNeedsProfile(false);
      setProfile(null);
      setFinalBoss(null);
      setInteractions([]);
      setNotifications([]);
      setBlockedUsers([]);
      setDailyRewardsUsed(0);
      setMysteryStatus({ isCallerUnknown: false, pendingEncounters: [] });
      return;
    }

    try {
      await user.reload();
    } catch {
      // Ignore transient offline reload failure
    }

    setSessionUserId(user.uid);
    if (!user.emailVerified) {
      setNeedsEmailVerification(true);
      setNeedsProfile(false);
      setProfile(null);
      setCurrentPage('auth');
      return;
    }

    setNeedsEmailVerification(false);

    if (!catalogBootstrappedRef.current) {
      catalogBootstrappedRef.current = true;
      apiRequest('/api/catalog/bootstrap', { method: 'POST' }).catch(() => {});
    }
  }, []);

  // Firebase Auth session listener
  useEffect(() => {
    if (!isFirebaseConfigured) return;

    const unsub = onAuthStateChanged(auth, async (user) => {
      await syncAuthUser();
      if (!user) {
        setCurrentPage((prev) => (prev === 'auth' ? 'auth' : 'landing'));
      }
    });

    return () => unsub();
  }, [syncAuthUser]);

  // Real-time Firestore user listeners once authenticated + email verified
  useEffect(() => {
    if (!isFirebaseConfigured || !sessionUserId || needsEmailVerification) return;

    const unsub = subscribeUserStreams(sessionUserId, {
      onProfile: (prof) => {
        if (!prof) {
          setNeedsProfile(true);
          setProfile(null);
          setCurrentPage('auth');
        } else {
          setNeedsProfile(false);
          setProfile(prof);
          setCurrentPage((prev) => (prev === 'landing' || prev === 'auth' ? 'dashboard' : prev));
        }
      },
      onInteractions: setInteractions,
      onNotifications: setNotifications,
      onFinalBoss: setFinalBoss,
      onAchievements: setAchievements,
      onBlockedUsers: setBlockedUsers,
      onDailyCount: setDailyRewardsUsed,
    });

    refreshMysteryStatus();

    return () => unsub();
  }, [sessionUserId, needsEmailVerification, refreshMysteryStatus]);

  const handleNavigate = (page: AppPage, nextAuthMode?: 'signup' | 'login') => {
    if (nextAuthMode) setAuthMode(nextAuthMode);
    if (!profile && page !== 'landing' && page !== 'auth') {
      setCurrentPage('auth');
      return;
    }
    setActionError(null);
    setCurrentPage(page);
  };

  const handleRespondInteraction = async (id: string, action: 'confirm' | 'decline') => {
    setRespondingId(id);
    setActionError(null);
    try {
      const targetReq = interactions.find((i) => i.id === id);
      const res = await apiRequest<{
        status: string;
        finalBossDefeated: boolean;
        newlyUnlocked: string[];
      }>('/api/interactions/respond', {
        method: 'POST',
        body: { requestId: id, action },
      });

      if (res.finalBossDefeated && targetReq) {
        setCelebrationBoss(targetReq.sender_username);
      } else if (res.newlyUnlocked && res.newlyUnlocked.length > 0) {
        setCelebrationAchievements(res.newlyUnlocked);
      }
    } catch (err: any) {
      setActionError(err?.message || 'Could not process interaction response.');
    } finally {
      setRespondingId(null);
    }
  };

  const handleMarkAllRead = async () => {
    if (!sessionUserId) return;
    const unreadIds = notifications.filter((n) => !n.is_read).map((n) => n.id);
    if (unreadIds.length === 0) return;
    try {
      await markNotificationsRead(sessionUserId, unreadIds);
    } catch (err) {
      console.error('Mark read error:', err);
    }
  };

  const handleLogout = async () => {
    await signOut(auth);
    setProfile(null);
    setSessionUserId(null);
    setNeedsEmailVerification(false);
    setNeedsProfile(false);
    setCurrentPage('landing');
  };

  const activeLeaderboard =
    leaderboardPeriod === 'overall' ? overallLeaderboard : periodLeaderboard;

  if (currentPage === 'landing') {
    return (
      <LandingPage
        onNavigate={handleNavigate}
        leaderboard={overallLeaderboard}
        stats={publicStats}
        health={firebaseHealth}
      />
    );
  }

  if (currentPage === 'auth' || !profile) {
    return (
      <AuthPage
        initialMode={authMode}
        needsProfileCompletion={needsProfile}
        needsEmailVerification={needsEmailVerification}
        onBackToLanding={() => setCurrentPage('landing')}
        onAuthComplete={syncAuthUser}
        health={firebaseHealth}
      />
    );
  }

  return (
    <>
      <AppShell
        currentPage={currentPage}
        onNavigate={(p) => handleNavigate(p)}
        profile={profile}
        notifications={notifications}
        onMarkAllRead={handleMarkAllRead}
        onLogout={handleLogout}
      >
        {actionError && (
          <div className="mb-6 rounded-xl p-4 bg-[#EC4899]/10 border border-[#EC4899]/40 text-sm text-[#F8FAFC] flex items-center justify-between gap-4">
            <span>{actionError}</span>
            <button
              onClick={() => setActionError(null)}
              className="text-xs text-[#A1A1AA] hover:text-[#F8FAFC] cursor-pointer shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        {currentPage === 'dashboard' && (
          <DashboardPage
            profile={profile}
            finalBoss={finalBoss}
            interactions={interactions}
            achievements={achievements}
            leaderboard={overallLeaderboard}
            onNavigate={(p) => handleNavigate(p)}
            onRespondInteraction={handleRespondInteraction}
            respondingId={respondingId}
          />
        )}

        {currentPage === 'interact' && (
          <InteractionCentrePage
            profile={profile}
            interactions={interactions}
            dailyRewardsUsed={dailyRewardsUsed}
            dailyRewardCap={15}
            onRefreshState={refreshMysteryStatus}
            onRespondInteraction={handleRespondInteraction}
            respondingId={respondingId}
          />
        )}

        {currentPage === 'leaderboard' && (
          <LeaderboardPage
            leaderboard={activeLeaderboard}
            period={leaderboardPeriod}
            onChangePeriod={setLeaderboardPeriod}
            loading={leaderboardLoading}
            currentProfile={profile}
            onNavigate={(p) => handleNavigate(p)}
          />
        )}

        {currentPage === 'final-boss' && (
          <FinalBossPage
            profile={profile}
            finalBoss={finalBoss}
            onRefreshState={refreshMysteryStatus}
          />
        )}

        {currentPage === 'mystery-hunt' && (
          <MysteryHuntPage
            seasonTitle={seasonTitle}
            isCallerUnknown={mysteryStatus.isCallerUnknown}
            pendingEncounters={mysteryStatus.pendingEncounters}
            clues={clues}
            announcements={announcements}
            onRefreshState={refreshMysteryStatus}
          />
        )}

        {currentPage === 'achievements' && <AchievementsPage achievements={achievements} />}

        {currentPage === 'profile' && (
          <ProfilePage
            profile={profile}
            finalBoss={finalBoss}
            achievements={achievements}
            interactions={interactions}
            onNavigate={(p) => handleNavigate(p)}
          />
        )}

        {currentPage === 'notifications' && (
          <NotificationsPage
            notifications={notifications}
            onMarkAllRead={handleMarkAllRead}
            onNavigate={(p) => handleNavigate(p)}
          />
        )}

        {currentPage === 'settings' && (
          <SettingsPage
            profile={profile}
            blockedUsers={blockedUsers}
            onRefreshState={refreshMysteryStatus}
          />
        )}

        {currentPage === 'admin' && <AdminPage />}
      </AppShell>

      <CelebrationOverlay
        bossDefeatedName={celebrationBoss}
        unlockedTitles={celebrationAchievements}
        onClose={() => {
          setCelebrationBoss(null);
          setCelebrationAchievements([]);
        }}
      />
    </>
  );
}
