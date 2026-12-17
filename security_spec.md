# IHAB AI Firestore Security Specification

## 1. Data Invariants
1. **Strict Ownership & Verified Email**: All reads and writes require an authenticated user (`request.auth != null`), and all writes require `request.auth.token.email_verified == true`. A user may only access documents under `/users/{userId}` where `userId == request.auth.uid`.
2. **PII Isolation**: User email and display name stored in `/users/{userId}` are readable and writable exclusively by the owning user (`request.auth.uid == userId`).
3. **Master Gate Relational Sync**: Messages under `/users/{userId}/conversations/{conversationId}/messages/{messageId}` require the parent `/users/{userId}/conversations/{conversationId}` document to exist (`exists(...)`) and belong to `request.auth.uid`.
4. **Path & Identity Integrity**: Every created or updated document enforces `isValidId(docId)` (`^[a-zA-Z0-9_\-]+$`, `<= 128` chars), immutable `uid`/`userId`/`createdAt`, and server-enforced timestamps (`request.time`).
5. **Bounded Arrays & Strings**: Every string field enforces `.size()` limits matching `firebase-blueprint.json`, and arrays (`attachmentNames`, `sourceUrls`) are capped (`<= 5`, `<= 15`) with first-element type validation.
6. **Terminal State Locking**: Once an `AgentTask` reaches `'executed'` or `'dismissed'`, its `status` and `resultSummary` cannot be overwritten again.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Identity Spoofing on User Profile**: Authenticated as `userA`, attempt to create `/users/userB` or set `uid: "userB"` inside `/users/userA`. Expected: `PERMISSION_DENIED`.
2. **Unverified Email Write**: Authenticated user with `email_verified: false` attempts to create a conversation. Expected: `PERMISSION_DENIED`.
3. **Shadow / Ghost Field Injection**: User attempts to create a `Memory` with an unexpected `isAdmin: true` or `role: "superadmin"` field. Expected: `PERMISSION_DENIED`.
4. **ID Poisoning**: User attempts to create a conversation with a 500-character or slash-containing `conversationId`. Expected: `PERMISSION_DENIED`.
5. **Orphaned Message Creation**: User attempts to write a message under a non-existent `conversationId`. Expected: `PERMISSION_DENIED`.
6. **Cross-Tenant Message Injection**: `userA` attempts to write a message into `userB`'s conversation or set `userId: "userB"`. Expected: `PERMISSION_DENIED`.
7. **Timestamp Forgery**: Client passes a backdated `createdAt` or `updatedAt` instead of `request.time`. Expected: `PERMISSION_DENIED`.
8. **Immutable Field Tampering**: User updates a `Conversation` attempting to mutate `userId` or `createdAt`. Expected: `PERMISSION_DENIED`.
9. **Value Poisoning on Update**: User updates `UserProfile` `preferredModel` to an invalid string `"arbitrary-model"` or 50KB string. Expected: `PERMISSION_DENIED`.
10. **Unbounded Array Attack**: User writes a `Message` with 20 `attachmentNames` or non-string array element `[123]`. Expected: `PERMISSION_DENIED`.
11. **Terminal State Bypass on AgentTask**: User attempts to update an `AgentTask` whose `status` is already `'executed'` back to `'pending'`. Expected: `PERMISSION_DENIED`.
12. **Blanket Collection Scraping**: `userA` attempts to list `/users` or `/users/userB/memories`. Expected: `PERMISSION_DENIED`.
