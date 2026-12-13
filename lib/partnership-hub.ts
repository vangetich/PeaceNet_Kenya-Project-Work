import { haversineKm } from './collision-engine';
import { ALL_47_KENYA_COUNTIES, findKenyaCounty47 } from './kenya-counties-47';
import type { KenyaRegion } from './types';

export type PartnerSectorType =
  | 'cbo'
  | 'local_ngo'
  | 'interfaith'
  | 'cso_network'
  | 'policy_research';

export type ThematicFocusId =
  | 'conflict_transformation'
  | 'youth'
  | 'women_gbv'
  | 'disability_inclusion'
  | 'civic_education';

export type SpecializedThematicId =
  | 'youth_mentorship'
  | 'gbv_prevention'
  | 'interfaith_dialogues'
  | 'disability_advocacy'
  | 'pastoral_water_accords'
  | 'civic_elections'
  | 'trauma_safeguarding';

export type CapacityTagId =
  | 'mediation_training'
  | 'grant_cofunding'
  | 'policy_research'
  | 'gbv_safeguarding'
  | 'disability_access'
  | 'meal_impact_data'
  | 'digital_sms_ops'
  | 'board_governance';

export type CapacityResourceType =
  | 'training_toolkit'
  | 'mediation_guide'
  | 'facilitation_template'
  | 'co_funding';

export type WorkspaceTaskStatus = 'todo' | 'in_progress' | 'completed';

export interface PartnerOrgProfile {
  id: string;
  name: string;
  sector: PartnerSectorType;
  county: string;
  region: KenyaRegion;
  lat: number;
  lng: number;
  foundedYear: number;
  memberCount: number;
  focalPerson: string;
  summary: string;
  thematicFocuses: ThematicFocusId[];
  specializedAreas?: SpecializedThematicId[];
  capacityOffers: CapacityTagId[];
  capacityNeeds: CapacityTagId[];
  verified: boolean;
}

export interface CoalitionChallengeInput {
  title: string;
  summary: string;
  postingOrgName: string;
  postingSector: PartnerSectorType;
  county: string;
  thematicFocuses: ThematicFocusId[];
  capacityNeeds: CapacityTagId[];
}

export interface MatchedCoalitionPartner {
  org: PartnerOrgProfile;
  score: number;
  distanceKm: number;
  matchedThemes: ThematicFocusId[];
  filledNeeds: CapacityTagId[];
  proposedRole: string;
}

export interface CoalitionMatchResult {
  id: string;
  challenge: CoalitionChallengeInput;
  region: KenyaRegion;
  synergyScore: number;
  sectorCount: number;
  emergentCoalitionTitle: string;
  collisionSummary: string;
  partners: MatchedCoalitionPartner[];
}

export interface WorkspaceRoleAssignment {
  id: string;
  orgId: string;
  orgName: string;
  sector: PartnerSectorType;
  focalPerson: string;
  roleTitle: string;
  responsibilities: string;
}

export interface WorkspaceTaskItem {
  id: string;
  title: string;
  assignedOrg: string;
  dueLabel: string;
  status: WorkspaceTaskStatus;
}

export interface WorkspaceMilestone {
  id: string;
  label: string;
  targetDate: string;
  done: boolean;
}

export interface WorkspaceMeetingNote {
  id: string;
  dateLabel: string;
  recorder: string;
  orgName: string;
  summary: string;
  decisions: string[];
}

export interface WorkspaceSharedDocument {
  id: string;
  title: string;
  filename: string;
  fileType: string;
  sizeLabel: string;
  uploadedBy: string;
  uploadedAtLabel: string;
  notes: string;
  contentPreview?: string;
}

export interface TeamworkWorkspaceRoom {
  id: string;
  title: string;
  county: string;
  region: KenyaRegion;
  thematicFocuses: ThematicFocusId[];
  summary: string;
  synergyScore: number;
  status: 'forming' | 'active' | 'scaling';
  createdAt: string;
  roles: WorkspaceRoleAssignment[];
  tasks: WorkspaceTaskItem[];
  milestones: WorkspaceMilestone[];
  meetingNotes: WorkspaceMeetingNote[];
  documents: WorkspaceSharedDocument[];
}

export interface CapacityExchangeItem {
  id: string;
  title: string;
  resourceType: CapacityResourceType;
  providerOrg: string;
  providerSector: PartnerSectorType;
  county: string;
  thematicFocuses: ThematicFocusId[];
  capacityTags: CapacityTagId[];
  formatLabel: string;
  fundingCeilingKes?: string;
  deadlineLabel?: string;
  sustainabilityNote: string;
  summary: string;
  actionChecklist: string[];
  peerRequestsCount: number;
}

export const PARTNER_SECTOR_META: Record<
  PartnerSectorType,
  { label: string; shortLabel: string; defaultRole: string }
> = {
  cbo: {
    label: 'Community-Based Organization (CBO)',
    shortLabel: 'Grassroots CBO',
    defaultRole: 'Community Mobilization & Ward Trust Lead',
  },
  local_ngo: {
    label: 'Local NGO',
    shortLabel: 'Local NGO',
    defaultRole: 'Programme Delivery, Safeguarding & Sub-Grant Partner',
  },
  interfaith: {
    label: 'Inter-Faith Dialogue Council',
    shortLabel: 'Inter-Faith Group',
    defaultRole: 'Inter-Faith Mediation & Elders Convenor',
  },
  cso_network: {
    label: 'Civil Society Organization (CSO)',
    shortLabel: 'CSO Network',
    defaultRole: 'County Civic Coalition & Peer Exchange Coordinator',
  },
  policy_research: {
    label: 'National Policy & Research Partner',
    shortLabel: 'Policy & Research',
    defaultRole: 'Evidence Synthesis, County Policy Briefs & MEAL Lead',
  },
};

export const THEMATIC_FOCUS_META: Record<
  ThematicFocusId,
  { label: string; labelSw: string }
> = {
  conflict_transformation: {
    label: 'Conflict Transformation',
    labelSw: 'Mageuzi ya Migogoro',
  },
  youth: {
    label: 'Youth Peacebuilding',
    labelSw: 'Amani ya Vijana',
  },
  women_gbv: {
    label: 'Women & GBV Protection',
    labelSw: 'Wanawake na Ulinzi wa GBV',
  },
  disability_inclusion: {
    label: 'Disability Inclusion',
    labelSw: 'Ujumuishaji wa Walemavu',
  },
  civic_education: {
    label: 'Civic Education',
    labelSw: 'Elimu ya Uraia',
  },
};

export const SPECIALIZED_THEMATIC_META: Record<
  SpecializedThematicId,
  { label: string; labelSw: string; parentTheme: ThematicFocusId }
> = {
  youth_mentorship: {
    label: 'Youth Mentorship',
    labelSw: 'Ulezi wa Vijana',
    parentTheme: 'youth',
  },
  gbv_prevention: {
    label: 'GBV Prevention',
    labelSw: 'Kuzuia Ukatili (GBV)',
    parentTheme: 'women_gbv',
  },
  interfaith_dialogues: {
    label: 'Inter-Faith Dialogues',
    labelSw: 'Mazungumzo ya Dini Mbalimbali',
    parentTheme: 'conflict_transformation',
  },
  disability_advocacy: {
    label: 'Disability Rights & KSL',
    labelSw: 'Haki za Walemavu & KSL',
    parentTheme: 'disability_inclusion',
  },
  pastoral_water_accords: {
    label: 'Water & Grazing Accords',
    labelSw: 'Mikataba ya Maji na Malisho',
    parentTheme: 'conflict_transformation',
  },
  civic_elections: {
    label: 'Peaceful Elections & CIDP',
    labelSw: 'Chaguzi za Amani & CIDP',
    parentTheme: 'civic_education',
  },
  trauma_safeguarding: {
    label: 'Trauma-Informed Safeguarding',
    labelSw: 'Ulinzi wa Waathirika',
    parentTheme: 'women_gbv',
  },
};

export const CAPACITY_TAG_META: Record<CapacityTagId, string> = {
  mediation_training: 'Mediation & Dialogue Training',
  grant_cofunding: 'Joint Grant & Co-Funding Readiness',
  policy_research: 'Policy Research & County Advocacy',
  gbv_safeguarding: 'GBV Survivor Referral & Safeguarding',
  disability_access: 'Disability-Inclusive Facilitation',
  meal_impact_data: 'MEAL & Peace Dividend Data',
  digital_sms_ops: 'SMS Early Warning & Digital Safety',
  board_governance: 'CBO Governance & Financial Stewardship',
};

export const RESOURCE_TYPE_META: Record<
  CapacityResourceType,
  { label: string; description: string }
> = {
  training_toolkit: {
    label: 'Training Toolkit',
    description: 'Reusable peer-training manuals and community curricula',
  },
  mediation_guide: {
    label: 'Mediation Guide',
    description: 'Conflict-sensitive de-escalation and dialogue protocols',
  },
  facilitation_template: {
    label: 'Facilitation Template',
    description: 'Accessible baraza agendas, MOUs, and safeguarding checklists',
  },
  co_funding: {
    label: 'Co-Funding Opportunity',
    description: 'Joint consortium grant windows and matching county pools',
  },
};

export const SEED_PARTNER_DIRECTORY: PartnerOrgProfile[] = [
  {
    id: 'hub_org_kerio_cbo',
    name: 'Kerio Valley Elders & Youth Mediation CBO',
    sector: 'cbo',
    county: 'Baringo',
    region: 'Rift Valley',
    lat: 0.4667,
    lng: 35.9667,
    foundedYear: 2011,
    memberCount: 540,
    focalPerson: 'Mzee Kiprotich Rotich & Grace Chebet',
    summary:
      'Grassroots pastoralist mediation network coordinating shared borehole schedules, cattle peace returns, and border school continuity across Tiaty and Marigat.',
    thematicFocuses: ['conflict_transformation', 'youth'],
    specializedAreas: ['youth_mentorship', 'pastoral_water_accords'],
    capacityOffers: ['mediation_training', 'digital_sms_ops'],
    capacityNeeds: ['grant_cofunding', 'policy_research', 'meal_impact_data'],
    verified: true,
  },
  {
    id: 'hub_org_rift_interfaith',
    name: 'Rift Valley Inter-Faith Dialogue Council',
    sector: 'interfaith',
    county: 'Nakuru',
    region: 'Rift Valley',
    lat: -0.3031,
    lng: 36.08,
    foundedYear: 1998,
    memberCount: 1480,
    focalPerson: 'Rev. Canon Peter Maina & Sheikh Ibrahim Noor',
    summary:
      'Joint Christian-Muslim-Traditional elders peace council convening ward reconciliation circles, election rumour verification, and inter-community covenants.',
    thematicFocuses: ['conflict_transformation', 'civic_education', 'women_gbv'],
    specializedAreas: ['interfaith_dialogues', 'civic_elections', 'gbv_prevention'],
    capacityOffers: ['mediation_training', 'board_governance'],
    capacityNeeds: ['digital_sms_ops', 'disability_access'],
    verified: true,
  },
  {
    id: 'hub_org_nairobi_policy',
    name: 'Kenya Civic Peace & Devolution Policy Institute',
    sector: 'policy_research',
    county: 'Nairobi',
    region: 'Nairobi',
    lat: -1.2921,
    lng: 36.8219,
    foundedYear: 2006,
    memberCount: 95,
    focalPerson: 'Dr. Wanjiku Gathoni',
    summary:
      'National research and policy advocacy partner translating grassroots county peace reports into County Assembly bills, NCIC briefs, and consortium funding proposals.',
    thematicFocuses: ['civic_education', 'conflict_transformation', 'disability_inclusion'],
    specializedAreas: ['civic_elections', 'disability_advocacy', 'pastoral_water_accords'],
    capacityOffers: ['policy_research', 'grant_cofunding', 'meal_impact_data'],
    capacityNeeds: ['mediation_training'],
    verified: true,
  },
  {
    id: 'hub_org_turkana_women',
    name: 'Turkana Pastoralist Women Peacebuilders',
    sector: 'cbo',
    county: 'Turkana',
    region: 'Rift Valley',
    lat: 3.119,
    lng: 35.597,
    foundedYear: 2014,
    memberCount: 410,
    focalPerson: 'Mama Akiru Lokol',
    summary:
      'Women-led cross-border peace network operating safe market corridors, early-warning SMS trees, and survivor-centered GBV referral desks in Loima and Lodwar.',
    thematicFocuses: ['women_gbv', 'conflict_transformation'],
    specializedAreas: ['gbv_prevention', 'trauma_safeguarding', 'pastoral_water_accords'],
    capacityOffers: ['gbv_safeguarding', 'mediation_training'],
    capacityNeeds: ['grant_cofunding', 'board_governance', 'meal_impact_data'],
    verified: true,
  },
  {
    id: 'hub_org_lake_youth',
    name: 'Lake Basin Youth & Boda-Boda Peace Alliance',
    sector: 'cso_network',
    county: 'Kisumu',
    region: 'Nyanza',
    lat: -0.0917,
    lng: 34.768,
    foundedYear: 2016,
    memberCount: 1120,
    focalPerson: 'Brian Odhiambo & Achieng Otieno',
    summary:
      'Youth civic alliance mobilizing commuter stage stewards, community radio fact-checkers, and cooperative enterprise clubs across Kisumu, Siaya, and Homa Bay.',
    thematicFocuses: ['youth', 'civic_education'],
    specializedAreas: ['youth_mentorship', 'civic_elections'],
    capacityOffers: ['digital_sms_ops', 'mediation_training'],
    capacityNeeds: ['grant_cofunding', 'gbv_safeguarding', 'policy_research'],
    verified: true,
  },
  {
    id: 'hub_org_coast_disability',
    name: 'Pwani Inclusive Peace & Disability Rights Network',
    sector: 'local_ngo',
    county: 'Mombasa',
    region: 'Coast',
    lat: -4.0435,
    lng: 39.6682,
    foundedYear: 2013,
    memberCount: 380,
    focalPerson: 'Fatuma Bakari & Samuel Charo',
    summary:
      'Coastal NGO ensuring persons with disabilities co-lead county peace committees, Kenyan Sign Language baraza interpretation, and accessible civic budgets.',
    thematicFocuses: ['disability_inclusion', 'civic_education', 'women_gbv'],
    specializedAreas: ['disability_advocacy', 'gbv_prevention', 'civic_elections'],
    capacityOffers: ['disability_access', 'gbv_safeguarding', 'board_governance'],
    capacityNeeds: ['grant_cofunding', 'digital_sms_ops'],
    verified: true,
  },
  {
    id: 'hub_org_tana_delta',
    name: 'Tana Delta Farmers & Herders Accord CBO',
    sector: 'cbo',
    county: 'Tana River',
    region: 'Coast',
    lat: -1.501,
    lng: 40.025,
    foundedYear: 2012,
    memberCount: 620,
    focalPerson: 'Hassan Dhadho & Esther Wambui',
    summary:
      'Joint Pokomo, Orma, and Wardei grassroots CBO maintaining seasonal riverbank watering corridors and conflict-free harvest calendars.',
    thematicFocuses: ['conflict_transformation', 'youth'],
    specializedAreas: ['pastoral_water_accords', 'youth_mentorship', 'interfaith_dialogues'],
    capacityOffers: ['mediation_training'],
    capacityNeeds: ['grant_cofunding', 'policy_research', 'disability_access'],
    verified: true,
  },
  {
    id: 'hub_org_garissa_interfaith',
    name: 'North Eastern Inter-Faith & Women Mediation Forum',
    sector: 'interfaith',
    county: 'Garissa',
    region: 'North Eastern',
    lat: -0.4532,
    lng: 39.6461,
    foundedYear: 2009,
    memberCount: 790,
    focalPerson: 'Sheikh Abdi Farah & Halima Mohamed',
    summary:
      'Inter-faith and women market committee coalition resolving commercial disputes, supporting youth counter-polarization, and mentoring ward peace monitors.',
    thematicFocuses: ['conflict_transformation', 'women_gbv', 'youth'],
    specializedAreas: ['interfaith_dialogues', 'youth_mentorship', 'gbv_prevention'],
    capacityOffers: ['mediation_training', 'gbv_safeguarding'],
    capacityNeeds: ['meal_impact_data', 'grant_cofunding'],
    verified: true,
  },
  {
    id: 'hub_org_western_gbv',
    name: 'Western Kenya Women & Safe Schools NGO',
    sector: 'local_ngo',
    county: 'Bungoma',
    region: 'Western',
    lat: 0.5635,
    lng: 34.5606,
    foundedYear: 2010,
    memberCount: 470,
    focalPerson: 'Beatrice Nekesa',
    summary:
      'Established local NGO providing GBV survivor protection pathways, community paralegal training, and CBO financial stewardship coaching across Mt. Elgon and Kakamega.',
    thematicFocuses: ['women_gbv', 'disability_inclusion', 'civic_education'],
    specializedAreas: ['gbv_prevention', 'trauma_safeguarding', 'disability_advocacy'],
    capacityOffers: ['gbv_safeguarding', 'board_governance', 'grant_cofunding'],
    capacityNeeds: ['digital_sms_ops'],
    verified: true,
  },
  {
    id: 'hub_org_uasin_civic',
    name: 'North Rift Inclusive Civic Education Trust',
    sector: 'cso_network',
    county: 'Uasin Gishu',
    region: 'Rift Valley',
    lat: 0.5143,
    lng: 35.2698,
    foundedYear: 2008,
    memberCount: 860,
    focalPerson: 'Daniel Kipchoge & Mercy Njeri',
    summary:
      'Multi-ethnic civic education and peace dividend hub facilitating county public participation barazas, accessible youth town halls, and open budget monitoring.',
    thematicFocuses: ['civic_education', 'youth', 'disability_inclusion'],
    specializedAreas: ['youth_mentorship', 'civic_elections', 'disability_advocacy'],
    capacityOffers: ['disability_access', 'meal_impact_data', 'policy_research'],
    capacityNeeds: ['gbv_safeguarding'],
    verified: true,
  },
  {
    id: 'hub_org_isiolo_youth',
    name: 'Ewaso Nyiro Youth & Disability Peace Collective',
    sector: 'cbo',
    county: 'Isiolo',
    region: 'Eastern',
    lat: 0.3556,
    lng: 37.5833,
    foundedYear: 2018,
    memberCount: 295,
    focalPerson: 'Amina Guyo & Joseph Lesuyai',
    summary:
      'Emerging grassroots collective uniting pastoralist youth and youth with disabilities to co-design flood-resilient grazing routes and accessible radio dialogues.',
    thematicFocuses: ['youth', 'disability_inclusion', 'conflict_transformation'],
    specializedAreas: ['youth_mentorship', 'disability_advocacy', 'pastoral_water_accords'],
    capacityOffers: ['digital_sms_ops', 'disability_access'],
    capacityNeeds: ['grant_cofunding', 'board_governance', 'mediation_training'],
    verified: true,
  },
  {
    id: 'hub_org_migori_interfaith',
    name: 'South Nyanza Inter-Faith & Border Cohesion Desk',
    sector: 'interfaith',
    county: 'Migori',
    region: 'Nyanza',
    lat: -1.0634,
    lng: 34.4731,
    foundedYear: 2007,
    memberCount: 640,
    focalPerson: 'Bishop Joseph Maroa & Mama Zainab Juma',
    summary:
      'Cross-border Kuria–Luo–Suba inter-faith peace council addressing border trade harmony, school safety, and women market protection.',
    thematicFocuses: ['conflict_transformation', 'women_gbv', 'civic_education'],
    specializedAreas: ['interfaith_dialogues', 'gbv_prevention', 'trauma_safeguarding'],
    capacityOffers: ['mediation_training', 'gbv_safeguarding'],
    capacityNeeds: ['policy_research', 'meal_impact_data'],
    verified: true,
  },
];

export const SEED_TEAMWORK_WORKSPACES: TeamworkWorkspaceRoom[] = [
  {
    id: 'ws_kerio_corridor',
    title: 'Kerio Valley Cross-Sector Water & School Continuity Coalition',
    county: 'Baringo',
    region: 'Rift Valley',
    thematicFocuses: ['conflict_transformation', 'youth', 'civic_education'],
    summary:
      'Self-organizing Partnership coalition pairing grassroots Kerio Valley elders with the Rift Valley Inter-Faith Dialogue Council and national policy researchers to secure dry-season watering accords and county funding.',
    synergyScore: 95,
    status: 'active',
    createdAt: '2026-10-14T08:30:00Z',
    roles: [
      {
        id: 'role_k1',
        orgId: 'hub_org_kerio_cbo',
        orgName: 'Kerio Valley Elders & Youth Mediation CBO',
        sector: 'cbo',
        focalPerson: 'Mzee Kiprotich Rotich',
        roleTitle: 'Grassroots Convenor & Ward Trust Lead',
        responsibilities: 'Convene Tiaty & Marigat elders, maintain SMS early-warning checks, and verify borehole timetables.',
      },
      {
        id: 'role_k2',
        orgId: 'hub_org_rift_interfaith',
        orgName: 'Rift Valley Inter-Faith Dialogue Council',
        sector: 'interfaith',
        focalPerson: 'Rev. Canon Peter Maina',
        roleTitle: 'Neutral Inter-Faith Mediation Co-Chair',
        responsibilities: 'Facilitate cross-community covenants and co-sign bilingual calm broadcasts.',
      },
      {
        id: 'role_k3',
        orgId: 'hub_org_nairobi_policy',
        orgName: 'Kenya Civic Peace & Devolution Policy Institute',
        sector: 'policy_research',
        focalPerson: 'Dr. Wanjiku Gathoni',
        roleTitle: 'Policy Advocacy & Co-Funding Architect',
        responsibilities: 'Translate signed accords into Baringo County CIDP water allocations and consortium grant proposals.',
      },
    ],
    tasks: [
      {
        id: 'task_k1',
        title: 'Co-draft seasonal Chemolingot–Marigat borehole rotation charter',
        assignedOrg: 'Kerio Valley Elders & Youth Mediation CBO',
        dueLabel: '18 Dec 2026',
        status: 'completed',
      },
      {
        id: 'task_k2',
        title: 'Host joint inter-faith & women elders review baraza in Kabarnet',
        assignedOrg: 'Rift Valley Inter-Faith Dialogue Council',
        dueLabel: '22 Dec 2026',
        status: 'in_progress',
      },
      {
        id: 'task_k3',
        title: 'Submit County Peace Dividend brief & solar borehole co-funding docket',
        assignedOrg: 'Kenya Civic Peace & Devolution Policy Institute',
        dueLabel: '05 Jan 2027',
        status: 'todo',
      },
    ],
    milestones: [
      { id: 'ms_k1', label: '3-sector Coalition Charter & safeguarding MOU signed', targetDate: 'Nov 2026', done: true },
      { id: 'ms_k2', label: '14 ward water committees trained on calm SMS triage', targetDate: 'Dec 2026', done: true },
      { id: 'ms_k3', label: 'County Assembly adopts shared corridor budget line', targetDate: 'Jan 2027', done: false },
    ],
    meetingNotes: [
      {
        id: 'note_k1',
        dateLabel: '08 Dec 2026 · Kabarnet Hybrid Baraza',
        recorder: 'Grace Chebet',
        orgName: 'Kerio Valley Elders & Youth Mediation CBO',
        summary:
          'All three partners reviewed dry-season water pressure data and aligned on dawn/afternoon livestock schedules plus safe school transport corridors.',
        decisions: [
          'Rift Valley Inter-Faith Council will deploy two mediators before Saturday market day.',
          'Policy Institute will circulate the draft Baringo CIDP memorandum by Friday.',
        ],
      },
    ],
    documents: [
      {
        id: 'doc_k1',
        title: 'Kerio Valley 3-Sector Coalition MOU & Accountability Matrix',
        filename: 'kerio-valley-coalition-mou-2026.md',
        fileType: 'Markdown / Policy MOU',
        sizeLabel: '18 KB',
        uploadedBy: 'Dr. Wanjiku Gathoni (Policy Institute)',
        uploadedAtLabel: '02 Dec 2026',
        notes: 'Defines transparent sub-grant sharing (65% grassroots CBO operations, 20% inter-faith mediation, 15% MEAL & advocacy).',
        contentPreview:
          '# Kerio Valley Partnership Coalition MOU\n- Grassroots CBO: Ward mobilization & borehole committees (65%)\n- Inter-Faith Council: Neutral mediation & rumor de-escalation (20%)\n- Policy Partner: County CIDP evidence & co-funding (15%)\n',
      },
      {
        id: 'doc_k2',
        title: 'Bilingual (EN/SW) Watering Point Mediation Facilitation Guide',
        filename: 'watering-corridor-facilitation-guide.txt',
        fileType: 'Facilitation Text Guide',
        sizeLabel: '12 KB',
        uploadedBy: 'Rev. Canon Peter Maina',
        uploadedAtLabel: '06 Dec 2026',
        notes: 'Step-by-step opening prayers, women-first speaking order, and written rotation sign-off sheet.',
        contentPreview:
          'WATERING CORRIDOR FACILITATION PROTOCOL\n1. Open with joint inter-faith blessing and equal seating for women & youth.\n2. Map morning and afternoon herd slots transparently.\n3. Sign ward copy for elders and SMS Nerve Centre.\n',
      },
    ],
  },
  {
    id: 'ws_lake_inclusive_civic',
    title: 'Lake Basin Youth, Women & Disability-Inclusive Civic Baraza',
    county: 'Kisumu',
    region: 'Nyanza',
    thematicFocuses: ['youth', 'women_gbv', 'disability_inclusion', 'civic_education'],
    summary:
      'Cross-sector coalition uniting Kisumu youth commuter alliances, Western Kenya GBV protection experts, and disability-access trainers to run safe, sign-language-interpreted civic forums.',
    synergyScore: 92,
    status: 'scaling',
    createdAt: '2026-09-20T10:00:00Z',
    roles: [
      {
        id: 'role_l1',
        orgId: 'hub_org_lake_youth',
        orgName: 'Lake Basin Youth & Boda-Boda Peace Alliance',
        sector: 'cso_network',
        focalPerson: 'Brian Odhiambo',
        roleTitle: 'Youth Mobilization & Civic Radio Lead',
        responsibilities: 'Coordinate 220 youth rumour-check ambassadors and ward town halls.',
      },
      {
        id: 'role_l2',
        orgId: 'hub_org_western_gbv',
        orgName: 'Western Kenya Women & Safe Schools NGO',
        sector: 'local_ngo',
        focalPerson: 'Beatrice Nekesa',
        roleTitle: 'GBV Safeguarding & Women Leadership Lead',
        responsibilities: 'Embed confidential GBV referral desks and women trader safety audits at every civic forum.',
      },
      {
        id: 'role_l3',
        orgId: 'hub_org_coast_disability',
        orgName: 'Pwani Inclusive Peace & Disability Rights Network',
        sector: 'local_ngo',
        focalPerson: 'Fatuma Bakari',
        roleTitle: 'Disability Inclusion & KSL Peer Mentor',
        responsibilities: 'Coach facilitators on Kenyan Sign Language, accessible venues, and large-print civic briefs.',
      },
    ],
    tasks: [
      {
        id: 'task_l1',
        title: 'Audit Kondele & Nyalenda baraza venues for wheelchair & KSL access',
        assignedOrg: 'Pwani Inclusive Peace & Disability Rights Network',
        dueLabel: '16 Dec 2026',
        status: 'completed',
      },
      {
        id: 'task_l2',
        title: 'Train 40 female boda-boda & market stewards on GBV referral protocol',
        assignedOrg: 'Western Kenya Women & Safe Schools NGO',
        dueLabel: '20 Dec 2026',
        status: 'in_progress',
      },
      {
        id: 'task_l3',
        title: 'Broadcast bilingual Luo/Kiswahili/English civic fact-check show',
        assignedOrg: 'Lake Basin Youth & Boda-Boda Peace Alliance',
        dueLabel: '24 Dec 2026',
        status: 'todo',
      },
    ],
    milestones: [
      { id: 'ms_l1', label: 'Accessible baraza checklist adopted across 6 Kisumu wards', targetDate: 'Nov 2026', done: true },
      { id: 'ms_l2', label: 'Zero GBV incidents & 100% referral coverage in Q4 forums', targetDate: 'Dec 2026', done: false },
    ],
    meetingNotes: [
      {
        id: 'note_l1',
        dateLabel: '05 Dec 2026 · Kisumu Steering Call',
        recorder: 'Achieng Otieno',
        orgName: 'Lake Basin Youth & Boda-Boda Peace Alliance',
        summary:
          'Confirmed two Kenyan Sign Language interpreters for the Kondele civic budget dialogue and integrated confidential GBV hotline cards into every printed agenda.',
        decisions: [
          'Share the adapted accessible baraza checklist on the Grassroots Capacity Exchange.',
        ],
      },
    ],
    documents: [
      {
        id: 'doc_l1',
        title: 'Accessible Civic Baraza & GBV Safeguarding Checklist',
        filename: 'kisumu-accessible-baraza-checklist.txt',
        fileType: 'Facilitation Checklist',
        sizeLabel: '9 KB',
        uploadedBy: 'Fatuma Bakari',
        uploadedAtLabel: '04 Dec 2026',
        notes: 'Practical venue, KSL, transport stipend, and safe-exit checklist for county forums.',
        contentPreview:
          'ACCESSIBLE BARAZA CHECKLIST\n- Step-free entry & shaded seating for elders and wheelchair users\n- Confirmed Kenyan Sign Language (KSL) interpreter & clear sightlines\n- Confidential GBV referral focal desk clearly introduced at opening\n',
      },
    ],
  },
];

export const SEED_CAPACITY_EXCHANGE: CapacityExchangeItem[] = [
  {
    id: 'cap_res_mediation_2007',
    title: 'Community Mediation & Rumour De-escalation Field Guide (EN/SW)',
    resourceType: 'mediation_guide',
    providerOrg: 'Rift Valley Inter-Faith Dialogue Council',
    providerSector: 'interfaith',
    county: 'Nakuru',
    thematicFocuses: ['conflict_transformation', 'civic_education'],
    capacityTags: ['mediation_training', 'digital_sms_ops'],
    formatLabel: 'Bilingual Playbook · 24 pp',
    sustainabilityNote: 'Peer-mentored train-the-trainer edition so local CBOs own ward mediation permanently.',
    summary:
      'Proven Kenyan inter-faith mediation guide built on PeaceNet’s 2007–2026 experience: covers rapid rumour cross-checking, elders/women co-facilitation, and calm radio scripting.',
    actionChecklist: [
      'Adapt ward contact tree with at least 2 independent monitors per location',
      'Co-facilitate sessions with one elder, one woman peacebuilder, and one youth steward',
      'Document signed local agreements in Kiswahili and English',
    ],
    peerRequestsCount: 34,
  },
  {
    id: 'cap_res_cofund_rift_coast',
    title: 'Kenya Grassroots Peace Consortium Co-Funding Window (KES 4.5M Pool)',
    resourceType: 'co_funding',
    providerOrg: 'Kenya Civic Peace & Devolution Policy Institute',
    providerSector: 'policy_research',
    county: 'Nairobi',
    thematicFocuses: ['conflict_transformation', 'youth', 'women_gbv'],
    capacityTags: ['grant_cofunding', 'policy_research', 'meal_impact_data'],
    formatLabel: 'Joint Consortium Call · Matching Sub-Grants',
    fundingCeilingKes: 'KES 750,000 – 1,500,000 per 3-partner coalition',
    deadlineLabel: 'Rolling Quarterly · Next Review 30 Jan 2027',
    sustainabilityNote: 'Requires >=60% direct grassroots CBO budget allocation and shared financial capacity coaching.',
    summary:
      'Open co-funding mechanism prioritizing Partnership cross-sector coalitions (at least 1 local CBO + 1 inter-faith or NGO partner) tackling county cohesion, shared water corridors, or civic dialogue.',
    actionChecklist: [
      'Form a 2-to-3 partner coalition in the Partnership Matchmaker',
      'Attach a transparent role assignment matrix from a Shared Teamwork Workspace',
      'Include a 12-month post-grant local sustainability plan',
    ],
    peerRequestsCount: 41,
  },
  {
    id: 'cap_res_disability_baraza',
    title: 'Disability-Inclusive Civic Baraza & KSL Facilitation Template',
    resourceType: 'facilitation_template',
    providerOrg: 'Pwani Inclusive Peace & Disability Rights Network',
    providerSector: 'local_ngo',
    county: 'Mombasa',
    thematicFocuses: ['disability_inclusion', 'civic_education'],
    capacityTags: ['disability_access'],
    formatLabel: 'Editable Agenda & Audit Pack',
    sustainabilityNote: 'Includes peer coaching hours from Mombasa disability advocates for rural CBOs.',
    summary:
      'Practical county baraza agenda, venue accessibility scorecard, large-print summary template, and Kenyan Sign Language briefing guide so persons with disabilities shape local peace accords.',
    actionChecklist: [
      'Run the 10-point venue accessibility audit 72 hours before the baraza',
      'Reserve front-row sightlines for KSL interpreters and captioning',
      'Publish post-baraza commitments in plain-language audio and large print',
    ],
    peerRequestsCount: 27,
  },
  {
    id: 'cap_res_gbv_toolkit',
    title: 'GBV Survivor-Centered Referral & Community Monitor Safeguarding Toolkit',
    resourceType: 'training_toolkit',
    providerOrg: 'Western Kenya Women & Safe Schools NGO',
    providerSector: 'local_ngo',
    county: 'Bungoma',
    thematicFocuses: ['women_gbv', 'conflict_transformation'],
    capacityTags: ['gbv_safeguarding', 'board_governance'],
    formatLabel: 'Modular Workshop Toolkit · 6 Sessions',
    sustainabilityNote: 'Builds permanent county referral directories with hospitals, legal aid, and women elders.',
    summary:
      'Hands-on training toolkit covering do-no-harm interviewing, strict PII redaction for SMS monitors, trauma-informed listening, and county medical/legal referral maps.',
    actionChecklist: [
      'Never record survivor names or phone numbers in open monitoring channels',
      'Verify county hospital, chief, and legal-aid focal contacts quarterly',
      'Train both female and male community stewards on safeguarding escalation',
    ],
    peerRequestsCount: 38,
  },
  {
    id: 'cap_res_cbo_governance',
    title: 'Grassroots CBO Financial Stewardship & Board Governance Starter Kit',
    resourceType: 'training_toolkit',
    providerOrg: 'Western Kenya Women & Safe Schools NGO',
    providerSector: 'local_ngo',
    county: 'Bungoma',
    thematicFocuses: ['civic_education', 'women_gbv'],
    capacityTags: ['board_governance', 'grant_cofunding'],
    formatLabel: 'Governance Workbook + Cashbook Templates',
    sustainabilityNote: 'Equips CBOs to qualify directly for national and county grants rather than relying on one-off aid.',
    summary:
      'Simple constitution review templates, dual-signatory petty cash logs, conflict-of-interest policies, and donor audit readiness checklists tailored for Kenyan CBOs.',
    actionChecklist: [
      'Adopt dual-signatory financial controls and quarterly member reports',
      'Maintain an updated CBO registration and board minutes file',
      'Pair with a peer NGO treasurer for one-day mock audit coaching',
    ],
    peerRequestsCount: 29,
  },
  {
    id: 'cap_res_youth_cofunding',
    title: 'County Youth & Disability Civic Innovation Micro-Grant Match (KES 2.2M)',
    resourceType: 'co_funding',
    providerOrg: 'North Rift Inclusive Civic Education Trust',
    providerSector: 'cso_network',
    county: 'Uasin Gishu',
    thematicFocuses: ['youth', 'disability_inclusion', 'civic_education'],
    capacityTags: ['grant_cofunding', 'meal_impact_data', 'disability_access'],
    formatLabel: 'Peer Co-Funding Opportunity',
    fundingCeilingKes: 'KES 250,000 – 600,000 per joint youth initiative',
    deadlineLabel: 'Open through 28 Feb 2027',
    sustainabilityNote: 'Pairs micro-grants with 6 months of peer MEAL and cooperative enterprise mentoring.',
    summary:
      'Co-funding pool supporting boda-boda peace clubs, inclusive community radio fact-checking, and youth-led county budget literacy campaigns across all 47 counties.',
    actionChecklist: [
      'Demonstrate youth and disability co-leadership on the steering team',
      'Include measurable county cohesion indicators (MEAL starter sheet)',
      'Share lessons learned back into the Grassroots Capacity Exchange',
    ],
    peerRequestsCount: 23,
  },
];

export const MATCHMAKER_PRESETS: Array<{
  id: string;
  label: string;
  challenge: CoalitionChallengeInput;
}> = [
  {
    id: 'preset_rift_water',
    label: 'Rift Valley Pastoralist Water & Grazing Accord',
    challenge: {
      title: 'Dry-Season Shared Borehole & Youth Peace Corridor in Baringo',
      summary:
        'Our grassroots CBO needs an inter-faith dialogue council to co-chair ward negotiations and a national policy partner to unlock county CIDP water funding and MEAL tracking.',
      postingOrgName: 'Kerio Valley Elders & Youth Mediation CBO',
      postingSector: 'cbo',
      county: 'Baringo',
      thematicFocuses: ['conflict_transformation', 'youth'],
      capacityNeeds: ['policy_research', 'grant_cofunding', 'mediation_training'],
    },
  },
  {
    id: 'preset_nyanza_civic',
    label: 'Nyanza Youth & Women Safe Civic Forums',
    challenge: {
      title: 'Kisumu Youth Rumour-Check & Women Safe Market Barazas',
      summary:
        'Seeking GBV safeguarding expertise, disability-inclusive facilitation, and co-funding mentorship so ward civic forums welcome youth, women traders, and persons with disabilities.',
      postingOrgName: 'Lake Basin Youth & Boda-Boda Peace Alliance',
      postingSector: 'cso_network',
      county: 'Kisumu',
      thematicFocuses: ['youth', 'women_gbv', 'civic_education'],
      capacityNeeds: ['gbv_safeguarding', 'disability_access', 'grant_cofunding'],
    },
  },
  {
    id: 'preset_coast_disability',
    label: 'Coast Disability-Inclusive Peace Policy Coalition',
    challenge: {
      title: 'Accessible County Peace Committees & Inter-Faith Sign Language Pact',
      summary:
        'Mobilizing coastal CBOs, inter-faith leaders, and national policy researchers to institutionalize disability inclusion and safeguarding across Coast county peace committees.',
      postingOrgName: 'Pwani Inclusive Peace & Disability Rights Network',
      postingSector: 'local_ngo',
      county: 'Mombasa',
      thematicFocuses: ['disability_inclusion', 'civic_education', 'conflict_transformation'],
      capacityNeeds: ['policy_research', 'mediation_training', 'grant_cofunding'],
    },
  },
];

/**
 * Pure filter for the Living Network Directory across county, thematic focus,
 * capacity needs, organization sector, and search query.
 */
export function filterPartnerDirectory(
  directory: PartnerOrgProfile[],
  filters: {
    search?: string;
    county?: string;
    sector?: PartnerSectorType | 'all';
    theme?: ThematicFocusId | 'all';
    themes?: ThematicFocusId[];
    specializedAreas?: SpecializedThematicId[];
    themeMatchMode?: 'any' | 'all';
    capacityNeed?: CapacityTagId | 'all';
  }
): PartnerOrgProfile[] {
  const q = (filters.search ?? '').trim().toLowerCase();
  const county = (filters.county ?? 'all').trim().toLowerCase();
  const sector = filters.sector ?? 'all';
  const theme = filters.theme ?? 'all';
  const themes = filters.themes ?? [];
  const specializedAreas = filters.specializedAreas ?? [];
  const themeMatchMode = filters.themeMatchMode ?? 'any';
  const capacityNeed = filters.capacityNeed ?? 'all';

  return directory.filter((org) => {
    if (county !== 'all' && org.county.toLowerCase() !== county) return false;
    if (sector !== 'all' && org.sector !== sector) return false;
    if (theme !== 'all' && !org.thematicFocuses.includes(theme)) return false;

    const orgSpecs = org.specializedAreas ?? [];
    if (themes.length > 0) {
      const ok =
        themeMatchMode === 'all'
          ? themes.every((t) => org.thematicFocuses.includes(t))
          : themes.some((t) => org.thematicFocuses.includes(t));
      if (!ok) return false;
    }

    if (specializedAreas.length > 0) {
      const ok =
        themeMatchMode === 'all'
          ? specializedAreas.every((s) => orgSpecs.includes(s))
          : specializedAreas.some((s) => orgSpecs.includes(s));
      if (!ok) return false;
    }

    if (capacityNeed !== 'all' && !org.capacityNeeds.includes(capacityNeed)) return false;
    if (q) {
      const hay = [
        org.name,
        org.county,
        org.region,
        org.focalPerson,
        org.summary,
        ...org.thematicFocuses.map((t) => THEMATIC_FOCUS_META[t].label),
        ...orgSpecs.map((s) => SPECIALIZED_THEMATIC_META[s].label),
        ...org.capacityNeeds.map((c) => CAPACITY_TAG_META[c]),
        ...org.capacityOffers.map((c) => CAPACITY_TAG_META[c]),
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

/**
 * Pure filter for the Grassroots Capacity Exchange peer-to-peer resource board.
 */
export function filterCapacityExchange(
  items: CapacityExchangeItem[],
  filters: {
    search?: string;
    resourceType?: CapacityResourceType | 'all';
    theme?: ThematicFocusId | 'all';
  }
): CapacityExchangeItem[] {
  const q = (filters.search ?? '').trim().toLowerCase();
  const resourceType = filters.resourceType ?? 'all';
  const theme = filters.theme ?? 'all';

  return items.filter((item) => {
    if (resourceType !== 'all' && item.resourceType !== resourceType) return false;
    if (theme !== 'all' && !item.thematicFocuses.includes(theme)) return false;
    if (q) {
      const hay = [
        item.title,
        item.providerOrg,
        item.county,
        item.summary,
        item.sustainabilityNote,
        ...item.capacityTags.map((c) => CAPACITY_TAG_META[c]),
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

/**
 * Pure "1+1=3 Coalition Matchmaker" engine.
 * Ranks candidate organizations by thematic overlap, capacity complementarity
 * (candidate offers directly fill the challenge's needs), geographic proximity,
 * and cross-sector diversity — selecting up to 3 complementary partners from
 * distinct institutional sectors whenever available.
 */
export function computeCoalitionMatches(
  challenge: CoalitionChallengeInput,
  directory: PartnerOrgProfile[]
): CoalitionMatchResult {
  const countyInfo =
    findKenyaCounty47(challenge.county) ??
    ALL_47_KENYA_COUNTIES.find((c) => c.county === 'Nakuru') ??
    ALL_47_KENYA_COUNTIES[0];

  const postingNameLower = challenge.postingOrgName.trim().toLowerCase();

  const scoredCandidates: MatchedCoalitionPartner[] = directory
    .filter((org) => org.name.trim().toLowerCase() !== postingNameLower)
    .map((org) => {
      const distanceKm = Math.round(
        haversineKm(countyInfo.lat, countyInfo.lng, org.lat, org.lng) * 10
      ) / 10;

      const matchedThemes = challenge.thematicFocuses.filter((t) =>
        org.thematicFocuses.includes(t)
      );
      const filledNeeds = challenge.capacityNeeds.filter((need) =>
        org.capacityOffers.includes(need)
      );

      // Geographic score (closer or same region scores highest; national policy institutes stay eligible)
      let geoScore = 10;
      if (org.county.toLowerCase() === countyInfo.county.toLowerCase()) {
        geoScore = 30;
      } else if (org.region === countyInfo.region) {
        geoScore = 24;
      } else if (distanceKm <= 220) {
        geoScore = 18;
      } else if (org.sector === 'policy_research') {
        geoScore = 22; // National policy partners support all 47 counties
      }

      const themeScore = Math.min(28, matchedThemes.length * 14);
      const capacityScore = Math.min(34, filledNeeds.length * 17);
      const diversityBonus = org.sector !== challenge.postingSector ? 12 : 4;

      const totalScore = Math.min(99, Math.max(42, geoScore + themeScore + capacityScore + diversityBonus));

      return {
        org,
        score: totalScore,
        distanceKm,
        matchedThemes,
        filledNeeds,
        proposedRole: PARTNER_SECTOR_META[org.sector].defaultRole,
      };
    })
    .sort((a, b) => b.score - a.score || a.distanceKm - b.distanceKm);

  // Select up to 3 partners maximizing cross-sector 1+1=3 diversity
  const selected: MatchedCoalitionPartner[] = [];
  const usedSectors = new Set<PartnerSectorType>([challenge.postingSector]);

  // First pass: pick strongest candidates from distinct sectors
  for (const candidate of scoredCandidates) {
    if (selected.length >= 3) break;
    if (!usedSectors.has(candidate.org.sector)) {
      selected.push(candidate);
      usedSectors.add(candidate.org.sector);
    }
  }
  // Second pass: top up to 3 if needed
  for (const candidate of scoredCandidates) {
    if (selected.length >= 3) break;
    if (!selected.some((s) => s.org.id === candidate.org.id)) {
      selected.push(candidate);
      usedSectors.add(candidate.org.sector);
    }
  }

  const avgPartnerScore =
    selected.length === 0
      ? 70
      : Math.round(selected.reduce((sum, p) => sum + p.score, 0) / selected.length);
  const sectorCount = usedSectors.size;
  const coveredNeeds = new Set<CapacityTagId>();
  for (const p of selected) {
    for (const n of p.filledNeeds) {
      coveredNeeds.add(n);
    }
  }
  const needCoverageRatio =
    challenge.capacityNeeds.length === 0
      ? 1
      : coveredNeeds.size / challenge.capacityNeeds.length;
  const collectiveBonus = Math.round(needCoverageRatio * 14) + (sectorCount >= 3 ? 8 : 3);
  const synergyScore = Math.min(99, avgPartnerScore + collectiveBonus);

  const partnerLabels = selected.map(
    (p) => `${p.org.name} (${PARTNER_SECTOR_META[p.org.sector].shortLabel})`
  );

  const trimmedTitle = challenge.title.trim() || 'Cross-Sector Peace Coalition';
  const emergentCoalitionTitle = trimmedTitle
    .toLowerCase()
    .includes(countyInfo.county.toLowerCase())
    ? trimmedTitle
    : `${countyInfo.county} ${trimmedTitle}`;

  const collisionSummary =
    selected.length >= 2
      ? `Partnership Cross-Sector Coalition (${sectorCount} sectors united): Pairing ${
          challenge.postingOrgName || 'your organization'
        } in ${countyInfo.county} with ${partnerLabels.join(' + ')} closes key capacity gaps while grounding policy and mediation in local community trust.`
      : `Collaborative Peace Coalition in ${countyInfo.county}: Connecting local community leadership with verified PeaceNet Kenya partner capacity.`;

  return {
    id: `coalition_match_${countyInfo.code}_${selected.map((p) => p.org.id).join('_') || 'local'}`,
    challenge: {
      ...challenge,
      county: countyInfo.county,
    },
    region: countyInfo.region,
    synergyScore,
    sectorCount,
    emergentCoalitionTitle,
    collisionSummary,
    partners: selected,
  };
}

/**
 * Converts a 1+1=3 Coalition Matchmaker recommendation into a ready-to-run
 * Shared Teamwork Workspace with transparent role assignments, initial tasks,
 * milestones, and starter charter document.
 */
export function buildWorkspaceFromMatch(match: CoalitionMatchResult): TeamworkWorkspaceRoom {
  const id = `ws_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const roles: WorkspaceRoleAssignment[] = [
    {
      id: `${id}_r0`,
      orgId: 'posting_org',
      orgName: match.challenge.postingOrgName.trim() || 'Originating Member Org',
      sector: match.challenge.postingSector,
      focalPerson: 'Originating Focal Point',
      roleTitle: 'Coalition Initiator & Local Anchor',
      responsibilities: `Anchor ward mobilization in ${match.challenge.county} County and coordinate shared workspace updates.`,
    },
    ...match.partners.map((p, idx) => ({
      id: `${id}_r${idx + 1}`,
      orgId: p.org.id,
      orgName: p.org.name,
      sector: p.org.sector,
      focalPerson: p.org.focalPerson,
      roleTitle: p.proposedRole,
      responsibilities:
        p.filledNeeds.length > 0
          ? `Contribute ${p.filledNeeds.map((n) => CAPACITY_TAG_META[n]).join(', ')} alongside local partners.`
          : `Support ${match.challenge.county} coalition coordination and peer review.`,
    })),
  ];

  const usedNeeds = new Set<CapacityTagId>();
  const partnerTasks: WorkspaceTaskItem[] = match.partners.slice(0, 3).map((p, idx) => {
    const uniqueNeed = p.filledNeeds.find((n) => !usedNeeds.has(n));
    let title: string;
    if (uniqueNeed) {
      usedNeeds.add(uniqueNeed);
      title = `Deliver ${CAPACITY_TAG_META[uniqueNeed]} toolkit for ${match.challenge.county} partners`;
    } else if (p.org.sector === 'interfaith') {
      title = `Convene neutral inter-faith dialogue circle in ${match.challenge.county}`;
    } else if (p.org.sector === 'policy_research') {
      title = `Draft ${match.challenge.county} County policy brief & co-funding budget`;
    } else {
      title = `Co-facilitate ${match.challenge.county} ward mobilization & partner charter`;
    }
    return {
      id: `${id}_t${idx + 2}`,
      title,
      assignedOrg: p.org.name,
      dueLabel: idx === 0 ? 'Week 1' : idx === 1 ? 'Week 2' : 'Week 3',
      status: 'todo' as WorkspaceTaskStatus,
    };
  });

  const tasks: WorkspaceTaskItem[] = [
    {
      id: `${id}_t1`,
      title: `Host 45-minute Partnership kickoff alignment call for ${match.challenge.county} coalition`,
      assignedOrg: roles[0].orgName,
      dueLabel: 'Within 48 hours',
      status: 'in_progress',
    },
    ...partnerTasks,
  ];

  const milestones: WorkspaceMilestone[] = [
    {
      id: `${id}_m1`,
      label: 'Transparent partner roles & safeguarding charter ratified',
      targetDate: 'Week 1',
      done: true,
    },
    {
      id: `${id}_m2`,
      label: `Joint community baraza / dialogue convened in ${match.challenge.county}`,
      targetDate: 'Week 3',
      done: false,
    },
    {
      id: `${id}_m3`,
      label: 'Shared toolkit & lessons published to Grassroots Capacity Exchange',
      targetDate: 'Month 2',
      done: false,
    },
  ];

  return {
    id,
    title: match.emergentCoalitionTitle,
    county: match.challenge.county,
    region: match.region,
    thematicFocuses: match.challenge.thematicFocuses,
    summary: match.collisionSummary,
    synergyScore: match.synergyScore,
    status: 'forming',
    createdAt: new Date().toISOString(),
    roles,
    tasks,
    milestones,
    meetingNotes: [
      {
        id: `${id}_n1`,
        dateLabel: 'Kickoff Log · Today',
        recorder: roles[0].focalPerson,
        orgName: roles[0].orgName,
        summary: `Coalition workspace launched via Partnership Matchmaker (${match.synergyScore}% synergy) for "${match.challenge.title}".`,
        decisions: [
          `Confirm focal leads across all ${roles.length} partner organizations.`,
          'Upload local ward contact list and draft MOU into Shared Documents.',
        ],
      },
    ],
    documents: [
      {
        id: `${id}_d1`,
        title: `${match.challenge.county} Coalition Launch Charter`,
        filename: `${match.challenge.county.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-coalition-charter.md`,
        fileType: 'Starter Charter (MD)',
        sizeLabel: '4 KB',
        uploadedBy: roles[0].orgName,
        uploadedAtLabel: 'Just now',
        notes: 'Auto-generated transparent partnership charter with role assignments and safeguarding principles.',
        contentPreview: `# ${match.emergentCoalitionTitle}\n\n${match.collisionSummary}\n\n## Partner Roles\n${roles
          .map((r) => `- ${r.orgName} (${r.roleTitle}): ${r.responsibilities}`)
          .join('\n')}\n`,
      },
    ],
  };
}

const ALLOWED_DOC_EXTENSIONS = new Set([
  'pdf',
  'doc',
  'docx',
  'txt',
  'md',
  'csv',
  'xlsx',
  'pptx',
]);

/**
 * Validates and sanitizes an uploaded shared workspace document's metadata.
 */
export function sanitizeSharedDocumentUpload(input: {
  filename: string;
  sizeBytes: number;
  title?: string;
}): { ok: true; safeFilename: string; extension: string; sizeLabel: string } | { ok: false; error: string } {
  const MAX_BYTES = 5 * 1024 * 1024; // 5 MB
  const cleanedName = input.filename
    .replace(/[/\\?%*:|"<>]/g, '-')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .trim();

  if (!cleanedName || !cleanedName.includes('.')) {
    return { ok: false, error: 'Please choose a valid file with a standard document extension.' };
  }

  const ext = cleanedName.split('.').pop()?.toLowerCase() ?? '';
  if (!ALLOWED_DOC_EXTENSIONS.has(ext)) {
    return {
      ok: false,
      error: `Unsupported file type (.${ext}). Allowed formats: PDF, DOCX, TXT, MD, CSV, XLSX, PPTX.`,
    };
  }

  if (input.sizeBytes <= 0 || input.sizeBytes > MAX_BYTES) {
    return { ok: false, error: 'File must be between 1 byte and 5 MB.' };
  }

  const sizeLabel =
    input.sizeBytes >= 1024 * 1024
      ? `${(input.sizeBytes / (1024 * 1024)).toFixed(1)} MB`
      : `${Math.max(1, Math.round(input.sizeBytes / 1024))} KB`;

  return {
    ok: true,
    safeFilename: cleanedName.slice(0, 120),
    extension: ext.toUpperCase(),
    sizeLabel,
  };
}
