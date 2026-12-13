import type {
  SocialChannel,
  SocialPlatformId,
  SocialPost,
  TeamDepartmentId,
  TeamMember,
} from './types';

export interface TeamDepartmentMeta {
  id: TeamDepartmentId;
  labelEn: string;
  labelSw: string;
  summaryEn: string;
  summarySw: string;
}

export const TEAM_DEPARTMENTS: TeamDepartmentMeta[] = [
  {
    id: 'board_members',
    labelEn: 'Board Members',
    labelSw: 'Wajumbe wa Bodi',
    summaryEn:
      'Trustees representing civil society, inter-faith councils, and regional peace networks guiding national governance and fiduciary integrity.',
    summarySw:
      'Wadhamini wanaowakilisha mashirika ya kiraia, mabaraza ya dini na mitandao ya kikanda wakiongoza utawala bora.',
  },
  {
    id: 'ceo',
    labelEn: 'CEO',
    labelSw: 'Mkurugenzi Mkuu (CEO)',
    summaryEn:
      'Executive stewardship of the Peace and Development Network Trust, national partnerships, and institutional strategy.',
    summarySw:
      'Uongozi mkuu wa Mfuko wa Amani na Maendeleo (PeaceNet Kenya), ushirikiano wa kitaifa na mkakati wa taasisi.',
  },
  {
    id: 'financial_administrators',
    labelEn: 'Financial Administrators',
    labelSw: 'Wasimamizi wa Fedha',
    summaryEn:
      'Transparent grant stewardship, county sub-grant compliance, statutory audits, and sustainable resource administration.',
    summarySw:
      'Usimamizi wa uwazi wa ruzuku, ukaguzi wa kisheria, na uwajibikaji wa fedha za miradi ya kaunti.',
  },
  {
    id: 'project_manager',
    labelEn: 'Project Manager',
    labelSw: 'Meneja wa Miradi',
    summaryEn:
      'End-to-end delivery of multi-county Peace Service Operations, coalition grants, and partner reporting milestones.',
    summarySw:
      'Uratibu wa utekelezaji wa miradi ya Operesheni za Amani na muungano wa mashirika katika kaunti.',
  },
  {
    id: 'head_of_programmes',
    labelEn: 'Head of Programmes',
    labelSw: 'Mkuu wa Programu',
    summaryEn:
      'Programmatic leadership across early warning, conflict-sensitive policy research, climate peace, and inclusive dialogue.',
    summarySw:
      'Uongozi wa programu za tahadhari ya mapema, utafiti wa sera, amani ya tabianchi na mazungumzo jumuishi.',
  },
  {
    id: 'programme_officers',
    labelEn: 'Programme Officers',
    labelSw: 'Maafisa wa Programu',
    summaryEn:
      'Regional specialists coordinating county monitors, women and youth peace committees, and CBO coalitions across Kenya.',
    summarySw:
      'Wataalamu wa kikanda wanaoratibu waangalizi wa kaunti, kamati za wanawake na vijana na mitandao ya CBO.',
  },
  {
    id: 'ict_administrator',
    labelEn: 'ICT Administrator',
    labelSw: 'Msimamizi wa TEHAMA (ICT)',
    summaryEn:
      'Steward of offline-first PWA architecture, IndexedDB synchronization, SMS/USSD gateways, and community data security.',
    summarySw:
      'Msimamizi wa mifumo ya nje ya mtandao (PWA/IndexedDB), njia za SMS/USSD, na usalama wa data za jamii.',
  },
  {
    id: 'interns',
    labelEn: 'Interns',
    labelSw: 'Wanafunzi wa Mafunzo (Interns)',
    summaryEn:
      'Emerging Kenyan peacebuilders supporting field documentation, bilingual digital communications, GIS mapping, and policy briefs.',
    summarySw:
      'Vijana chipukizi wa amani wanaosaidia uandishi wa tafiti, mawasiliano ya mitandao ya kijamii na ramani za GIS.',
  },
];

export const PEACENET_TEAM: TeamMember[] = [
  // 1. Board Members
  {
    id: 'tm_board_01',
    name: 'Amb. Dr. Esther Wambui Njoroge',
    gender: 'female',
    title: 'Chairperson, Board of Trustees',
    department: 'board_members',
    departmentLabel: 'Board Members',
    location: 'Nairobi',
    regionFocus: 'National Governance & Regional Diplomacy',
    sinceYear: 2018,
    bio: 'Chairs the PeaceNet Kenya Board of Trustees with over 25 years in East African conflict prevention, constitutional dialogue, and civil society governance.',
    focusAreas: ['Trust Governance', 'National Cohesion', 'Regional Peace Diplomacy'],
    email: 'board.chair@peacenetkenya.or.ke',
    initials: 'EN',
    photoUrl: '/images/team/tm_board_01.jpg',
    photoIsMockup: true,
  },
  {
    id: 'tm_board_02',
    name: 'Sheikh Hassan Abdullahi Mohamed',
    gender: 'male',
    title: 'Vice-Chairperson & Inter-Faith Trustee',
    department: 'board_members',
    departmentLabel: 'Board Members',
    location: 'Garissa & Nairobi',
    regionFocus: 'North Eastern & Coast Inter-Faith Councils',
    sinceYear: 2019,
    bio: 'Convenes Muslim, Christian, and traditional elders across Northern Kenya and the Coast to institutionalize inter-faith mediation and youth resilience.',
    focusAreas: ['Inter-Faith Mediation', 'Cross-Border Peace', 'Elder Councils'],
    email: 'interfaith.trustee@peacenetkenya.or.ke',
    initials: 'HM',
    photoUrl: '/images/team/tm_board_02.jpg',
    photoIsMockup: true,
  },
  {
    id: 'tm_board_03',
    name: 'Bishop Samuel Kiprotich Bii',
    gender: 'male',
    title: 'Board Trustee — Rift Valley Peace Heritage',
    department: 'board_members',
    departmentLabel: 'Board Members',
    location: 'Nakuru',
    regionFocus: 'Rift Valley & Highlands Corridors',
    sinceYear: 2016,
    bio: 'Longstanding grassroots peace mediator who supported PeaceNet’s early Rift Valley community dialogue circles and local peace committee structures.',
    focusAreas: ['Community Reconciliation', 'Pastoralist Accords', 'Civic Trust'],
    email: 'rift.trustee@peacenetkenya.or.ke',
    initials: 'SB',
    photoUrl: '/images/team/tm_board_03.jpg',
    photoIsMockup: true,
  },
  {
    id: 'tm_board_04',
    name: 'CPA Grace Achieng Otieno',
    gender: 'female',
    title: 'Board Treasurer & Audit Committee Chair',
    department: 'board_members',
    departmentLabel: 'Board Members',
    location: 'Kisumu & Nairobi',
    regionFocus: 'Fiduciary Oversight & Institutional Sustainability',
    sinceYear: 2020,
    bio: 'Certified Public Accountant overseeing Trust financial governance, risk frameworks, and transparent accountability to Kenyan communities and partners.',
    focusAreas: ['Audit Governance', 'Non-Profit Compliance', 'Endowment Strategy'],
    email: 'treasurer@peacenetkenya.or.ke',
    initials: 'GO',
    photoUrl: '/images/team/tm_board_04.jpg',
    photoIsMockup: true,
  },
  {
    id: 'tm_board_05',
    name: 'Prof. Fatuma Guyo Roba',
    gender: 'female',
    title: 'Board Trustee — Women, Youth & Policy Research',
    department: 'board_members',
    departmentLabel: 'Board Members',
    location: 'Marsabit & Nairobi',
    regionFocus: 'Eastern & Arid Lands Cohesion',
    sinceYear: 2021,
    bio: 'Scholar and policy advisor advancing UNSCR 1325 women peacebuilders’ participation and evidence-based county conflict early warning.',
    focusAreas: ['Women Peacebuilders', 'Climate Security', 'Policy Scholarship'],
    email: 'research.trustee@peacenetkenya.or.ke',
    initials: 'FR',
    photoUrl: '/images/team/tm_board_05.jpg',
    photoIsMockup: true,
  },

  // 2. CEO
  {
    id: 'tm_ceo_01',
    name: 'Dr. Josephat Mutua Kilonzo',
    gender: 'male',
    title: 'Chief Executive Officer (CEO)',
    department: 'ceo',
    departmentLabel: 'CEO',
    location: 'Nairobi Secretariat',
    regionFocus: 'National Secretariat & 47-County Network',
    sinceYear: 2021,
    bio: 'Leads PeaceNet Kenya’s national secretariat, championing the Peace Service Operations approach that unites grassroots early warnings, CSO coalitions, and county policy advocacy across all 8 Kenyan regions.',
    focusAreas: ['Executive Strategy', 'CSO & Government Partnerships', 'Peace Service Operations'],
    email: 'ceo@peacenetkenya.or.ke',
    initials: 'JK',
    photoUrl: '/images/team/tm_ceo_01.jpg',
    photoIsMockup: true,
  },

  // 3. Financial Administrators
  {
    id: 'tm_fin_01',
    name: 'Beatrice Nyambura Kamau',
    gender: 'female',
    title: 'Senior Financial Administrator & Grants Controller',
    department: 'financial_administrators',
    departmentLabel: 'Financial Administrators',
    location: 'Nairobi Secretariat',
    regionFocus: 'National Grants & County Sub-Grantees',
    sinceYear: 2019,
    bio: 'Directs multi-donor grant budgets, CBO sub-grant capacity building, statutory reporting, and financial compliance across PeaceNet Kenya’s coalition projects.',
    focusAreas: ['Grants Compliance', 'Statutory Audits', 'CBO Sub-Granting'],
    email: 'finance@peacenetkenya.or.ke',
    initials: 'BK',
    photoUrl: '/images/team/tm_fin_01.jpg',
    photoIsMockup: true,
  },
  {
    id: 'tm_fin_02',
    name: 'Collins Omondi Odhiambo',
    gender: 'male',
    title: 'Financial Administrator — Operations & Treasury',
    department: 'financial_administrators',
    departmentLabel: 'Financial Administrators',
    location: 'Nairobi Secretariat',
    regionFocus: 'Field Disbursements & Procurement Integrity',
    sinceYear: 2022,
    bio: 'Manages rapid field mediation disbursements, M-Pesa/bank transparency controls for rural dialogue circles, and quarterly management accounts.',
    focusAreas: ['Field Treasury', 'Procurement Controls', 'Budget Tracking'],
    email: 'accounts@peacenetkenya.or.ke',
    initials: 'CO',
    photoUrl: '/images/team/tm_fin_02.jpg',
    photoIsMockup: true,
  },

  // 4. Project Manager
  {
    id: 'tm_pm_01',
    name: 'Lilian Chebet Rotich',
    gender: 'female',
    title: 'National Project Manager',
    department: 'project_manager',
    departmentLabel: 'Project Manager',
    location: 'Nairobi & Nakuru',
    regionFocus: 'Cross-County Coalition Projects & Rapid Taskforces',
    sinceYear: 2020,
    bio: 'Coordinates delivery timelines, county peace committee partnerships, and measurable SDG 16 Peace Dividend milestones across active Kenyan coalition projects.',
    focusAreas: ['Coalition Delivery', 'Monitoring & Evaluation', 'Rapid Dispatch Coordination'],
    email: 'projects@peacenetkenya.or.ke',
    initials: 'LR',
    photoUrl: '/images/team/tm_pm_01.jpg',
    photoIsMockup: true,
  },

  // 5. Head of Programmes
  {
    id: 'tm_hop_01',
    name: 'Wycliffe Barasa Wanyonyi',
    gender: 'male',
    title: 'Head of Programmes',
    department: 'head_of_programmes',
    departmentLabel: 'Head of Programmes',
    location: 'Nairobi Secretariat',
    regionFocus: 'National Programmes — Early Warning, Policy & Inclusion',
    sinceYear: 2017,
    bio: 'Oversees PeaceNet Kenya’s three core thematic desks—Early Warning & Early Response (EWER), Inclusive Community Forums, and County Policy Advocacy—aligning grassroots voices with national frameworks.',
    focusAreas: ['EWER Systems', 'Policy Advocacy', 'Inclusive Programme Design'],
    email: 'programmes@peacenetkenya.or.ke',
    initials: 'WW',
    photoUrl: '/images/team/tm_hop_01.jpg',
    photoIsMockup: true,
  },

  // 6. Programme Officers
  {
    id: 'tm_po_01',
    name: 'Mercy Jerono Kipkoech',
    gender: 'female',
    title: 'Programme Officer — Rift Valley & North Rift',
    department: 'programme_officers',
    departmentLabel: 'Programme Officers',
    location: 'Eldoret & Marigat',
    regionFocus: 'Baringo, Turkana, West Pokot & Nakuru',
    sinceYear: 2021,
    bio: 'Facilitates dry-season water and grazing compacts, women peacebuilders circles, and field monitor coordination across the Kerio Valley and North Rift corridors.',
    focusAreas: ['Resource Mediation', 'Women Peace Committees', 'Field Monitor Support'],
    email: 'rift.programmes@peacenetkenya.or.ke',
    initials: 'MK',
    photoUrl: '/images/team/tm_po_01.jpg',
    photoIsMockup: true,
  },
  {
    id: 'tm_po_02',
    name: 'Salim Bakari Mwachofi',
    gender: 'male',
    title: 'Programme Officer — Coast & Tana Delta',
    department: 'programme_officers',
    departmentLabel: 'Programme Officers',
    location: 'Mombasa & Garsen',
    regionFocus: 'Tana River, Mombasa & Kilifi',
    sinceYear: 2022,
    bio: 'Leads farmer-pastoralist riverbank corridor dialogues, youth civic inclusion workshops, and Kiswahili community peace radio engagements across the Coast region.',
    focusAreas: ['Tana Delta Corridors', 'Youth Inclusion', 'Inter-Faith Forums'],
    email: 'coast.programmes@peacenetkenya.or.ke',
    initials: 'SM',
    photoUrl: '/images/team/tm_po_02.jpg',
    photoIsMockup: true,
  },
  {
    id: 'tm_po_03',
    name: 'Halima Adan Farah',
    gender: 'female',
    title: 'Programme Officer — North Eastern & Cross-Border Peace',
    department: 'programme_officers',
    departmentLabel: 'Programme Officers',
    location: 'Garissa & Wajir',
    regionFocus: 'Garissa, Wajir, Mandera & Isiolo',
    sinceYear: 2021,
    bio: 'Supports borderland trade safety, climate-resilient pastoral mobility dialogues, and community resilience networks across Northern Kenya.',
    focusAreas: ['Cross-Border Trade', 'Climate Resilience', 'Community Early Warning'],
    email: 'northeastern.programmes@peacenetkenya.or.ke',
    initials: 'HF',
    photoUrl: '/images/team/tm_po_03.jpg',
    photoIsMockup: true,
  },
  {
    id: 'tm_po_04',
    name: 'Kevin Ochieng Owuor',
    gender: 'male',
    title: 'Programme Officer — Western, Nyanza & Civic Cohesion',
    department: 'programme_officers',
    departmentLabel: 'Programme Officers',
    location: 'Kisumu & Kakamega',
    regionFocus: 'Kisumu, Migori, Kakamega & Bungoma',
    sinceYear: 2023,
    bio: 'Coordinates civic participation barazas, peaceful election readiness training, and youth cooperative peace hubs across Nyanza and Western counties.',
    focusAreas: ['Civic Cohesion', 'Youth Cooperatives', 'Electoral Peace'],
    email: 'western.programmes@peacenetkenya.or.ke',
    initials: 'KO',
    photoUrl: '/images/team/tm_po_04.svg',
    photoIsMockup: true,
  },

  // 7. ICT Administrator
  {
    id: 'tm_ict_01',
    name: 'Brian Kipngeno Langat',
    gender: 'male',
    title: 'ICT Administrator & Digital Peace Systems Lead',
    department: 'ict_administrator',
    departmentLabel: 'ICT Administrator',
    location: 'Nairobi Secretariat',
    regionFocus: 'National Digital Infrastructure & Rural Offline PWA',
    sinceYear: 2022,
    bio: 'Maintains PeaceNet Kenya’s offline-first PWA platform, IndexedDB field synchronization, SMS/USSD intake integrations, county heatmap telemetry, and WCAG 2.1 AA+ digital accessibility.',
    focusAreas: ['Offline-First PWA', 'Data Privacy & Security', 'SMS/USSD & GIS Systems'],
    email: 'ict@peacenetkenya.or.ke',
    initials: 'BL',
    photoUrl: '/images/team/tm_ict_01.jpg',
    photoIsMockup: true,
  },

  // 8. Interns
  {
    id: 'tm_int_01',
    name: 'Faith Muthoni Gachagua',
    gender: 'female',
    title: 'Peacebuilding Research & Policy Intern',
    department: 'interns',
    departmentLabel: 'Interns',
    location: 'Nairobi Secretariat',
    regionFocus: 'SDG 16 Metrics & County Policy Briefs',
    sinceYear: 2025,
    bio: 'Supports county cohesion synthesis, quarterly sustainability impact reporting, and literature reviews for the Policy Research desk.',
    focusAreas: ['Policy Briefs', 'SDG 16 Research', 'Data Analysis'],
    email: 'intern.research@peacenetkenya.or.ke',
    initials: 'FG',
    photoUrl: '/images/team/tm_int_01.svg',
    photoIsMockup: true,
  },
  {
    id: 'tm_int_02',
    name: 'Emmanuel Lekishon ole Ntimama',
    gender: 'male',
    title: 'Field GIS & County Heatmap Intern',
    department: 'interns',
    departmentLabel: 'Interns',
    location: 'Nakuru & Nairobi',
    regionFocus: 'County Mapping & Field Signal Verification',
    sinceYear: 2026,
    bio: 'Assists regional programme officers in verifying ward coordinates, cleaning county peace indicator datasets, and supporting rural monitor onboarding.',
    focusAreas: ['County GIS', 'Field Verification', 'Offline Sync Support'],
    email: 'intern.gis@peacenetkenya.or.ke',
    initials: 'EN2',
    photoUrl: '/images/team/tm_int_02.svg',
    photoIsMockup: true,
  },
  {
    id: 'tm_int_03',
    name: 'Amina Mwajuma Rashid',
    gender: 'female',
    title: 'Digital Communications & Socials Intern',
    department: 'interns',
    departmentLabel: 'Interns',
    location: 'Mombasa & Nairobi',
    regionFocus: 'Bilingual Storytelling across X, Instagram, Facebook & LinkedIn',
    sinceYear: 2026,
    bio: 'Documents community peace accords, coordinates English and Kiswahili social dispatches, and amplifies grassroots women and youth peace stories.',
    focusAreas: ['Bilingual Comms', 'Community Storytelling', 'Social Media Advocacy'],
    email: 'comms.intern@peacenetkenya.or.ke',
    initials: 'AR',
    photoUrl: '/images/team/tm_int_03.svg',
    photoIsMockup: true,
  },
];

export interface HeritageMilestone {
  id: string;
  index: string;
  year: string;
  shortLabel: string;
  titleEn: string;
  titleSw: string;
  summaryEn: string;
  summarySw: string;
  contextDetailEn: string;
  contextDetailSw: string;
  linkedSection: import('./types').WorkspaceSection;
  linkedCtaEn: string;
  linkedCtaSw: string;
}

export const PEACENET_HERITAGE_MILESTONES: HeritageMilestone[] = [
  {
    id: 'ms_1992',
    index: '01.',
    year: '1992',
    shortLabel: '1992',
    titleEn: 'Initiated to Coordinate Emergency Relief',
    titleSw: 'Kuanzishwa Kuratibu Msaada wa Dharura',
    summaryEn:
      'Initiated by Oxfam GB, Mennonite Central Committee, and the Anglican Development Desk to coordinate relief for victims of politically motivated ethnic violence.',
    summarySw:
      'Ilianzishwa na Oxfam GB, Mennonite Central Committee, na Anglican Development Desk kuratibu msaada kwa waathiriwa wa ghasia za kisiasa za kikabila.',
    contextDetailEn:
      'Founding civil society and church partners united across Rift Valley and Western districts so humanitarian aid reached displaced families fairly and calmly.',
    contextDetailSw:
      'Washirika wa awali wa mashirika ya kiraia na makanisa waliungana katika Bonde la Ufa na Magharibi kuhakikisha msaada unawafikia walioathiriwa kwa haki.',
    linkedSection: 'about',
    linkedCtaEn: 'Read Institutional Mandate',
    linkedCtaSw: 'Soma Wajibu wa Taasisi',
  },
  {
    id: 'ms_1993',
    index: '02.',
    year: '1993',
    shortLabel: '1993',
    titleEn: 'Established as the Ethnic Clashes Network (ECN)',
    titleSw: 'Kuanzishwa kama Ethnic Clashes Network (ECN)',
    summaryEn:
      'Established as the Ethnic Clashes Network (ECN) to unite Kenyan NGOs, community-based actors, and faith leaders in rapid response and community mediation.',
    summarySw:
      'Iliundwa rasmi kama Ethnic Clashes Network (ECN) kuunganisha mashirika ya Kenya, vikundi vya kijamii, na viongozi wa dini katika upatanishi wa haraka.',
    contextDetailEn:
      'ECN created the first shared Kenyan civil society forum connecting local relief responders with elders and church peace committees across affected regions.',
    contextDetailSw:
      'ECN iliunda jukwaa la kwanza la pamoja la mashirika ya kiraia kuunganisha wahudumu wa misaada na wazee wa kijamii na kamati za amani.',
    linkedSection: 'partnership_hub',
    linkedCtaEn: 'Explore Living Network Directory',
    linkedCtaSw: 'Tazama Mtandao wa Washirika',
  },
  {
    id: 'ms_1995',
    index: '03.',
    year: '1995',
    shortLabel: '1995',
    titleEn: 'Renamed PeaceNet — Shift to Proactive Peacebuilding',
    titleSw: 'Kubadilishwa Jina kuwa PeaceNet — Ujenzi wa Amani',
    summaryEn:
      'Renamed PeaceNet as the mission expanded from emergency relief to proactive peacebuilding, conflict transformation, and early-warning prevention.',
    summarySw:
      'Ilipewa jina PeaceNet wakati dhamira ilipopanuka kutoka misaada ya dharura hadi ujenzi endelevu wa amani na kuzuia mizozo mapema.',
    contextDetailEn:
      'Rather than waiting for violence to displace communities, member CSOs committed to sustained dialogue circles, civic education, and institutional capacity building.',
    contextDetailSw:
      'Badala ya kusubiri mizozo izuke, mashirika wanachama yalijitolea kuendesha midahalo endelevu, elimu ya uraia, na kuimarisha uwezo wa jamii.',
    linkedSection: 'forums',
    linkedCtaEn: 'Open Inclusive Forums',
    linkedCtaSw: 'Fungua Mabaraza Jumuishi',
  },
  {
    id: 'ms_2005',
    index: '04.',
    year: 'August 2005',
    shortLabel: 'Aug 2005',
    titleEn: 'Registered as the Peace and Development Network Trust',
    titleSw: 'Usajili wa Peace and Development Network Trust',
    summaryEn:
      'Formally registered as the Peace and Development Network Trust, anchoring fiduciary stewardship, board accountability, and multi-county peace charters.',
    summarySw:
      'Ilisajiliwa rasmi kama Peace and Development Network Trust, ikiimarisha uwajibikaji wa bodi, usimamizi wa rasilimali, na mikataba ya amani ya kaunti.',
    contextDetailEn:
      'Trust status strengthened transparent governance across Kenya’s regions and linked peacebuilding directly with equitable local development.',
    contextDetailSw:
      'Usajili huu uliimarisha utawala wa uwazi katika mikoa ya Kenya na kuunganisha amani moja kwa moja na maendeleo ya haki ya wananchi.',
    linkedSection: 'team',
    linkedCtaEn: 'Meet Trust Board & Team',
    linkedCtaSw: 'Kutana na Bodi na Timu',
  },
  {
    id: 'ms_2007',
    index: '05.',
    year: '2007–2008',
    shortLabel: '2007–2008',
    titleEn: 'Pioneered the SMS "Nerve Centre" During Media Restrictions',
    titleSw: 'Kuanzisha Kituo cha SMS "Nerve Centre" Wakati wa Vikwazo vya Habari',
    summaryEn:
      'Pioneered the SMS "Nerve Centre" for ground-level peace and security monitoring during media restrictions, verifying community alerts across Kenya.',
    summarySw:
      'Ilianzisha Kituo cha SMS "Nerve Centre" kufuatilia amani na usalama mashinani wakati wa vikwazo vya vyombo vya habari kote Kenya.',
    contextDetailEn:
      'Trained grassroots monitors sent verified SMS reports from neighbourhoods and rural centres—enabling trusted humanitarian routing and early de-escalation when mainstream broadcasts went silent.',
    contextDetailSw:
      'Waangalizi wa mashinani walituma ripoti zilizothibitishwa kwa SMS—ikiwezesha hatua za haraka za kibinadamu na upatanishi wakati matangazo yalipozuiliwa.',
    linkedSection: 'nerve_centre',
    linkedCtaEn: 'Open 47-County Nerve Centre',
    linkedCtaSw: 'Fungua Kituo cha Kaunti 47',
  },
  {
    id: 'ms_present',
    index: '06.',
    year: 'Present',
    shortLabel: 'Present',
    titleEn: 'Inclusive Peace & Sustainability Across All 47 Counties',
    titleSw: 'Amani Jumuishi na Uendelevu Katika Kaunti Zote 47',
    summaryEn:
      'Driving inclusive, people-centred peace, justice, and sustainability across all 47 counties through Peace Service Operations, offline voice/SMS intake, and coalition action.',
    summarySw:
      'Kuendesha amani jumuishi, haki, na uendelevu unaoongozwa na wananchi katika kaunti zote 47 kupitia Operesheni za Amani, sauti/SMS nje ya mtandao, na miungano.',
    contextDetailEn:
      'Combining grassroots early warning, women/youth/PWD inclusion (Art. 54), and community-owned sustainability loops so Kenyan peace compacts thrive long after donor cycles end.',
    contextDetailSw:
      'Kuunganisha tahadhari za mapema, ushirikishwaji wa wanawake, vijana na wenye ulemavu (Ibara 54), na mifumo ya kudumu inayomilikiwa na jamii.',
    linkedSection: 'metrics',
    linkedCtaEn: 'View Social Impact Hub',
    linkedCtaSw: 'Tazama Kituo cha Athari',
  },
];

export const PEACENET_SOCIAL_CHANNELS: SocialChannel[] = [
  {
    id: 'x',
    name: 'X (Twitter)',
    handle: '@PeaceNet_Kenya',
    url: 'https://x.com/PeaceNet_Kenya',
    tagline: 'Real-time county peace advisories, early-warning updates & dialogue threads',
    description:
      'Follow rapid national updates from our Programme Officers, live county baraza highlights, and joint statements with Kenyan CSOs and inter-faith councils.',
    cadence: 'Daily dispatches & live accord threads',
    audienceCount: '28.4K followers',
    primaryLanguage: 'English & Kiswahili',
  },
  {
    id: 'instagram',
    name: 'Instagram',
    handle: '@bestofpeacenet_kenya',
    url: 'https://www.instagram.com/bestofpeacenet_kenya?gwpx=OW0wOGx3Z3kwdXVp',
    tagline: 'Visual stories from Rift Valley, Coast & Northern Kenya peacebuilders',
    description:
      'Photojournalism and short reels celebrating women peacebuilders, youth cooperatives, shared water corridors, and community dialogue circles.',
    cadence: '3–4 visual stories weekly',
    audienceCount: '19.2K community members',
    primaryLanguage: 'Visual · EN / SW captions',
  },
  {
    id: 'facebook',
    name: 'Facebook',
    handle: 'PeaceNet Kenya Trust',
    url: 'https://www.facebook.com/PeaceNetKenya/',
    tagline: 'Bilingual community town halls, county forum schedules & grassroots radio clips',
    description:
      'Our widest rural community gathering space—hosting open English and Kiswahili civic dialogues, local CBO announcements, and peace accord celebrations.',
    cadence: 'Weekly town halls & county updates',
    audienceCount: '44.8K community followers',
    primaryLanguage: 'Kiswahili & English',
  },
  {
    id: 'linkedin',
    name: 'LinkedIn',
    handle: 'PeaceNet Kenya',
    url: 'https://www.linkedin.com/company/peacenet-kenya/',
    tagline: 'Policy briefs, SDG 16 impact reports, institutional partnerships & fellowships',
    description:
      'Connect with our Board, CEO, Programmes team, and researchers for quarterly Peace Dividend datasets, coalition tenders, and internship calls.',
    cadence: 'Weekly policy briefs & impact reports',
    audienceCount: '16.5K professional network',
    primaryLanguage: 'English (Policy & Partnerships)',
  },
];

export const PEACENET_SOCIAL_POSTS: SocialPost[] = [
  {
    id: 'soc_x_01',
    platform: 'x',
    handle: '@PeaceNet_Kenya',
    publishedLabel: '2 hours ago · Nairobi / Baringo',
    county: 'Baringo',
    headline: 'Kerio Valley Elders & Women Water Committees ratify dry-season borehole timetable',
    body: 'Following a dawn SMS signal from Marigat monitors, our Peace Service Operations desk linked Kerio Valley Elders CBO with county water engineers—securing peaceful morning and afternoon rotation hours ahead of weekend market day.',
    hashtags: ['#PeaceNetKenya', '#AmaniKenya', '#Baringo', '#SDG16'],
    engagementSummary: '184 reposts · 412 likes · 29 community replies',
    linkedSection: 'collisions',
  },
  {
    id: 'soc_x_02',
    platform: 'x',
    handle: '@PeaceNet_Kenya',
    publishedLabel: 'Yesterday · Turkana',
    county: 'Turkana',
    headline: 'Loima cross-border livestock traders & youth scouts host inter-faith peace baraza',
    body: 'Over 160 women traders, elders, and youth peace scouts convened in Loima to keep dry-season livestock routes open and verifiable via community SMS channels.',
    hashtags: ['#TurkanaPeace', '#CrossBorderCohesion', '#PeaceNetKenya'],
    engagementSummary: '96 reposts · 278 likes · 18 replies',
    linkedSection: 'peace_map',
  },
  {
    id: 'soc_ig_01',
    platform: 'instagram',
    handle: '@bestofpeacenet_kenya',
    publishedLabel: '1 day ago · Tana River',
    county: 'Tana River',
    headline: '14 Riverbank Access Corridors Standing Strong in Garsen Ward',
    body: 'Swipe through scenes from Garsen where smallholder farmers and pastoralist families walk the solar-beacon corridors co-designed through the Tana Delta Farmers & Herders Accord Network. Amani ni maendeleo.',
    hashtags: ['#AmaniKenya', '#TanaRiver', '#CommunityPeace', '#KenyaHighlandsToCoast'],
    engagementSummary: '1,240 likes · 86 saves · 44 comments',
    linkedSection: 'coalitions',
  },
  {
    id: 'soc_ig_02',
    platform: 'instagram',
    handle: '@bestofpeacenet_kenya',
    publishedLabel: '3 days ago · Nakuru',
    county: 'Nakuru',
    headline: 'Molo Inter-Ward Youth Sports & Civic Dialogue Circle',
    body: '240 young leaders and religious mentors from four Nakuru wards co-authored a peaceful public participation pledge—proving youth inclusion is Kenya’s strongest peace dividend.',
    hashtags: ['#YouthForPeace', '#Nakuru', '#PeaceNetKenya', '#CivicCohesion'],
    engagementSummary: '985 likes · 62 saves · 31 comments',
    linkedSection: 'forums',
  },
  {
    id: 'soc_fb_01',
    platform: 'facebook',
    handle: 'PeaceNet Kenya Trust',
    publishedLabel: '5 hours ago · Kiswahili & English',
    county: 'Garissa',
    headline: 'Mwaliko wa Baraza la Wazi la Amani — Kaunti ya Garissa na Wajir',
    body: 'Tunawakaribisha viongozi wa dini, akina mama wajenzi wa amani, na vijana kwenye mazungumzo ya wazi kuhusu biashara salama ya mipakani na matumizi bora ya rasilimali za maji. Shiriki kupitia Mabaraza Jumuishi.',
    hashtags: ['#AmaniMashinani', '#PeaceNetKenya', '#Garissa', '#Ushirikiano'],
    engagementSummary: '612 reactions · 148 shares · 93 community comments',
    linkedSection: 'forums',
  },
  {
    id: 'soc_fb_02',
    platform: 'facebook',
    handle: 'PeaceNet Kenya Trust',
    publishedLabel: '4 days ago · National Network',
    county: 'Nairobi',
    headline: 'Rural Field Monitors Can Now Dictate Offline Voice Logs in English & Kiswahili',
    body: 'Our ICT team has rolled out offline-ready voice incident dictation with IndexedDB local caching so monitors in low-connectivity wards across Kenya’s 47 counties never lose a critical community signal.',
    hashtags: ['#OfflineFirst', '#RuralKenya', '#PeaceTech', '#PeaceNetKenya'],
    engagementSummary: '488 reactions · 119 shares · 54 comments',
    linkedSection: 'offline_sync',
  },
  {
    id: 'soc_li_01',
    platform: 'linkedin',
    handle: 'PeaceNet Kenya',
    publishedLabel: '2 days ago · Policy & Impact',
    county: 'Nairobi',
    headline: 'Q4 2026 Kenya County Cohesion & SDG 16 Peace Dividend Summary Released',
    body: 'New longitudinal data across 8 Kenyan regions demonstrates how linking early warnings to verified CBO coalitions lifted school attendance continuity and expanded negotiated shared-water corridors. Download the formatted PDF or CSV summary directly in our Observatory.',
    hashtags: ['#Peacebuilding', '#SDG16', '#KenyaCivilSociety', '#PeaceNetKenya'],
    engagementSummary: '342 reactions · 74 reposts · 28 policy comments',
    linkedSection: 'metrics',
  },
  {
    id: 'soc_li_02',
    platform: 'linkedin',
    handle: 'PeaceNet Kenya',
    publishedLabel: '1 week ago · Fellowships & Careers',
    county: 'Nairobi',
    headline: 'Welcoming Our 2026 Cohort of Peacebuilding Research, GIS & Digital Comms Interns',
    body: 'PeaceNet Kenya (Peace and Development Network Trust) invests in the next generation of Kenyan mediators, policy analysts, and civic technologists. Meet our Board, Executive leadership, Programme Officers, and Interns on our Team directory.',
    hashtags: ['#KenyaYouthLeadership', '#NonProfitGovernance', '#PeaceNetKenya'],
    engagementSummary: '518 reactions · 61 reposts · 47 congratulations',
    linkedSection: 'team',
  },
];

export function filterTeamMembers(
  members: TeamMember[],
  department: TeamDepartmentId | 'all',
  searchQuery: string
): TeamMember[] {
  const q = searchQuery.trim().toLowerCase();
  return members.filter((member) => {
    if (department !== 'all' && member.department !== department) return false;
    if (!q) return true;
    return (
      member.name.toLowerCase().includes(q) ||
      member.title.toLowerCase().includes(q) ||
      member.departmentLabel.toLowerCase().includes(q) ||
      member.location.toLowerCase().includes(q) ||
      member.regionFocus.toLowerCase().includes(q) ||
      member.focusAreas.some((area) => area.toLowerCase().includes(q))
    );
  });
}

export function getTeamDepartmentCounts(
  members: TeamMember[]
): Record<TeamDepartmentId, number> {
  const counts: Record<TeamDepartmentId, number> = {
    board_members: 0,
    ceo: 0,
    financial_administrators: 0,
    project_manager: 0,
    head_of_programmes: 0,
    programme_officers: 0,
    ict_administrator: 0,
    interns: 0,
  };
  for (const m of members) {
    counts[m.department] += 1;
  }
  return counts;
}

export function filterSocialPosts(
  posts: SocialPost[],
  platform: SocialPlatformId | 'all'
): SocialPost[] {
  if (platform === 'all') return posts;
  return posts.filter((post) => post.platform === platform);
}
