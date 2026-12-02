# Firestore Security Specification (`security_spec.md`)

## 1. Data Invariants
1. **Default-Deny Catch-All**: Every path not explicitly matched under `/users/{userId}`, `/users/{userId}/private/{docId}`, or `/users/{userId}/kundlis/{kundliId}` is denied (`allow read, write: if false;`).
2. **Verified Identity & Ownership**: All writes require `request.auth != null` and `request.auth.token.email_verified == true`. A user may only read or write documents under their own `/users/{userId}` tree (`request.auth.uid == userId`), or if they are a verified admin (`isAdmin()`).
3. **Master Gate Relational Invariant**: Sub-resources in `/users/{userId}/private/{docId}` and `/users/{userId}/kundlis/{kundliId}` can only be created or updated if the parent `/users/{userId}` document exists and its `uid` matches `request.auth.uid`.
4. **PII Split-Collection Isolation**: PII (`email`, `phone`, `whatsapp`, `address`) is stored exclusively in `/users/{userId}/private/{docId}` and never exposed in `/users/{userId}`. Reads on `/users/{userId}` and `/users/{userId}/private/{docId}` are strictly restricted to the owner (`request.auth.uid == userId`) or `isAdmin()`.
5. **Anti-Update-Gap & Strict Schema Blueprint**: Both `create` and `update` invoke `isValidUserProfilePublic`, `isValidUserPrivateInfo`, or `isValidCloudKundliRecord`, enforcing exact key allowlists (`hasAll` + `hasOnly`), string length bounds, numeric coordinate bounds, and server timestamps (`request.time`).
6. **Immortal Fields**: `uid`, `ownerUid`, `id`, and `createdAt` cannot be mutated during `update`.
7. **Query Enforcer on List**: `allow list` on `/users/{userId}/kundlis/{kundliId}` enforces `request.auth.uid == userId && resource.data.ownerUid == request.auth.uid` without any `get()` or `exists()` calls inside `list`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Write**: `auth = null` attempting `create` on `/users/user_1`.
2. **Unverified Email Spoof**: `auth = { uid: 'user_1', token: { email: 'Gcbahuguna007@gmail.com', email_verified: false } }` attempting write.
3. **Cross-User Identity Spoofing**: `auth.uid = 'attacker_1'` creating `/users/victim_1/kundlis/k1` with `ownerUid: 'victim_1'`.
4. **Shadow/Ghost Field Injection**: Creating `/users/user_1` with extra field `isAdmin: true` or `role: 'superadmin'`.
5. **Orphaned Subcollection Write**: Creating `/users/user_1/kundlis/k1` when parent `/users/user_1` does not exist.
6. **PII Blanket Read Attack**: Authenticated `user_2` attempting `get` on `/users/user_1/private/contact`.
7. **Value Poisoning on Update**: Updating `latitude` on `/users/user_1/kundlis/k1` to `"not-a-number"` or `9999` (outside `-90..90`).
8. **Immortal Field Mutation**: Updating `createdAt` or `ownerUid` on an existing `/users/user_1/kundlis/k1` document.
9. **Client Timestamp Forgery**: Creating `/users/user_1/kundlis/k1` with a past/future `createdAt` instead of `request.time`.
10. **ID Poisoning Attack**: Creating a Kundli document with a 500-character or special-character document ID (`invalid/id$`).
11. **Oversized String Denial-of-Wallet**: Sending a 50,000-character `notes` or `personName` payload.
12. **Unauthorized Cross-User List Scrape**: `user_2` executing a collection list query on `/users/user_1/kundlis`.
