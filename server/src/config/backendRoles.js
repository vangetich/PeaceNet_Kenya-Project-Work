/**
 * PeaceNet Kenya — Authoritative Backend Role, Scope & Temporary Access Definitions.
 * Single source of truth for Express authorization middleware and /api/admin/me responses.
 */

export const BACKEND_SCOPES = {
  OVERVIEW_READ: 'overview:read',
  USERS_MANAGE: 'users:manage',
  OPERATIONS_TRIAGE: 'operations:triage',
  OPERATIONS_ORGS: 'operations:orgs',
  OPERATIONS_DELETE: 'operations:delete',
  AUDIT_READ: 'audit:read',
};

export const ALL_BACKEND_SCOPES = Object.values(BACKEND_SCOPES);

export const BACKEND_ROLE_DEFINITIONS = {
  admin: {
    role: 'admin',
    categoryLabel: 'Secretariat Administrator',
    defaultTier: 'full',
    defaultScopes: [
      BACKEND_SCOPES.OVERVIEW_READ,
      BACKEND_SCOPES.USERS_MANAGE,
      BACKEND_SCOPES.OPERATIONS_TRIAGE,
      BACKEND_SCOPES.OPERATIONS_ORGS,
      BACKEND_SCOPES.OPERATIONS_DELETE,
      BACKEND_SCOPES.AUDIT_READ,
    ],
    allowedPages: ['/admin', '/admin/overview', '/admin/users', '/admin/operations', '/admin/audit'],
    summary:
      'Full institutional oversight across user roles, temporary access passes, live operational queues, and safeguarding audit records.',
  },
  policy_researcher: {
    role: 'policy_researcher',
    categoryLabel: 'Policy & Audit Analyst',
    defaultTier: 'limited',
    defaultScopes: [BACKEND_SCOPES.OVERVIEW_READ, BACKEND_SCOPES.AUDIT_READ],
    allowedPages: ['/admin', '/admin/overview', '/admin/audit'],
    summary:
      'Read-only backend analytics and compliance audit trail access for county cohesion reviews and SDG 16 reporting.',
  },
  cso_partner: {
    role: 'cso_partner',
    categoryLabel: 'Partner Coordination Steward',
    defaultTier: 'limited',
    defaultScopes: [BACKEND_SCOPES.OPERATIONS_ORGS, BACKEND_SCOPES.OPERATIONS_TRIAGE],
    allowedPages: ['/admin', '/admin/operations'],
    summary:
      'Scoped operational access to review partner directory verifications and coordinate county coalition field signals.',
  },
  field_monitor: {
    role: 'field_monitor',
    categoryLabel: 'Frontline Triage Monitor',
    defaultTier: 'limited',
    defaultScopes: [BACKEND_SCOPES.OPERATIONS_TRIAGE],
    allowedPages: ['/admin', '/admin/operations'],
    summary:
      'Limited frontline triage access to cross-check incoming Nerve Centre alerts and update field signal statuses.',
  },
  public_visitor: {
    role: 'public_visitor',
    categoryLabel: 'Everyday Public User',
    defaultTier: 'none',
    defaultScopes: [],
    allowedPages: [],
    summary:
      'Everyday public access to the PeaceNet Kenya application only. Requires an explicit temporary backend pass from an Administrator to enter /admin.',
  },
};

/**
 * Resolves a user's effective backend access (combining role defaults with any
 * explicit limited/temporary overrides and checking expiration timestamps).
 */
export function resolveEffectiveBackendAccess(user, now = new Date()) {
  const roleKey = BACKEND_ROLE_DEFINITIONS[user?.role] ? user.role : 'public_visitor';
  const def = BACKEND_ROLE_DEFINITIONS[roleKey];
  const custom = user?.backendAccess || {};

  // Secretariat Admins always retain full permanent backend access.
  if (roleKey === 'admin') {
    return {
      role: 'admin',
      categoryLabel: def.categoryLabel,
      tier: 'full',
      hasAccess: true,
      isTemporary: false,
      isExpired: false,
      expiresAt: null,
      scopes: [...def.defaultScopes],
      allowedPages: [...def.allowedPages],
      assignedScopeNote: custom.assignedScopeNote || 'Permanent Secretariat Governance',
      grantedBy: custom.grantedBy || 'System Secretariat Policy',
    };
  }

  const tier =
    custom.tier && ['none', 'limited', 'temporary', 'full'].includes(custom.tier)
      ? custom.tier
      : def.defaultTier;

  const expiresAt = custom.expiresAt ? new Date(custom.expiresAt) : null;
  const isTemporary = tier === 'temporary' || Boolean(expiresAt);
  const isExpired = Boolean(expiresAt && !Number.isNaN(expiresAt.getTime()) && expiresAt <= now);

  if (tier === 'none' || isExpired) {
    return {
      role: roleKey,
      categoryLabel: def.categoryLabel,
      tier: isExpired ? 'temporary' : 'none',
      hasAccess: false,
      isTemporary,
      isExpired,
      expiresAt: expiresAt && !Number.isNaN(expiresAt.getTime()) ? expiresAt.toISOString() : null,
      scopes: [],
      allowedPages: [],
      assignedScopeNote: custom.assignedScopeNote || '',
      grantedBy: custom.grantedBy || '',
    };
  }

  const rawScopes =
    Array.isArray(custom.scopes) && custom.scopes.length > 0
      ? custom.scopes.filter((s) => ALL_BACKEND_SCOPES.includes(s))
      : [...def.defaultScopes];

  // Never allow non-admins to inherit users:manage or operations:delete via role defaults
  const scopes = rawScopes.filter(
    (s) => s !== BACKEND_SCOPES.USERS_MANAGE && s !== BACKEND_SCOPES.OPERATIONS_DELETE
  );

  const allowedPages = ['/admin'];
  if (scopes.includes(BACKEND_SCOPES.OVERVIEW_READ)) allowedPages.push('/admin/overview');
  if (
    scopes.includes(BACKEND_SCOPES.OPERATIONS_TRIAGE) ||
    scopes.includes(BACKEND_SCOPES.OPERATIONS_ORGS)
  ) {
    allowedPages.push('/admin/operations');
  }
  if (scopes.includes(BACKEND_SCOPES.AUDIT_READ)) allowedPages.push('/admin/audit');

  return {
    role: roleKey,
    categoryLabel: def.categoryLabel,
    tier,
    hasAccess: scopes.length > 0,
    isTemporary,
    isExpired: false,
    expiresAt: expiresAt && !Number.isNaN(expiresAt.getTime()) ? expiresAt.toISOString() : null,
    scopes,
    allowedPages,
    assignedScopeNote:
      custom.assignedScopeNote ||
      `${def.categoryLabel} scoped backend access (${user?.county || 'National'})`,
    grantedBy: custom.grantedBy || 'Role Default Policy',
  };
}
