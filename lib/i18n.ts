import type { LanguageCode, UserRole, WorkspaceSection } from './types';

export interface TranslationDictionary {
  brandName: string;
  brandSubtitle: string;
  skipToContent: string;
  heroEyebrow: string;
  heroTitle: string;
  heroBody: string;
  heroPrimaryCta: string;
  heroSecondaryCta: string;
  roleLabel: string;
  roles: Record<UserRole, { name: string; short: string; focus: string }>;
  nav: Record<WorkspaceSection, string>;
  accessibility: {
    language: string;
    highContrast: string;
    lowBandwidth: string;
    simulateOffline: string;
    onlineLabel: string;
    offlineLabel: string;
    syncNow: string;
    pendingSync: string;
    allSynced: string;
    signIn: string;
    signOut: string;
    cloudConnected: string;
    localPreview: string;
  };
  kpis: {
    cohesionIndex: string;
    activeCollisions: string;
    verifiedAccords: string;
    openAlerts: string;
    linkedCoverage: string;
    beneficiaries: string;
    sustainabilityProgress: string;
  };
  sections: {
    alertFeedTitle: string;
    alertFeedDesc: string;
    collisionEngineTitle: string;
    collisionEngineDesc: string;
    mapTitle: string;
    mapDesc: string;
    coalitionsTitle: string;
    coalitionsDesc: string;
    forumsTitle: string;
    forumsDesc: string;
    metricsTitle: string;
    metricsDesc: string;
    policyAssistantTitle: string;
    policyAssistantDesc: string;
    offlineSyncTitle: string;
    offlineSyncDesc: string;
    schemaTitle: string;
    schemaDesc: string;
  };
  actions: {
    logReport: string;
    activateCollision: string;
    collisionActivated: string;
    exportCsv: string;
    exportJson: string;
    addReply: string;
    submit: string;
    cancel: string;
    filterAll: string;
  };
  priorities: {
    observe: string;
    elevated: string;
    urgent: string;
  };
  statuses: {
    new: string;
    triaged: string;
    linked_taskforce: string;
    resolved: string;
  };
}

export const TRANSLATIONS: Record<LanguageCode, TranslationDictionary> = {
  en: {
    brandName: 'PeaceNet Kenya',
    brandSubtitle: 'Peace & Development Trust · 1992',
    skipToContent: 'Skip to main workspace',
    heroEyebrow: 'National Peace & Partnership Network · Peace Service Operations',
    heroTitle: 'Turning local early warnings into collective peace accords.',
    heroBody:
      'Founded in 1992 as a national Kenyan network of CSOs, CBOs, and inter-faith peace actors, PeaceNet connects grassroots signals with nearby partners and community forums so no alert stands alone.',
    heroPrimaryCta: 'Log Field Signal',
    heroSecondaryCta: 'Explore Peace Service Operations',
    roleLabel: 'Workspace Role',
    roles: {
      field_monitor: {
        name: 'Field Monitor',
        short: 'Monitor',
        focus: 'SMS/offline early warning capture, alert triage & local taskforce linking',
      },
      cso_partner: {
        name: 'CSO / Inter-Faith Partner',
        short: 'Partner',
        focus: 'Rapid dialogue dispatch, coalition projects & community mediation',
      },
      policy_researcher: {
        name: 'Policy Researcher',
        short: 'Researcher',
        focus: 'County cohesion trends, AI policy briefs & open dataset exports',
      },
      public_visitor: {
        name: 'Public Visitor',
        short: 'Public',
        focus: 'Transparent national peace observatory, verified accords & open forums',
      },
    },
    nav: {
      home: 'Home',
      about: 'About',
      team: 'Team',
      socials: 'Socials',
      dashboard: 'Peace Observatory',
      nerve_centre: 'Nerve Centre (47 Counties)',
      partnership_hub: 'Networking & Partnership Hub',
      governance: 'Governance & Research',
      collisions: 'Peace Service Operations',
      field_reports: 'Field Signals',
      peace_map: 'Kenya County Heatmaps',
      coalitions: 'Coalition Projects',
      forums: 'Inclusive Forums',
      metrics: 'Social Impact Hub',
      policy_assistant: 'AI Policy Assistant',
      offline_sync: 'Offline Sync Manager',
      schema: 'Architecture & Schema',
    },
    accessibility: {
      language: 'Language',
      highContrast: 'Contrast',
      lowBandwidth: 'Lite Data',
      simulateOffline: 'Offline Drill',
      onlineLabel: 'Online',
      offlineLabel: 'Offline Mode',
      syncNow: 'Sync IndexedDB Now',
      pendingSync: 'pending offline sync',
      allSynced: 'All field data synced',
      signIn: 'Sign In / Register',
      signOut: 'Sign Out',
      cloudConnected: 'Cloud Sync Active',
      localPreview: 'Offline-Ready Local Mode',
    },
    kpis: {
      cohesionIndex: 'National Cohesion Pulse',
      activeCollisions: 'Active Peace Service Operations',
      verifiedAccords: 'Verified Peace Accords',
      openAlerts: 'Open Field Signals',
      linkedCoverage: 'Taskforce Linkage Rate',
      beneficiaries: 'Community Reach',
      sustainabilityProgress: 'Peace Dividend Target',
    },
    sections: {
      alertFeedTitle: 'Automated Early-Warning Feed',
      alertFeedDesc: 'Live SMS, USSD, and offline PWA signals prioritized with grounded care—never alarmist noise.',
      collisionEngineTitle: 'Peace Service Operations',
      collisionEngineDesc: 'Backend TypeScript engine pairing field signals with nearby registered CSOs and active coalition projects to generate cross-module collaboration tasks.',
      mapTitle: 'Kenya County Conflict & Peace Heatmaps',
      mapDesc: 'Interactive county-level observatory across all 8 Kenyan regions with real-time cohesion indicators, regional filtering, and corridor mapping.',
      coalitionsTitle: 'CSO, CBO & Inter-Faith Coalitions',
      coalitionsDesc: 'Joint peacebuilding projects uniting grassroots trust with national policy support.',
      forumsTitle: 'Inclusive Community Forums',
      forumsDesc: 'Bilingual deliberative spaces where elders, women peacebuilders, and youth forge shared covenants.',
      metricsTitle: 'Social Impact & Sustainability Dashboard',
      metricsDesc: 'Connecting peacebuilding activity across every module with local sustainability indicators, community stories, and one-click accountability briefs.',
      policyAssistantTitle: 'Gemini AI Policy Assistant',
      policyAssistantDesc: 'Evidence-grounded county policy briefs, conflict-sensitive mediation advice, and bilingual drafting powered by live PeaceNet Kenya data.',
      offlineSyncTitle: 'Offline-First PWA & IndexedDB Sync Manager',
      offlineSyncDesc: 'Local IndexedDB database cache, write-ahead outbox queue, Background Sync service worker, and rural low-bandwidth resilience controls.',
      schemaTitle: 'System Architecture & Relational Blueprint',
      schemaDesc: 'Live view of the PeaceNet Kenya Firestore data model, RBAC matrix, and offline PWA sync architecture.',
    },
    actions: {
      logReport: 'Log Field Signal',
      activateCollision: 'Activate Peace Operation',
      collisionActivated: 'Operation Activated',
      exportCsv: 'Export CSV',
      exportJson: 'Export JSON',
      addReply: 'Record Community Voice',
      submit: 'Submit Field Signal',
      cancel: 'Cancel',
      filterAll: 'All Counties',
    },
    priorities: {
      observe: 'Community Watch',
      elevated: 'Elevated Dialogue Need',
      urgent: 'Priority Mediation',
    },
    statuses: {
      new: 'New Signal',
      triaged: 'Triaged',
      linked_taskforce: 'Linked to Operation',
      resolved: 'Peaceful Resolution',
    },
  },
  sw: {
    brandName: 'PeaceNet Kenya',
    brandSubtitle: 'Mfuko wa Amani na Maendeleo · 1992',
    skipToContent: 'Ruka hadi eneo kuu la kazi',
    heroEyebrow: 'Mtandao wa Kitaifa wa Amani · Operesheni za Huduma za Amani',
    heroTitle: 'Kugeuza ishara za mapema kuwa makubaliano ya pamoja ya amani.',
    heroBody:
      'Ilianzishwa mwaka 1992 kama mtandao wa kitaifa wa mashirika ya kiraia (CSO), vikundi vya kijamii (CBO), na viongozi wa dini mbalimbali, PeaceNet huunganisha ripoti za nyanjani na washirika wa karibu ili hakuna ishara inayobaki pekee.',
    heroPrimaryCta: 'Wasilisha Ripoti ya Nyanjani',
    heroSecondaryCta: 'Tazama Operesheni za Amani',
    roleLabel: 'Jukumu la Mtumiaji',
    roles: {
      field_monitor: {
        name: 'Mwangalizi wa Nyanjani',
        short: 'Mwangalizi',
        focus: 'Kukusanya ishara za SMS/nje ya mtandao na kuunganisha vikosi vya amani',
      },
      cso_partner: {
        name: 'Mshirika wa CSO / Dini',
        short: 'Mshirika',
        focus: 'Kurahisisha mazungumzo ya haraka, miradi ya pamoja na upatanishi',
      },
      policy_researcher: {
        name: 'Mtafiti wa Sera',
        short: 'Mtafiti',
        focus: 'Uchambuzi wa mshikamano wa kaunti, msaidizi wa sera na uhamishaji data',
      },
      public_visitor: {
        name: 'Mgeni wa Umma',
        short: 'Umma',
        focus: 'Ufuatiliaji wazi wa amani ya taifa, mikataba na mabaraza ya wazi',
      },
    },
    nav: {
      home: 'Nyumbani',
      about: 'Kuhusu Sisi',
      team: 'Timu Yetu',
      socials: 'Mitandao Yetu',
      dashboard: 'Kituo cha Amani',
      nerve_centre: 'Nerve Centre (Kaunti 47)',
      partnership_hub: 'Kituo cha Ushirikiano (CSO/CBO)',
      governance: 'Utawala & Utafiti wa Sera',
      collisions: 'Operesheni za Amani',
      field_reports: 'Ripoti za Nyanjani',
      peace_map: 'Ramani ya Kaunti',
      coalitions: 'Miradi ya Muungano',
      forums: 'Mabaraza Jumuishi',
      metrics: 'Athari & Uendelevu',
      policy_assistant: 'Msaidizi wa Sera (AI)',
      offline_sync: 'Usawazishaji (IndexedDB)',
      schema: 'Muundo wa Mfumo',
    },
    accessibility: {
      language: 'Lugha',
      highContrast: 'Tofauti Kubwa',
      lowBandwidth: 'Data Ndogo',
      simulateOffline: 'Jaribu Nje ya Mtandao',
      onlineLabel: 'Mtandaoni',
      offlineLabel: 'Nje ya Mtandao',
      syncNow: 'Sawazisha IndexedDB',
      pendingSync: 'zinasubiri kusawazishwa',
      allSynced: 'Data zote zimesawazishwa',
      signIn: 'Ingia / Jisajili',
      signOut: 'Toka',
      cloudConnected: 'Usawazishaji Wingu Hai',
      localPreview: 'Hali ya Kifaa (Nje ya Mtandao)',
    },
    kpis: {
      cohesionIndex: 'Kiwango cha Mshikamano',
      activeCollisions: 'Operesheni Hai za Amani',
      verifiedAccords: 'Mikataba ya Amani',
      openAlerts: 'Ishara Zinazofuatiliwa',
      linkedCoverage: 'Kiwango cha Kuunganisha',
      beneficiaries: 'Wananchi Waliofikiwa',
      sustainabilityProgress: 'Lengo la Faida za Amani',
    },
    sections: {
      alertFeedTitle: 'Mlisho wa Ishara za Mapema',
      alertFeedDesc: 'Ripoti za SMS, USSD, na programu ya nje ya mtandao zikiwasilishwa kwa utulivu na umakini.',
      collisionEngineTitle: 'Operesheni za Huduma za Amani',
      collisionEngineDesc: 'Huduma ya nyuma inayounganisha ripoti za nyanjani na mashirika ya CSO na miradi ya muungano kuunda kazi za ushirikiano.',
      mapTitle: 'Ramani ya Mizozo na Amani kwa Kaunti za Kenya',
      mapDesc: 'Mtazamo wa kaunti katika mikoa yote 8 ya Kenya ukiwa na viashiria vya moja kwa moja na uchujaji wa kikanda.',
      coalitionsTitle: 'Muungano wa CSO, CBO na Dini Mbalimbali',
      coalitionsDesc: 'Miradi ya pamoja inayounganisha uaminifu wa kijamii na sera za kitaifa.',
      forumsTitle: 'Mabaraza Jumuishi ya Jamii',
      forumsDesc: 'Nafasi za lugha mbili ambapo wazee, wanawake wajenzi wa amani, na vijana huafikiana.',
      metricsTitle: 'Dashibodi ya Athari za Kijamii na Uendelevu',
      metricsDesc: 'Kuunganisha shughuli za ujenzi wa amani na viashiria vya uendelevu wa kijamii, hadithi za wananchi, na muhtasari wa uwajibikaji.',
      policyAssistantTitle: 'Msaidizi wa Sera wa Gemini AI',
      policyAssistantDesc: 'Uchambuzi wa sera za kaunti, ushauri wa upatanishi na uandishi wa muhtasari kwa kutumia data halisi ya PeaceNet Kenya.',
      offlineSyncTitle: 'Msimamizi wa Usawazishaji Nje ya Mtandao (IndexedDB)',
      offlineSyncDesc: 'Hifadhidata ya ndani ya IndexedDB, foleni ya usawazishaji na huduma ya PWA kwa maeneo yenye mtandao hafifu.',
      schemaTitle: 'Muundo wa Mfumo na Jedwali la Data',
      schemaDesc: 'Muhtasari wa hifadhidata ya PeaceNet Kenya, udhibiti wa majukumu, na usawazishaji.',
    },
    actions: {
      logReport: 'Wasilisha Ripoti',
      activateCollision: 'Anzisha Operesheni',
      collisionActivated: 'Operesheni Imeanzishwa',
      exportCsv: 'Pakua CSV',
      exportJson: 'Pakua JSON',
      addReply: 'Rekodi Sauti ya Jamii',
      submit: 'Tuma Ripoti ya Nyanjani',
      cancel: 'Ghairi',
      filterAll: 'Kaunti Zote',
    },
    priorities: {
      observe: 'Uangalizi wa Jamii',
      elevated: 'Haja ya Mazungumzo',
      urgent: 'Upatanishi wa Kipaumbele',
    },
    statuses: {
      new: 'Ishara Mpya',
      triaged: 'Imekaguliwa',
      linked_taskforce: 'Imeunganishwa',
      resolved: 'Suluhu ya Amani',
    },
  },
};
