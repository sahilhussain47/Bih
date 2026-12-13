# BisCasHer Firestore Security Specification

## 1. Data Invariants
1. No user can write or increment their own `bcPoints`, `bci`, `verifiedInteractionsCount`, `finalBossDefeatsCount`, `isAdmin`, or `isSuspended`.
2. PII (`email`) is strictly isolated in `/users/{userId}/private/info`, readable only by the owner (`request.auth.uid == userId`) or an administrator.
3. Interaction requests, point transactions, achievement unlocks, Final Boss selections/claims, Mystery Hunt secret designation, and Mystery QR tokens cannot be forged or directly mutated from client SDKs—they are executed exclusively inside Cloud Functions transactions.
4. Notifications are readable only by their owner (`userId == request.auth.uid`) and the owner may update only `isRead`.
5. Public profile creation requires `request.auth.token.email_verified == true`, zeroed starting scores (`bcPoints == 0`, `bci == 0`), `isAdmin == false`, `isSuspended == false`, and server timestamps (`request.time`).
6. All `allow list` queries evaluate `resource.data` against ownership/visibility invariants rather than delegating filtering to the client.

## 2. The "Dirty Dozen" Attack Payloads (Expected: PERMISSION_DENIED)
1. **Self-Point Escalation**: `update /users/{uid}` with `{ bcPoints: 9999, bci: 9999 }`.
2. **Self-Admin Privilege Escalation**: `create /users/{uid}` or `update /users/{uid}` with `{ isAdmin: true }`.
3. **Ghost Field Shadow Update**: `update /users/{uid}` with `{ collegeName: "MIT", shadowField: true }`.
4. **Unverified Email Write**: `create /users/{uid}` when `request.auth.token.email_verified == false`.
5. **Client Timestamp Spoofing**: `create /users/{uid}` with `createdAt` set to a past date instead of `request.time`.
6. **PII Snooping**: `get /users/{otherUid}/private/info` by non-owner non-admin.
7. **Forged Point Ledger Entry**: `create /pointTransactions/tx1` from client SDK.
8. **Self-Verified Interaction**: `update /interactionRequests/{id}` with `{ status: "VERIFIED" }` by sender or receiver from client SDK.
9. **Identity Spoofing on User Create**: `create /users/{otherUid}` while authenticated as `uid`.
10. **Blanket User Scrape**: `list /users` without `isPublic == true && isSuspended == false` constraint.
11. **THE UNKNOWN Identity Leak**: `get /mysteryHuntSecret/current` by non-admin player.
12. **Notification Tampering**: `update /notifications/{id}` changing `message` or `userId` instead of only `isRead`.
