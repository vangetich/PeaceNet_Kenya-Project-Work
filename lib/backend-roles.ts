import type { UserRole } from './types';

export type AdminRole = UserRole | 'admin';

export type BackendAccessTier = 'full' | 'limited' | 'temporary' | 'none';

export type BackendScope =
  | 'overview:read'
  | 'users:manage'
  | 'operations:triage'
  | 'operations:orgs'
  | 'operations:delete'
  | 'audit:read';

export interface EffectiveBackendAccess {
  role: AdminRole;
  categoryLabel: string;
  tier: BackendAccessTier;
  hasAccess: boolean;
  isTemporary: boolean;
  isExpired: boolean;
  expiresAt: string | null;
  scopes: BackendScope[];
  allowedPages: string[];
  assignedScopeNote: string;
  grantedBy: string;
}

export interface BackendRoleTemplateMeta {
  role: AdminRole;
  categoryLabel: string;
  tierBadge: string;
  summary: string;
  permittedActions: string[];
  restrictedActions: string[];
  recommendedWorkflow: string;
}

export const SCOPE_LABELS: Record<BackendScope, { label: string; detail: string }> = {
  'overview:read': {
    label: 'System Telemetry (Read)',
    detail: 'Inspect MongoDB Atlas health, Node.js runtime version, and collection totals.',
  },
  'users:manage': {
    label: 'User & Access Governance',
    detail: 'Assign roles, issue/revoke temporary backend passes, and remove accounts.',
  },
  'operations:triage': {
    label: 'Signal & Alert Triage',
    detail: 'Update field signal status/priority and advance Nerve Centre alert verification.',
  },
  'operations:orgs': {
    label: 'Partner Directory Verification',
    detail: 'Verify or review CBO, CSO, and inter-faith partner organizations.',
  },
  'operations:delete': {
    label: 'Permanent Record Removal',
    detail: 'Delete spam or test field reports with automatic audit trail logging.',
  },
  'audit:read': {
    label: 'Audit Trail & CSV Export',
    detail: 'Search immutable safeguarding logs and download compliance CSV snapshots.',
  },
};

export const BACKEND_ROLE_TEMPLATES: Record<AdminRole, BackendRoleTemplateMeta> = {
  admin: {
    role: 'admin',
    categoryLabel: 'Secretariat Administrator',
    tierBadge: 'Full Permanent Access',
    summary:
      'Complete governance across PeaceNet Kenya backend operations, user role assignments, temporary pass issuance, content moderation, and safeguarding audits.',
    permittedActions: [
      'View live MongoDB Atlas health, Node.js 26 telemetry, and collection metrics',
      'Promote/demote user roles and grant or revoke temporary backend passes',
      'Moderate Field Signals, Nerve Centre Alerts, and Partner Organization verifications',
      'Inspect and export the complete append-only security & safeguarding audit trail',
    ],
    restrictedActions: [
      'Cannot self-demote or remove the final active Secretariat Administrator',
      'Cannot override GBV restricted visibility locks on sensitive safeguarding records',
    ],
    recommendedWorkflow:
      'Use Backend Overview for daily health checks, Users & Access Control to issue time-bound passes, and Audit Trail to review changes.',
  },
  policy_researcher: {
    role: 'policy_researcher',
    categoryLabel: 'Policy & Audit Analyst',
    tierBadge: 'Limited Read & Export',
    summary:
      'Read-only analytical access to backend telemetry and append-only safeguarding audit logs to support county policy briefs and SDG 16 accountability.',
    permittedActions: [
      'View live backend collection metrics and role distribution overview',
      'Search and filter append-only safeguarding & activity audit logs',
      'Export CSV audit snapshots for county governance and donor reporting',
    ],
    restrictedActions: [
      'Cannot modify user accounts, roles, or temporary access windows',
      'Cannot edit or delete Field Signals, Nerve Centre Alerts, or Partner records',
    ],
    recommendedWorkflow:
      'Start from your template summary, inspect live collection metrics on System Overview, and export filtered CSV snapshots in Audit Trail.',
  },
  cso_partner: {
    role: 'cso_partner',
    categoryLabel: 'Partner Coordination Steward',
    tierBadge: 'Limited Operational Access',
    summary:
      'Scoped backend coordination rights for partner directory readiness and collaborative county field signal triage.',
    permittedActions: [
      'Review and verify CBO, CSO, and inter-faith partner profiles',
      'Update status and priority on Field Signals assigned to county coalitions',
      'Keep your own profile details, county focus, and language preference current',
    ],
    restrictedActions: [
      'Cannot manage user accounts, change roles, or grant backend passes',
      'Cannot permanently delete records or view private system audit logs',
    ],
    recommendedWorkflow:
      'Open Operations & Moderation to review partner organization verification status and advance active county field signals.',
  },
  field_monitor: {
    role: 'field_monitor',
    categoryLabel: 'Frontline Triage Monitor',
    tierBadge: 'Limited / Temporary Triage',
    summary:
      'Focused frontline verification rights to cross-check incoming SMS/offline Nerve Centre alerts and triage active county field signals.',
    permittedActions: [
      'Cross-check and advance verification states on Nerve Centre alerts',
      'Update triage status and urgency on active Field Signals',
      'Update your own county assignment and language preference',
    ],
    restrictedActions: [
      'Cannot manage user roles, delete database records, or verify organizations',
      'Cannot access system audit logs or unrestrict GBV safeguarding records',
    ],
    recommendedWorkflow:
      'Open Operations & Moderation to clear pending county alert verifications and keep frontline field signal statuses up to date.',
  },
  public_visitor: {
    role: 'public_visitor',
    categoryLabel: 'Everyday Public User',
    tierBadge: 'No Default Backend Access',
    summary:
      'Standard public role for the everyday PeaceNet Kenya application. Backend console entry requires an active temporary pass issued by a Secretariat Administrator.',
    permittedActions: [
      'Access everyday public PeaceNet Kenya pages, maps, and community forums',
      'Use any explicitly granted temporary backend scopes until the pass expires',
    ],
    restrictedActions: [
      'No default access to /admin pages or /api/admin/* endpoints',
      'All temporary privileges revoke automatically when the expiration window ends',
    ],
    recommendedWorkflow:
      'If you have been issued a temporary backend pass, your active scopes and expiry timer appear above; otherwise return to the Everyday PeaceNet App.',
  },
};

export function formatRemainingTime(expiresAtIso: string | null): string {
  if (!expiresAtIso) return 'No expiry (Role-based)';
  const diffMs = new Date(expiresAtIso).getTime() - Date.now();
  if (Number.isNaN(diffMs)) return 'Invalid expiry';
  if (diffMs <= 0) return 'Expired';
  const totalMinutes = Math.floor(diffMs / 60000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const mins = totalMinutes % 60;
  if (days > 0) return `${days}d ${hours}h remaining`;
  if (hours > 0) return `${hours}h ${mins}m remaining`;
  return `${Math.max(1, mins)}m remaining`;
}
