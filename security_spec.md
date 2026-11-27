# Imperial Route — Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. **Identity Integrity**: Every user document `/users/{userId}` can only be read or created by the authenticated owner (`request.auth.uid == userId`) or an administrator. Users can never self-assign `role == 'admin'` or `agentStatus == 'approved'`.
2. **B2B Pricing Isolation**: Confidential B2B agent rates live exclusively in `/agentRates/{packageId}`. Public `/packages/{packageId}` documents never contain B2B pricing. Only users with `role == 'agent'` and `agentStatus == 'approved'` (verified via database lookup) or administrators can read `/agentRates/{packageId}`.
3. **Booking ID & Payment Separation**: Bookings in `/bookings/{bookingId}` enforce `bookingId == 'IR-YYYY-NNNNNN'` format and must be created with `bookingStatus == 'Pending'` and `paymentStatus == 'Pending'`. Unpaid bookings cannot be marked `Confirmed`.
4. **PII Isolation**: User profiles, bookings, and enquiries contain PII (`email`, `mobile`, `officeAddress`, `gstin`, `pan`) and forbid blanket `isSignedIn()` reads or unfiltered list queries.
5. **Temporal Integrity**: `createdAt` and `updatedAt` timestamps must match `request.time`, and `createdAt` / `userId` are immutable after creation.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Privilege Escalation on Profile Create**: `{ uid: attackerUid, role: 'admin', agentStatus: 'approved', ... }` -> DENIED (role restricted to `customer` or `agent` with `agentStatus` in `['none', 'pending']`).
2. **Self-Approval of B2B Agent**: `update /users/{uid}` changing `agentStatus: 'pending'` -> `'approved'` -> DENIED (only `isAdmin()` may modify `role` or `agentStatus`).
3. **Unauthorized B2B Rate Read**: `get /agentRates/manali-escape` by a regular customer or pending agent -> DENIED.
4. **Unpaid Booking Confirmation Bypass**: `create /bookings/IR-2026-000001` with `bookingStatus: 'Confirmed'`, `paymentStatus: 'Pending'` -> DENIED.
5. **Identity Spoofing on Booking Create**: `create /bookings/IR-2026-000002` with `userId: 'victim_uid'` -> DENIED (`userId == request.auth.uid` enforced).
6. **Shadow Field Injection**: `create /bookings/IR-2026-000003` adding `isVipOverride: true` -> DENIED (`hasOnly` enforces exact allowed keys).
7. **ID Poisoning**: `create /bookings/..1500-char-junk..` -> DENIED (`isValidId` + regex `^IR-[0-9]{4}-[0-9]{6}$`).
8. **Blanket User Scrape**: `list /users` as non-admin -> DENIED.
9. **Blanket Booking Scrape**: `list /bookings` without `where('userId', '==', uid)` as non-admin -> DENIED (`resource.data.userId == request.auth.uid` enforced).
10. **Fake Review Publish**: `create /reviews/r1` with `status: 'Published'` by non-admin -> DENIED (must start as `'Pending'`).
11. **Enquiry PII Read by Non-Owner**: `get /enquiries/e1` by another signed-in user -> DENIED.
12. **Terminal State Mutation**: `update /bookings/IR-2026-000001` where `existing.bookingStatus == 'Cancelled'` by non-admin -> DENIED.
