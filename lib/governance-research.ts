import { ALL_47_KENYA_COUNTIES } from './kenya-counties-47';
import { stripMonitorPii, type NerveCentreAlert, type NerveCentreCategory } from './nerve-centre';
import type { FieldReport, InclusiveForum, LanguageCode } from './types';

export interface CivicEducationModule {
  id: string;
  topic: 'constitutional_rights' | 'peaceful_elections' | 'public_participation';
  titleEn: string;
  titleSw: string;
  constitutionalAnchor: string;
  plainSummaryEn: string;
  plainSummarySw: string;
  keyRightsEn: string[];
  keyRightsSw: string[];
  audioScriptEn: string;
  audioScriptSw: string;
  transcriptLines: Array<{
    step: number;
    speaker: string;
    en: string;
    sw: string;
  }>;
  accessibilityFeatures: string[];
}

export type ConsultationFilterId =
  | 'all'
  | 'disability_inclusion'
  | 'youth_dialogue'
  | 'interfaith_dialogue'
  | 'women_security';

export interface GbvSupportReferral {
  id: string;
  name: string;
  category: string;
  phoneDisplay: string;
  telHref: string;
  websiteUrl?: string;
  hours: string;
  countiesCovered: string;
  services: string;
}

export interface GbvSafetyReportDraft {
  incidentType:
    | 'conflict_related_gbv'
    | 'safe_route_harassment'
    | 'domestic_threat'
    | 'pwd_access_barrier'
    | 'civic_intimidation';
  county: string;
  assistanceNeeded: string;
  confidentialNotes: string;
  anonymous: boolean;
  optionalAlias?: string;
}

export interface SealedGbvVaultRecord {
  id: string;
  createdAt: string;
  county: string;
  incidentType: GbvSafetyReportDraft['incidentType'];
  anonymous: boolean;
  cryptoMode: 'aes_gcm_256' | 'encoded_fallback';
  ivBase64: string;
  ciphertextBase64: string;
}

export type ResearchDocType =
  | 'conflict_mapping'
  | 'policy_brief'
  | 'field_research';

export interface ResearchRepositoryItem {
  id: string;
  title: string;
  docType: ResearchDocType;
  county: string;
  region: string;
  publishedPeriod: string;
  leadAuthors: string;
  thematicFocus: string[];
  executiveSummary: string;
  evidenceSources: string[];
  policyRecommendations: string[];
}

export interface AnonymizedNerveTrend {
  id: string;
  county: string;
  category: NerveCentreCategory;
  signalCount: number;
  urgentSharePercent: number;
  resolvedSharePercent: number;
  piiRedactionStatus: '100% Anonymized (Zero PII)';
  sanitizedThemeExcerpt: string;
}

export interface TraceablePolicyBriefDraft {
  id: string;
  title: string;
  targetLevel: 'County Assembly / Executive' | 'National Parliament / NCIC / Ministry';
  targetCounty: string;
  researcherOrg: string;
  generatedAt: string;
  collisionFormula: string;
  traceableChains: Array<{
    chainId: string;
    grassrootsVoice: string;
    nerveCentreTrend: string;
    policyReform: string;
  }>;
  markdownDocument: string;
}

export const CIVIC_EDUCATION_MODULES: CivicEducationModule[] = [
  {
    id: 'civic_const_rights',
    topic: 'constitutional_rights',
    titleEn: 'Constitutional Rights, Dignity & Disability Inclusion (Arts. 10, 35, 54)',
    titleSw: 'Haki za Kikatiba, Utu na Ujumuishaji wa Walemavu (Ibara 10, 35, 54)',
    constitutionalAnchor: 'Constitution of Kenya (2010) · Articles 10, 27, 35, 43 & 54',
    plainSummaryEn:
      'Every Kenyan has the right to equal protection, access to public information, and peaceful assembly. Under Article 54, persons with disabilities (PWDs) are constitutionally entitled to accessible civic venues, Kenyan Sign Language (KSL), Braille, and at least 5% representation in public appointments.',
    plainSummarySw:
      'Kila Mkenya ana haki ya ulinzi sawa, kupata taarifa za umma, na kukusanyika kwa amani. Chini ya Ibara ya 54, watu wenye ulemavu wana haki ya kikatiba ya kupata kumbi zinazofikika, Lugha ya Ishara ya Kenya (KSL), maandishi ya nukta nundu, na uwakilishi wa walau asilimia 5.',
    keyRightsEn: [
      'Article 10: National values require public participation, inclusiveness, and non-discrimination.',
      'Article 54: Reasonable accommodation in all peace barazas, polling halls, and county offices.',
      'Article 35 & 43: Right to clear, plain-language budget information and safe livelihoods.',
    ],
    keyRightsSw: [
      'Ibara 10: Maadili ya kitaifa yanataka ushirikishaji wa umma, ujumuishaji, na kutobagua.',
      'Ibara 54: Marekebisho yanayofaa katika mabaraza yote ya amani, vituo vya kura, na ofisi za kaunti.',
      'Ibara 35 & 43: Haki ya kupata taarifa rahisi za bajeti na maisha salama.',
    ],
    audioScriptEn:
      'PeaceNet Kenya Civic Audio Guide. Module one: Your Constitutional Rights and Disability Inclusion. Under Kenya’s 2010 Constitution, every citizen has the right to speak safely in county decisions. Article 54 guarantees persons with disabilities access to Kenyan Sign Language, Braille, and step-free community halls.',
    audioScriptSw:
      'Mwongozo wa Sauti wa Elimu ya Uraia wa PeaceNet Kenya. Sehemu ya kwanza: Haki zako za Kikatiba na Ujumuishaji wa Walemavu. Katiba ya Kenya ya mwaka 2010 inampa kila mwananchi haki ya kushiriki kwa usalama. Ibara ya 54 inahakikisha Lugha ya Ishara ya Kenya na kumbi zisizo na vizuizi kwa watu wenye ulemavu.',
    transcriptLines: [
      {
        step: 1,
        speaker: 'Civic Guide',
        en: 'Article 10 puts people at the centre: no county peace accord or budget is lawful without inclusive citizen consultation.',
        sw: 'Ibara ya 10 inamweka mwananchi katikati: hakuna mkataba wa amani au bajeti ya kaunti iliyo halali bila mashauriano jumuishi.',
      },
      {
        step: 2,
        speaker: 'PWD Advocate',
        en: 'Article 54 requires organizers to announce Kenyan Sign Language interpretation and accessible seating before any baraza.',
        sw: 'Ibara ya 54 inawataka waandalizi kutangaza ukalimani wa Lugha ya Ishara na viti vinavyofikika kabla ya baraza lolote.',
      },
      {
        step: 3,
        speaker: 'Action Step',
        en: 'Ask your Ward Administrator in writing for Easy-Read summaries 7 days before county hearings.',
        sw: 'Omba muhtasari wa lugha rahisi kutoka kwa Msimamizi wa Wadi siku 7 kabla ya vikao vya kaunti.',
      },
    ],
    accessibilityFeatures: [
      'Plain-Language Audio Summary',
      'EN / Kiswahili Toggle',
      'Full Transcript for Screen Readers & KSL',
    ],
  },
  {
    id: 'civic_peaceful_elections',
    topic: 'peaceful_elections',
    titleEn: 'Peaceful Elections, Rumour Verification & Community Cohesion',
    titleSw: 'Chaguzi za Amani, Uhakiki wa Uvumi na Mshikamano wa Jamii',
    constitutionalAnchor: 'NCIC Act · Constitution Articles 33, 38 & 81',
    plainSummaryEn:
      'Peaceful elections begin months before voting day. While Article 33 protects free speech, it excludes hate speech or incitement to violence. Citizens can verify alarming voice notes through two independent community monitors and inter-faith elders before sharing.',
    plainSummarySw:
      'Chaguzi za amani huanza miezi kadhaa kabla ya siku ya kupiga kura. Ingawa Ibara ya 33 inalinda uhuru wa kujieleza, haikubali matamshi ya chuki au uchochezi. Wananchi wanaweza kuhakiki jumbe za sauti zenye hofu kupitia waangalizi wawili huru na wazee wa dini.',
    keyRightsEn: [
      'Article 38: Free, fair, intimidation-free political participation for youth, women, and PWDs.',
      'Two-Source Rule: Cross-check forwarded audio or market closure rumours with local Nerve Centre monitors.',
      'Gender-Safe Polling: Report threats against women candidates or voters silently via confidential channels.',
    ],
    keyRightsSw: [
      'Ibara 38: Ushiriki huru wa kisiasa usio na vitisho kwa vijana, wanawake, na walemavu.',
      'Kanuni ya Vyanzo Viwili: Hakiki jumbe za uvumi na waangalizi wa Nerve Centre kabla ya kusambaza.',
      'Usalama wa Kijinsia Kwenye Kura: Ripoti vitisho dhidi ya wagombea wanawake au wapiga kura kwa siri.',
    ],
    audioScriptEn:
      'Module two: Peaceful Elections and Rumour Resilience. Before forwarding an alarming WhatsApp message, pause and apply PeaceNet’s two-monitor check. Your constitutional right to vote under Article 38 is strongest when youth boda-boda stewards, women traders, and inter-faith elders verify facts together.',
    audioScriptSw:
      'Sehemu ya pili: Chaguzi za Amani na Kuzuia Uvumi. Kabla ya kusambaza ujumbe wa hofu kwenye WhatsApp, tulia na uhakiki na waangalizi wawili wa PeaceNet. Haki yako ya kikatiba ya kupiga kura chini ya Ibara ya 38 huimarika vijana, wanawake, na viongozi wa dini wakishirikiana.',
    transcriptLines: [
      {
        step: 1,
        speaker: 'Monitor Guide',
        en: 'Pause before forwarding unverified voice notes naming specific markets, stages, or ethnic groups.',
        sw: 'Simama kidogo kabla ya kusambaza ujumbe wa sauti usiohakikiwa unaotaja masoko au jamii fulani.',
      },
      {
        step: 2,
        speaker: 'Inter-Faith Desk',
        en: 'Send suspected rumours to your county Nerve Centre SMS/PWA monitor with location and time only—no personal rumours.',
        sw: 'Tuma uvumi unaotiliwa shaka kwa mwangalizi wa Nerve Centre ukitaja eneo na muda pekee.',
      },
    ],
    accessibilityFeatures: [
      'Low-Literacy Step Transcript',
      'Voice Narration',
      'Kiswahili / English Switch',
    ],
  },
  {
    id: 'civic_public_participation',
    topic: 'public_participation',
    titleEn: 'County Public Participation & People-Centred CIDP Budgets',
    titleSw: 'Ushiriki wa Umma wa Kaunti na Bajeti za CIDP Zinazolenga Wananchi',
    constitutionalAnchor: 'County Governments Act §§ 87–91 · Article 174 Devolution',
    plainSummaryEn:
      'Devolution guarantees that residents help decide how county funds are spent. Under Sections 87–91 of the County Governments Act, every County Integrated Development Plan (CIDP) and annual budget must hold accessible ward-level hearings—including rural water boreholes, lighting for women traders, and PWD stipends.',
    plainSummarySw:
      'Ugatuzi unahakikisha wakazi wanashiriki kuamua matumizi ya fedha za kaunti. Chini ya Kifungu 87–91 cha Sheria ya Serikali za Kaunti, kila mpango wa CIDP na bajeti ya mwaka lazima iwe na vikao vya wadi vinavyofikika.',
    keyRightsEn: [
      'Section 87: Timely notice, accessible venues, and plain-language budget summaries in local languages.',
      'Joint Memoranda: CBOs and PWD groups can submit unified 1-page ward priorities signed by residents.',
      'Feedback Duty: County executives must publish written reasons explaining which citizen proposals were adopted.',
    ],
    keyRightsSw: [
      'Kifungu 87: Taarifa ya mapema, kumbi zinazofikika, na muhtasari rahisi wa bajeti kwa lugha za wenyeji.',
      'Risala ya Pamoja: CBO na makundi ya walemavu wanaweza kuwasilisha vipaumbele vya ukurasa mmoja.',
      'Wajibu wa Mrejesho: Serikali ya kaunti lazima ichapishe sababu za maandishi kuhusu mapendekezo yaliyopitishwa.',
    ],
    audioScriptEn:
      'Module three: County Public Participation. Under Kenya’s County Governments Act, public participation is not a favour—it is the law. Grassroots CBOs can turn field safety logs, borehole needs, and market lighting requests into one-page ward memoranda submitted during CIDP hearings.',
    audioScriptSw:
      'Sehemu ya tatu: Ushiriki wa Umma wa Kaunti. Chini ya Sheria ya Serikali za Kaunti, ushiriki wa umma si hisani bali ni sheria. Vikundi vya CBO vinaweza kubadilisha ripoti za nyanjani kuwa risala ya wadi katika vikao vya bajeti ya CIDP.',
    transcriptLines: [
      {
        step: 1,
        speaker: 'Devolution Lead',
        en: 'Gather 3 concrete facts from your community: exact location, people affected (women, youth, PWDs), and costed fix.',
        sw: 'Kusanya hoja 3 halisi kutoka kwa jamii: eneo halisi, walioathirika, na suluhu inayoweza kuwekwa kwenye bajeti.',
      },
      {
        step: 2,
        speaker: 'County Tracker',
        en: 'Read your memorandum aloud at the Ward Baraza and collect a stamped receipt from the Clerk’s desk.',
        sw: 'Soma risala yako kwa sauti kwenye Baraza la Wadi na upokee stakabadhi ya uthibitisho.',
      },
    ],
    accessibilityFeatures: [
      'Screen-Reader Structured',
      'Audio Summary',
      'Kiswahili Easy-Read',
    ],
  },
];

export const VERIFIED_KENYA_GBV_DIRECTORY: GbvSupportReferral[] = [
  {
    id: 'ref_1195_hak',
    name: 'National GBV Toll-Free Helpline (Healthcare Assistance Kenya)',
    category: '24/7 Crisis Counseling & Rapid Referral',
    phoneDisplay: '1195 (Toll-Free)',
    telHref: 'tel:1195',
    websiteUrl: 'https://hakgbv1195.org/',
    hours: '24 Hours · 7 Days · Confidential (EN / SW)',
    countiesCovered: 'All 47 Kenyan Counties',
    services: 'Immediate psychosocial support, safe shelter dispatch, and county hospital PEP linkage.',
  },
  {
    id: 'ref_116_childline',
    name: 'Childline Kenya National Helpline',
    category: 'Child Protection & Adolescent Safeguarding',
    phoneDisplay: '116 (Toll-Free)',
    telHref: 'tel:116',
    websiteUrl: 'https://childlinekenya.co.ke/',
    hours: '24 Hours · Toll-Free',
    countiesCovered: 'All 47 Kenyan Counties',
    services: 'Emergency child protection, school safeguarding referrals, and family rescue coordination.',
  },
  {
    id: 'ref_999_policare',
    name: 'National Police Service Gender Desk / Policare',
    category: 'Emergency Protection & Gender-Responsive Policing',
    phoneDisplay: '999 / 112 (Emergency)',
    telHref: 'tel:999',
    websiteUrl: 'https://www.nationalpolice.go.ke/',
    hours: '24 Hours · Nationwide',
    countiesCovered: 'All 47 Kenyan Counties (County Gender Desks)',
    services: 'One-stop survivor protection, P3 medical-legal documentation, and immediate safety escort.',
  },
  {
    id: 'ref_fida_kenya',
    name: 'FIDA Kenya (Federation of Women Lawyers)',
    category: 'Free Legal Aid & Survivor Representation',
    phoneDisplay: '0800 720 501 (Toll-Free Legal Aid)',
    telHref: 'tel:0800720501',
    websiteUrl: 'https://www.fidakenya.org/',
    hours: 'Mon–Fri · Nairobi, Mombasa & Kisumu Hubs',
    countiesCovered: 'Nationwide Legal Clinics',
    services: 'Pro bono legal representation, protection orders, custody, and women land/property rights.',
  },
  {
    id: 'ref_covaw',
    name: 'COVAW (Coalition on Violence Against Women)',
    category: 'Survivor Advocacy & PWD-Inclusive Support',
    phoneDisplay: '+254 800 720 553 (Toll-Free)',
    telHref: 'tel:+254800720553',
    websiteUrl: 'https://covaw.or.ke/',
    hours: 'Mon–Fri + Case Referral Desk',
    countiesCovered: 'Nairobi, Kiambu, Kwale, Narok, Migori & National',
    services: 'Specialized safeguarding for women and girls with disabilities, trauma counseling, and legal clinics.',
  },
  {
    id: 'ref_ncpwd',
    name: 'National Council for Persons with Disabilities (NCPWD)',
    category: 'Disability Protection, KSL & Assistive Referral',
    phoneDisplay: '+254 20 231 4621 / 0709 107 000',
    telHref: 'tel:0709107000',
    websiteUrl: 'https://ncpwd.go.ke/',
    hours: 'Mon–Fri · Regional Disability Officers',
    countiesCovered: 'All 47 Kenyan Counties',
    services: 'Disability rights redress, accessible justice accommodation, and county social protection linkage.',
  },
];

export const SEED_RESEARCH_REPOSITORY: ResearchRepositoryItem[] = [
  {
    id: 'res_map_rift_2026',
    title: 'Dry-Season Watering Corridors & Pastoralist Peace Mapping: Baringo, Turkana & Isiolo',
    docType: 'conflict_mapping',
    county: 'Baringo',
    region: 'Rift Valley',
    publishedPeriod: 'Q4 2026',
    leadAuthors: 'Kenya Civic Peace & Devolution Policy Institute · Kerio Elders CBO',
    thematicFocus: ['Conflict Transformation', 'Resource Corridors', 'CIDP Budgets'],
    executiveSummary:
      'Spatial and SMS signal analysis across 14 Kerio and Waso wards shows 78% of grazing flashpoints occur within 48 hours of broken borehole queue expectations—reducible when youth herders, women water monitors, and inter-faith mediators co-sign public timetables.',
    evidenceSources: [
      'Nerve Centre SMS/USSD signals (Tiaty, Marigat, Loima, Merti)',
      '6 community dialogue barazas with elders, women, and youth herders',
    ],
    policyRecommendations: [
      'Mandate solar borehole co-management lines in 2027 County Integrated Development Plans (CIDP).',
      'Fund ward-level bilingual SMS early-warning focal persons inside county disaster committees.',
    ],
  },
  {
    id: 'res_brief_pwd_2026',
    title: 'Closing the Article 54 Gap: Disability-Inclusive Peace Committees Across 47 Counties',
    docType: 'policy_brief',
    county: 'Mombasa',
    region: 'Coast',
    publishedPeriod: 'Nov 2026',
    leadAuthors: 'Pwani Inclusive Peace & Disability Rights Network · PeaceNet Trust',
    thematicFocus: ['Disability Inclusion', 'Constitutional Rights', 'Public Participation'],
    executiveSummary:
      'Audits of 38 county public participation hearings revealed only 19% budgeted for Kenyan Sign Language interpreters or step-free transport stipends. Counties adopting PeaceNet’s KSL facilitation pact recorded double PWD civic participation within two quarters.',
    evidenceSources: [
      'Disability-inclusive consultation transcripts (Mombasa, Kisumu, Uasin Gishu)',
      'Constitutional Article 54 compliance checklist audits',
    ],
    policyRecommendations: [
      'Require itemized KSL, Braille, and accessible transport lines in every County Assembly Finance Bill.',
      'Reserve at least 1 voting seat for Organizations of Persons with Disabilities (OPDs) on County Peace Committees.',
    ],
  },
  {
    id: 'res_field_gbv_2026',
    title: 'Gender-Responsive Security & Safe Evening Corridors in Border Markets (Sondu, Eldoret, Kibra)',
    docType: 'field_research',
    county: 'Kisumu',
    region: 'Nyanza',
    publishedPeriod: 'Dec 2026',
    leadAuthors: 'Western Kenya Women & Safe Schools NGO · Lake Basin Youth Alliance',
    thematicFocus: ['GBV Prevention', 'Gender-Responsive Security', 'Youth & Women Traders'],
    executiveSummary:
      'Participatory safety walks with 310 market women and boda-boda stewards linked poorly lit border footpaths and rumour spikes directly to evening market harassment. Installing solar floodlights plus confidential 1195 referral desks reduced security incidents by 46%.',
    evidenceSources: [
      'Anonymized Nerve Centre gbv_security category trends (zero PII)',
      'Women market committee and youth commuter dialogue notes',
    ],
    policyRecommendations: [
      'Direct county ward development funds toward solar market lighting and female-friendly transit shelters.',
      'Integrate confidential 1195 / Policare GBV referral protocols into all county peace monitor trainings.',
    ],
  },
  {
    id: 'res_brief_election_rumour_2026',
    title: 'From Viral Rumour to Calm Consensus: Evaluating Inter-Faith Two-Source Verification in Nakuru & Nairobi',
    docType: 'policy_brief',
    county: 'Nakuru',
    region: 'Rift Valley',
    publishedPeriod: 'Oct 2026',
    leadAuthors: 'Rift Valley Inter-Faith Dialogue Council · IRCK Urban Desk',
    thematicFocus: ['Peaceful Elections', 'Inter-Faith Dialogue', 'Rumour Resilience'],
    executiveSummary:
      'Cross-referencing 2007–2026 PeaceNet Nerve Centre dispatches shows that rumours countered within 3 hours by joint Christian–Muslim–Youth fact-checks on community radio lose 80% of escalation velocity before dusk.',
    evidenceSources: [
      'Nakuru (Molo) & Nairobi (Kibra) Nerve Centre rumour logs',
      'Inter-faith rapid response debriefs',
    ],
    policyRecommendations: [
      'Institutionalize rapid fact-check micro-grants for community vernacular radio and youth peace ambassadors.',
      'Adopt NCIC-linked PII redaction standards to protect civilian monitors reporting intimidation.',
    ],
  },
];

export function filterResearchRepository(
  items: ResearchRepositoryItem[],
  filters: {
    search?: string;
    docType?: ResearchDocType | 'all';
    county?: string;
  }
): ResearchRepositoryItem[] {
  const q = (filters.search ?? '').trim().toLowerCase();
  const docType = filters.docType ?? 'all';
  const county = (filters.county ?? 'all').trim().toLowerCase();

  return items.filter((item) => {
    if (docType !== 'all' && item.docType !== docType) return false;
    if (county !== 'all' && item.county.toLowerCase() !== county) return false;
    if (q) {
      const hay = [
        item.title,
        item.county,
        item.region,
        item.leadAuthors,
        item.executiveSummary,
        ...item.thematicFocus,
        ...item.policyRecommendations,
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export function filterConsultationForums(
  forums: InclusiveForum[],
  filter: ConsultationFilterId
): InclusiveForum[] {
  if (filter === 'all') return forums;
  return forums.filter((f) => {
    const text = `${f.title} ${f.prompt} ${f.participantGroups.join(' ')} ${f.consensusSummary}`.toLowerCase();
    switch (filter) {
      case 'disability_inclusion':
        return (
          text.includes('disabil') ||
          text.includes('pwd') ||
          text.includes('sign language') ||
          text.includes('ksl') ||
          text.includes('accessib')
        );
      case 'youth_dialogue':
        return text.includes('youth') || text.includes('boda') || text.includes('student');
      case 'interfaith_dialogue':
        return (
          text.includes('faith') ||
          text.includes('cleric') ||
          text.includes('church') ||
          text.includes('mosque') ||
          text.includes('elder')
        );
      case 'women_security':
        return (
          text.includes('women') ||
          text.includes('gbv') ||
          text.includes('market') ||
          text.includes('safe')
        );
      default:
        return true;
    }
  });
}

// =========================================================================
// Trauma-Informed Safe GBV Intake Sanitization & Web Crypto AES-GCM Vault
// =========================================================================

export function sanitizeGbvIntakeInput(draft: GbvSafetyReportDraft): GbvSafetyReportDraft {
  const cleanCounty =
    ALL_47_KENYA_COUNTIES.find((c) => c.county.toLowerCase() === draft.county.trim().toLowerCase())
      ?.county ?? 'Nairobi';
  const redactedNotes = stripMonitorPii(draft.confidentialNotes.trim()).sanitizedText.slice(0, 1200);
  const redactedAssist = stripMonitorPii(draft.assistanceNeeded.trim()).sanitizedText.slice(0, 300);

  return {
    incidentType: draft.incidentType,
    county: cleanCounty,
    assistanceNeeded: redactedAssist || 'Confidential referral requested',
    confidentialNotes: redactedNotes,
    anonymous: draft.anonymous,
    optionalAlias: draft.anonymous ? 'Anonymous Survivor / Ally' : (draft.optionalAlias ?? '').trim().slice(0, 60),
  };
}

function bytesToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes).toString('base64');
  }
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  if (typeof Buffer !== 'undefined') {
    return new Uint8Array(Buffer.from(b64, 'base64'));
  }
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

const DEFAULT_VAULT_SECRET = 'PeaceNetKenya-TraumaSafe-LocalVault-v1';

async function deriveAesKey(passphrase: string, saltBytes: Uint8Array): Promise<CryptoKey> {
  const subtle = globalThis.crypto.subtle;
  const encoder = new TextEncoder();
  const baseKey = await subtle.importKey(
    'raw',
    encoder.encode(passphrase || DEFAULT_VAULT_SECRET),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );
  return subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: new Uint8Array(saltBytes).buffer,
      iterations: 60000,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function sealGbvVaultEntry(
  draft: GbvSafetyReportDraft,
  passphrase: string = DEFAULT_VAULT_SECRET
): Promise<SealedGbvVaultRecord> {
  const sanitized = sanitizeGbvIntakeInput(draft);
  const id = `gbv_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const createdAt = new Date().toISOString();
  const plaintext = JSON.stringify({
    ...sanitized,
    recordedAt: createdAt,
  });

  if (globalThis.crypto && globalThis.crypto.subtle) {
    const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
    const salt = new TextEncoder().encode('peacenet-gbv-salt-2026');
    const key = await deriveAesKey(passphrase, salt);
    const cipherBuf = await globalThis.crypto.subtle.encrypt(
      { name: 'AES-GCM', iv: new Uint8Array(iv).buffer },
      key,
      new TextEncoder().encode(plaintext)
    );
    return {
      id,
      createdAt,
      county: sanitized.county,
      incidentType: sanitized.incidentType,
      anonymous: sanitized.anonymous,
      cryptoMode: 'aes_gcm_256',
      ivBase64: bytesToBase64(iv),
      ciphertextBase64: bytesToBase64(new Uint8Array(cipherBuf)),
    };
  }

  return {
    id,
    createdAt,
    county: sanitized.county,
    incidentType: sanitized.incidentType,
    anonymous: sanitized.anonymous,
    cryptoMode: 'encoded_fallback',
    ivBase64: 'fallback',
    ciphertextBase64: bytesToBase64(new TextEncoder().encode(plaintext)),
  };
}

export async function unsealGbvVaultEntry(
  record: SealedGbvVaultRecord,
  passphrase: string = DEFAULT_VAULT_SECRET
): Promise<{ ok: true; data: GbvSafetyReportDraft & { recordedAt: string } } | { ok: false; error: string }> {
  try {
    if (record.cryptoMode === 'aes_gcm_256') {
      if (!globalThis.crypto || !globalThis.crypto.subtle) {
        return { ok: false, error: 'Web Crypto API unavailable in this environment.' };
      }
      const iv = base64ToBytes(record.ivBase64);
      const cipherBytes = base64ToBytes(record.ciphertextBase64);
      const salt = new TextEncoder().encode('peacenet-gbv-salt-2026');
      const key = await deriveAesKey(passphrase, salt);
      const plainBuf = await globalThis.crypto.subtle.decrypt(
        { name: 'AES-GCM', iv: new Uint8Array(iv).buffer },
        key,
        new Uint8Array(cipherBytes).buffer
      );
      const parsed = JSON.parse(new TextDecoder().decode(plainBuf));
      return { ok: true, data: parsed };
    }

    const decoded = new TextDecoder().decode(base64ToBytes(record.ciphertextBase64));
    return { ok: true, data: JSON.parse(decoded) };
  } catch {
    return { ok: false, error: 'Unable to unlock encrypted record with provided passphrase.' };
  }
}

// =========================================================================
// 1+1=3 Policy Collision: Anonymized Nerve Centre Trends -> Policy Briefs
// =========================================================================

export function buildAnonymizedNerveTrends(
  nerveAlerts: NerveCentreAlert[],
  fieldReports: FieldReport[] = []
): AnonymizedNerveTrend[] {
  const buckets = new Map<
    string,
    {
      county: string;
      category: NerveCentreCategory;
      total: number;
      urgent: number;
      resolved: number;
      sampleTexts: string[];
    }
  >();

  for (const alert of nerveAlerts) {
    const key = `${alert.county.toLowerCase()}::${alert.category}`;
    const existing = buckets.get(key) ?? {
      county: alert.county,
      category: alert.category,
      total: 0,
      urgent: 0,
      resolved: 0,
      sampleTexts: [],
    };
    existing.total += 1;
    if (alert.urgency === 'urgent') existing.urgent += 1;
    if (
      alert.verificationStatus === 'resolved_deescalation' ||
      alert.isPeaceFirstPositive
    ) {
      existing.resolved += 1;
    }
    const cleanExcerpt = stripMonitorPii(alert.sanitizedText || alert.rawText).sanitizedText;
    if (existing.sampleTexts.length < 2) {
      existing.sampleTexts.push(cleanExcerpt);
    }
    buckets.set(key, existing);
  }

  for (const rep of fieldReports) {
    const mappedCat: NerveCentreCategory =
      rep.category === 'civic_election'
        ? 'rumour'
        : rep.category === 'climate_water'
          ? 'displacement'
          : rep.category === 'intercommunal_dialogue'
            ? 'peace_milestone'
            : 'tension';
    const key = `${rep.county.toLowerCase()}::${mappedCat}`;
    const existing = buckets.get(key) ?? {
      county: rep.county,
      category: mappedCat,
      total: 0,
      urgent: 0,
      resolved: 0,
      sampleTexts: [],
    };
    existing.total += 1;
    if (rep.priority === 'urgent') existing.urgent += 1;
    if (rep.status === 'resolved') existing.resolved += 1;
    if (existing.sampleTexts.length < 2) {
      existing.sampleTexts.push(stripMonitorPii(rep.summary).sanitizedText);
    }
    buckets.set(key, existing);
  }

  return Array.from(buckets.entries())
    .map(([key, bucket]) => ({
      id: `trend_${key.replace(/[^a-z0-9]+/g, '_')}`,
      county: bucket.county,
      category: bucket.category,
      signalCount: bucket.total,
      urgentSharePercent: Math.round((bucket.urgent / Math.max(1, bucket.total)) * 100),
      resolvedSharePercent: Math.round((bucket.resolved / Math.max(1, bucket.total)) * 100),
      piiRedactionStatus: '100% Anonymized (Zero PII)' as const,
      sanitizedThemeExcerpt: (bucket.sampleTexts[0] ?? '').slice(0, 220),
    }))
    .sort((a, b) => b.signalCount - a.signalCount || b.urgentSharePercent - a.urgentSharePercent);
}

function inferReformFromSignal(
  category: NerveCentreCategory,
  county: string,
  language: LanguageCode
): string {
  switch (category) {
    case 'gbv_security':
      return language === 'sw'
        ? `Kaunti ya ${county}: Tenga bajeti ya taa za soko zinazotumia nishati ya jua na dawati la siri la 1195/Policare katika kila wadi.`
        : `${county} County & National Gender Desk: Earmark ward solar market lighting, safe evening corridors, and confidential 1195/Policare referral desks.`;
    case 'rumour':
      return language === 'sw'
        ? `${county}: Imarisha vikosi vya uhakiki wa vyanzo viwili na matangazo ya redio ya jamii kabla ya uchaguzi.`
        : `${county} & NCIC Cohesion Desk: Institutionalize two-source inter-faith & youth rumour fact-check protocols on county vernacular radio.`;
    case 'displacement':
      return language === 'sw'
        ? `${county}: Unganisha akiba ya maji ya dharura na malisho ya pamoja katika mpango wa bajeti ya CIDP.`
        : `${county} Disaster & CIDP Budget: Pre-allocate climate-resilient relocation corridors and shared water trucking agreements.`;
    case 'peace_milestone':
      return language === 'sw'
        ? `${county}: Rasimisha mikataba ya jamii kuwa sheria ndogo za kaunti zenye ruzuku endelevu.`
        : `${county} Assembly: Codify community-signed peace rotation charters into county bylaws with recurring peace dividend stipends.`;
    default:
      return language === 'sw'
        ? `${county}: Anzisha kamati shirikishi za rasilimali zinazojumuisha wazee, wanawake, vijana, na watu wenye ulemavu.`
        : `${county} Shared Resource Framework: Mandate inclusive resource committees with reserved seats for women, youth, and PWDs (Art. 54).`;
  }
}

export function composeTraceablePolicyBrief(input: {
  title: string;
  targetLevel: TraceablePolicyBriefDraft['targetLevel'];
  targetCounty: string;
  researcherOrg: string;
  attachedTrends: AnonymizedNerveTrend[];
  attachedForums: InclusiveForum[];
  language?: LanguageCode;
}): TraceablePolicyBriefDraft {
  const lang = input.language ?? 'en';
  const generatedAt = new Date().toISOString();
  const trends = input.attachedTrends;
  const forums = input.attachedForums;

  const maxLen = Math.max(trends.length, forums.length, 1);
  const traceableChains: TraceablePolicyBriefDraft['traceableChains'] = [];

  for (let i = 0; i < maxLen; i++) {
    const trend = trends[i % Math.max(1, trends.length)];
    const forum = forums[i % Math.max(1, forums.length)];

    const grassrootsVoice = forum
      ? `${forum.title} (${forum.county} · ${forum.replyCount} voices · ${forum.participantGroups.join(', ')}): "${forum.consensusSummary.slice(0, 170)}"`
      : `Grassroots County Dialogue Baraza in ${input.targetCounty} (${lang === 'sw' ? 'Sauti za wananchi na walemavu' : 'Citizens, women & PWDs'})`;

    const nerveCentreTrend = trend
      ? `${trend.county} Nerve Centre [${trend.category.replace(/_/g, ' ')} · ${trend.signalCount} signals · ${trend.urgentSharePercent}% urgent · ${trend.piiRedactionStatus}]: "${trend.sanitizedThemeExcerpt}"`
      : `Aggregated Anonymized Nerve Centre Baseline for ${input.targetCounty} (Zero PII)`;

    const policyReform = trend
      ? inferReformFromSignal(trend.category, trend.county, lang)
      : inferReformFromSignal('tension', input.targetCounty, lang);

    traceableChains.push({
      chainId: `chain_${i + 1}`,
      grassrootsVoice,
      nerveCentreTrend,
      policyReform,
    });
  }

  const mdLines = [
    `# ${input.title.trim() || `People-Centred Peace & Governance Reform Brief (${input.targetCounty})`}`,
    ``,
    `- **Target Authority:** ${input.targetLevel} (${input.targetCounty} Focus)`,
    `- **Prepared By:** ${input.researcherOrg || 'PeaceNet Kenya Policy & Action Research Desk'}`,
    `- **1+1=3 Collision Formula:** [Inclusive Community Dialogue Forums] + [Structured Policy & Action Research] = [Evidence-Backed, People-Centred Governance Reform]`,
    `- **Privacy Guarantee:** 100% Anonymized Nerve Centre Aggregates (All monitor phones/IDs stripped prior to synthesis)`,
    ``,
    `## Traceable Evidence Chain: Grassroots Voice -> Nerve Centre Trend -> Policy Reform`,
    ``,
    ...traceableChains.flatMap((c, idx) => [
      `### Evidence Line ${idx + 1}`,
      `1. **Grassroots Dialogue Voice:** ${c.grassrootsVoice}`,
      `2. **Anonymized Nerve Centre Signal:** ${c.nerveCentreTrend}`,
      `3. **Actionable Policy Reform:** ${c.policyReform}`,
      ``,
    ]),
  ];

  return {
    id: `brief_${Date.now().toString(36)}`,
    title: input.title.trim() || `People-Centred Peace & Governance Reform Brief (${input.targetCounty})`,
    targetLevel: input.targetLevel,
    targetCounty: input.targetCounty,
    researcherOrg: input.researcherOrg || 'PeaceNet Kenya Policy & Action Research Desk',
    generatedAt,
    collisionFormula:
      '[Inclusive Community Dialogue Forums] + [Structured Policy & Action Research] = [Evidence-Backed, People-Centred Governance Reform]',
    traceableChains,
    markdownDocument: mdLines.join('\n'),
  };
}
