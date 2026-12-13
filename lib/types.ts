export type UserRole =
  | 'field_monitor'
  | 'cso_partner'
  | 'policy_researcher'
  | 'public_visitor';

export type LanguageCode = 'en' | 'sw';

export type OrgType =
  | 'ngo'
  | 'cbo'
  | 'interfaith'
  | 'youth_network'
  | 'women_peace_council';

export type ReportCategory =
  | 'resource_grazing'
  | 'intercommunal_dialogue'
  | 'civic_election'
  | 'climate_water'
  | 'youth_inclusion'
  | 'cross_border';

export type ReportPriority = 'observe' | 'elevated' | 'urgent';

export type ReportChannel =
  | 'sms_ussd'
  | 'offline_pwa'
  | 'voice_desk'
  | 'partner_portal';

export type ReportStatus =
  | 'new'
  | 'triaged'
  | 'linked_taskforce'
  | 'resolved';

export type PeaceEventType =
  | 'early_warning'
  | 'dialogue_session'
  | 'peace_accord'
  | 'resource_sharing';

export type PeaceEventStatus =
  | 'active'
  | 'monitoring'
  | 'verified_accord'
  | 'archived';

export type ProjectStatus = 'proposed' | 'active' | 'scaling' | 'completed';

export type ForumStatus = 'open' | 'synthesizing' | 'accord_adopted';

export type MetricCategory =
  | 'cohesion'
  | 'livelihood'
  | 'climate_peace'
  | 'inclusion';

export type CollisionSourceType =
  | 'field_report'
  | 'peace_map_event'
  | 'coalition_project'
  | 'inclusive_forum';

export type CollisionTargetType =
  | 'organization'
  | 'coalition_project'
  | 'inclusive_forum'
  | 'sustainability_metric';

export type EmergentType =
  | 'rapid_dialogue_taskforce'
  | 'community_peace_accord'
  | 'peace_dividend_brief'
  | 'shared_resource_corridor';

export type CollisionStatus = 'proposed' | 'activated' | 'completed' | 'archived';

export interface UserPublic {
  uid: string;
  displayName: string;
  role: UserRole;
  county: string;
  organizationId?: string;
  languagePref: LanguageCode;
  visibility: 'public' | 'network';
  createdAt: string;
  updatedAt: string;
}

export interface Organization {
  id: string;
  name: string;
  orgType: OrgType;
  county: string;
  region: string;
  lat: number;
  lng: number;
  focusAreas: string[];
  verified: boolean;
  memberCount: number;
  ownerId: string;
  visibility: 'public';
  createdAt: string;
  updatedAt: string;
}

export interface FieldReport {
  id: string;
  title: string;
  summary: string;
  county: string;
  subCounty: string;
  lat: number;
  lng: number;
  category: ReportCategory;
  priority: ReportPriority;
  channel: ReportChannel;
  status: ReportStatus;
  authorId: string;
  authorName?: string;
  visibility: 'public' | 'restricted';
  createdAt: string;
  updatedAt: string;
  syncState?: 'synced' | 'queued' | 'syncing';
  audioClipId?: string;
  audioDurationSec?: number;
  photoDataUrl?: string;
  photoExifStripped?: boolean;
  photoStrippedSummary?: string;
}

export interface PeaceMapEvent {
  id: string;
  title: string;
  eventType: PeaceEventType;
  county: string;
  lat: number;
  lng: number;
  status: PeaceEventStatus;
  linkedReportId?: string;
  participantsCount: number;
  emergentOutcome: string;
  authorId: string;
  visibility: 'public';
  createdAt: string;
  updatedAt: string;
}

export interface CoalitionProject {
  id: string;
  title: string;
  description: string;
  county: string;
  leadOrgId: string;
  partnerOrgIds: string[];
  status: ProjectStatus;
  beneficiaries: number;
  sdgTags: string[];
  authorId: string;
  visibility: 'public';
  createdAt: string;
  updatedAt: string;
}

export interface InclusiveForum {
  id: string;
  title: string;
  prompt: string;
  county: string;
  language: 'en' | 'sw' | 'bilingual';
  participantGroups: string[];
  consensusSummary: string;
  status: ForumStatus;
  replyCount: number;
  authorId: string;
  visibility: 'public';
  createdAt: string;
  updatedAt: string;
}

export interface SustainabilityMetric {
  id: string;
  county: string;
  period: string;
  indicator: string;
  category: MetricCategory;
  value: number;
  baseline: number;
  target: number;
  unit: string;
  authorId: string;
  visibility: 'public';
  createdAt: string;
}

export interface CollisionLink {
  id: string;
  sourceType: CollisionSourceType;
  sourceId: string;
  targetType: CollisionTargetType;
  targetId: string;
  emergentTitle: string;
  emergentType: EmergentType;
  county: string;
  synergyScore: number;
  rationale: string;
  status: CollisionStatus;
  createdBy: string;
  visibility: 'public';
  createdAt: string;
  updatedAt: string;
}

export interface CollisionRecommendation {
  id: string;
  sourceReport: FieldReport;
  matchedOrganizations: Array<{
    org: Organization;
    distanceKm: number;
    overlapTerms: string[];
  }>;
  matchedProject?: CoalitionProject;
  matchedForum?: InclusiveForum;
  emergentTitle: string;
  emergentTitleSw: string;
  emergentType: EmergentType;
  synergyScore: number;
  rationaleEn: string;
  rationaleSw: string;
}

export type KenyaRegion =
  | 'Rift Valley'
  | 'North Eastern'
  | 'Coast'
  | 'Nyanza'
  | 'Western'
  | 'Eastern'
  | 'Central'
  | 'Nairobi';

export type MapIndicatorLayer =
  | 'all'
  | 'early_warning'
  | 'peace_accord'
  | 'dialogue_active'
  | 'coalition_hubs';

export type CountyStatusTier =
  | 'peace_accord'
  | 'active_dialogue'
  | 'early_warning'
  | 'stable_watch';

export interface CountyPeaceIndicator {
  county: string;
  countyCode?: string;
  region: KenyaRegion;
  regionCode?: string;
  lat: number;
  lng: number;
  subCounties: string[];
  cohesionScore: number;
  alertPressure: number;
  openSignalsCount: number;
  urgentSignalsCount: number;
  verifiedAccordsCount: number;
  activeDialoguesCount: number;
  organizationsCount: number;
  coalitionProjectsCount: number;
  activeCollisionsCount: number;
  statusTier: CountyStatusTier;
}

export type CollaborationTaskStatus =
  | 'proposed'
  | 'assigned'
  | 'in_progress'
  | 'completed';

export type CollaborationTaskModule =
  | 'cso_rapid_dispatch'
  | 'coalition_project_bridge'
  | 'inclusive_forum_dialogue'
  | 'peace_map_verification';

export interface CollaborationTask {
  id: string;
  collisionLinkId?: string;
  sourceReportId: string;
  county: string;
  region: KenyaRegion;
  title: string;
  titleSw: string;
  description: string;
  moduleBridge: CollaborationTaskModule;
  assignedOrgId: string;
  assignedOrgName: string;
  linkedProjectId?: string;
  linkedProjectTitle?: string;
  priority: ReportPriority;
  dueWindowHours: number;
  synergyScore: number;
  status: CollaborationTaskStatus;
  checklist: Array<{ id: string; label: string; done: boolean }>;
  generatedBy: 'backend_api' | 'offline_engine';
  authorId: string;
  visibility: 'public';
  createdAt: string;
  updatedAt: string;
  syncState?: 'synced' | 'queued' | 'syncing';
}

export interface BackendCollisionAnalysisResult {
  analysisId: string;
  analyzedAt: string;
  engineVersion: string;
  reportId: string;
  county: string;
  region: KenyaRegion;
  recommendation: CollisionRecommendation | null;
  collaborationTasks: CollaborationTask[];
  matchedOrgCount: number;
  matchedProjectCount: number;
  source: 'backend_api' | 'offline_engine';
}

export type OfflineEntityCollection =
  | 'field_reports'
  | 'collision_links'
  | 'peace_map_events'
  | 'inclusive_forums'
  | 'collaboration_tasks'
  | 'sms_dispatches'
  | 'audit_logs';

export type SyncConflictPolicy = 'client_wins' | 'server_wins' | 'merge';

export interface OfflineQueueItem {
  id: string;
  collection: OfflineEntityCollection;
  docId: string;
  operation: 'create' | 'update';
  payload: Record<string, unknown>;
  createdAt: string;
  status: 'queued' | 'syncing' | 'synced' | 'error';
  retryCount?: number;
  lastAttemptAt?: string;
  conflictPolicy?: SyncConflictPolicy;
  errorMessage?: string;
}

export interface OfflineAudioClip {
  id: string;
  reportId: string;
  county: string;
  subCounty: string;
  mimeType: string;
  dataUrl: string;
  durationSec: number;
  transcript: string;
  transcribedBy: 'live_speech' | 'gemini_transcribe' | 'manual_note' | 'pending_online';
  createdAt: string;
}

export interface IndexedDBSyncStats {
  engine: 'indexeddb' | 'memory';
  dbName: string;
  cachedRecordsCount: number;
  cachedAudioClipsCount: number;
  outboxPendingCount: number;
  outboxErrorCount: number;
  unresolvedConflictsCount?: number;
  lastSyncedAt: string | null;
  swStatus: 'active' | 'registering' | 'unsupported';
  backgroundSyncSupported: boolean;
}

export interface SyncConflictRecord {
  id: string;
  collection: OfflineEntityCollection;
  docId: string;
  county: string;
  fieldSummary: string;
  localUpdatedAt: string;
  remoteUpdatedAt: string;
  localPayload: Record<string, unknown>;
  remotePayload: Record<string, unknown>;
  status: 'unresolved' | 'resolved';
  appliedPolicy?: SyncConflictPolicy;
  resolvedAt?: string;
}

export interface PolicyAssistantMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  countyFocus?: string;
  createdAt: string;
}

export type WorkspaceSection =
  | 'home'
  | 'about'
  | 'team'
  | 'socials'
  | 'dashboard'
  | 'nerve_centre'
  | 'partnership_hub'
  | 'governance'
  | 'collisions'
  | 'field_reports'
  | 'peace_map'
  | 'coalitions'
  | 'forums'
  | 'metrics'
  | 'policy_assistant'
  | 'offline_sync'
  | 'schema';

export type TeamDepartmentId =
  | 'board_members'
  | 'ceo'
  | 'financial_administrators'
  | 'project_manager'
  | 'head_of_programmes'
  | 'programme_officers'
  | 'ict_administrator'
  | 'interns';

export interface TeamMember {
  id: string;
  name: string;
  gender: 'female' | 'male';
  title: string;
  department: TeamDepartmentId;
  departmentLabel: string;
  location: string;
  regionFocus: string;
  sinceYear: number;
  bio: string;
  focusAreas: string[];
  email: string;
  initials: string;
  photoUrl: string;
  photoIsMockup?: boolean;
}

export type SocialPlatformId = 'x' | 'instagram' | 'facebook' | 'linkedin';

export interface SocialChannel {
  id: SocialPlatformId;
  name: string;
  handle: string;
  url: string;
  tagline: string;
  description: string;
  cadence: string;
  audienceCount: string;
  primaryLanguage: string;
}

export interface SocialPost {
  id: string;
  platform: SocialPlatformId;
  handle: string;
  publishedLabel: string;
  county: string;
  headline: string;
  body: string;
  hashtags: string[];
  engagementSummary: string;
  linkedSection: WorkspaceSection;
}



