import {
  collection,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  apiRequest,
  auth,
  db,
  handleFirestoreError,
  OperationType,
} from './firebase';
import { isPresetAvatar } from './avatars';
import {
  AchievementItem,
  AnnouncementItem,
  FinalBossInfo,
  InteractionRecord,
  LeaderboardEntry,
  MysteryClue,
  NotificationItem,
  PublicProfile,
} from '../types/game';

const FINAL_BOSS_COOLDOWN_MS = 7 * 86400 * 1000;

export const THE_UNKNOWN_ENTRY: LeaderboardEntry = {
  rank: 1,
  id: 'the-unknown-legend',
  username: 'THE UNKNOWN',
  college_name: 'Encrypted Campus Origin',
  avatar_url: '/src/assets/images/mystery_unknown_silhouette_1797171161866.jpg',
  bc_points: 'INFINITY',
  bci: 'INFINITY',
  verified_interactions_count: 9999,
  is_unknown: true,
};

function toIso(ts: any): string {
  if (!ts) return new Date().toISOString();
  if (typeof ts.toDate === 'function') return ts.toDate().toISOString();
  if (typeof ts === 'string') return ts;
  return new Date().toISOString();
}

export function sanitizeHttpUrl(url: string | null | undefined): string | null {
  if (!url || !url.trim()) return null;
  const trimmed = url.trim();
  if (isPresetAvatar(trimmed)) return trimmed;
  if (trimmed.startsWith('/src/assets/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export async function createPlayerProfile(params: {
  uid: string;
  email: string;
  username: string;
  collegeName: string;
  realName?: string | null;
  avatarUrl?: string | null;
  isPublic: boolean;
  showRealName: boolean;
}): Promise<void> {
  const cleanUsername = params.username.trim();
  const usernameLower = cleanUsername.toLowerCase();
  if (cleanUsername.length < 3 || cleanUsername.length > 24 || !/^[a-zA-Z0-9_]+$/.test(cleanUsername)) {
    throw new Error('Username must be 3–24 characters using letters, numbers, or underscores.');
  }
  if (usernameLower === 'the_unknown' || usernameLower === 'theunknown') {
    throw new Error('That username is reserved.');
  }
  const cleanCollege = params.collegeName.trim();
  if (cleanCollege.length < 2 || cleanCollege.length > 120) {
    throw new Error('College name must be 2–120 characters.');
  }

  const userRef = doc(db, 'users', params.uid);
  const usernameRef = doc(db, 'usernames', usernameLower);
  const privateRef = doc(db, 'users', params.uid, 'private', 'info');

  try {
    await runTransaction(db, async (tx) => {
      const [existingUser, existingUsername] = await Promise.all([
        tx.get(userRef),
        tx.get(usernameRef),
      ]);
      if (existingUser.exists()) {
        throw new Error('Your player profile already exists.');
      }
      if (existingUsername.exists()) {
        throw new Error('That username is already taken. Pick another handle.');
      }

      const now = serverTimestamp();
      tx.set(usernameRef, {
        uid: params.uid,
        createdAt: now,
      });
      tx.set(userRef, {
        username: cleanUsername,
        usernameLower,
        realName: params.realName?.trim().slice(0, 80) || null,
        collegeName: cleanCollege,
        avatarUrl: sanitizeHttpUrl(params.avatarUrl),
        bcPoints: 0,
        bci: 0,
        verifiedInteractionsCount: 0,
        finalBossDefeatsCount: 0,
        isPublic: params.isPublic,
        showRealName: params.showRealName,
        showAvatar: true,
        allowFinalBossSelection: true,
        isAdmin: false,
        isSuspended: false,
        suspensionReason: null,
        createdAt: now,
        updatedAt: now,
      });
      tx.set(privateRef, {
        email: params.email,
        updatedAt: now,
      });
    });
  } catch (err: any) {
    if (err?.code === 'permission-denied') {
      handleFirestoreError(err, OperationType.CREATE, `users/${params.uid}`);
    }
    throw err;
  }
}

export async function updatePlayerPreferences(
  uid: string,
  updates: {
    collegeName: string;
    realName: string | null;
    avatarUrl: string | null;
    isPublic: boolean;
    showRealName: boolean;
    showAvatar: boolean;
    allowFinalBossSelection: boolean;
  }
): Promise<void> {
  const userRef = doc(db, 'users', uid);
  try {
    await updateDoc(userRef, {
      collegeName: updates.collegeName.trim().slice(0, 120),
      realName: updates.realName ? updates.realName.trim().slice(0, 80) : null,
      avatarUrl: sanitizeHttpUrl(updates.avatarUrl),
      isPublic: updates.isPublic,
      showRealName: updates.showRealName,
      showAvatar: updates.showAvatar,
      allowFinalBossSelection: updates.allowFinalBossSelection,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function markNotificationsRead(uid: string, notificationIds: string[]): Promise<void> {
  if (notificationIds.length === 0) return;
  const batch = writeBatch(db);
  notificationIds.slice(0, 50).forEach((id) => {
    batch.update(doc(db, 'notifications', id), { isRead: true });
  });
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, 'notifications');
  }
}

export async function fetchOverallLeaderboard(): Promise<{
  leaderboard: LeaderboardEntry[];
  totalPlayers: number;
}> {
  try {
    const q = query(
      collection(db, 'users'),
      where('isPublic', '==', true),
      where('isSuspended', '==', false),
      orderBy('bci', 'desc'),
      orderBy('bcPoints', 'desc'),
      limit(50)
    );
    const [snap, countSnap] = await Promise.all([
      getDocs(q),
      getCountFromServer(
        query(
          collection(db, 'users'),
          where('isPublic', '==', true),
          where('isSuspended', '==', false)
        )
      ),
    ]);

    const humans: LeaderboardEntry[] = snap.docs.map((d, idx) => {
      const u = d.data();
      return {
        rank: idx + 2,
        id: d.id,
        username: u.username,
        college_name: u.collegeName,
        avatar_url: u.showAvatar ? u.avatarUrl || null : null,
        bc_points: Number(u.bcPoints || 0),
        bci: Number(u.bci || 0),
        verified_interactions_count: Number(u.verifiedInteractionsCount || 0),
      };
    });

    return {
      leaderboard: [THE_UNKNOWN_ENTRY, ...humans],
      totalPlayers: countSnap.data().count,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'users');
  }
}

export async function fetchLeaderboardForPeriod(
  period: 'overall' | 'weekly' | 'monthly'
): Promise<LeaderboardEntry[]> {
  if (period === 'overall') {
    const res = await fetchOverallLeaderboard();
    return res.leaderboard;
  }
  const data = await apiRequest<{ leaderboard: any[] }>(
    `/api/leaderboard/period?period=${encodeURIComponent(period)}`,
    { requireAuth: false }
  );
  return (data.leaderboard || []).map((row) => ({
    rank: row.rank,
    id: row.id,
    username: row.username,
    college_name: row.collegeName,
    avatar_url: row.avatarUrl,
    bc_points: row.bcPoints,
    bci: row.bci,
    verified_interactions_count: row.verifiedInteractionsCount,
    is_unknown: row.isUnknown,
  }));
}

export async function fetchPublicPlayerProfile(username: string): Promise<{
  profile: PublicProfile;
  achievements: { id: string; title: string; rarity: string }[];
}> {
  const q = query(
    collection(db, 'users'),
    where('isPublic', '==', true),
    where('isSuspended', '==', false),
    where('usernameLower', '==', username.trim().toLowerCase()),
    limit(1)
  );
  try {
    const snap = await getDocs(q);
    if (snap.empty) {
      throw new Error('Player profile is private or not found.');
    }
    const docSnap = snap.docs[0];
    const u = docSnap.data();

    const higherSnap = await getCountFromServer(
      query(
        collection(db, 'users'),
        where('isPublic', '==', true),
        where('isSuspended', '==', false),
        where('bci', '>', Number(u.bci || 0))
      )
    );

    const profile: PublicProfile = {
      id: docSnap.id,
      username: u.username,
      real_name: u.showRealName ? u.realName || null : null,
      college_name: u.collegeName,
      avatar_url: u.showAvatar ? u.avatarUrl || null : null,
      bc_points: Number(u.bcPoints || 0),
      bci: Number(u.bci || 0),
      verified_interactions_count: Number(u.verifiedInteractionsCount || 0),
      final_boss_defeats_count: Number(u.finalBossDefeatsCount || 0),
      is_public: Boolean(u.isPublic),
      show_real_name: Boolean(u.showRealName),
      show_avatar: Boolean(u.showAvatar),
      allow_final_boss_selection: Boolean(u.allowFinalBossSelection),
      created_at: toIso(u.createdAt),
      rank: higherSnap.data().count + 2,
    };

    return { profile, achievements: [] };
  } catch (err: any) {
    if (err?.code === 'permission-denied') {
      handleFirestoreError(err, OperationType.GET, 'users');
    }
    throw err;
  }
}

export function subscribePublicStreams(callbacks: {
  onLeaderboard: (rows: LeaderboardEntry[], totalPlayers: number) => void;
  onClues: (clues: MysteryClue[]) => void;
  onAnnouncements: (anns: AnnouncementItem[]) => void;
  onSeasonTitle: (title: string) => void;
}): () => void {
  const unsubs: (() => void)[] = [];

  const lbQuery = query(
    collection(db, 'users'),
    where('isPublic', '==', true),
    where('isSuspended', '==', false),
    orderBy('bci', 'desc'),
    orderBy('bcPoints', 'desc'),
    limit(50)
  );
  unsubs.push(
    onSnapshot(
      lbQuery,
      (snap) => {
        const humans: LeaderboardEntry[] = snap.docs.map((d, idx) => {
          const u = d.data();
          return {
            rank: idx + 2,
            id: d.id,
            username: u.username,
            college_name: u.collegeName,
            avatar_url: u.showAvatar ? u.avatarUrl || null : null,
            bc_points: Number(u.bcPoints || 0),
            bci: Number(u.bci || 0),
            verified_interactions_count: Number(u.verifiedInteractionsCount || 0),
          };
        });
        callbacks.onLeaderboard([THE_UNKNOWN_ENTRY, ...humans], snap.size);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'users')
    )
  );

  const cluesQuery = query(collection(db, 'mysteryClues'), orderBy('clueNumber', 'asc'), limit(30));
  unsubs.push(
    onSnapshot(
      cluesQuery,
      (snap) => {
        callbacks.onClues(
          snap.docs.map((d) => ({
            id: d.id,
            clue_number: Number(d.data().clueNumber || 1),
            title: d.data().title,
            content: d.data().content,
            created_at: toIso(d.data().createdAt),
          }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'mysteryClues')
    )
  );

  const annQuery = query(collection(db, 'announcements'), orderBy('createdAt', 'desc'), limit(10));
  unsubs.push(
    onSnapshot(
      annQuery,
      (snap) => {
        callbacks.onAnnouncements(
          snap.docs.map((d) => ({
            id: d.id,
            title: d.data().title,
            body: d.data().body,
            created_at: toIso(d.data().createdAt),
          }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'announcements')
    )
  );

  unsubs.push(
    onSnapshot(
      doc(db, 'mysteryHunt', 'current'),
      (snap) => {
        if (snap.exists()) {
          callbacks.onSeasonTitle(snap.data().seasonTitle || 'Season 1: The Campus Phantom');
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, 'mysteryHunt/current')
    )
  );

  return () => unsubs.forEach((u) => u());
}

export function subscribeUserStreams(
  uid: string,
  callbacks: {
    onProfile: (profile: PublicProfile | null) => void;
    onInteractions: (items: InteractionRecord[]) => void;
    onNotifications: (items: NotificationItem[]) => void;
    onFinalBoss: (boss: FinalBossInfo | null) => void;
    onAchievements: (items: AchievementItem[]) => void;
    onBlockedUsers: (users: { id: string; username: string; college_name: string }[]) => void;
    onDailyCount: (count: number) => void;
  }
): () => void {
  const unsubs: (() => void)[] = [];
  let sentList: InteractionRecord[] = [];
  let recvList: InteractionRecord[] = [];
  let catalogList: {
    id: string;
    title: string;
    description: string;
    iconName: string;
    targetCount: number;
    rarity: any;
  }[] = [
    { id: 'FIRST_CONTACT', title: 'First Contact', description: 'Complete your first verified campus interaction.', iconName: 'Handshake', targetCount: 1, rarity: 'COMMON' },
    { id: 'SOCIAL_BUTTERFLY', title: 'Social Butterfly', description: 'Complete 10 verified interactions with fellow students.', iconName: 'Users', targetCount: 10, rarity: 'RARE' },
    { id: 'FEARLESS', title: 'Fearless', description: 'Successfully verify an interaction with your chosen Final Boss.', iconName: 'Swords', targetCount: 1, rarity: 'EPIC' },
    { id: 'RISING_STAR', title: 'Rising Star', description: 'Enter the top 50 on the global BCI leaderboard.', iconName: 'TrendingUp', targetCount: 1, rarity: 'RARE' },
    { id: 'ELITE', title: 'Elite', description: 'Break into the top 10 on the global BCI leaderboard.', iconName: 'Zap', targetCount: 1, rarity: 'EPIC' },
    { id: 'LEGEND_HUNTER', title: 'Legend Hunter', description: 'Find THE UNKNOWN in person and verify your QR encounter.', iconName: 'Eye', targetCount: 1, rarity: 'LEGENDARY' },
    { id: 'THE_UNTOUCHABLE', title: 'The Untouchable', description: 'Reach the Top 3 podium on the global BCI leaderboard.', iconName: 'Crown', targetCount: 1, rarity: 'LEGENDARY' },
  ];
  let unlockedMap = new Map<string, string>();
  let latestProfile: PublicProfile | null = null;

  const emitAchievements = () => {
    const items: AchievementItem[] = catalogList.map((c) => {
      const unlockedAt = unlockedMap.get(c.id) || null;
      let progress = unlockedAt ? c.targetCount : 0;
      if (latestProfile) {
        if (c.id === 'FIRST_CONTACT') {
          progress = Math.min(1, latestProfile.verified_interactions_count);
        } else if (c.id === 'SOCIAL_BUTTERFLY') {
          progress = Math.min(10, latestProfile.verified_interactions_count);
        } else if (c.id === 'FEARLESS') {
          progress = Math.min(1, latestProfile.final_boss_defeats_count);
        }
      }
      return {
        id: c.id,
        title: c.title,
        description: c.description,
        icon_name: c.iconName,
        target_count: c.targetCount,
        rarity: c.rarity,
        unlocked: Boolean(unlockedAt),
        unlocked_at: unlockedAt,
        progress,
      };
    });
    callbacks.onAchievements(items);
  };

  const emitMergedInteractions = () => {
    const map = new Map<string, InteractionRecord>();
    [...sentList, ...recvList].forEach((r) => map.set(r.id, r));
    const merged = [...map.values()].sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
    callbacks.onInteractions(merged.slice(0, 50));
  };

  const mapInteraction = (d: any): InteractionRecord => {
    const x = d.data();
    return {
      id: d.id,
      sender_id: x.senderId,
      receiver_id: x.receiverId,
      sender_username: x.senderUsername,
      receiver_username: x.receiverUsername,
      sender_avatar: x.senderAvatar || null,
      receiver_avatar: x.receiverAvatar || null,
      status: x.status,
      is_final_boss_attempt: Boolean(x.isFinalBossAttempt),
      note: x.note || null,
      sender_points_awarded: Number(x.senderPointsAwarded || 0),
      receiver_points_awarded: Number(x.receiverPointsAwarded || 0),
      responded_at: x.respondedAt ? toIso(x.respondedAt) : null,
      created_at: toIso(x.createdAt),
    };
  };

  unsubs.push(
    onSnapshot(
      doc(db, 'users', uid),
      async (snap) => {
        if (!snap.exists()) {
          latestProfile = null;
          callbacks.onProfile(null);
          return;
        }
        const u = snap.data();
        const isBootstrappedEmail =
          auth.currentUser?.email === 'sahilhussain.5519@gmail.com' &&
          auth.currentUser?.emailVerified;

        let rank: number | undefined;
        try {
          const higherSnap = await getCountFromServer(
            query(
              collection(db, 'users'),
              where('isPublic', '==', true),
              where('isSuspended', '==', false),
              where('bci', '>', Number(u.bci || 0))
            )
          );
          rank = higherSnap.data().count + 2;
        } catch {
          rank = undefined;
        }

        latestProfile = {
          id: snap.id,
          username: u.username,
          real_name: u.realName || null,
          college_name: u.collegeName,
          avatar_url: u.avatarUrl || null,
          bc_points: Number(u.bcPoints || 0),
          bci: Number(u.bci || 0),
          verified_interactions_count: Number(u.verifiedInteractionsCount || 0),
          final_boss_defeats_count: Number(u.finalBossDefeatsCount || 0),
          is_public: Boolean(u.isPublic),
          show_real_name: Boolean(u.showRealName),
          show_avatar: Boolean(u.showAvatar),
          allow_final_boss_selection: Boolean(u.allowFinalBossSelection),
          is_admin: Boolean(u.isAdmin || isBootstrappedEmail),
          is_suspended: Boolean(u.isSuspended),
          created_at: toIso(u.createdAt),
          rank,
        };
        callbacks.onProfile(latestProfile);
        emitAchievements();
      },
      (err) => handleFirestoreError(err, OperationType.GET, `users/${uid}`)
    )
  );

  unsubs.push(
    onSnapshot(
      query(
        collection(db, 'interactionRequests'),
        where('senderId', '==', uid),
        orderBy('createdAt', 'desc'),
        limit(30)
      ),
      (snap) => {
        sentList = snap.docs.map(mapInteraction);
        emitMergedInteractions();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'interactionRequests')
    )
  );

  unsubs.push(
    onSnapshot(
      query(
        collection(db, 'interactionRequests'),
        where('receiverId', '==', uid),
        orderBy('createdAt', 'desc'),
        limit(30)
      ),
      (snap) => {
        recvList = snap.docs.map(mapInteraction);
        emitMergedInteractions();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'interactionRequests')
    )
  );

  unsubs.push(
    onSnapshot(
      query(
        collection(db, 'notifications'),
        where('userId', '==', uid),
        orderBy('createdAt', 'desc'),
        limit(40)
      ),
      (snap) => {
        callbacks.onNotifications(
          snap.docs.map((d) => ({
            id: d.id,
            user_id: d.data().userId,
            type: d.data().type,
            title: d.data().title,
            message: d.data().message,
            related_entity_id: d.data().relatedEntityId || null,
            is_read: Boolean(d.data().isRead),
            created_at: toIso(d.data().createdAt),
          }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'notifications')
    )
  );

  unsubs.push(
    onSnapshot(
      doc(db, 'finalBossSelections', uid),
      (snap) => {
        if (!snap.exists()) {
          callbacks.onFinalBoss(null);
          return;
        }
        const b = snap.data();
        const lastChangedMs = b.lastChangedAt?.toMillis?.() || Date.now();
        const cooldownEndsMs = lastChangedMs + FINAL_BOSS_COOLDOWN_MS;
        callbacks.onFinalBoss({
          id: snap.id,
          boss_id: b.bossId,
          boss_username: b.bossUsername,
          boss_college: b.bossCollege,
          boss_avatar: b.bossAvatar || null,
          boss_bci: Number(b.bossBci || 0),
          status: b.status,
          defeated_at: b.defeatedAt ? toIso(b.defeatedAt) : null,
          last_changed_at: toIso(b.lastChangedAt),
          cooldown_ends_at: new Date(cooldownEndsMs).toISOString(),
          can_change_now: Date.now() >= cooldownEndsMs,
        });
      },
      (err) => handleFirestoreError(err, OperationType.GET, `finalBossSelections/${uid}`)
    )
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'achievements'), limit(30)),
      (snap) => {
        if (!snap.empty) {
          catalogList = snap.docs.map((d) => ({
            id: d.id,
            title: d.data().title,
            description: d.data().description,
            iconName: d.data().iconName || 'Award',
            targetCount: Number(d.data().targetCount || 1),
            rarity: d.data().rarity || 'COMMON',
          }));
          emitAchievements();
        }
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'achievements')
    )
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'userAchievements'), where('userId', '==', uid), limit(30)),
      (snap) => {
        unlockedMap = new Map(
          snap.docs.map((d) => [d.data().achievementId, toIso(d.data().unlockedAt)])
        );
        emitAchievements();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'userAchievements')
    )
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'userBlocks'), where('blockerId', '==', uid), limit(50)),
      (snap) => {
        callbacks.onBlockedUsers(
          snap.docs.map((d) => ({
            id: d.data().blockedId,
            username: d.data().blockedUsername,
            college_name: d.data().blockedCollege,
          }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'userBlocks')
    )
  );

  const dayAgo = Timestamp.fromMillis(Date.now() - 86400 * 1000);
  getCountFromServer(
    query(
      collection(db, 'pointTransactions'),
      where('userId', '==', uid),
      where('reason', '==', 'INTERACTION'),
      where('createdAt', '>=', dayAgo)
    )
  )
    .then((c) => callbacks.onDailyCount(c.data().count))
    .catch(() => {});

  return () => unsubs.forEach((u) => u());
}

export async function checkUserProfileExists(uid: string): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    return snap.exists();
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `users/${uid}`);
  }
}
