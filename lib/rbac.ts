import type { UserRole, WorkspaceSection } from './types';

export type PlatformAction =
  | 'submit_field_report'
  | 'triage_alert'
  | 'dispatch_emergency_sms'
  | 'upload_field_photo'
  | 'activate_collision'
  | 'manage_coalition'
  | 'post_forum_reply'
  | 'export_research_data'
  | 'view_schema_blueprint'
  | 'view_audit_logs'
  | 'view_restricted_reports'
  | 'use_policy_assistant';

const ROLE_PERMISSIONS: Record<UserRole, readonly PlatformAction[]> = {
  field_monitor: [
    'submit_field_report',
    'triage_alert',
    'dispatch_emergency_sms',
    'upload_field_photo',
    'activate_collision',
    'post_forum_reply',
    'view_audit_logs',
    'view_restricted_reports',
    'use_policy_assistant',
  ],
  cso_partner: [
    'submit_field_report',
    'triage_alert',
    'dispatch_emergency_sms',
    'upload_field_photo',
    'activate_collision',
    'manage_coalition',
    'post_forum_reply',
    'export_research_data',
    'view_audit_logs',
    'view_schema_blueprint',
    'use_policy_assistant',
  ],
  policy_researcher: [
    'activate_collision',
    'post_forum_reply',
    'export_research_data',
    'view_audit_logs',
    'view_schema_blueprint',
    'use_policy_assistant',
  ],
  public_visitor: ['post_forum_reply', 'view_schema_blueprint', 'use_policy_assistant'],
};

export function canPerformAction(role: UserRole, action: PlatformAction): boolean {
  return ROLE_PERMISSIONS[role].includes(action);
}

export const INSTITUTIONAL_SECTIONS: WorkspaceSection[] = [
  'home',
  'about',
  'team',
  'socials',
];

export function getRoleNavigation(role: UserRole): WorkspaceSection[] {
  switch (role) {
    case 'field_monitor':
      return [
        'dashboard',
        'field_reports',
        'nerve_centre',
        'partnership_hub',
        'governance',
        'collisions',
        'peace_map',
        'offline_sync',
        'policy_assistant',
        'forums',
        'coalitions',
        'metrics',
        ...INSTITUTIONAL_SECTIONS,
      ];
    case 'cso_partner':
      return [
        'dashboard',
        'collisions',
        'nerve_centre',
        'partnership_hub',
        'governance',
        'coalitions',
        'field_reports',
        'peace_map',
        'policy_assistant',
        'offline_sync',
        'forums',
        'metrics',
        'schema',
        ...INSTITUTIONAL_SECTIONS,
      ];
    case 'policy_researcher':
      return [
        'dashboard',
        'policy_assistant',
        'nerve_centre',
        'partnership_hub',
        'governance',
        'metrics',
        'peace_map',
        'collisions',
        'coalitions',
        'forums',
        'offline_sync',
        'schema',
        ...INSTITUTIONAL_SECTIONS,
      ];
    case 'public_visitor':
      return [
        'dashboard',
        'peace_map',
        'nerve_centre',
        'partnership_hub',
        'governance',
        'policy_assistant',
        'coalitions',
        'forums',
        'metrics',
        'schema',
        ...INSTITUTIONAL_SECTIONS,
      ];
  }
}

/**
 * Validation constants synchronized verbatim with firebase-blueprint.json & firestore.rules.
 */
export const BLUEPRINT_LIMITS = {
  ID_PATTERN: /^[a-zA-Z0-9_-]{1,128}$/,
  REPORT_TITLE_MIN: 4,
  REPORT_TITLE_MAX: 160,
  REPORT_SUMMARY_MIN: 10,
  REPORT_SUMMARY_MAX: 1200,
  COUNTY_MIN: 2,
  COUNTY_MAX: 64,
  RATIONALE_MIN: 8,
  RATIONALE_MAX: 600,
  EMERGENT_TITLE_MIN: 4,
  EMERGENT_TITLE_MAX: 180,
  KENYA_LAT_MIN: -5.5,
  KENYA_LAT_MAX: 5.5,
  KENYA_LNG_MIN: 33.5,
  KENYA_LNG_MAX: 42.5,
} as const;

export interface FieldReportDraft {
  title: string;
  summary: string;
  county: string;
  subCounty: string;
  lat: number;
  lng: number;
}

export function validateFieldReportDraft(draft: FieldReportDraft): string[] {
  const errors: string[] = [];
  const title = draft.title.trim();
  const summary = draft.summary.trim();
  const county = draft.county.trim();
  const subCounty = draft.subCounty.trim();

  if (title.length < BLUEPRINT_LIMITS.REPORT_TITLE_MIN || title.length > BLUEPRINT_LIMITS.REPORT_TITLE_MAX) {
    errors.push(`Title must be between ${BLUEPRINT_LIMITS.REPORT_TITLE_MIN} and ${BLUEPRINT_LIMITS.REPORT_TITLE_MAX} characters.`);
  }
  if (summary.length < BLUEPRINT_LIMITS.REPORT_SUMMARY_MIN || summary.length > BLUEPRINT_LIMITS.REPORT_SUMMARY_MAX) {
    errors.push(`Field observation summary must be between ${BLUEPRINT_LIMITS.REPORT_SUMMARY_MIN} and ${BLUEPRINT_LIMITS.REPORT_SUMMARY_MAX} characters.`);
  }
  if (county.length < BLUEPRINT_LIMITS.COUNTY_MIN || county.length > BLUEPRINT_LIMITS.COUNTY_MAX) {
    errors.push('Please select a valid Kenyan county.');
  }
  if (subCounty.length < BLUEPRINT_LIMITS.COUNTY_MIN || subCounty.length > BLUEPRINT_LIMITS.COUNTY_MAX) {
    errors.push('Sub-county or ward name must be at least 2 characters.');
  }
  if (
    Number.isNaN(draft.lat) ||
    draft.lat < BLUEPRINT_LIMITS.KENYA_LAT_MIN ||
    draft.lat > BLUEPRINT_LIMITS.KENYA_LAT_MAX ||
    Number.isNaN(draft.lng) ||
    draft.lng < BLUEPRINT_LIMITS.KENYA_LNG_MIN ||
    draft.lng > BLUEPRINT_LIMITS.KENYA_LNG_MAX
  ) {
    errors.push('Coordinates must fall within Kenya geographic boundaries.');
  }
  return errors;
}
