# MySpend Firestore Security Specification (Phase 0 & Red Team Audit)

## 1. Data Invariants
1. **Strict Ownership Isolation**: Every document in `/users/{userId}` and its subcollections (`expenses`, `categories`, `merchants`, `budgets`) belongs strictly to `userId == request.auth.uid`, and the authenticated user must have `email_verified == true`.
2. **Master Gate Relational Sync**: Every subcollection `get`, `create`, `update`, and `delete` checks that the parent `/users/{userId}` document exists (`exists(/databases/$(database)/documents/users/$(userId))`).
3. **Immutable Identity & Creation Time**: `userId` and `createdAt` can never be changed on `update`; `createdAt == request.time` on `create` and `updatedAt == request.time` on both `create` and `update`.
4. **No Shadow Fields**: Both `create` and `update` enforce `hasAll` / `hasOnly` / `affectedKeys().hasOnly(...)` matching `firebase-blueprint.json`.
5. **Typed & Bounded Values**: Positive numeric bounds for `amount` and `limitAmount`, regex `^[a-zA-Z0-9_\-]+$` on all document IDs and FK IDs, regex `^\d{4}-\d{2}-\d{2}$` on expense dates, enum checks on `paymentMethod`, `currency`, and `dateFormat`.
6. **Query Enforcer**: All `allow list` rules explicitly evaluate `resource.data.userId == request.auth.uid` without `get()`/`exists()` inside `allow list`.

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Return PERMISSION_DENIED)
1. **Cross-User Read**: User B (`uid_B`) attempts `get` on `/users/uid_A/expenses/exp1` -> Denied (`userId != request.auth.uid`).
2. **Cross-User List Scraping**: User B attempts `list` on `/users/uid_A/expenses` -> Denied (`resource.data.userId == request.auth.uid` fails).
3. **Identity Spoofing on Create**: User A writes expense to `/users/uid_A/expenses/exp1` with `userId: "uid_B"` -> Denied (`data.userId == request.auth.uid`).
4. **Unverified Email Write**: Authenticated user with `email_verified: false` creates an expense -> Denied (`isVerifiedUser()` requires `email_verified == true`).
5. **Shadow Field Injection**: User A creates expense with extra field `isAdmin: true` -> Denied (`keys().hasOnly(...)`).
6. **Update-Gap Shadow Field**: User A updates expense adding `bonus: 999` -> Denied (`affectedKeys().hasOnly(...)`).
7. **Negative / Zero Expense Amount**: User A creates expense with `amount: -500` or `amount: 0` -> Denied (`data.amount > 0`).
8. **Malformed Payment Method**: User A creates expense with `paymentMethod: "Crypto"` -> Denied (`in ['Cash', 'UPI', 'Card']`).
9. **Malformed Date String**: User A creates expense with `date: "23/11/2026"` -> Denied (`matches('^\\d{4}-\\d{2}-\\d{2}$')`).
10. **ID Poisoning**: User A creates expense with 500-char ID or invalid chars `exp$bad` -> Denied (`isValidId(expenseId)`).
11. **Timestamp Forgery**: User A creates expense with backdated `createdAt` not equal to `request.time` -> Denied (`data.createdAt == request.time`).
12. **Immutable Field Mutation**: User A updates expense trying to mutate `createdAt` or `userId` -> Denied (`incoming().createdAt == existing().createdAt && incoming().userId == existing().userId`).
