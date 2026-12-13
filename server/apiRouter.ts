import crypto from 'crypto';
import { FieldValue, Timestamp } from 'firebase-admin/firestore';
import {
  ApiError,
  getAdminFirestore,
  getAdminHealth,
  verifyRequestUser,
} from './firebaseAdmin';

const NORMAL_INTERACTION_POINTS = 10;
const FINAL_BOSS_DEFEAT_POINTS = 100;
const MYSTERY_HUNT_POINTS = 250;
const DAILY_REWARD_CAP = 15;
const PAIR_COOLDOWN_MS = 24 * 3600 * 1000;
const BOSS_COOLDOWN_MS = 7 * 86400 * 1000;
const QR_TTL_MS = 90 * 1000;
const BOOTSTRAP_ADMIN_EMAIL = 'sahilhussain.5519@gmail.com';

const DEFAULT_ACHIEVEMENTS = [
  {
    id: 'FIRST_CONTACT',
    title: 'First Contact',
    description: 'Complete your first verified campus interaction.',
    iconName: 'Handshake',
    targetCount: 1,
    rarity: 'COMMON',
  },
  {
    id: 'SOCIAL_BUTTERFLY',
    title: 'Social Butterfly',
    description: 'Complete 10 verified interactions with fellow students.',
    iconName: 'Users',
    targetCount: 10,
    rarity: 'RARE',
  },
  {
    id: 'FEARLESS',
    title: 'Fearless',
    description: 'Successfully verify an interaction with your chosen Final Boss.',
    iconName: 'Swords',
    targetCount: 1,
    rarity: 'EPIC',
  },
  {
    id: 'RISING_STAR',
    title: 'Rising Star',
    description: 'Enter the top 50 on the global BCI leaderboard.',
    iconName: 'TrendingUp',
    targetCount: 1,
    rarity: 'RARE',
  },
  {
    id: 'ELITE',
    title: 'Elite',
    description: 'Break into the top 10 on the global BCI leaderboard.',
    iconName: 'Zap',
    targetCount: 1,
    rarity: 'EPIC',
  },
  {
    id: 'LEGEND_HUNTER',
    title: 'Legend Hunter',
    description: 'Find THE UNKNOWN in person and verify your QR encounter.',
    iconName: 'Eye',
    targetCount: 1,
    rarity: 'LEGENDARY',
  },
  {
    id: 'THE_UNTOUCHABLE',
    title: 'The Untouchable',
    description: 'Reach the Top 3 podium on the global BCI leaderboard.',
    iconName: 'Crown',
    targetCount: 1,
    rarity: 'LEGENDARY',
  },
];

function calculateBci(points: number, verifiedCount: number, bossDefeats: number): number {
  return Math.round((points * 1.0 + verifiedCount * 4.5 + bossDefeats * 35.0) * 100) / 100;
}

function hashToken(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

function makePairKey(uidA: string, uidB: string): string {
  return uidA < uidB ? `${uidA}__${uidB}` : `${uidB}__${uidA}`;
}

function getConfiguredAdminEmails(): Set<string> {
  const set = new Set<string>([BOOTSTRAP_ADMIN_EMAIL]);
  const extra = process.env.ADMIN_EMAILS || '';
  extra
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean)
    .forEach((e) => set.add(e));
  return set;
}

async function requireActiveProfile(uid: string) {
  const db = getAdminFirestore();
  const snap = await db.collection('users').doc(uid).get();
  if (!snap.exists) {
    throw new ApiError(412, 'Complete your player profile first.');
  }
  const data = snap.data()!;
  if (data.isSuspended) {
    throw new ApiError(
      403,
      data.suspensionReason ? `Account suspended: ${data.suspensionReason}` : 'Account suspended.'
    );
  }
  return { ref: snap.ref, data };
}

async function requireAdmin(uid: string, email: string) {
  const db = getAdminFirestore();
  const [userSnap, adminSnap] = await Promise.all([
    db.collection('users').doc(uid).get(),
    db.collection('admins').doc(uid).get(),
  ]);
  const allowedEmails = getConfiguredAdminEmails();
  const isAdmin =
    allowedEmails.has(email.toLowerCase()) ||
    adminSnap.exists ||
    Boolean(userSnap.exists && userSnap.data()?.isAdmin);
  if (!isAdmin) {
    throw new ApiError(403, 'Administrator privileges required.');
  }
}

async function grantAchievements(
  uid: string,
  verifiedCount: number,
  bossDefeats: number,
  bci: number,
  extraIds: string[] = []
): Promise<string[]> {
  const db = getAdminFirestore();
  const higherSnap = await db
    .collection('users')
    .where('isSuspended', '==', false)
    .where('bci', '>', bci)
    .count()
    .get();
  const humanRank = (higherSnap.data().count || 0) + 2;

  const candidates = new Set<string>(extraIds);
  if (verifiedCount >= 1) candidates.add('FIRST_CONTACT');
  if (verifiedCount >= 10) candidates.add('SOCIAL_BUTTERFLY');
  if (bossDefeats >= 1) candidates.add('FEARLESS');
  if (humanRank <= 50) candidates.add('RISING_STAR');
  if (humanRank <= 10) candidates.add('ELITE');
  if (humanRank <= 3) candidates.add('THE_UNTOUCHABLE');

  const unlocked: string[] = [];
  for (const achId of candidates) {
    const docId = `${uid}_${achId}`;
    const ref = db.collection('userAchievements').doc(docId);
    const existing = await ref.get();
    if (!existing.exists) {
      const achMeta = await db.collection('achievements').doc(achId).get();
      const title = achMeta.exists ? achMeta.data()?.title : achId;
      await ref.set({
        userId: uid,
        achievementId: achId,
        unlockedAt: FieldValue.serverTimestamp(),
      });
      await db.collection('notifications').add({
        userId: uid,
        type: 'ACHIEVEMENT_UNLOCKED',
        title: `Achievement Unlocked: ${title}`,
        message: `You earned the ${title} badge on BisCasHer.`,
        relatedEntityId: achId,
        isRead: false,
        createdAt: FieldValue.serverTimestamp(),
      });
      unlocked.push(achId);
    }
  }
  return unlocked;
}

export interface RouterRequest {
  method?: string;
  path: string;
  query: Record<string, string>;
  body: Record<string, any>;
  headers: Record<string, string | string[] | undefined>;
}

export async function dispatchApiRoute(req: RouterRequest): Promise<{ status: number; data: unknown }> {
  const method = (req.method || 'GET').toUpperCase();
  const route = req.path.replace(/\/+$/, '') || '/api';

  // 1. Public Health Check
  if (method === 'GET' && route === '/api/health') {
    const h = getAdminHealth();
    return {
      status: 200,
      data: {
        ok: true,
        backend: 'vercel-firebase-admin',
        adminConfigured: h.adminConfigured,
        missingAdminVars: h.missingAdminVars,
        projectId: h.projectId,
        databaseId: h.databaseId,
      },
    };
  }

  // 2. Public Period Leaderboard (Weekly / Monthly)
  if (method === 'GET' && route === '/api/leaderboard/period') {
    const period = String(req.query.period || 'overall');
    const db = getAdminFirestore();
    const unknownEntry = {
      rank: 1,
      id: 'the-unknown-legend',
      username: 'THE UNKNOWN',
      collegeName: 'Encrypted Campus Origin',
      avatarUrl: '/src/assets/images/mystery_unknown_silhouette_1797171161866.jpg',
      bcPoints: 'INFINITY',
      bci: 'INFINITY',
      verifiedInteractionsCount: 9999,
      isUnknown: true,
    };

    if (period !== 'weekly' && period !== 'monthly') {
      const snap = await db
        .collection('users')
        .where('isPublic', '==', true)
        .where('isSuspended', '==', false)
        .orderBy('bci', 'desc')
        .orderBy('bcPoints', 'desc')
        .limit(50)
        .get();

      const rows = snap.docs.map((d, idx) => {
        const u = d.data();
        return {
          rank: idx + 2,
          id: d.id,
          username: u.username,
          collegeName: u.collegeName,
          avatarUrl: u.showAvatar ? u.avatarUrl || null : null,
          bcPoints: Number(u.bcPoints || 0),
          bci: Number(u.bci || 0),
          verifiedInteractionsCount: Number(u.verifiedInteractionsCount || 0),
        };
      });
      return { status: 200, data: { leaderboard: [unknownEntry, ...rows] } };
    }

    const days = period === 'weekly' ? 7 : 30;
    const cutoff = Timestamp.fromMillis(Date.now() - days * 86400 * 1000);
    const txSnap = await db.collection('pointTransactions').where('createdAt', '>=', cutoff).get();

    const totals = new Map<string, { points: number; interactions: number; bosses: number }>();
    txSnap.docs.forEach((d) => {
      const tx = d.data();
      const cur = totals.get(tx.userId) || { points: 0, interactions: 0, bosses: 0 };
      cur.points += Number(tx.amount || 0);
      if (tx.reason === 'INTERACTION') cur.interactions += 1;
      if (tx.reason === 'FINAL_BOSS_DEFEAT') cur.bosses += 1;
      totals.set(tx.userId, cur);
    });

    const userIds = [...totals.keys()].slice(0, 50);
    const profileSnaps = await Promise.all(userIds.map((id) => db.collection('users').doc(id).get()));
    const humanRows = profileSnaps
      .filter((s) => s.exists && s.data()?.isPublic && !s.data()?.isSuspended)
      .map((s) => {
        const u = s.data()!;
        const st = totals.get(s.id)!;
        return {
          id: s.id,
          username: u.username,
          collegeName: u.collegeName,
          avatarUrl: u.showAvatar ? u.avatarUrl || null : null,
          bcPoints: st.points,
          bci: calculateBci(st.points, st.interactions, st.bosses),
          verifiedInteractionsCount: st.interactions,
        };
      })
      .sort((a, b) => b.bci - a.bci || b.bcPoints - a.bcPoints)
      .map((r, idx) => ({ ...r, rank: idx + 2 }));

    return { status: 200, data: { leaderboard: [unknownEntry, ...humanRows] } };
  }

  // All routes below require a verified Firebase Auth ID token
  const { uid, email } = await verifyRequestUser(req.headers.authorization);
  const db = getAdminFirestore();

  // 3. Bootstrap Catalog
  if (method === 'POST' && route === '/api/catalog/bootstrap') {
    const batch = db.batch();
    for (const ach of DEFAULT_ACHIEVEMENTS) {
      const ref = db.collection('achievements').doc(ach.id);
      batch.set(
        ref,
        {
          title: ach.title,
          description: ach.description,
          iconName: ach.iconName,
          targetCount: ach.targetCount,
          rarity: ach.rarity,
          createdAt: FieldValue.serverTimestamp(),
        },
        { merge: true }
      );
    }
    const huntRef = db.collection('mysteryHunt').doc('current');
    const huntSnap = await huntRef.get();
    if (!huntSnap.exists) {
      batch.set(huntRef, {
        seasonTitle: 'Season 1: The Campus Phantom',
        isActive: true,
        updatedAt: FieldValue.serverTimestamp(),
      });
    }
    await batch.commit();
    return { status: 200, data: { ok: true } };
  }

  // 4. Search Users
  if (method === 'GET' && route === '/api/users/search') {
    await requireActiveProfile(uid);
    const q = String(req.query.q || '').trim().toLowerCase();
    if (!q) return { status: 200, data: { users: [] } };

    const [blocksByMe, blocksAgainstMe, candidatesSnap] = await Promise.all([
      db.collection('userBlocks').where('blockerId', '==', uid).get(),
      db.collection('userBlocks').where('blockedId', '==', uid).get(),
      db
        .collection('users')
        .where('isSuspended', '==', false)
        .where('usernameLower', '>=', q)
        .where('usernameLower', '<=', q + '\uf8ff')
        .limit(15)
        .get(),
    ]);

    const excluded = new Set<string>([uid]);
    blocksByMe.forEach((d) => excluded.add(d.data().blockedId));
    blocksAgainstMe.forEach((d) => excluded.add(d.data().blockerId));

    const users = candidatesSnap.docs
      .filter((d) => !excluded.has(d.id))
      .map((d) => {
        const u = d.data();
        return {
          id: d.id,
          username: u.username,
          collegeName: u.collegeName,
          avatarUrl: u.showAvatar ? u.avatarUrl || null : null,
          bci: Number(u.bci || 0),
          bcPoints: Number(u.bcPoints || 0),
          allowFinalBossSelection: Boolean(u.allowFinalBossSelection),
        };
      });

    return { status: 200, data: { users } };
  }

  // 5. Create Interaction Request
  if (method === 'POST' && route === '/api/interactions/create') {
    const { data: sender } = await requireActiveProfile(uid);
    const targetUsername = String(req.body.receiverUsername || '').trim();
    const note =
      typeof req.body.note === 'string' ? req.body.note.trim().slice(0, 200) || null : null;
    if (!targetUsername) {
      throw new ApiError(400, 'Target username is required.');
    }

    const targetSnap = await db
      .collection('users')
      .where('usernameLower', '==', targetUsername.toLowerCase())
      .limit(1)
      .get();

    if (targetSnap.empty) {
      throw new ApiError(404, 'Target student not found.');
    }

    const receiverDoc = targetSnap.docs[0];
    const receiver = receiverDoc.data();
    const receiverId = receiverDoc.id;

    if (receiver.isSuspended) {
      throw new ApiError(412, 'Target student is currently unavailable.');
    }
    if (receiverId === uid) {
      throw new ApiError(400, 'You cannot send an interaction request to yourself.');
    }

    const [blockA, blockB] = await Promise.all([
      db.collection('userBlocks').doc(`${uid}_${receiverId}`).get(),
      db.collection('userBlocks').doc(`${receiverId}_${uid}`).get(),
    ]);
    if (blockA.exists || blockB.exists) {
      throw new ApiError(403, 'Interaction blocked due to user privacy settings.');
    }

    const pairKey = makePairKey(uid, receiverId);

    const pendingSnap = await db
      .collection('interactionRequests')
      .where('pairKey', '==', pairKey)
      .where('status', '==', 'PENDING')
      .limit(1)
      .get();
    if (!pendingSnap.empty) {
      throw new ApiError(409, 'A pending request already exists between you and this student.');
    }

    const cooldownCutoff = Timestamp.fromMillis(Date.now() - PAIR_COOLDOWN_MS);
    const recentVerified = await db
      .collection('interactionRequests')
      .where('pairKey', '==', pairKey)
      .where('status', '==', 'VERIFIED')
      .where('respondedAt', '>=', cooldownCutoff)
      .limit(1)
      .get();
    if (!recentVerified.empty) {
      throw new ApiError(429, 'You already earned points with this student within the last 24 hours.');
    }

    const dayCutoff = Timestamp.fromMillis(Date.now() - 24 * 3600 * 1000);
    const dailyTxSnap = await db
      .collection('pointTransactions')
      .where('userId', '==', uid)
      .where('reason', '==', 'INTERACTION')
      .where('createdAt', '>=', dayCutoff)
      .count()
      .get();
    if ((dailyTxSnap.data().count || 0) >= DAILY_REWARD_CAP) {
      throw new ApiError(429, `Daily limit of ${DAILY_REWARD_CAP} verified rewards reached.`);
    }

    const [bossSelSnap, alreadyClaimedSnap] = await Promise.all([
      db.collection('finalBossSelections').doc(uid).get(),
      db.collection('finalBossRewardClaims').doc(`${uid}_${receiverId}`).get(),
    ]);

    if (alreadyClaimedSnap.exists) {
      throw new ApiError(
        412,
        'You already defeated this student as your Final Boss. Normal interactions with a defeated Final Boss do not award additional BC points.'
      );
    }

    const isFinalBossAttempt =
      bossSelSnap.exists &&
      bossSelSnap.data()?.bossId === receiverId &&
      bossSelSnap.data()?.status === 'NOT_DEFEATED';

    const reqRef = db.collection('interactionRequests').doc();
    await reqRef.set({
      senderId: uid,
      receiverId,
      senderUsername: sender.username,
      receiverUsername: receiver.username,
      senderAvatar: sender.showAvatar ? sender.avatarUrl || null : null,
      receiverAvatar: receiver.showAvatar ? receiver.avatarUrl || null : null,
      pairKey,
      status: 'PENDING',
      isFinalBossAttempt,
      note,
      senderPointsAwarded: 0,
      receiverPointsAwarded: 0,
      respondedAt: null,
      createdAt: FieldValue.serverTimestamp(),
    });

    await db.collection('notifications').add({
      userId: receiverId,
      type: 'INTERACTION_REQUEST',
      title: isFinalBossAttempt ? `Final Boss Challenge from ${sender.username}` : 'New Interaction Request',
      message: `${sender.username} claims that they interacted with you. Did this interaction actually happen?`,
      relatedEntityId: reqRef.id,
      isRead: false,
      createdAt: FieldValue.serverTimestamp(),
    });

    return { status: 201, data: { requestId: reqRef.id } };
  }

  // 6. Respond to Interaction Request (Atomic Firestore Transaction)
  if (method === 'POST' && route === '/api/interactions/respond') {
    await requireActiveProfile(uid);
    const requestId = String(req.body.requestId || '').trim();
    const action = req.body.action;
    if (!requestId || (action !== 'confirm' && action !== 'decline')) {
      throw new ApiError(400, 'Valid requestId and action (confirm/decline) are required.');
    }

    const reqRef = db.collection('interactionRequests').doc(requestId);
    const outcome = await db.runTransaction(async (tx) => {
      const reqSnap = await tx.get(reqRef);
      if (!reqSnap.exists) throw new ApiError(404, 'Interaction request not found.');
      const reqData = reqSnap.data()!;

      if (reqData.receiverId !== uid) {
        throw new ApiError(403, 'Only the recipient can respond to this request.');
      }
      if (reqData.status !== 'PENDING') {
        throw new ApiError(409, `Request already marked ${reqData.status}.`);
      }

      if (action === 'decline') {
        tx.update(reqRef, {
          status: 'DECLINED',
          respondedAt: FieldValue.serverTimestamp(),
        });
        tx.set(db.collection('notifications').doc(), {
          userId: reqData.senderId,
          type: 'INTERACTION_DECLINED',
          title: 'Interaction Declined',
          message: `${reqData.receiverUsername} declined your interaction request. No points were awarded.`,
          relatedEntityId: requestId,
          isRead: false,
          createdAt: FieldValue.serverTimestamp(),
        });
        return {
          status: 'DECLINED' as const,
          finalBossDefeated: false,
          senderId: reqData.senderId,
          receiverId: reqData.receiverId,
        };
      }

      const senderRef = db.collection('users').doc(reqData.senderId);
      const receiverRef = db.collection('users').doc(reqData.receiverId);
      const bossSelRef = db.collection('finalBossSelections').doc(reqData.senderId);
      const claimRef = db.collection('finalBossRewardClaims').doc(`${reqData.senderId}_${reqData.receiverId}`);
      const reverseClaimRef = db
        .collection('finalBossRewardClaims')
        .doc(`${reqData.receiverId}_${reqData.senderId}`);

      const [senderSnap, receiverSnap, bossSelSnap, claimSnap, reverseClaimSnap] = await Promise.all([
        tx.get(senderRef),
        tx.get(receiverRef),
        tx.get(bossSelRef),
        tx.get(claimRef),
        tx.get(reverseClaimRef),
      ]);

      if (!senderSnap.exists || !receiverSnap.exists) {
        throw new ApiError(404, 'Participant profile missing.');
      }
      const sender = senderSnap.data()!;
      const receiver = receiverSnap.data()!;
      if (sender.isSuspended || receiver.isSuspended) {
        throw new ApiError(403, 'One of the participants is suspended.');
      }

      const isBossDefeat =
        Boolean(reqData.isFinalBossAttempt) &&
        bossSelSnap.exists &&
        bossSelSnap.data()?.bossId === reqData.receiverId &&
        bossSelSnap.data()?.status === 'NOT_DEFEATED' &&
        !claimSnap.exists;

      const senderPoints = isBossDefeat ? FINAL_BOSS_DEFEAT_POINTS : NORMAL_INTERACTION_POINTS;
      const receiverPoints = reverseClaimSnap.exists ? 0 : NORMAL_INTERACTION_POINTS;

      const newSenderPoints = Number(sender.bcPoints || 0) + senderPoints;
      const newSenderVerified = Number(sender.verifiedInteractionsCount || 0) + 1;
      const newSenderBosses = Number(sender.finalBossDefeatsCount || 0) + (isBossDefeat ? 1 : 0);
      const newSenderBci = calculateBci(newSenderPoints, newSenderVerified, newSenderBosses);

      const newReceiverPoints = Number(receiver.bcPoints || 0) + receiverPoints;
      const newReceiverVerified = Number(receiver.verifiedInteractionsCount || 0) + 1;
      const newReceiverBosses = Number(receiver.finalBossDefeatsCount || 0);
      const newReceiverBci = calculateBci(newReceiverPoints, newReceiverVerified, newReceiverBosses);

      tx.update(reqRef, {
        status: 'VERIFIED',
        senderPointsAwarded: senderPoints,
        receiverPointsAwarded: receiverPoints,
        respondedAt: FieldValue.serverTimestamp(),
      });

      tx.update(senderRef, {
        bcPoints: newSenderPoints,
        verifiedInteractionsCount: newSenderVerified,
        finalBossDefeatsCount: newSenderBosses,
        bci: newSenderBci,
        updatedAt: FieldValue.serverTimestamp(),
      });

      tx.update(receiverRef, {
        bcPoints: newReceiverPoints,
        verifiedInteractionsCount: newReceiverVerified,
        bci: newReceiverBci,
        updatedAt: FieldValue.serverTimestamp(),
      });

      tx.set(db.collection('pointTransactions').doc(), {
        userId: reqData.senderId,
        amount: senderPoints,
        reason: isBossDefeat ? 'FINAL_BOSS_DEFEAT' : 'INTERACTION',
        referenceId: requestId,
        createdAt: FieldValue.serverTimestamp(),
      });

      if (receiverPoints > 0) {
        tx.set(db.collection('pointTransactions').doc(), {
          userId: reqData.receiverId,
          amount: receiverPoints,
          reason: 'INTERACTION',
          referenceId: requestId,
          createdAt: FieldValue.serverTimestamp(),
        });
      }

      if (isBossDefeat) {
        tx.update(bossSelRef, {
          status: 'DEFEATED',
          defeatedAt: FieldValue.serverTimestamp(),
        });
        tx.set(claimRef, {
          userId: reqData.senderId,
          bossId: reqData.receiverId,
          claimedAt: FieldValue.serverTimestamp(),
        });
        tx.set(db.collection('notifications').doc(), {
          userId: reqData.senderId,
          type: 'FINAL_BOSS_DEFEATED',
          title: 'FINAL BOSS DEFEATED! YOU ACTUALLY DID IT.',
          message: `You verified an interaction with ${receiver.username} and earned +${FINAL_BOSS_DEFEAT_POINTS} BC points.`,
          relatedEntityId: requestId,
          isRead: false,
          createdAt: FieldValue.serverTimestamp(),
        });
      } else {
        tx.set(db.collection('notifications').doc(), {
          userId: reqData.senderId,
          type: 'INTERACTION_CONFIRMED',
          title: 'Interaction Verified (+10 BC)',
          message: `${receiver.username} confirmed your interaction. +${senderPoints} BC added to your BCI.`,
          relatedEntityId: requestId,
          isRead: false,
          createdAt: FieldValue.serverTimestamp(),
        });
      }

      tx.set(db.collection('notifications').doc(), {
        userId: reqData.receiverId,
        type: 'POINTS_AWARDED',
        title: `Interaction Verified (+${receiverPoints} BC)`,
        message: `You confirmed an interaction with ${sender.username} and earned +${receiverPoints} BC points.`,
        relatedEntityId: requestId,
        isRead: false,
        createdAt: FieldValue.serverTimestamp(),
      });

      return {
        status: 'VERIFIED' as const,
        finalBossDefeated: isBossDefeat,
        senderId: reqData.senderId,
        receiverId: reqData.receiverId,
        senderStats: { points: newSenderPoints, verified: newSenderVerified, bosses: newSenderBosses, bci: newSenderBci },
        receiverStats: {
          points: newReceiverPoints,
          verified: newReceiverVerified,
          bosses: newReceiverBosses,
          bci: newReceiverBci,
        },
      };
    });

    if (outcome.status === 'DECLINED') {
      return { status: 200, data: { status: 'DECLINED', finalBossDefeated: false, newlyUnlocked: [] } };
    }

    const s = outcome.senderStats!;
    const r = outcome.receiverStats!;
    const [, receiverUnlocked] = await Promise.all([
      grantAchievements(outcome.senderId, s.verified, s.bosses, s.bci),
      grantAchievements(outcome.receiverId, r.verified, r.bosses, r.bci),
    ]);

    return {
      status: 200,
      data: {
        status: 'VERIFIED',
        finalBossDefeated: outcome.finalBossDefeated,
        newlyUnlocked: receiverUnlocked,
      },
    };
  }

  // 7. Final Boss Selection
  if (method === 'POST' && route === '/api/final-boss/select') {
    await requireActiveProfile(uid);
    const bossUsername = String(req.body.bossUsername || '').trim();
    if (!bossUsername) throw new ApiError(400, 'Final Boss username required.');

    const targetSnap = await db
      .collection('users')
      .where('usernameLower', '==', bossUsername.toLowerCase())
      .limit(1)
      .get();

    if (targetSnap.empty) throw new ApiError(404, 'Target student not found.');
    const bossDoc = targetSnap.docs[0];
    const boss = bossDoc.data();
    const bossId = bossDoc.id;

    if (boss.isSuspended) throw new ApiError(412, 'Target student is unavailable.');
    if (bossId === uid) throw new ApiError(400, 'You cannot select yourself.');
    if (!boss.allowFinalBossSelection) {
      throw new ApiError(403, `${boss.username} opted out of Final Boss targeting.`);
    }

    const selRef = db.collection('finalBossSelections').doc(uid);
    const existingSel = await selRef.get();
    if (existingSel.exists) {
      const lastChanged = existingSel.data()?.lastChangedAt?.toMillis?.() || 0;
      if (Date.now() - lastChanged < BOSS_COOLDOWN_MS) {
        const hoursLeft = Math.ceil((BOSS_COOLDOWN_MS - (Date.now() - lastChanged)) / 3600000);
        throw new ApiError(429, `Final Boss target changes have a 7-day cooldown (${hoursLeft}h remaining).`);
      }
    }

    const claimSnap = await db.collection('finalBossRewardClaims').doc(`${uid}_${bossId}`).get();
    if (claimSnap.exists) {
      throw new ApiError(409, `You already defeated ${boss.username} as a Final Boss.`);
    }

    await selRef.set({
      userId: uid,
      bossId,
      bossUsername: boss.username,
      bossCollege: boss.collegeName,
      bossAvatar: boss.showAvatar ? boss.avatarUrl || null : null,
      bossBci: Number(boss.bci || 0),
      status: 'NOT_DEFEATED',
      defeatedAt: null,
      lastChangedAt: FieldValue.serverTimestamp(),
      createdAt: existingSel.exists ? existingSel.data()?.createdAt : FieldValue.serverTimestamp(),
    });

    return { status: 200, data: { ok: true, bossUsername: boss.username } };
  }

  // 8. Final Boss Opt-Out
  if (method === 'POST' && route === '/api/final-boss/opt-out') {
    const { ref, data } = await requireActiveProfile(uid);
    const nextAllow = Boolean(req.body.allow);

    await ref.update({
      allowFinalBossSelection: nextAllow,
      updatedAt: FieldValue.serverTimestamp(),
    });

    if (!nextAllow) {
      const targetingSnap = await db
        .collection('finalBossSelections')
        .where('bossId', '==', uid)
        .where('status', '==', 'NOT_DEFEATED')
        .get();

      const batch = db.batch();
      targetingSnap.docs.forEach((d) => {
        batch.delete(d.ref);
        batch.set(db.collection('notifications').doc(), {
          userId: d.data().userId,
          type: 'MYSTERY_ANNOUNCEMENT',
          title: 'Final Boss Opted Out',
          message: `${data.username} opted out of Final Boss targeting. You can choose a new Final Boss.`,
          relatedEntityId: null,
          isRead: false,
          createdAt: FieldValue.serverTimestamp(),
        });
      });
      await batch.commit();
    }

    return { status: 200, data: { ok: true, allowFinalBossSelection: nextAllow } };
  }

  // 9. Block User
  if (method === 'POST' && route === '/api/users/block') {
    await requireActiveProfile(uid);
    const username = String(req.body.username || '').trim();
    const targetSnap = await db
      .collection('users')
      .where('usernameLower', '==', username.toLowerCase())
      .limit(1)
      .get();
    if (targetSnap.empty || targetSnap.docs[0].id === uid) {
      throw new ApiError(404, 'Valid target user not found.');
    }
    const targetDoc = targetSnap.docs[0];
    const target = targetDoc.data();

    await db.collection('userBlocks').doc(`${uid}_${targetDoc.id}`).set({
      blockerId: uid,
      blockedId: targetDoc.id,
      blockedUsername: target.username,
      blockedCollege: target.collegeName,
      createdAt: FieldValue.serverTimestamp(),
    });

    const pairKey = makePairKey(uid, targetDoc.id);
    const pendingSnap = await db
      .collection('interactionRequests')
      .where('pairKey', '==', pairKey)
      .where('status', '==', 'PENDING')
      .get();
    const batch = db.batch();
    pendingSnap.docs.forEach((d) => {
      batch.update(d.ref, { status: 'CANCELLED', respondedAt: FieldValue.serverTimestamp() });
    });
    await batch.commit();

    return { status: 200, data: { ok: true } };
  }

  // 10. Unblock User
  if (method === 'POST' && route === '/api/users/unblock') {
    const targetId = String(req.body.targetId || '').trim();
    if (!targetId) throw new ApiError(400, 'targetId required.');
    await db.collection('userBlocks').doc(`${uid}_${targetId}`).delete();
    return { status: 200, data: { ok: true } };
  }

  // 11. Report User
  if (method === 'POST' && route === '/api/users/report') {
    await requireActiveProfile(uid);
    const reportedUsername = String(req.body.reportedUsername || '').trim();
    const reason = String(req.body.reason || '').trim().slice(0, 500);
    const interactionRequestId = req.body.interactionRequestId
      ? String(req.body.interactionRequestId)
      : null;
    if (reason.length < 4) throw new ApiError(400, 'Reason must be at least 4 characters.');

    const targetSnap = await db
      .collection('users')
      .where('usernameLower', '==', reportedUsername.toLowerCase())
      .limit(1)
      .get();
    if (targetSnap.empty || targetSnap.docs[0].id === uid) {
      throw new ApiError(404, 'Reported user not found.');
    }

    await db.collection('userReports').add({
      reporterId: uid,
      reportedUserId: targetSnap.docs[0].id,
      reportedUsername: targetSnap.docs[0].data().username,
      interactionRequestId,
      reason,
      status: 'OPEN',
      reviewedBy: null,
      createdAt: FieldValue.serverTimestamp(),
    });

    return { status: 201, data: { ok: true } };
  }

  // 12. Mystery Hunt Caller Status
  if (method === 'GET' && route === '/api/mystery/status') {
    const secretSnap = await db.collection('mysteryHuntSecret').doc('current').get();
    const isCallerUnknown = secretSnap.exists && secretSnap.data()?.unknownUserId === uid;
    if (!isCallerUnknown) {
      return { status: 200, data: { isCallerUnknown: false, pendingEncounters: [] } };
    }

    const pendingSnap = await db
      .collection('mysteryQrTokens')
      .where('unknownUserId', '==', uid)
      .where('status', '==', 'PENDING_CONFIRM')
      .orderBy('createdAt', 'desc')
      .limit(20)
      .get();

    const pendingEncounters = pendingSnap.docs.map((d) => ({
      tokenId: d.id,
      hunterId: d.data().hunterUserId,
      hunterUsername: d.data().hunterUsername || 'Student',
      hunterCollege: d.data().hunterCollege || '',
      createdAt: d.data().createdAt?.toDate?.()?.toISOString?.() || new Date().toISOString(),
    }));

    return { status: 200, data: { isCallerUnknown: true, pendingEncounters } };
  }

  // 13. Generate Mystery QR
  if (method === 'POST' && route === '/api/mystery/generate-qr') {
    await requireActiveProfile(uid);
    const secretSnap = await db.collection('mysteryHuntSecret').doc('current').get();
    if (!secretSnap.exists || secretSnap.data()?.unknownUserId !== uid) {
      throw new ApiError(403, 'Only the designated THE UNKNOWN volunteer can generate QR codes.');
    }

    const rawToken = `BCH-${crypto.randomBytes(20).toString('hex')}`;
    const tokenHash = hashToken(rawToken);
    const expiresAtDate = new Date(Date.now() + QR_TTL_MS);

    const activeSnap = await db
      .collection('mysteryQrTokens')
      .where('unknownUserId', '==', uid)
      .where('status', '==', 'ACTIVE')
      .get();
    const batch = db.batch();
    activeSnap.docs.forEach((d) => batch.update(d.ref, { status: 'EXPIRED' }));

    const newRef = db.collection('mysteryQrTokens').doc();
    batch.set(newRef, {
      tokenHash,
      unknownUserId: uid,
      hunterUserId: null,
      hunterUsername: null,
      hunterCollege: null,
      status: 'ACTIVE',
      expiresAt: Timestamp.fromDate(expiresAtDate),
      confirmedAt: null,
      createdAt: FieldValue.serverTimestamp(),
    });
    await batch.commit();

    return { status: 201, data: { token: rawToken, expiresAt: expiresAtDate.toISOString() } };
  }

  // 14. Scan Mystery QR
  if (method === 'POST' && route === '/api/mystery/scan-qr') {
    const { data: hunter } = await requireActiveProfile(uid);
    const rawToken = String(req.body.token || '').trim();
    if (!rawToken) throw new ApiError(400, 'QR token is required.');
    const tokenHash = hashToken(rawToken);

    const tokenSnap = await db
      .collection('mysteryQrTokens')
      .where('tokenHash', '==', tokenHash)
      .limit(1)
      .get();

    if (tokenSnap.empty) throw new ApiError(404, 'Invalid Mystery QR token.');
    const tokenDoc = tokenSnap.docs[0];
    const tokenData = tokenDoc.data();

    if (tokenData.unknownUserId === uid) {
      throw new ApiError(400, 'You cannot scan your own Mystery QR code.');
    }
    if (tokenData.status !== 'ACTIVE') {
      throw new ApiError(409, 'This Mystery QR token has already been used or expired.');
    }
    if (tokenData.expiresAt.toMillis() < Date.now()) {
      await tokenDoc.ref.update({ status: 'EXPIRED' });
      throw new ApiError(410, 'This Mystery QR token has expired.');
    }

    await tokenDoc.ref.update({
      status: 'PENDING_CONFIRM',
      hunterUserId: uid,
      hunterUsername: hunter.username,
      hunterCollege: hunter.collegeName,
    });

    await db.collection('notifications').add({
      userId: tokenData.unknownUserId,
      type: 'MYSTERY_ENCOUNTER_REQUEST',
      title: 'Mystery Hunt Encounter Request',
      message: `${hunter.username} scanned your Mystery QR! Confirm in Mystery Hunt to award LEGEND HUNTER.`,
      relatedEntityId: tokenDoc.id,
      isRead: false,
      createdAt: FieldValue.serverTimestamp(),
    });

    return {
      status: 200,
      data: { message: 'QR validated! Waiting for THE UNKNOWN to confirm your in-person encounter.' },
    };
  }

  // 15. Confirm Mystery Encounter (Atomic Firestore Transaction)
  if (method === 'POST' && route === '/api/mystery/confirm-encounter') {
    await requireActiveProfile(uid);
    const tokenId = String(req.body.tokenId || '').trim();
    if (!tokenId) throw new ApiError(400, 'tokenId is required.');
    const tokenRef = db.collection('mysteryQrTokens').doc(tokenId);

    const hunterStats = await db.runTransaction(async (tx) => {
      const tokenSnap = await tx.get(tokenRef);
      if (!tokenSnap.exists) throw new ApiError(404, 'Encounter token not found.');
      const tokenData = tokenSnap.data()!;
      if (tokenData.unknownUserId !== uid || tokenData.status !== 'PENDING_CONFIRM' || !tokenData.hunterUserId) {
        throw new ApiError(412, 'Encounter is not pending confirmation.');
      }

      const hunterRef = db.collection('users').doc(tokenData.hunterUserId);
      const hunterSnap = await tx.get(hunterRef);
      if (!hunterSnap.exists) throw new ApiError(404, 'Hunter profile not found.');
      const hunter = hunterSnap.data()!;

      const newPoints = Number(hunter.bcPoints || 0) + MYSTERY_HUNT_POINTS;
      const newVerified = Number(hunter.verifiedInteractionsCount || 0) + 1;
      const bosses = Number(hunter.finalBossDefeatsCount || 0);
      const newBci = calculateBci(newPoints, newVerified, bosses);

      tx.update(tokenRef, {
        status: 'CONFIRMED',
        confirmedAt: FieldValue.serverTimestamp(),
      });
      tx.update(hunterRef, {
        bcPoints: newPoints,
        verifiedInteractionsCount: newVerified,
        bci: newBci,
        updatedAt: FieldValue.serverTimestamp(),
      });
      tx.set(db.collection('pointTransactions').doc(), {
        userId: hunterRef.id,
        amount: MYSTERY_HUNT_POINTS,
        reason: 'MYSTERY_HUNT',
        referenceId: tokenId,
        createdAt: FieldValue.serverTimestamp(),
      });
      tx.set(db.collection('notifications').doc(), {
        userId: hunterRef.id,
        type: 'POINTS_AWARDED',
        title: 'THE LEGEND FOUND!',
        message: `THE UNKNOWN confirmed your encounter! You earned +${MYSTERY_HUNT_POINTS} BC and LEGEND HUNTER.`,
        relatedEntityId: tokenId,
        isRead: false,
        createdAt: FieldValue.serverTimestamp(),
      });

      return { id: hunterRef.id, verified: newVerified, bosses, bci: newBci };
    });

    await grantAchievements(
      hunterStats.id,
      hunterStats.verified,
      hunterStats.bosses,
      hunterStats.bci,
      ['LEGEND_HUNTER']
    );

    return { status: 200, data: { confirmed: true } };
  }

  // 16. Admin Endpoints
  if (route.startsWith('/api/admin/')) {
    await requireAdmin(uid, email);

    if (method === 'GET' && route === '/api/admin/overview') {
      const [usersSnap, reportsSnap, cluesSnap, secretSnap] = await Promise.all([
        db.collection('users').orderBy('createdAt', 'desc').limit(150).get(),
        db.collection('userReports').orderBy('createdAt', 'desc').limit(100).get(),
        db.collection('mysteryClues').orderBy('clueNumber', 'asc').get(),
        db.collection('mysteryHuntSecret').doc('current').get(),
      ]);

      return {
        status: 200,
        data: {
          users: usersSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
          reports: reportsSnap.docs.map((d) => ({
            id: d.id,
            ...d.data(),
            createdAt: d.data().createdAt?.toDate?.()?.toISOString?.() || '',
          })),
          clues: cluesSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
          unknownUserId: secretSnap.exists ? secretSnap.data()?.unknownUserId || null : null,
        },
      };
    }

    if (method === 'POST' && route === '/api/admin/suspend') {
      const targetId = String(req.body.targetId || '').trim();
      const suspend = Boolean(req.body.suspend);
      const reason = req.body.reason ? String(req.body.reason).trim().slice(0, 200) : null;
      if (!targetId || targetId === uid) throw new ApiError(400, 'Invalid target account.');

      await db.collection('users').doc(targetId).update({
        isSuspended: suspend,
        suspensionReason: suspend ? reason || 'Policy violation' : null,
        updatedAt: FieldValue.serverTimestamp(),
      });
      return { status: 200, data: { ok: true } };
    }

    if (method === 'POST' && route === '/api/admin/resolve-report') {
      const reportId = String(req.body.reportId || '').trim();
      const status = req.body.status === 'DISMISSED' ? 'DISMISSED' : 'REVIEWED';
      if (!reportId) throw new ApiError(400, 'reportId required.');
      await db.collection('userReports').doc(reportId).update({
        status,
        reviewedBy: uid,
      });
      return { status: 200, data: { ok: true } };
    }

    if (method === 'POST' && route === '/api/admin/designate-unknown') {
      const username = String(req.body.username || '').trim();
      const targetSnap = await db
        .collection('users')
        .where('usernameLower', '==', username.toLowerCase())
        .where('isSuspended', '==', false)
        .limit(1)
        .get();
      if (targetSnap.empty) throw new ApiError(404, 'Active registered user not found.');
      const target = targetSnap.docs[0];

      await db.collection('mysteryHuntSecret').doc('current').set({
        unknownUserId: target.id,
        updatedBy: uid,
        updatedAt: FieldValue.serverTimestamp(),
      });

      await db.collection('notifications').add({
        userId: target.id,
        type: 'MYSTERY_ANNOUNCEMENT',
        title: 'You Have Been Designated: THE UNKNOWN',
        message: 'Your identity stays secret. Open Mystery Hunt to generate your live QR encounter code.',
        relatedEntityId: null,
        isRead: false,
        createdAt: FieldValue.serverTimestamp(),
      });

      return { status: 200, data: { designatedUsername: target.data().username } };
    }

    if (method === 'POST' && route === '/api/admin/publish-clue') {
      const clueNumber = Number(req.body.clueNumber || 1);
      const title = String(req.body.title || '').trim().slice(0, 120);
      const content = String(req.body.content || '').trim().slice(0, 500);
      if (title.length < 2 || content.length < 4) {
        throw new ApiError(400, 'Clue title and content required.');
      }

      await db.collection('mysteryClues').add({
        huntId: 'current',
        clueNumber: Number.isFinite(clueNumber) ? clueNumber : 1,
        title,
        content,
        publishedBy: uid,
        createdAt: FieldValue.serverTimestamp(),
      });
      return { status: 201, data: { ok: true } };
    }

    if (method === 'POST' && route === '/api/admin/publish-announcement') {
      const title = String(req.body.title || '').trim().slice(0, 120);
      const body = String(req.body.body || '').trim().slice(0, 500);
      if (title.length < 2 || body.length < 4) {
        throw new ApiError(400, 'Announcement title and body required.');
      }

      const annRef = await db.collection('announcements').add({
        title,
        body,
        createdBy: uid,
        createdAt: FieldValue.serverTimestamp(),
      });

      const activeUsers = await db.collection('users').where('isSuspended', '==', false).limit(400).get();
      const batch = db.batch();
      activeUsers.docs.forEach((u) => {
        batch.set(db.collection('notifications').doc(), {
          userId: u.id,
          type: 'MYSTERY_ANNOUNCEMENT',
          title,
          message: body,
          relatedEntityId: annRef.id,
          isRead: false,
          createdAt: FieldValue.serverTimestamp(),
        });
      });
      await batch.commit();
      return { status: 201, data: { ok: true } };
    }

    if (method === 'POST' && route === '/api/admin/upsert-achievement') {
      const id = String(req.body.id || '').trim().toUpperCase().replace(/[^A-Z0-9_]/g, '_');
      const title = String(req.body.title || '').trim().slice(0, 80);
      const description = String(req.body.description || '').trim().slice(0, 240);
      const rarity = ['COMMON', 'RARE', 'EPIC', 'LEGENDARY'].includes(req.body.rarity)
        ? req.body.rarity
        : 'RARE';
      if (!id || title.length < 2 || description.length < 4) {
        throw new ApiError(400, 'Valid ID, title, and description required.');
      }
      await db.collection('achievements').doc(id).set({
        title,
        description,
        iconName: 'Award',
        targetCount: 1,
        rarity,
        createdAt: FieldValue.serverTimestamp(),
      });
      return { status: 200, data: { ok: true } };
    }
  }

  throw new ApiError(404, `API route not found: ${method} ${route}`);
}
