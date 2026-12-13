'use client';

import { apiFetch, type AuthUser } from './api-client';
import type { NerveCentreAlert } from './nerve-centre';
import type {
  FieldReport,
  Organization,
  ReportPriority,
  ReportStatus,
  UserRole,
} from './types';

export type AdminRole = UserRole | 'admin';

export interface AdminOverviewResponse {
  runtime: {
    nodeVersion: string;
    environment: string;
    uptimeSeconds: number;
    smsGatewayMode: string;
    allowedOrigins: string[];
    autoSeedEnabled: boolean;
  };
  database: {
    connected: boolean;
    readyState: number;
    host: string | null;
    dbName: string | null;
    lastError: string | null;
  };
  counts: {
    users: number;
    reports: number;
    nerveAlerts: number;
    organizations: number;
    verifiedOrganizations: number;
    projects: number;
    forums: number;
    tasks: number;
    collisions: number;
    smsDispatches: number;
    auditLogs: number;
  };
  roleBreakdown: Record<AdminRole, number>;
  timestamp: string;
}

export interface AdminOperationsResponse {
  reports: FieldReport[];
  nerveAlerts: NerveCentreAlert[];
  organizations: Organization[];
}

export interface AdminAuditLogRecord {
  id: string;
  timestamp: string;
  actorId: string;
  actorRole: AdminRole;
  action: string;
  targetCollection: string;
  targetId: string;
  county?: string;
  severity: 'info' | 'safeguard' | 'warning';
  summary: string;
}

export function fetchCurrentSession() {
  return apiFetch<{ user: AuthUser }>('/api/auth/me');
}

export function adminLogin(email: string, password: string) {
  return apiFetch<{ user: AuthUser }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

export function adminLogout() {
  return apiFetch<{ ok: boolean }>('/api/auth/logout', { method: 'POST' });
}

export function fetchAdminOverview() {
  return apiFetch<AdminOverviewResponse>('/api/admin/overview');
}

export function fetchAdminUsers(params?: { role?: string; q?: string }) {
  const sp = new URLSearchParams();
  if (params?.role && params.role !== 'all') sp.set('role', params.role);
  if (params?.q?.trim()) sp.set('q', params.q.trim());
  const qs = sp.toString();
  return apiFetch<{ users: AuthUser[] }>(`/api/admin/users${qs ? `?${qs}` : ''}`);
}

export function updateAdminUserRole(
  userId: string,
  payload: { role: AdminRole; county?: string }
) {
  return apiFetch<{ user: AuthUser }>(`/api/admin/users/${encodeURIComponent(userId)}/role`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function deleteAdminUser(userId: string) {
  return apiFetch<{ ok: boolean; deletedId: string }>(
    `/api/admin/users/${encodeURIComponent(userId)}`,
    { method: 'DELETE' }
  );
}

export function fetchAdminOperations() {
  return apiFetch<AdminOperationsResponse>('/api/admin/operations');
}

export function moderateAdminReport(
  reportId: string,
  payload: {
    status?: ReportStatus;
    priority?: ReportPriority;
    visibility?: 'public' | 'restricted';
  }
) {
  return apiFetch<{ report: FieldReport }>(
    `/api/admin/reports/${encodeURIComponent(reportId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }
  );
}

export function deleteAdminReport(reportId: string) {
  return apiFetch<{ ok: boolean; deletedId: string }>(
    `/api/admin/reports/${encodeURIComponent(reportId)}`,
    { method: 'DELETE' }
  );
}

export function moderateAdminNerveAlert(
  alertId: string,
  payload: {
    verificationStatus?: NerveCentreAlert['verificationStatus'];
    urgency?: ReportPriority;
    visibility?: 'public' | 'restricted';
    verificationNotes?: string;
  }
) {
  return apiFetch<{ alert: NerveCentreAlert }>(
    `/api/admin/nerve-alerts/${encodeURIComponent(alertId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }
  );
}

export function verifyAdminOrganization(orgId: string, verified: boolean) {
  return apiFetch<{ organization: Organization }>(
    `/api/admin/organizations/${encodeURIComponent(orgId)}/verify`,
    {
      method: 'PATCH',
      body: JSON.stringify({ verified }),
    }
  );
}

export function fetchAdminAuditLogs(params?: { severity?: string; q?: string }) {
  const sp = new URLSearchParams();
  if (params?.severity && params.severity !== 'all') sp.set('severity', params.severity);
  if (params?.q?.trim()) sp.set('q', params.q.trim());
  const qs = sp.toString();
  return apiFetch<{ logs: AdminAuditLogRecord[] }>(
    `/api/admin/audit-logs${qs ? `?${qs}` : ''}`
  );
}
