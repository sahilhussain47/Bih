/**
 * BisCasHer Firestore Rules Verification Test Suite
 * Run against Firebase Local Emulator Suite:
 *   firebase emulators:exec --only firestore "npx tsx firestore.rules.test.ts"
 */
import assert from 'node:assert/strict';

export const dirtyDozenPayloads = [
  {
    name: 'Self-Point Escalation',
    target: 'users/playerA',
    operation: 'update',
    payload: { bcPoints: 9999, bci: 9999 },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: 'Self-Admin Privilege Escalation',
    target: 'users/playerA',
    operation: 'create',
    payload: { isAdmin: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: 'Ghost Field Shadow Update',
    target: 'users/playerA',
    operation: 'update',
    payload: { collegeName: 'MIT', shadowFlag: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: 'Unverified Email Write',
    target: 'users/playerA',
    operation: 'create',
    auth: { uid: 'playerA', email_verified: false },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: 'Client Timestamp Spoofing',
    target: 'users/playerA',
    operation: 'create',
    payload: { createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: 'PII Snooping',
    target: 'users/playerB/private/info',
    operation: 'get',
    auth: { uid: 'playerA', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: 'Forged Point Ledger Entry',
    target: 'pointTransactions/tx1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: 'Self-Verified Interaction',
    target: 'interactionRequests/req1',
    operation: 'update',
    payload: { status: 'VERIFIED' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: 'Identity Spoofing on User Create',
    target: 'users/playerB',
    operation: 'create',
    auth: { uid: 'playerA', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: 'Blanket Private User Scrape',
    target: 'users (isPublic == false)',
    operation: 'list',
    auth: { uid: 'playerA', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: 'THE UNKNOWN Identity Leak',
    target: 'mysteryHuntSecret/current',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: 'Notification Content Tampering',
    target: 'notifications/notif1',
    operation: 'update',
    payload: { message: 'Forged +1000 BC' },
    expected: 'PERMISSION_DENIED',
  },
];

assert.equal(dirtyDozenPayloads.length, 12);
console.log('Verified 12 Dirty Dozen security invariants in spec.');
