import { ROLES } from '../middleware/auth.js';

/**
 * PeaceNet Kenya — Centralized Reusable RBAC Policy Framework for Everyday & Staff Routes.
 * Keeps route-level authorization declarative, consistent, and independently testable.
 */

export const STAFF_ROLES = Object.freeze([
  ROLES.FIELD_MONITOR,
  ROLES.CSO_PARTNER,
  ROLES.POLICY_RESEARCHER,
  ROLES.ADMIN,
]);

export const OPERATIONS_ROLES = Object.freeze([
  ROLES.FIELD_MONITOR,
  ROLES.CSO_PARTNER,
  ROLES.ADMIN,
]);

export const SMS_DISPATCH_ROLES = Object.freeze([
  ROLES.FIELD_MONITOR,
  ROLES.CSO_PARTNER,
  ROLES.ADMIN,
]);

export const POLICY_BRIEF_ROLES = Object.freeze([
  ROLES.POLICY_RESEARCHER,
  ROLES.CSO_PARTNER,
  ROLES.ADMIN,
]);

export const PARTNER_ORG_ROLES = Object.freeze([
  ROLES.CSO_PARTNER,
  ROLES.ADMIN,
]);

export function canPerformRoleAction(user, allowedRoles) {
  if (!user || !user.role) return false;
  if (user.role === ROLES.ADMIN) return true;
  return Array.isArray(allowedRoles) && allowedRoles.includes(user.role);
}

/**
 * Only authenticated staff roles may persist auto-generated CollaborationTask documents
 * during collision analysis; unauthenticated visitors receive read-only analysis.
 */
export function canPersistCollisionTasks(user) {
  return canPerformRoleAction(user, STAFF_ROLES);
}

/**
 * Determines whether an offline IndexedDB outbox sync item may be applied to MongoDB.
 * - Unauthenticated community visitors may only sync public `field_reports` creations
 *   and `inclusive_forums` community voice updates.
 * - All operational/staff mutations require an authenticated user with the matching role.
 */
export function canSyncOutboxItem(user, collection, operation) {
  if (collection === 'field_reports' && operation === 'create') {
    return true;
  }
  if (collection === 'inclusive_forums' && operation === 'update') {
    return true;
  }

  if (!user) return false;

  if (collection === 'field_reports' && operation === 'update') {
    return canPerformRoleAction(user, OPERATIONS_ROLES);
  }
  if (collection === 'collision_links' && operation === 'create') {
    return canPerformRoleAction(user, OPERATIONS_ROLES);
  }
  if (collection === 'collaboration_tasks' && operation === 'update') {
    return canPerformRoleAction(user, OPERATIONS_ROLES);
  }
  if (collection === 'sms_dispatches' && operation === 'create') {
    return canPerformRoleAction(user, SMS_DISPATCH_ROLES);
  }

  return false;
}

/**
 * Resolves safe field report visibility:
 * - GBV / security reports are ALWAYS restricted regardless of caller input.
 * - Unauthenticated callers cannot create non-GBV restricted reports (prevents hidden spam).
 */
export function resolveSafeReportVisibility(user, requestedVisibility, category) {
  if (category === 'gbv_security') {
    return 'restricted';
  }
  if (requestedVisibility === 'restricted' && user) {
    return 'restricted';
  }
  return 'public';
}
