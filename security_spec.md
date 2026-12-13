# PeaceNet Kenya — Security Specification & Payload-First Security TDD

## 1. Data Invariants

1. **PII Isolation**: User email and phone numbers live exclusively in `/users/{userId}/private/info` and can only be read or written by the owning UID or a verified admin.
2. **Identity Integrity**: Every user-authored document (`field_reports`, `peace_map_events`, `coalition_projects`, `inclusive_forums`, `sustainability_metrics`, `collision_links`, `nerve_centre_alerts`, `gbv_vault_records`, `sms_dispatches`, `audit_logs`) enforces `authorId == request.auth.uid` (or `createdBy` / `actorId == request.auth.uid`) on creation and forbids changing ownership on update.
3. **Anti-Privilege Escalation**: Users cannot assign themselves admin status or alter `role` in `/users/{userId}` after initial registration without admin authorization.
4. **Strict Keys & Anti-Shadow Fields**: Every `create` enforces both `hasAll(...)` and `hasOnly(...)`; every `update` uses action-branched `affectedKeys().hasOnly(...)` wrapped by `isValid[Entity](incoming())`.
5. **Terminal State Locking & Append-Only Audit**: Once a `field_report` is `resolved`, a `peace_map_event` is `archived`, a `coalition_project` is `completed`, a `nerve_centre_alert` is `resolved_deescalation`, or a `collision_link` is `archived`, non-admin updates are denied. `audit_logs` are strictly append-only (`allow update, delete: if false`).
6. **Temporal Integrity**: `createdAt` must equal `request.time` on creation and remain immutable on update; `updatedAt` must equal `request.time` on update.
7. **Secure List Queries & GBV Row-Level Security**: Public observatory `list` rules explicitly validate `resource.data.visibility == 'public'` (and `category != 'gbv_security'` for `nerve_centre_alerts`); `gbv_vault_records` enforces `allow list: if false` and owner-only `get`; `sms_dispatches` and `audit_logs` restrict `list` to owner or verified admin.
8. **Path ID & Size Hardening**: Single-document operations validate `isValidId(docId)` (`^[a-zA-Z0-9_\-]+$`, max 128 chars) and all strings/arrays enforce explicit `.size()` bounds.

## 2. The "Dirty Dozen" Adversarial Payloads

| # | Attack Class | Target Collection | Malicious Payload / Operation | Expected Result |
|---|---|---|---|---|
| 1 | Shadow Field Injection | `field_reports` | Create valid report + ghost key `{ "isVerifiedAdmin": true }` | `PERMISSION_DENIED` |
| 2 | Identity Spoofing | `field_reports` | Create report with `authorId: "other_user_uid"` | `PERMISSION_DENIED` |
| 3 | Unverified Admin Email Spoof | `admins` / `field_reports` | Token with admin email but `email_verified: false` | `PERMISSION_DENIED` |
| 4 | PII Cross-User Read | `users/{victim}/private/info` | Signed-in non-owner attempts `get` | `PERMISSION_DENIED` |
| 5 | Role Escalation Update | `users/{uid}` | Owner updates `{ "role": "admin" }` or switches role without admin | `PERMISSION_DENIED` |
| 6 | Terminal State Tampering | `field_reports/{id}` | Author edits report whose existing `status == "resolved"` | `PERMISSION_DENIED` |
| 7 | Client Timestamp Backdating | `collision_links` | Create with `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time` | `PERMISSION_DENIED` |
| 8 | Path ID Poisoning | `field_reports/{200-char-junk}` | Create with 200-character or whitespace/symbol document ID | `PERMISSION_DENIED` |
| 9 | Array Bloat / Denial of Wallet | `coalition_projects` | Create with `partnerOrgIds` containing 50 items (> max 10) | `PERMISSION_DENIED` |
| 10 | Value Type Poisoning on Update | `collision_links/{id}` | Update `status` field to boolean `true` instead of enum string | `PERMISSION_DENIED` |
| 11 | Blanket Restricted / GBV List Scrape | `gbv_vault_records` / `nerve_centre_alerts` | Non-owner attempts `list` on `gbv_vault_records` or creates public `gbv_security` alert | `PERMISSION_DENIED` |
| 12 | Immutable Audit Tampering | `audit_logs/{id}` | Author or admin attempts `update` or `delete` on existing audit entry | `PERMISSION_DENIED` |

