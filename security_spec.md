# VektorAI Studio — Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Owner Identity Integrity**: Every created `UserPublicProfile`, `UserPrivateInfo`, `CloudProject`, `CloudVersionSnapshot`, and `SharedCloudAsset` must bind `ownerId` (or `uid`) strictly to `request.auth.uid` and require `request.auth.token.email_verified == true`.
2. **PII Isolation**: User email addresses reside exclusively in `/users/{userId}/private/{docId}` and may only be read or written by `userId == request.auth.uid`.
3. **Master Gate Relational Integrity**: Subcollections under `/cloudProjects/{projectId}` (`versions`, `members`) verify the parent `/cloudProjects/{projectId}` exists and check `ownerId == request.auth.uid` (or valid collaborator membership).
4. **Temporal & Immutable Field Integrity**: `createdAt` must equal `request.time` on creation and never change on update. `ownerId` and `projectId` are immutable after creation.
5. **Bounded Types & Strict Keys**: Every string field enforces `.size()` limits, document IDs match `^[a-zA-Z0-9_-]+$` (`<= 128` chars), arrays (`tags`) are bounded (`<= 8`), and unexpected shadow keys are rejected by `hasOnly(...)`.

## 2. "Dirty Dozen" Adversarial Payloads
1. **Shadow Field Injection on CloudProject Create**: Payload includes `"isAdmin": true` alongside required fields -> `PERMISSION_DENIED`.
2. **Identity Spoofing on CloudProject Create**: Authenticated as `userA`, sets `"ownerId": "userB"` -> `PERMISSION_DENIED`.
3. **Unverified Email Write**: Token has `email_verified: false` when creating `sharedAssets` -> `PERMISSION_DENIED`.
4. **Client Timestamp Forgery**: Sets `createdAt` to past ISO date instead of `request.time` -> `PERMISSION_DENIED`.
5. **PII Cross-User Read**: `userB` requests `get` on `/users/userA/private/info` -> `PERMISSION_DENIED`.
6. **ID Poisoning**: Document ID contains 200 characters or `/` or `.` -> `PERMISSION_DENIED`.
7. **Unbounded Tag Array Exhaustion**: `sharedAssets.tags` has 15 items or non-string index 0 -> `PERMISSION_DENIED`.
8. **Download Count Tampering**: Non-owner sets `downloads` to `999999` or decrements it -> `PERMISSION_DENIED`.
9. **Immutable Owner Tampering on Update**: Update payload changes `ownerId` -> `PERMISSION_DENIED`.
10. **Orphan Version Snapshot**: Creating `/cloudProjects/missing_id/versions/v1` where parent project does not exist -> `PERMISSION_DENIED`.
11. **Private CloudProject Scraping**: `userB` queries `list` on `/cloudProjects` without `ownerId == userB` filter (or attempts `get` on private project of `userA`) -> `PERMISSION_DENIED`.
12. **Member Self-Promotion**: Non-owner tries to add themselves as `editor` under `/cloudProjects/{projectId}/members/{uid}` -> `PERMISSION_DENIED`.
