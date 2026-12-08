# Security Specification & Threat Model — FAMILY TREE Knowledge Base

## 1. Data Invariants
1. **Workspace Isolation**: Every `FamilyMember` and `RelationshipFact` belongs strictly to `/users/{userId}/...`, where `userId == request.auth.uid` and `data.ownerId == request.auth.uid`.
2. **Verified Identity Gate**: All writes require `request.auth != null && request.auth.token.email_verified == true`.
3. **Referential & Logical Integrity**:
   - A `RelationshipFact` can only store `type` in `['father_of', 'mother_of']`.
   - `subjectId != objectId` (no self-parenting).
   - Both `subjectId` and `objectId` must already exist in `/users/{userId}/members/`.
4. **Immutable Ownership & Timestamps**: `ownerId`, `id`, and `createdAt` cannot change after creation; `createdAt` and `updatedAt` must equal `request.time`.
5. **Strict Key & Size Boundaries**: All string fields have bounded `.size()` limits; shadow fields are rejected via `keys().hasOnly(...)` and `affectedKeys().hasOnly(...)`.

## 2. Adversarial "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Cross-user read**: Authenticated User B attempts `get` or `list` on `/users/userA/members`.
2. **Identity spoofing on create**: User A creates member under `/users/userA/members/m1` with `ownerId: "userB"`.
3. **Unverified email write**: Token with `email_verified: false` attempts to create a member.
4. **Shadow field injection**: User A creates member with extra ghost field `isAdmin: true`.
5. **ID poisoning**: User A creates member with 500-char ID or invalid characters `../admin`.
6. **Stored inferred relationship attempt**: User A creates fact with `type: "sibling_of"` or `type: "grandparent_of"`.
7. **Self-relationship fact**: User A creates fact with `subjectId == objectId`.
8. **Orphaned fact creation**: User A creates fact referencing non-existent `subjectId: "ghost_id"`.
9. **Client-forged timestamp**: User A creates member with backdated `createdAt` not equal to `request.time`.
10. **Immutable field tampering on update**: User A updates member changing `ownerId` or `createdAt`.
11. **Oversized bio / Resource exhaustion**: User A creates member with 5,000-character `bio`.
12. **PII blanket list on `/users`**: Any user attempts `list` on `/users` collection to scrape emails.
