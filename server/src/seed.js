import dotenv from 'dotenv';
import { pathToFileURL } from 'node:url';
import { connectDB } from './config/db.js';
import User from './models/User.js';
import Organization from './models/Organization.js';
import FieldReport from './models/FieldReport.js';
import PeaceMapEvent from './models/PeaceMapEvent.js';
import CoalitionProject from './models/CoalitionProject.js';
import InclusiveForum from './models/InclusiveForum.js';
import SustainabilityMetric from './models/SustainabilityMetric.js';
import CollisionLink from './models/CollisionLink.js';
import CollaborationTask from './models/CollaborationTask.js';
import NerveCentreAlert from './models/NerveCentreAlert.js';
import SmsDispatch from './models/SmsDispatch.js';
import WorkspaceMessage from './models/WorkspaceMessage.js';
import AuditLog from './models/AuditLog.js';

dotenv.config();

const DEMO_USERS = [
  {
    name: 'David Kibet (Field Monitor)',
    email: 'monitor@peacenetkenya.org',
    role: 'field_monitor',
    county: 'Baringo',
    languagePref: 'en',
  },
  {
    name: 'Rev. Canon Peter Maina (CSO Partner)',
    email: 'partner@peacenetkenya.org',
    role: 'cso_partner',
    county: 'Nakuru',
    organizationId: 'org_rift_interfaith',
    languagePref: 'en',
  },
  {
    name: 'Dr. Wanjiku Gathoni (Policy Researcher)',
    email: 'researcher@peacenetkenya.org',
    role: 'policy_researcher',
    county: 'Nairobi',
    languagePref: 'en',
  },
  {
    name: 'PeaceNet National Secretariat Admin',
    email: 'admin@peacenetkenya.org',
    role: 'admin',
    county: 'Nairobi',
    organizationId: 'org_nairobi_urban_peace',
    languagePref: 'en',
  },
];

const SEED_ORGANIZATIONS = [
  {
    externalId: 'org_rift_interfaith',
    name: 'Rift Valley Inter-Faith Peace Council',
    orgType: 'interfaith',
    county: 'Nakuru',
    region: 'Rift Valley',
    lat: -0.285,
    lng: 36.066,
    focusAreas: ['Inter-Faith Dialogue', 'Election Cohesion', 'Elders Mediation', 'Land Harmony'],
    verified: true,
    memberCount: 1420,
    ownerId: 'seed_peacenet',
  },
  {
    externalId: 'org_turkana_women',
    name: 'Turkana Pastoralist Women Peacebuilders',
    orgType: 'women_peace_council',
    county: 'Turkana',
    region: 'Rift Valley',
    lat: 3.122,
    lng: 35.61,
    focusAreas: ['Pastoral Grazing Corridors', 'Water Sharing', 'Cross-Border Early Warning', 'Livelihood Recovery'],
    verified: true,
    memberCount: 680,
    ownerId: 'seed_peacenet',
  },
  {
    externalId: 'org_baringo_elders',
    name: 'Kerio Valley Elders & Youth Mediation CBO',
    orgType: 'cbo',
    county: 'Baringo',
    region: 'Rift Valley',
    lat: 0.491,
    lng: 35.942,
    focusAreas: ['Livestock Corridors', 'Youth Inclusion', 'Intercommunal Dialogue', 'Climate Water'],
    verified: true,
    memberCount: 510,
    ownerId: 'seed_peacenet',
  },
  {
    externalId: 'org_tana_delta_cbo',
    name: 'Tana Delta Farmers & Herders Accord Network',
    orgType: 'cbo',
    county: 'Tana River',
    region: 'Coast',
    lat: -1.482,
    lng: 40.02,
    focusAreas: ['Water & Riverbed Access', 'Grazing Timetables', 'Climate Peace', 'Local Mediation'],
    verified: true,
    memberCount: 890,
    ownerId: 'seed_peacenet',
  },
  {
    externalId: 'org_garissa_faith',
    name: 'North Eastern Inter-Faith Harmony Forum',
    orgType: 'interfaith',
    county: 'Garissa',
    region: 'North Eastern',
    lat: -0.458,
    lng: 39.648,
    focusAreas: ['Inter-Faith Dialogue', 'Cross-Border Trade Peace', 'Youth Resilience', 'Civic Governance'],
    verified: true,
    memberCount: 1120,
    ownerId: 'seed_peacenet',
  },
  {
    externalId: 'org_lake_basin_youth',
    name: 'Lake Basin Youth Civic Peace Alliance',
    orgType: 'youth_network',
    county: 'Kisumu',
    region: 'Nyanza',
    lat: -0.102,
    lng: 34.756,
    focusAreas: ['Youth Inclusion', 'Civic Election Peace', 'Community Media', 'Livelihood Cooperatives'],
    verified: true,
    memberCount: 940,
    ownerId: 'seed_peacenet',
  },
  {
    externalId: 'org_isiolo_pastoral_ngo',
    name: 'Waso Basin Climate & Peace Initiative',
    orgType: 'ngo',
    county: 'Isiolo',
    region: 'Eastern',
    lat: 0.362,
    lng: 37.59,
    focusAreas: ['Climate Water', 'Pastoralist Corridors', 'Drought Early Warning', 'Women Mediation'],
    verified: true,
    memberCount: 430,
    ownerId: 'seed_peacenet',
  },
  {
    externalId: 'org_pwani_women',
    name: 'Pwani Inter-Faith Women Peace Network',
    orgType: 'women_peace_council',
    county: 'Mombasa',
    region: 'Coast',
    lat: -4.048,
    lng: 39.662,
    focusAreas: ['Inter-Faith Dialogue', 'Youth Inclusion', 'Civic Peace', 'Family Livelihoods'],
    verified: true,
    memberCount: 765,
    ownerId: 'seed_peacenet',
  },
  {
    externalId: 'org_elgon_peace_cbo',
    name: 'Mt. Elgon Land & Youth Reconciliation CBO',
    orgType: 'cbo',
    county: 'Bungoma',
    region: 'Western',
    lat: 0.568,
    lng: 34.565,
    focusAreas: ['Land Harmony', 'Cross-Border Trade', 'Youth Inclusion', 'Elders Mediation'],
    verified: true,
    memberCount: 540,
    ownerId: 'seed_peacenet',
  },
  {
    externalId: 'org_central_civic_trust',
    name: 'Mt. Kenya Civic Baraza & Cooperative Trust',
    orgType: 'ngo',
    county: 'Nyeri',
    region: 'Central',
    lat: -0.419,
    lng: 36.952,
    focusAreas: ['Civic Governance', 'Water Sharing', 'Youth Livelihoods', 'Inter-Faith Dialogue'],
    verified: true,
    memberCount: 620,
    ownerId: 'seed_peacenet',
  },
  {
    externalId: 'org_nairobi_urban_peace',
    name: 'Nairobi Urban Wards Peace & Civic Dialogue Hub',
    orgType: 'interfaith',
    county: 'Nairobi',
    region: 'Nairobi',
    lat: -1.2921,
    lng: 36.8219,
    focusAreas: ['Civic Election Peace', 'Youth Inclusion', 'Inter-Faith Dialogue', 'Community Media'],
    verified: true,
    memberCount: 1850,
    ownerId: 'seed_peacenet',
  },
];

const SEED_FIELD_REPORTS = [
  {
    externalId: 'rep_baringo_water_01',
    title: 'Dry-season borehole queuing pressure along Marigat–Tiaty corridor',
    summary:
      'Field monitors report rising pastoralist herd convergence near two community boreholes after delayed rains. Local elders requested an early negotiated watering schedule before weekend market day.',
    county: 'Baringo',
    subCounty: 'Marigat',
    lat: 0.471,
    lng: 35.981,
    category: 'climate_water',
    priority: 'urgent',
    channel: 'sms_ussd',
    status: 'new',
    authorId: 'monitor_kibet',
    authorName: 'D. Kibet (SMS #4021)',
    visibility: 'public',
  },
  {
    externalId: 'rep_tana_grazing_02',
    title: 'Seasonal riverbank corridor scheduling requested in Garsen ward',
    summary:
      'Smallholder farmers and returning pastoralist families jointly flagged overlapping morning access hours along the lower Tana watering points. Both communities expressed readiness for a CBO-hosted timetable.',
    county: 'Tana River',
    subCounty: 'Garsen',
    lat: -1.515,
    lng: 40.041,
    category: 'resource_grazing',
    priority: 'elevated',
    channel: 'offline_pwa',
    status: 'linked_taskforce',
    authorId: 'monitor_halima',
    authorName: 'H. Dhadho (Offline PWA)',
    visibility: 'public',
  },
  {
    externalId: 'rep_turkana_border_03',
    title: 'Cross-border market dialogue proposal at Loima–Uganda livestock route',
    summary:
      'Women traders and youth peace scouts at Loima market reported peaceful trade volumes but noted rumors around dry-season pasture boundaries that would benefit from an inter-faith town hall.',
    county: 'Turkana',
    subCounty: 'Loima',
    lat: 3.095,
    lng: 35.565,
    category: 'cross_border',
    priority: 'elevated',
    channel: 'sms_ussd',
    status: 'new',
    authorId: 'monitor_ekiru',
    authorName: 'M. Ekiru (SMS #1189)',
    visibility: 'public',
  },
  {
    externalId: 'rep_nakuru_civic_04',
    title: 'Positive inter-ward youth sports & civic dialogue held in Molo',
    summary:
      'Over 240 young people and religious leaders from four neighboring wards met to co-draft a peaceful civic engagement pledge ahead of local budget public participation hearings.',
    county: 'Nakuru',
    subCounty: 'Molo',
    lat: -0.248,
    lng: 35.732,
    category: 'intercommunal_dialogue',
    priority: 'observe',
    channel: 'partner_portal',
    status: 'resolved',
    authorId: 'monitor_wanjiku',
    authorName: 'E. Wanjiku (Partner Desk)',
    visibility: 'public',
  },
  {
    externalId: 'rep_kisumu_youth_05',
    title: 'Boda-boda & market youth cooperative seeking mediation on stage boundaries',
    summary:
      'Youth representatives in Kisumu Central requested a neutral civic facilitator to harmonize commuter stage schedules and prevent rumor-driven friction near Kondele market.',
    county: 'Kisumu',
    subCounty: 'Kisumu Central',
    lat: -0.088,
    lng: 34.775,
    category: 'youth_inclusion',
    priority: 'elevated',
    channel: 'voice_desk',
    status: 'triaged',
    authorId: 'monitor_otieno',
    authorName: 'J. Otieno (Voice Desk)',
    visibility: 'public',
  },
];

const SEED_PEACE_EVENTS = [
  {
    externalId: 'evt_tana_accord',
    title: 'Garsen Dry-Season River Corridor Accord',
    eventType: 'peace_accord',
    county: 'Tana River',
    lat: -1.505,
    lng: 40.032,
    status: 'verified_accord',
    linkedReportId: 'rep_tana_grazing_02',
    participantsCount: 185,
    emergentOutcome: 'Signed alternating dawn/afternoon water corridor access protecting 14 riverside farms and 6 herding routes.',
  },
  {
    externalId: 'evt_nakuru_interfaith',
    title: 'Molo Inter-Faith Civic Cohesion Baraza',
    eventType: 'dialogue_session',
    county: 'Nakuru',
    lat: -0.252,
    lng: 35.738,
    status: 'verified_accord',
    linkedReportId: 'rep_nakuru_civic_04',
    participantsCount: 240,
    emergentOutcome: 'Four wards adopted a joint community rumor-verification SMS desk staffed by youth and church/mosque volunteers.',
  },
  {
    externalId: 'evt_isiolo_water',
    title: 'Waso Basin Joint Borehole & Rangeland Compact',
    eventType: 'resource_sharing',
    county: 'Isiolo',
    lat: 0.358,
    lng: 37.584,
    status: 'active',
    participantsCount: 310,
    emergentOutcome: 'Solar borehole maintenance fund shared by 3 pastoral associations with zero water-point disputes in 90 days.',
  },
  {
    externalId: 'evt_baringo_watch',
    title: 'Marigat–Tiaty Borehole Queue Early Warning',
    eventType: 'early_warning',
    county: 'Baringo',
    lat: 0.471,
    lng: 35.981,
    status: 'monitoring',
    linkedReportId: 'rep_baringo_water_01',
    participantsCount: 64,
    emergentOutcome: 'Awaiting rapid dialogue taskforce activation via Kerio Valley Elders & Rift Inter-Faith partners.',
  },
  {
    externalId: 'evt_garissa_trade',
    title: 'Garissa–Lagdera Cross-Community Market Peace Circle',
    eventType: 'dialogue_session',
    county: 'Garissa',
    lat: -0.452,
    lng: 39.644,
    status: 'active',
    participantsCount: 150,
    emergentOutcome: 'Inter-faith elders and women traders established joint market dispute mediation every Thursday.',
  },
  {
    externalId: 'evt_turkana_loima',
    title: 'Loima Pastoralist Women Early-Warning Exchange',
    eventType: 'dialogue_session',
    county: 'Turkana',
    lat: 3.104,
    lng: 35.588,
    status: 'monitoring',
    linkedReportId: 'rep_turkana_border_03',
    participantsCount: 95,
    emergentOutcome: 'Monthly cross-border grazing intelligence shared via low-bandwidth Kiswahili SMS bulletins.',
  },
];

const SEED_COALITION_PROJECTS = [
  {
    externalId: 'proj_kerio_water_peace',
    title: 'Kerio Valley Shared Water & School Continuity Coalition',
    description:
      'Unites local elders, women peace monitors, and county water engineers to co-manage solarized boreholes while keeping border primary schools open throughout dry seasons.',
    county: 'Baringo',
    leadOrgId: 'org_baringo_elders',
    partnerOrgIds: ['org_rift_interfaith', 'org_turkana_women'],
    status: 'active',
    beneficiaries: 14800,
    sdgTags: ['SDG 16 Peace', 'SDG 6 Clean Water', 'SDG 4 Education'],
  },
  {
    externalId: 'proj_tana_delta_accord',
    title: 'Tana Delta Regenerative Grazing & Harvest Corridor',
    description:
      'Pairs farmer cooperatives with nomadic herding families to map seasonal river access corridors and train 120 community mediators in Kiswahili and Pokomo/Orma.',
    county: 'Tana River',
    leadOrgId: 'org_tana_delta_cbo',
    partnerOrgIds: ['org_pwani_women', 'org_garissa_faith'],
    status: 'scaling',
    beneficiaries: 22400,
    sdgTags: ['SDG 16 Peace', 'SDG 13 Climate', 'SDG 2 Food Security'],
  },
  {
    externalId: 'proj_lake_youth_livelihoods',
    title: 'Lake Basin Youth Civic Media & Cooperative Peace Fund',
    description:
      'Combines rumor-verification community radio with joint youth enterprise micro-grants across Kisumu and neighboring wards to turn civic dialogue into shared economic stakes.',
    county: 'Kisumu',
    leadOrgId: 'org_lake_basin_youth',
    partnerOrgIds: ['org_rift_interfaith'],
    status: 'active',
    beneficiaries: 9650,
    sdgTags: ['SDG 16 Peace', 'SDG 8 Decent Work', 'SDG 5 Gender'],
  },
  {
    externalId: 'proj_waso_drought_diplomacy',
    title: 'Waso Basin Climate Diplomacy & Early Action Network',
    description:
      'Links county meteorological dry-spell forecasts directly to inter-faith peace committees in Isiolo and Marsabit so pasture agreements are signed 60 days ahead of drought peaks.',
    county: 'Isiolo',
    leadOrgId: 'org_isiolo_pastoral_ngo',
    partnerOrgIds: ['org_garissa_faith', 'org_turkana_women'],
    status: 'scaling',
    beneficiaries: 18300,
    sdgTags: ['SDG 13 Climate', 'SDG 16 Peace', 'SDG 17 Partnerships'],
  },
];

const SEED_FORUMS = [
  {
    externalId: 'forum_baringo_water',
    title: 'Ratiba ya Pamoja ya Maji Marigat–Tiaty / Shared Dry-Season Water Timetable',
    prompt:
      'How can pastoralist elders, women water-committee leads, and youth scouts structure fair morning/afternoon borehole windows during the December dry spell?',
    county: 'Baringo',
    language: 'bilingual',
    participantGroups: ['Women Water Committees', 'Council of Elders', 'Youth Scouts', 'Inter-Faith Clerics'],
    consensusSummary:
      'Early consensus supports dedicated dawn hours for household domestic collection followed by staggered community herd rotations monitored jointly by youth pairs.',
    status: 'open',
    replyCount: 34,
  },
  {
    externalId: 'forum_tana_corridor',
    title: 'Mkataba wa Njia za Mifugo na Wakulima — Garsen Delta',
    prompt:
      'Reviewing boundary markers and solar beacon placements agreed between Garsen irrigation farmers and seasonal herders.',
    county: 'Tana River',
    language: 'sw',
    participantGroups: ['Farmers Co-op', 'Pastoralist Elders', 'Women Peacebuilders', 'Sub-County Peace Committee'],
    consensusSummary:
      'Accord adopted with 14 marked corridor corridors and weekly SMS check-ins through PeaceNet field monitors.',
    status: 'accord_adopted',
    replyCount: 52,
  },
  {
    externalId: 'forum_kisumu_youth',
    title: 'Harmonic Commuter Stages & Youth Civic Pledge — Kisumu Central',
    prompt:
      'Co-designing a transparent, youth-led dispute desk for market traders and boda-boda associations ahead of county budget forums.',
    county: 'Kisumu',
    language: 'en',
    participantGroups: ['Boda-Boda Youth', 'Market Women Traders', 'Inter-Faith Youth', 'CSO Mediators'],
    consensusSummary:
      'Drafting a 5-point peaceful stage rotation charter with bi-weekly accountability sessions at the community hall.',
    status: 'synthesizing',
    replyCount: 27,
  },
];

const SEED_METRICS = [
  {
    externalId: 'met_school_continuity',
    county: 'Baringo',
    period: '2026 Q4',
    indicator: 'Uninterrupted Rural Primary School Days in Peace Corridors',
    category: 'cohesion',
    value: 94,
    baseline: 71,
    target: 98,
    unit: '% school days',
  },
  {
    externalId: 'met_water_treaties',
    county: 'Tana River',
    period: '2026 Q4',
    indicator: 'Active Shared Water & Grazing Corridor Agreements Honored',
    category: 'climate_peace',
    value: 14,
    baseline: 4,
    target: 16,
    unit: 'corridors',
  },
  {
    externalId: 'met_women_mediation',
    county: 'Turkana',
    period: '2026 Q4',
    indicator: 'Women & Youth Participation Share in Local Peace Committees',
    category: 'inclusion',
    value: 46,
    baseline: 22,
    target: 50,
    unit: '% delegates',
  },
  {
    externalId: 'met_market_recovery',
    county: 'Garissa',
    period: '2026 Q4',
    indicator: 'Weekly Cross-Community Livestock Market Trade Continuity',
    category: 'livelihood',
    value: 91,
    baseline: 68,
    target: 95,
    unit: '% market weeks',
  },
  {
    externalId: 'met_rumor_response',
    county: 'Nakuru',
    period: '2026 Q4',
    indicator: 'Early-Warning Signals Linked to Inter-Faith Taskforce Within 6h',
    category: 'cohesion',
    value: 84,
    baseline: 42,
    target: 90,
    unit: '% signals <6h',
  },
  {
    externalId: 'met_rangeland_restored',
    county: 'Isiolo',
    period: '2026 Q4',
    indicator: 'Communal Rangeland Managed Under Joint Peace-Climate Compacts',
    category: 'climate_peace',
    value: 38500,
    baseline: 12000,
    target: 45000,
    unit: 'hectares',
  },
];

const SEED_COLLISION_LINKS = [
  {
    externalId: 'col_tana_01',
    sourceType: 'field_report',
    sourceId: 'rep_tana_grazing_02',
    targetType: 'organization',
    targetId: 'org_tana_delta_cbo',
    emergentTitle: 'Tana River Joint Grazing & Water Corridor Taskforce',
    emergentType: 'shared_resource_corridor',
    county: 'Tana River',
    synergyScore: 94,
    rationale:
      'Peace Service Operations: Pairing the Garsen offline PWA field report with Tana Delta Farmers & Herders Accord Network yielded a signed 14-corridor dry-season timetable.',
    status: 'activated',
  },
  {
    externalId: 'col_nakuru_02',
    sourceType: 'inclusive_forum',
    sourceId: 'forum_tana_corridor',
    targetType: 'coalition_project',
    targetId: 'proj_tana_delta_accord',
    emergentTitle: 'Garsen Community Peace Accord & Livelihood Protection Compact',
    emergentType: 'community_peace_accord',
    county: 'Tana River',
    synergyScore: 91,
    rationale:
      'Peace Service Operations: Forum consensus among farmers and herders unlocked scaling grant support and trained 120 bilingual community mediators.',
    status: 'completed',
  },
  {
    externalId: 'col_kisumu_03',
    sourceType: 'field_report',
    sourceId: 'rep_kisumu_youth_05',
    targetType: 'coalition_project',
    targetId: 'proj_lake_youth_livelihoods',
    emergentTitle: 'Kisumu Youth Commuter Stage & Civic Media Compact',
    emergentType: 'peace_dividend_brief',
    county: 'Kisumu',
    synergyScore: 87,
    rationale:
      'Peace Service Operations: Connecting Kondele youth feedback to Lake Basin Youth Civic Peace Alliance turns stage disputes into cooperative savings & mediation.',
    status: 'activated',
  },
];

const SEED_COLLABORATION_TASKS = [
  {
    externalId: 'task_baringo_dispatch_01',
    sourceReportId: 'rep_baringo_water_01',
    county: 'Baringo',
    region: 'Rift Valley',
    title: 'Convene Kerio Valley Elders & Youth Mediation CBO for Marigat borehole schedule',
    titleSw: 'Shirikisha Kerio Valley Elders kwa ratiba ya kisima cha Marigat',
    description:
      'Dispatch Kerio Valley Elders & Youth Mediation CBO (5.1 km) alongside Rift Valley Inter-Faith Peace Council to convene a dawn/afternoon watering timetable ahead of weekend market day.',
    moduleBridge: 'cso_rapid_dispatch',
    assignedOrgId: 'org_baringo_elders',
    assignedOrgName: 'Kerio Valley Elders & Youth Mediation CBO',
    linkedProjectId: 'proj_kerio_water_peace',
    linkedProjectTitle: 'Kerio Valley Shared Water & School Continuity Coalition',
    priority: 'urgent',
    dueWindowHours: 6,
    synergyScore: 95,
    status: 'in_progress',
    checklist: [
      { id: 'c_bar_1', label: 'Verify borehole queue pressure with Marigat SMS monitor', done: true },
      { id: 'c_bar_2', label: 'Brief Kerio Valley Elders & Women Water Committee leads', done: true },
      { id: 'c_bar_3', label: 'Publish negotiated watering hours to Baringo County Heatmap', done: false },
    ],
  },
  {
    externalId: 'task_tana_coalition_02',
    collisionLinkId: 'col_tana_01',
    sourceReportId: 'rep_tana_grazing_02',
    county: 'Tana River',
    region: 'Coast',
    title: 'Align Tana Delta Regenerative Grazing Corridor toolkit to Garsen ward',
    titleSw: 'Oanisha vifaa vya Mradi wa Tana Delta kwa wadi ya Garsen',
    description:
      'Bridge the Garsen riverbank corridor signal into the scaling coalition project (SDG 16 Peace, SDG 13 Climate) with solar beacons and bilingual Kiswahili/Pokomo/Orma mediator dispatch.',
    moduleBridge: 'coalition_project_bridge',
    assignedOrgId: 'org_tana_delta_cbo',
    assignedOrgName: 'Tana Delta Farmers & Herders Accord Network',
    linkedProjectId: 'proj_tana_delta_accord',
    linkedProjectTitle: 'Tana Delta Regenerative Grazing & Harvest Corridor',
    priority: 'elevated',
    dueWindowHours: 24,
    synergyScore: 94,
    status: 'assigned',
    checklist: [
      { id: 'c_tana_1', label: 'Confirm 14 marked riverbank access points with farmers co-op', done: true },
      { id: 'c_tana_2', label: 'Distribute Kiswahili corridor timetable cards to herding elders', done: false },
    ],
  },
  {
    externalId: 'task_turkana_forum_03',
    sourceReportId: 'rep_turkana_border_03',
    county: 'Turkana',
    region: 'Rift Valley',
    title: 'Verify Loima cross-border pasture rumor via Turkana Pastoralist Women Peacebuilders',
    titleSw: 'Thibitisha tetesi za malisho Loima kupitia Wanawake Wajenzi wa Amani Turkana',
    description:
      'Convene Loima market women traders and inter-faith peace scouts to publish a bilingual Kiswahili early-warning bulletin and update the Rift Valley county peace status.',
    moduleBridge: 'peace_map_verification',
    assignedOrgId: 'org_turkana_women',
    assignedOrgName: 'Turkana Pastoralist Women Peacebuilders',
    linkedProjectId: 'proj_waso_drought_diplomacy',
    linkedProjectTitle: 'Waso Basin Climate Diplomacy & Early Action Network',
    priority: 'elevated',
    dueWindowHours: 24,
    synergyScore: 90,
    status: 'proposed',
    checklist: [
      { id: 'c_tur_1', label: 'Confirm cross-border market trade stability with Loima scouts', done: false },
      { id: 'c_tur_2', label: 'Issue low-bandwidth Kiswahili SMS verification bulletin', done: false },
    ],
  },
];

const SEED_NERVE_ALERTS = [
  {
    externalId: 'nerve_nakuru_01',
    channel: 'africastalking_sms',
    senderAlias: 'MON-4192',
    county: 'Nakuru',
    constituency: 'Molo',
    region: 'Rift Valley',
    lat: -0.248,
    lng: 35.732,
    category: 'rumour',
    urgency: 'urgent',
    sanitizedText:
      'Urgent rumour circulating near Molo market stage claiming evening roadblocks; verified contact [REDACTED_PHONE] requested inter-faith radio calm message.',
    piiStripped: true,
    piiRedactionSummary: 'Redacted 1 phone(s) automatically.',
    verificationStatus: 'pending_verification',
    visibility: 'public',
  },
  {
    externalId: 'nerve_turkana_02',
    channel: 'ussd_gateway',
    senderAlias: 'MON-7731',
    county: 'Turkana',
    constituency: 'Turkana South',
    region: 'Rift Valley',
    lat: 3.1166,
    lng: 35.5966,
    category: 'tension',
    urgency: 'elevated',
    sanitizedText:
      'Pastoralist youth scouts along Kainuk crossing requesting early elders dialogue before Saturday livestock auction.',
    piiStripped: true,
    piiRedactionSummary: 'Verified clean of direct phone/ID/email PII.',
    verificationStatus: 'cross_checked',
    visibility: 'public',
  },
  {
    externalId: 'nerve_lamu_03',
    channel: 'offline_pwa',
    senderAlias: 'MON-2048',
    county: 'Lamu',
    constituency: 'Lamu West',
    region: 'Coast',
    lat: -2.2717,
    lng: 40.902,
    category: 'peace_milestone',
    urgency: 'observe',
    sanitizedText:
      'Peace Milestone: Inter-faith clerics, fisherfolk, and smallholder farmers in Lamu West signed a 12-month joint market harmony accord.',
    piiStripped: true,
    piiRedactionSummary: 'Verified clean of direct phone/ID/email PII.',
    verificationStatus: 'resolved_deescalation',
    visibility: 'public',
  },
];

const SEED_WORKSPACE_MESSAGES = [
  {
    externalId: 'wmsg_kerio_01',
    workspaceId: 'ws_kerio_corridor',
    senderName: 'Mzee Kiprotich Rotich',
    senderOrg: 'Kerio Valley Elders & Youth Mediation CBO',
    senderSector: 'cbo',
    channelTag: 'situation_update',
    body: 'Herds from Tiaty and Marigat are converging near Chemolingot borehole #2 ahead of tomorrow market day. Atmosphere is calm but queues need clear dawn/afternoon slots.',
  },
  {
    externalId: 'wmsg_kerio_02',
    workspaceId: 'ws_kerio_corridor',
    senderName: 'Rev. Canon Peter Maina',
    senderOrg: 'Rift Valley Inter-Faith Dialogue Council',
    senderSector: 'interfaith',
    channelTag: 'deescalation_step',
    body: 'Sheikh Ibrahim and I are dispatching two neutral ward mediators to co-chair the 4:00 PM elders & youth herder briefing so both wards sign the timetable before sunset.',
  },
  {
    externalId: 'wmsg_kerio_03',
    workspaceId: 'ws_kerio_corridor',
    senderName: 'Dr. Wanjiku Gathoni',
    senderOrg: 'Kenya Civic Peace & Devolution Policy Institute',
    senderSector: 'policy_research',
    channelTag: 'accord_draft',
    body: 'Logging today’s agreed water rotation numbers straight into the Baringo CIDP solar borehole rehabilitation annex for the County Assembly peace committee.',
  },
];

const SEED_SMS_DISPATCHES = [
  {
    externalId: 'sms_seed_baringo_01',
    county: 'Baringo',
    constituency: 'Marigat',
    urgency: 'urgent',
    taskforceLabel: 'Baringo Elders & Youth Water Mediation Taskforce',
    messageBody:
      'PEACENET ALERT (Baringo): Joint elders & youth watering timetable meeting confirmed at 16:00 EAT Marigat Hall. Share calm updates only.',
    piiStripped: true,
    senderRole: 'field_monitor',
    senderAlias: 'MON-4021',
    channel: 'africastalking_sandbox',
    segmentCount: 1,
    estimatedCostKes: 2.4,
    recipientCount: 3,
    authorId: 'seed_peacenet',
    receipts: [
      {
        recipientMasked: '+2547•••4812',
        status: 'Delivered',
        statusCode: 101,
        costKes: 'KES 0.80',
        messageId: 'PNK_SEED_01',
        deliveredAt: '2026-12-12T06:50:00Z',
      },
      {
        recipientMasked: '+2547•••9104',
        status: 'Delivered',
        statusCode: 101,
        costKes: 'KES 0.80',
        messageId: 'PNK_SEED_02',
        deliveredAt: '2026-12-12T06:50:02Z',
      },
      {
        recipientMasked: '+2547•••3318',
        status: 'Delivered',
        statusCode: 101,
        costKes: 'KES 0.80',
        messageId: 'PNK_SEED_03',
        deliveredAt: '2026-12-12T06:50:05Z',
      },
    ],
  },
];

const SEED_AUDIT_LOGS = [
  {
    externalId: 'aud_seed_01',
    actorId: 'seed_peacenet',
    actorRole: 'admin',
    action: 'system_seeded',
    targetCollection: 'mongodb_atlas',
    targetId: 'peacenet_kenya',
    county: 'Nairobi',
    severity: 'safeguard',
    summary: 'Initialized PeaceNet Kenya MongoDB collections with GeoJSON 2dsphere indexes and zero-PII seed baseline.',
  },
];

async function upsertManyByExternalId(Model, docs) {
  let inserted = 0;
  for (const rawItem of docs) {
    const hasGeo = typeof rawItem.lng === 'number' && typeof rawItem.lat === 'number';
    const location = hasGeo
      ? { type: 'Point', coordinates: [rawItem.lng, rawItem.lat] }
      : undefined;
    const updateOp = hasGeo
      ? { $setOnInsert: rawItem, $set: { location } }
      : { $setOnInsert: rawItem };
    const res = await Model.updateOne(
      { externalId: rawItem.externalId },
      updateOp,
      { upsert: true }
    );
    if (res.upsertedCount > 0) inserted += 1;
  }
  return inserted;
}

export async function seedDatabase({ silent = false } = {}) {
  const defaultPasswordHash = await User.hashPassword(
    process.env.DEMO_SEED_PASSWORD || 'PeaceNet2026!'
  );

  let usersInserted = 0;
  for (const u of DEMO_USERS) {
    const exists = await User.findOne({ email: u.email });
    if (!exists) {
      await User.create({ ...u, passwordHash: defaultPasswordHash });
      usersInserted += 1;
    }
  }

  const counts = {
    users: usersInserted,
    organizations: await upsertManyByExternalId(Organization, SEED_ORGANIZATIONS),
    fieldReports: await upsertManyByExternalId(FieldReport, SEED_FIELD_REPORTS),
    peaceMapEvents: await upsertManyByExternalId(PeaceMapEvent, SEED_PEACE_EVENTS),
    coalitionProjects: await upsertManyByExternalId(CoalitionProject, SEED_COALITION_PROJECTS),
    inclusiveForums: await upsertManyByExternalId(InclusiveForum, SEED_FORUMS),
    sustainabilityMetrics: await upsertManyByExternalId(SustainabilityMetric, SEED_METRICS),
    collisionLinks: await upsertManyByExternalId(CollisionLink, SEED_COLLISION_LINKS),
    collaborationTasks: await upsertManyByExternalId(CollaborationTask, SEED_COLLABORATION_TASKS),
    nerveCentreAlerts: await upsertManyByExternalId(NerveCentreAlert, SEED_NERVE_ALERTS),
    workspaceMessages: await upsertManyByExternalId(WorkspaceMessage, SEED_WORKSPACE_MESSAGES),
    smsDispatches: await upsertManyByExternalId(SmsDispatch, SEED_SMS_DISPATCHES),
    auditLogs: await upsertManyByExternalId(AuditLog, SEED_AUDIT_LOGS),
  };

  if (!silent) {
    console.log('[Seed] PeaceNet Kenya MongoDB seed complete (newly inserted docs):', counts);
  }
  return counts;
}

export async function autoSeedIfEmpty() {
  const orgCount = await Organization.estimatedDocumentCount();
  if (orgCount === 0) {
    console.log('[Seed] Empty MongoDB detected — seeding PeaceNet Kenya baseline data...');
    await seedDatabase();
  }
}

// Allow running directly via `node src/seed.js`
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  connectDB()
    .then(() => seedDatabase())
    .then(() => {
      console.log('[Seed] Done. Exiting cleanly.');
      process.exit(0);
    })
    .catch((err) => {
      console.error('[Seed] Failed:', err.message);
      process.exit(1);
    });
}
