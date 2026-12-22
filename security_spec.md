# Security Spec — Zombie Cave V3

## 1. Data Invariants
1. **Strict Ownership on Private Saves (`players/{userId}`)**:
   - Only `request.auth.uid == userId` can read (`get`), `create`, or `update` their own save document.
   - `list` and `delete` are denied on `players` so no user can scrape emails or wipe records.
2. **PII Isolation (`leaderboard/{userId}`)**:
   - The `leaderboard` collection never stores `email` or any private identifier besides `userId` (UID) and public `name`.
   - Signed-in players may `get` or `list` leaderboard documents where `resource.data.userId is string && resource.data.kills >= 0`.
   - Only `request.auth.uid == userId` may `create` or `update` their own leaderboard entry.
3. **Auth Provider Policy**:
   - Supports Google Sign-In, Email/Password registration/login, and Anonymous Guest play as requested by the user. Therefore writes require `request.auth != null` without blocking unverified/anonymous sessions.
4. **Immutable & Server-Time Fields**:
   - `userId` and `createdAt` cannot be modified after creation.
   - `createdAt`, `updatedAt`, and `lastLogin` must equal `request.time`.
5. **Strict Key & Type Bounds**:
   - `name` 1–40 chars, `email` 0–120 chars, `weapons` array size 1–4 with valid weapon names and string check at index 0.
   - Numeric bounds prevent absurd poisoning (e.g., `hp` 0–100, `level` 1–3, `coins` 0–1000000).

## 2. Dirty Dozen Malicious Payloads
1. **Cross-user save read**: User B attempts `get /players/userA` -> PERMISSION_DENIED.
2. **Cross-user save overwrite**: User B attempts `update /players/userA` -> PERMISSION_DENIED.
3. **Players collection scrape**: User B attempts `list /players` -> PERMISSION_DENIED.
4. **Shadow field injection on save**: User A creates `/players/userA` with `{ isAdmin: true }` -> PERMISSION_DENIED.
5. **Identity spoofing**: User A creates `/players/userA` with `{ userId: "victim" }` -> PERMISSION_DENIED.
6. **Client-forged timestamp**: User A creates `/players/userA` with `{ createdAt: 9999999999 }` -> PERMISSION_DENIED.
7. **PII leak on leaderboard**: User A creates `/leaderboard/userA` with `{ email: "a@b.com" }` -> PERMISSION_DENIED.
8. **Cross-user leaderboard hijack**: User B attempts `update /leaderboard/userA` -> PERMISSION_DENIED.
9. **Weapon enum poisoning**: User A updates `/players/userA` with `{ weapon: "RocketLauncher9000" }` -> PERMISSION_DENIED.
10. **Oversized ID poisoning**: User A attempts `get /players/${'x'.repeat(200)}` -> PERMISSION_DENIED.
11. **Oversized weapons array**: User A updates `/players/userA` with `weapons: ['Pistol', 'Shotgun', 'Sniper', 'AK-47', 'Extra']` -> PERMISSION_DENIED.
12. **Value poisoning on numeric fields**: User A updates `/players/userA` with `{ coins: 99999999999 }` -> PERMISSION_DENIED.
