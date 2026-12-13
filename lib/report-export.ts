import { formatEastAfricaTime, formatNumber } from './utils';
import {
  CAPACITY_TAG_META,
  PARTNER_SECTOR_META,
  SPECIALIZED_THEMATIC_META,
  THEMATIC_FOCUS_META,
  type CoalitionMatchResult,
  type PartnerOrgProfile,
  type SpecializedThematicId,
} from './partnership-hub';
import type { SmsDispatchRecord } from './sms-dispatch';
import type {
  CountyPeaceIndicator,
  FieldReport,
  KenyaRegion,
  MapIndicatorLayer,
  SustainabilityMetric,
} from './types';

export interface PeaceSummaryReportInput {
  region: KenyaRegion | 'all';
  selectedCounty: string;
  indicatorLayer: MapIndicatorLayer;
  indicators: CountyPeaceIndicator[];
  metrics: SustainabilityMetric[];
  reports?: FieldReport[];
  searchQuery?: string;
  generatedAtIso?: string;
}

const FORMULA_TRIGGER_RE = /^[=+\-@\t\r]/;

/**
 * RFC-4180 CSV escaping with spreadsheet formula-injection neutralization.
 */
export function escapeCsvCell(value: string | number): string {
  const raw = String(value);
  const safe = FORMULA_TRIGGER_RE.test(raw) ? `'${raw}` : raw;
  if (safe.includes('"') || safe.includes(',') || safe.includes('\n') || safe.includes('\r')) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function buildPeaceSummaryFilename(
  region: KenyaRegion | 'all',
  selectedCounty: string,
  ext: 'csv' | 'pdf'
): string {
  const scope =
    selectedCounty !== 'all'
      ? selectedCounty
      : region !== 'all'
        ? region
        : 'kenya-all-regions';
  const slug = scope
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return `peacenet-kenya-summary-${slug}.${ext}`;
}

export function filterMetricsForExport(
  metrics: SustainabilityMetric[],
  indicators: CountyPeaceIndicator[],
  selectedCounty: string
): SustainabilityMetric[] {
  if (selectedCounty !== 'all') {
    const exact = metrics.filter(
      (m) => m.county.toLowerCase() === selectedCounty.toLowerCase()
    );
    if (exact.length > 0) return exact;
  }
  const visibleCounties = new Set(indicators.map((i) => i.county.toLowerCase()));
  const matched = metrics.filter((m) => visibleCounties.has(m.county.toLowerCase()));
  return matched.length > 0 ? matched : metrics;
}

/**
 * Generates a structured CSV combining the filtered County Conflict & Peace Heatmap
 * and the matching Peace Dividend & Sustainability Metrics.
 */
export function buildPeaceSummaryCsv(input: PeaceSummaryReportInput): string {
  const generatedAt = formatEastAfricaTime(input.generatedAtIso ?? new Date().toISOString());
  const regionLabel = input.region === 'all' ? 'All 8 Kenyan Regions' : `${input.region} Region`;
  const countyLabel = input.selectedCounty === 'all' ? 'All Filtered Counties' : `${input.selectedCounty} County`;
  const avgCohesion =
    input.indicators.length === 0
      ? 0
      : Math.round(
          input.indicators.reduce((sum, c) => sum + c.cohesionScore, 0) / input.indicators.length
        );
  const filteredMetrics = filterMetricsForExport(
    input.metrics,
    input.indicators,
    input.selectedCounty
  );

  const lines: string[] = [
    ['PeaceNet Kenya — County Heatmap & Peace Metrics Summary Report'].map(escapeCsvCell).join(','),
    ['Generated (EAT)', generatedAt, 'Region Scope', regionLabel, 'County Scope', countyLabel]
      .map(escapeCsvCell)
      .join(','),
    [
      'Indicator Layer',
      input.indicatorLayer,
      'Counties Included',
      input.indicators.length,
      'Average Cohesion Score',
      `${avgCohesion}/100`,
    ]
      .map(escapeCsvCell)
      .join(','),
    '',
    'SECTION 1: COUNTY CONFLICT & PEACE HEATMAP INDICATORS',
    [
      'County',
      'Region',
      'Status Tier',
      'Cohesion Score (/100)',
      'Alert Pressure (%)',
      'Open Signals',
      'Urgent Signals',
      'Verified Accords',
      'Active Dialogues',
      'CSO Partners',
      'Coalition Projects',
      'Active Peace Service Operations',
    ]
      .map(escapeCsvCell)
      .join(','),
  ];

  for (const ind of input.indicators) {
    lines.push(
      [
        ind.county,
        ind.region,
        ind.statusTier.replace(/_/g, ' '),
        ind.cohesionScore,
        ind.alertPressure,
        ind.openSignalsCount,
        ind.urgentSignalsCount,
        ind.verifiedAccordsCount,
        ind.activeDialoguesCount,
        ind.organizationsCount,
        ind.coalitionProjectsCount,
        ind.activeCollisionsCount,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }

  lines.push('');
  lines.push('SECTION 2: FILTERED SUSTAINABILITY & PEACE DIVIDEND METRICS');
  lines.push(
    ['County', 'Period', 'Theme', 'Indicator', 'Baseline', 'Current', 'Target', 'Unit', 'Progress (%)']
      .map(escapeCsvCell)
      .join(',')
  );

  const filteredReports = filterIncidentsForExport(
    input.reports ?? [],
    input.indicators,
    input.selectedCounty
  );

  for (const m of filteredMetrics) {
    const span = m.target - m.baseline;
    const pct =
      span === 0
        ? 100
        : Math.max(0, Math.min(100, Math.round(((m.value - m.baseline) / span) * 100)));
    lines.push(
      [
        m.county,
        m.period,
        m.category.replace(/_/g, ' '),
        m.indicator,
        m.baseline,
        m.value,
        m.target,
        m.unit,
        `${pct}%`,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }

  lines.push('');
  lines.push('SECTION 3: FILTERED COUNTY INCIDENT & EARLY-WARNING QUEUE');
  lines.push(
    [
      'Report ID',
      'County',
      'Sub-County / Ward',
      'Priority',
      'Status',
      'Channel',
      'Sync State',
      'Headline',
      'Logged At (EAT)',
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  for (const rep of filteredReports) {
    lines.push(
      [
        rep.id,
        rep.county,
        rep.subCounty,
        rep.priority,
        rep.status.replace(/_/g, ' '),
        rep.channel.replace(/_/g, '/'),
        rep.syncState ?? 'synced',
        rep.title,
        formatEastAfricaTime(rep.createdAt),
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }

  return lines.join('\r\n');
}

export function filterIncidentsForExport(
  reports: FieldReport[],
  indicators: CountyPeaceIndicator[],
  selectedCounty: string
): FieldReport[] {
  const publicReports = reports.filter((r) => r.visibility !== 'restricted');
  if (selectedCounty !== 'all') {
    const exact = publicReports.filter(
      (r) => r.county.toLowerCase() === selectedCounty.toLowerCase()
    );
    if (exact.length > 0) return exact;
  }
  const visibleCounties = new Set(indicators.map((i) => i.county.toLowerCase()));
  return publicReports.filter((r) => visibleCounties.has(r.county.toLowerCase()));
}

function pdfEscapeText(input: string): string {
  // Strip non-ASCII chars to keep standard PDF Type1 WinAnsi encoding clean and reliable
  const ascii = input
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[^\x20-\x7E]/g, ' ');
  return ascii.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

function truncateText(text: string, maxLen: number): string {
  if (text.length <= maxLen) return text;
  return `${text.slice(0, Math.max(1, maxLen - 3))}...`;
}

function tierColorRgb(tier: CountyPeaceIndicator['statusTier']): [number, number, number] {
  switch (tier) {
    case 'early_warning':
      return [0.72, 0.36, 0.23]; // Warm Ochre
    case 'peace_accord':
      return [0.18, 0.36, 0.25]; // Highlands Forest Green
    case 'active_dialogue':
      return [0.24, 0.38, 0.44]; // Calm Slate
    default:
      return [0.42, 0.51, 0.45]; // Soft Sage
  }
}

/**
 * Generates a formatted, multi-page binary PDF 1.4 summary report of the current
 * Kenya County Heatmaps and filtered Peace Metrics without external dependencies
 * or browser popup windows.
 */
export function buildPeaceSummaryPdfBytes(input: PeaceSummaryReportInput): Uint8Array {
  const PAGE_W = 595.28;
  const PAGE_H = 841.89;
  const MARGIN = 40;
  const generatedAt = formatEastAfricaTime(input.generatedAtIso ?? new Date().toISOString());
  const regionLabel = input.region === 'all' ? 'All 8 Kenyan Regions' : `${input.region} Region`;
  const countyLabel = input.selectedCounty === 'all' ? 'All Filtered Counties' : `${input.selectedCounty} County`;

  const avgCohesion =
    input.indicators.length === 0
      ? 0
      : Math.round(
          input.indicators.reduce((sum, c) => sum + c.cohesionScore, 0) / input.indicators.length
        );
  const openSignalsTotal = input.indicators.reduce((sum, c) => sum + c.openSignalsCount, 0);
  const accordsTotal = input.indicators.reduce((sum, c) => sum + c.verifiedAccordsCount, 0);
  const opsTotal = input.indicators.reduce((sum, c) => sum + c.activeCollisionsCount, 0);
  const filteredMetrics = filterMetricsForExport(
    input.metrics,
    input.indicators,
    input.selectedCounty
  );

  const pageStreams: string[] = [];
  let cmds: string[] = [];
  let cursorY = PAGE_H - MARGIN;

  const pushText = (
    text: string,
    x: number,
    y: number,
    size: number,
    font: 'F1' | 'F2' = 'F1',
    rgb: [number, number, number] = [0.12, 0.16, 0.14]
  ) => {
    cmds.push(
      `BT /${font} ${size} Tf ${rgb[0].toFixed(3)} ${rgb[1].toFixed(3)} ${rgb[2].toFixed(3)} rg 1 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)} Tm (${pdfEscapeText(text)}) Tj ET`
    );
  };

  const pushRect = (
    x: number,
    y: number,
    w: number,
    h: number,
    fillRgb: [number, number, number],
    strokeRgb?: [number, number, number]
  ) => {
    cmds.push(`${fillRgb[0].toFixed(3)} ${fillRgb[1].toFixed(3)} ${fillRgb[2].toFixed(3)} rg`);
    if (strokeRgb) {
      cmds.push(
        `${strokeRgb[0].toFixed(3)} ${strokeRgb[1].toFixed(3)} ${strokeRgb[2].toFixed(3)} RG 0.6 w`
      );
      cmds.push(`${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re B`);
    } else {
      cmds.push(`${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`);
    }
  };

  const startNewPage = () => {
    if (cmds.length > 0) {
      pageStreams.push(cmds.join('\n'));
    }
    cmds = [];
    cursorY = PAGE_H - MARGIN - 10;
    pushText(
      'PeaceNet Kenya - County Heatmap & Peace Metrics Summary (Continued)',
      MARGIN,
      cursorY,
      10,
      'F2',
      [0.18, 0.36, 0.25]
    );
    cursorY -= 22;
  };

  const ensureSpace = (neededPt: number) => {
    if (cursorY - neededPt < MARGIN + 34) {
      startNewPage();
    }
  };

  // --- Page 1 Header Banner (Kenyan Highlands Forest Green) ---
  pushRect(0, PAGE_H - 96, PAGE_W, 96, [0.15, 0.32, 0.23]);
  pushText('PEACENET KENYA', MARGIN, PAGE_H - 36, 10, 'F2', [0.85, 0.92, 0.87]);
  pushText(
    'County Conflict & Peace Heatmap Summary Report',
    MARGIN,
    PAGE_H - 58,
    18,
    'F2',
    [1, 1, 1]
  );
  pushText(
    `Scope: ${regionLabel} | ${countyLabel} | Layer: ${input.indicatorLayer.replace(/_/g, ' ')} | Generated: ${generatedAt}`,
    MARGIN,
    PAGE_H - 78,
    8.5,
    'F1',
    [0.88, 0.94, 0.90]
  );

  cursorY = PAGE_H - 120;

  // --- 4 KPI Summary Cards ---
  const kpiW = (PAGE_W - MARGIN * 2 - 24) / 4;
  const kpis = [
    { label: 'AVG COHESION', value: `${avgCohesion}/100`, sub: `${input.indicators.length} counties` },
    { label: 'OPEN SIGNALS', value: String(openSignalsTotal), sub: 'Early-warning feed' },
    { label: 'PEACE ACCORDS', value: String(accordsTotal), sub: 'Verified covenants' },
    { label: 'PEACE SERVICE OPS', value: String(opsTotal), sub: 'Active linkages' },
  ];

  kpis.forEach((kpi, idx) => {
    const x = MARGIN + idx * (kpiW + 8);
    pushRect(x, cursorY - 52, kpiW, 52, [0.97, 0.96, 0.94], [0.84, 0.82, 0.78]);
    pushText(kpi.label, x + 10, cursorY - 16, 7.5, 'F2', [0.42, 0.45, 0.43]);
    pushText(kpi.value, x + 10, cursorY - 34, 15, 'F2', [0.15, 0.32, 0.23]);
    pushText(kpi.sub, x + 10, cursorY - 46, 7.5, 'F1', [0.46, 0.49, 0.47]);
  });

  cursorY -= 74;

  // --- Section 1: County Heatmap Indicators Table + Visual Heatmap Bars ---
  pushText('1. County Conflict & Peace Heatmap Matrix', MARGIN, cursorY, 12.5, 'F2', [0.15, 0.32, 0.23]);
  cursorY -= 14;
  pushText(
    'Heatmap Scale: Early Warning (Ochre) | Active Dialogue (Slate) | Verified Accord (Forest Green) | Stable Watch (Sage)',
    MARGIN,
    cursorY,
    7.5,
    'F1',
    [0.42, 0.45, 0.43]
  );
  cursorY -= 14;

  // Table Header
  pushRect(MARGIN, cursorY - 18, PAGE_W - MARGIN * 2, 18, [0.92, 0.94, 0.92]);
  const cols = [
    { label: 'County', x: MARGIN + 8 },
    { label: 'Region', x: MARGIN + 98 },
    { label: 'Status Tier', x: MARGIN + 178 },
    { label: 'Heatmap Cohesion', x: MARGIN + 265 },
    { label: 'Pressure', x: MARGIN + 365 },
    { label: 'Signals', x: MARGIN + 415 },
    { label: 'CSOs / Ops', x: MARGIN + 455 },
  ];
  for (const col of cols) {
    pushText(col.label, col.x, cursorY - 12, 8, 'F2', [0.18, 0.24, 0.20]);
  }
  cursorY -= 20;

  input.indicators.forEach((ind, idx) => {
    ensureSpace(20);
    if (idx % 2 === 1) {
      pushRect(MARGIN, cursorY - 16, PAGE_W - MARGIN * 2, 16, [0.985, 0.98, 0.965]);
    }
    const dotRgb = tierColorRgb(ind.statusTier);
    pushRect(MARGIN + 8, cursorY - 11, 5, 5, dotRgb);
    pushText(truncateText(ind.county, 14), MARGIN + 17, cursorY - 11, 8.5, 'F2');
    pushText(truncateText(ind.region, 13), MARGIN + 98, cursorY - 11, 8, 'F1', [0.35, 0.38, 0.36]);
    pushText(
      truncateText(ind.statusTier.replace(/_/g, ' '), 15),
      MARGIN + 178,
      cursorY - 11,
      8,
      'F1',
      dotRgb
    );
    // Visual heatmap intensity bar next to numeric cohesion score
    const barW = Math.max(3, (46 * Math.min(100, Math.max(0, ind.cohesionScore))) / 100);
    pushRect(MARGIN + 265, cursorY - 11, 46, 5.5, [0.89, 0.90, 0.88]);
    pushRect(MARGIN + 265, cursorY - 11, barW, 5.5, dotRgb);
    pushText(`${ind.cohesionScore}`, MARGIN + 316, cursorY - 11, 8.2, 'F2', [0.15, 0.32, 0.23]);
    pushText(`${ind.alertPressure}%`, MARGIN + 365, cursorY - 11, 8, 'F1');
    pushText(String(ind.openSignalsCount), MARGIN + 420, cursorY - 11, 8, 'F1');
    pushText(
      `${ind.organizationsCount} CSO / ${ind.activeCollisionsCount} Ops`,
      MARGIN + 455,
      cursorY - 11,
      8,
      'F1'
    );
    cursorY -= 17;
  });

  cursorY -= 16;
  ensureSpace(64);

  // --- Section 2: Filtered Peace Dividend & Sustainability Metrics ---
  pushText(
    '2. Filtered Sustainability & Peace Dividend Metrics',
    MARGIN,
    cursorY,
    12.5,
    'F2',
    [0.15, 0.32, 0.23]
  );
  cursorY -= 16;

  pushRect(MARGIN, cursorY - 18, PAGE_W - MARGIN * 2, 18, [0.92, 0.94, 0.92]);
  pushText('County', MARGIN + 8, cursorY - 12, 8, 'F2', [0.18, 0.24, 0.20]);
  pushText('Indicator', MARGIN + 80, cursorY - 12, 8, 'F2', [0.18, 0.24, 0.20]);
  pushText('Current / Target', MARGIN + 345, cursorY - 12, 8, 'F2', [0.18, 0.24, 0.20]);
  pushText('Progress', MARGIN + 450, cursorY - 12, 8, 'F2', [0.18, 0.24, 0.20]);
  cursorY -= 20;

  filteredMetrics.forEach((m, idx) => {
    ensureSpace(24);
    if (idx % 2 === 1) {
      pushRect(MARGIN, cursorY - 20, PAGE_W - MARGIN * 2, 20, [0.985, 0.98, 0.965]);
    }
    const span = m.target - m.baseline;
    const pct =
      span === 0
        ? 100
        : Math.max(0, Math.min(100, Math.round(((m.value - m.baseline) / span) * 100)));

    pushText(truncateText(m.county, 12), MARGIN + 8, cursorY - 13, 8.5, 'F2');
    pushText(truncateText(m.indicator, 46), MARGIN + 80, cursorY - 13, 8, 'F1');
    pushText(
      `${formatNumber(m.value)} / ${formatNumber(m.target)} ${truncateText(m.unit, 10)}`,
      MARGIN + 345,
      cursorY - 13,
      8,
      'F1'
    );
    // Progress bar vector graphic
    pushRect(MARGIN + 450, cursorY - 13, 40, 6, [0.89, 0.90, 0.88]);
    pushRect(MARGIN + 450, cursorY - 13, Math.max(2, (40 * pct) / 100), 6, [0.18, 0.36, 0.25]);
    pushText(`${pct}%`, MARGIN + 494, cursorY - 13, 8, 'F2', [0.15, 0.32, 0.23]);
    cursorY -= 21;
  });

  pageStreams.push(cmds.join('\n'));

  // Add institutional footer to each page
  const totalPages = pageStreams.length;
  const finalizedStreams = pageStreams.map((stream, index) => {
    const footer = [
      `0.82 0.82 0.80 RG 0.5 w ${MARGIN} 34 m ${(PAGE_W - MARGIN).toFixed(2)} 34 l S`,
      `BT /F1 7.5 Tf 0.45 0.48 0.46 rg 1 0 0 1 ${MARGIN} 22 Tm (${pdfEscapeText(
        `PeaceNet Kenya (Peace and Development Network Trust, Est. 1992) - Peace Service Operations Report | Page ${index + 1} of ${totalPages}`
      )}) Tj ET`,
    ].join('\n');
    return `${stream}\n${footer}`;
  });

  // Assemble PDF 1.4 binary with accurate xref offsets
  const encoder = new TextEncoder();
  const objects: string[] = [];
  // 1: Catalog, 2: Pages, 3: Font F1 (Helvetica), 4: Font F2 (Helvetica-Bold)
  const pageObjIds: number[] = [];
  let nextObjId = 5;

  const pagePairs = finalizedStreams.map((stream) => {
    const contentId = nextObjId++;
    const pageId = nextObjId++;
    pageObjIds.push(pageId);
    return { stream, contentId, pageId };
  });

  objects[1] = '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n';
  objects[2] = `2 0 obj\n<< /Type /Pages /Kids [${pageObjIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageObjIds.length} >>\nendobj\n`;
  objects[3] = '3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n';
  objects[4] = '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n';

  for (const pair of pagePairs) {
    const byteLen = encoder.encode(pair.stream).length;
    objects[pair.contentId] = `${pair.contentId} 0 obj\n<< /Length ${byteLen} >>\nstream\n${pair.stream}\nendstream\nendobj\n`;
    objects[pair.pageId] = `${pair.pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W.toFixed(2)} ${PAGE_H.toFixed(2)}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${pair.contentId} 0 R >>\nendobj\n`;
  }

  let pdfStr = '%PDF-1.4\n';
  const offsets: number[] = [0];

  for (let id = 1; id < nextObjId; id++) {
    offsets[id] = encoder.encode(pdfStr).length;
    pdfStr += objects[id];
  }

  const xrefOffset = encoder.encode(pdfStr).length;
  pdfStr += `xref\n0 ${nextObjId}\n`;
  pdfStr += '0000000000 65535 f \n';
  for (let id = 1; id < nextObjId; id++) {
    pdfStr += `${String(offsets[id]).padStart(10, '0')} 00000 n \n`;
  }

  pdfStr += `trailer\n<< /Size ${nextObjId} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return encoder.encode(pdfStr);
}

/**
 * Browser download helper for CSV strings or PDF byte arrays (never uses window.open).
 */
export function triggerBrowserDownload(
  content: string | Uint8Array,
  filename: string,
  mimeType: string
): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const blobPart: BlobPart =
    typeof content === 'string'
      ? content
      : new Uint8Array(content).buffer;
  const blob = new Blob([blobPart], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const ALLOWED_AUDIO_MIMES = new Set([
  'audio/webm',
  'audio/mp4',
  'audio/ogg',
  'audio/wav',
  'audio/mpeg',
  'audio/mp3',
  'audio/x-wav',
]);

/**
 * Validates and normalizes browser MediaRecorder / upload audio MIME types
 * (stripping codec parameters such as ";codecs=opus").
 */
export function normalizeAudioMimeType(rawMime: string): string | null {
  const base = rawMime.split(';')[0]?.trim().toLowerCase() ?? '';
  if (!ALLOWED_AUDIO_MIMES.has(base)) return null;
  if (base === 'audio/x-wav') return 'audio/wav';
  if (base === 'audio/mp3') return 'audio/mpeg';
  return base;
}

export interface PartnershipSummaryPdfInput {
  filteredDirectory: PartnerOrgProfile[];
  totalDirectoryCount: number;
  activeFilterSummary: string;
  selectedSpecializedAreas: SpecializedThematicId[];
  matchResult?: CoalitionMatchResult | null;
  generatedAtIso?: string;
}

export function buildPartnershipPdfFilename(countyOrScope: string): string {
  const slug = (countyOrScope || 'all-counties')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return `peacenet-partnerships-matchmaker-${slug || 'report'}.pdf`;
}

function wrapLine(text: string, maxChars: number): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (next.length > maxChars && line) {
      lines.push(line);
      line = w;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines.length > 0 ? lines : [''];
}

/**
 * Generates a formatted, multi-page binary PDF 1.4 summary report combining
 * the filtered Living Network Directory organizations and the active
 * 1+1=3 Coalition Matchmaker recommendation.
 */
export function buildPartnershipDirectoryPdfBytes(input: PartnershipSummaryPdfInput): Uint8Array {
  const PAGE_W = 595.28;
  const PAGE_H = 841.89;
  const MARGIN = 40;
  const generatedAt = formatEastAfricaTime(input.generatedAtIso ?? new Date().toISOString());

  const pageStreams: string[] = [];
  let cmds: string[] = [];
  let cursorY = PAGE_H - MARGIN;

  const pushText = (
    text: string,
    x: number,
    y: number,
    size: number,
    font: 'F1' | 'F2' = 'F1',
    rgb: [number, number, number] = [0.12, 0.16, 0.14]
  ) => {
    cmds.push(
      `BT /${font} ${size} Tf ${rgb[0].toFixed(3)} ${rgb[1].toFixed(3)} ${rgb[2].toFixed(3)} rg 1 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)} Tm (${pdfEscapeText(text)}) Tj ET`
    );
  };

  const pushRect = (
    x: number,
    y: number,
    w: number,
    h: number,
    fillRgb: [number, number, number],
    strokeRgb?: [number, number, number]
  ) => {
    cmds.push(`${fillRgb[0].toFixed(3)} ${fillRgb[1].toFixed(3)} ${fillRgb[2].toFixed(3)} rg`);
    if (strokeRgb) {
      cmds.push(
        `${strokeRgb[0].toFixed(3)} ${strokeRgb[1].toFixed(3)} ${strokeRgb[2].toFixed(3)} RG 0.6 w`
      );
      cmds.push(`${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re B`);
    } else {
      cmds.push(`${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`);
    }
  };

  const startNewPage = () => {
    if (cmds.length > 0) pageStreams.push(cmds.join('\n'));
    cmds = [];
    cursorY = PAGE_H - MARGIN - 10;
    pushText(
      'PeaceNet Kenya - Partnership Directory & Partnership Matchmaker Summary (Continued)',
      MARGIN,
      cursorY,
      10,
      'F2',
      [0.18, 0.36, 0.25]
    );
    cursorY -= 22;
  };

  const ensureSpace = (neededPt: number) => {
    if (cursorY - neededPt < MARGIN + 34) {
      startNewPage();
    }
  };

  // Header Banner
  pushRect(0, PAGE_H - 96, PAGE_W, 96, [0.15, 0.32, 0.23]);
  pushText('PEACENET KENYA · NETWORKING & PARTNERSHIP HUB', MARGIN, PAGE_H - 34, 9.5, 'F2', [0.85, 0.92, 0.87]);
  pushText(
    'Partnership Directory & Partnership Coalition Summary Report',
    MARGIN,
    PAGE_H - 58,
    17,
    'F2',
    [1, 1, 1]
  );
  pushText(
    `Generated: ${generatedAt} | Orgs: ${input.filteredDirectory.length} of ${input.totalDirectoryCount} | Scope: ${truncateText(input.activeFilterSummary, 55)}`,
    MARGIN,
    PAGE_H - 78,
    8.5,
    'F1',
    [0.88, 0.94, 0.90]
  );

  cursorY = PAGE_H - 118;

  // Specialized filters note if active
  if (input.selectedSpecializedAreas.length > 0) {
    const specLabels = input.selectedSpecializedAreas
      .map((s) => SPECIALIZED_THEMATIC_META[s]?.label ?? s)
      .join(', ');
    pushRect(MARGIN, cursorY - 24, PAGE_W - MARGIN * 2, 24, [0.95, 0.96, 0.94], [0.82, 0.85, 0.82]);
    pushText(`Specialized Thematic Filters: ${truncateText(specLabels, 82)}`, MARGIN + 10, cursorY - 15, 8.5, 'F2', [0.15, 0.32, 0.23]);
    cursorY -= 34;
  }

  // Section 1: 1+1=3 Coalition Matchmaker Summary (if provided)
  if (input.matchResult) {
    const m = input.matchResult;
    ensureSpace(140);
    pushText('1. Active Partnership Coalition Matchmaker Recommendation', MARGIN, cursorY, 12.5, 'F2', [0.15, 0.32, 0.23]);
    cursorY -= 16;

    pushRect(MARGIN, cursorY - 72, PAGE_W - MARGIN * 2, 72, [0.96, 0.97, 0.95], [0.78, 0.84, 0.80]);
    pushText(truncateText(m.emergentCoalitionTitle, 74), MARGIN + 10, cursorY - 16, 11, 'F2', [0.12, 0.16, 0.14]);
    pushText(
      `Originating Org: ${truncateText(m.challenge.postingOrgName, 44)} | ${m.challenge.county} (${m.region}) | Synergy: ${m.synergyScore}% (${m.sectorCount} Sectors)`,
      MARGIN + 10,
      cursorY - 31,
      8.5,
      'F1',
      [0.18, 0.36, 0.25]
    );
    const sumLines = wrapLine(m.collisionSummary, 92).slice(0, 2);
    sumLines.forEach((line, i) => {
      pushText(line, MARGIN + 10, cursorY - 46 - i * 11, 8, 'F1', [0.25, 0.28, 0.26]);
    });
    cursorY -= 84;

    m.partners.forEach((partner, idx) => {
      ensureSpace(44);
      pushRect(MARGIN, cursorY - 36, PAGE_W - MARGIN * 2, 36, [0.985, 0.98, 0.965], [0.88, 0.87, 0.84]);
      pushText(
        `${idx + 1}. ${truncateText(partner.org.name, 52)} (${PARTNER_SECTOR_META[partner.org.sector].shortLabel})`,
        MARGIN + 10,
        cursorY - 14,
        9,
        'F2'
      );
      pushText(`Match ${partner.score}% · ${partner.distanceKm} km`, PAGE_W - MARGIN - 110, cursorY - 14, 8.5, 'F2', [0.18, 0.36, 0.25]);
      const filled = partner.filledNeeds.map((n) => CAPACITY_TAG_META[n]).join(', ') || 'Cross-sector solidarity';
      pushText(
        `Role: ${truncateText(partner.proposedRole, 42)} | Fills: ${truncateText(filled, 44)}`,
        MARGIN + 10,
        cursorY - 27,
        7.8,
        'F1',
        [0.35, 0.38, 0.36]
      );
      cursorY -= 42;
    });

    cursorY -= 12;
  }

  // Section 2: Filtered Living Network Directory
  ensureSpace(60);
  pushText(
    `2. Filtered Living Network Directory (${input.filteredDirectory.length} Organizations)`,
    MARGIN,
    cursorY,
    12.5,
    'F2',
    [0.15, 0.32, 0.23]
  );
  cursorY -= 18;

  if (input.filteredDirectory.length === 0) {
    pushText('No organizations matched the selected directory filters.', MARGIN, cursorY, 9.5, 'F1');
    cursorY -= 18;
  } else {
    input.filteredDirectory.forEach((org, idx) => {
      ensureSpace(58);
      if (idx % 2 === 0) {
        pushRect(MARGIN, cursorY - 48, PAGE_W - MARGIN * 2, 48, [0.975, 0.97, 0.955], [0.88, 0.86, 0.83]);
      } else {
        pushRect(MARGIN, cursorY - 48, PAGE_W - MARGIN * 2, 48, [1, 1, 1], [0.88, 0.86, 0.83]);
      }
      pushText(
        `${idx + 1}. ${truncateText(org.name, 56)}`,
        MARGIN + 8,
        cursorY - 14,
        9.2,
        'F2',
        [0.12, 0.16, 0.14]
      );
      pushText(
        `${PARTNER_SECTOR_META[org.sector].shortLabel} | ${org.county} (${org.region})`,
        PAGE_W - MARGIN - 185,
        cursorY - 14,
        8,
        'F2',
        [0.18, 0.36, 0.25]
      );

      const themesStr = org.thematicFocuses.map((t) => THEMATIC_FOCUS_META[t].label).join(', ');
      const specsStr = (org.specializedAreas ?? []).map((s) => SPECIALIZED_THEMATIC_META[s]?.label ?? s).join(', ');
      pushText(
        `Themes: ${truncateText(specsStr ? `${themesStr} [${specsStr}]` : themesStr, 86)}`,
        MARGIN + 8,
        cursorY - 27,
        7.8,
        'F1',
        [0.25, 0.28, 0.26]
      );
      const offersStr = org.capacityOffers.map((c) => CAPACITY_TAG_META[c]).join(', ');
      const needsStr = org.capacityNeeds.map((c) => CAPACITY_TAG_META[c]).join(', ');
      pushText(
        `Offers: ${truncateText(offersStr, 42)} | Needs: ${truncateText(needsStr, 40)}`,
        MARGIN + 8,
        cursorY - 39,
        7.5,
        'F1',
        [0.42, 0.45, 0.43]
      );
      cursorY -= 54;
    });
  }

  pageStreams.push(cmds.join('\n'));

  const totalPages = pageStreams.length;
  const finalizedStreams = pageStreams.map((stream, index) => {
    const footer = [
      `0.82 0.82 0.80 RG 0.5 w ${MARGIN} 34 m ${(PAGE_W - MARGIN).toFixed(2)} 34 l S`,
      `BT /F1 7.5 Tf 0.45 0.48 0.46 rg 1 0 0 1 ${MARGIN} 22 Tm (${pdfEscapeText(
        `PeaceNet Kenya (Peace and Development Network Trust, Est. 1992) - Partnership & Coalition Report | Page ${index + 1} of ${totalPages}`
      )}) Tj ET`,
    ].join('\n');
    return `${stream}\n${footer}`;
  });

  const encoder = new TextEncoder();
  const objects: string[] = [];
  const pageObjIds: number[] = [];
  let nextObjId = 5;

  const pagePairs = finalizedStreams.map((stream) => {
    const contentId = nextObjId++;
    const pageId = nextObjId++;
    pageObjIds.push(pageId);
    return { stream, contentId, pageId };
  });

  objects[1] = '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n';
  objects[2] = `2 0 obj\n<< /Type /Pages /Kids [${pageObjIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageObjIds.length} >>\nendobj\n`;
  objects[3] = '3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n';
  objects[4] = '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n';

  for (const pair of pagePairs) {
    const byteLen = encoder.encode(pair.stream).length;
    objects[pair.contentId] = `${pair.contentId} 0 obj\n<< /Length ${byteLen} >>\nstream\n${pair.stream}\nendstream\nendobj\n`;
    objects[pair.pageId] = `${pair.pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W.toFixed(2)} ${PAGE_H.toFixed(2)}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${pair.contentId} 0 R >>\nendobj\n`;
  }

  let pdfStr = '%PDF-1.4\n';
  const offsets: number[] = [0];

  for (let id = 1; id < nextObjId; id++) {
    offsets[id] = encoder.encode(pdfStr).length;
    pdfStr += objects[id];
  }

  const xrefOffset = encoder.encode(pdfStr).length;
  pdfStr += `xref\n0 ${nextObjId}\n`;
  pdfStr += '0000000000 65535 f \n';
  for (let id = 1; id < nextObjId; id++) {
    pdfStr += `${String(offsets[id]).padStart(10, '0')} 00000 n \n`;
  }

  pdfStr += `trailer\n<< /Size ${nextObjId} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return encoder.encode(pdfStr);
}

export type ImpactBriefAudience =
  | 'Community Accountability Baraza'
  | 'County Assembly / CIDP Hearing'
  | 'Development Partner / Consortium Brief';

export interface ImpactBriefExportInput {
  overview: {
    collisionFormula: string;
    scopeCounty: string;
    scopeProjectId: string;
    scorecard: Array<{
      label: string;
      value: number;
      baseline: number;
      target: number;
      unit: string;
      progressPercent: number;
      deltaLabel: string;
    }>;
    inclusion: {
      womenPercent: number;
      youthPercent: number;
      pwdPercent: number;
      accessibleBarazasPercent: number;
      compositeRatePercent: number;
    };
    countyRows: Array<{
      county: string;
      region: string;
      resilienceScore: number;
      conflictsDeescalated: number;
      activeCoalitions: number;
      inclusionRatePercent: number;
      civicEducationReach: number;
      capacityTransfers: number;
      localFundingSharePercent: number;
      postDonorMonthsActive: number;
    }>;
    sustainabilityLoops: Array<{
      title: string;
      county: string;
      leadCbo: string;
      postDonorMonthsActive: number;
      localFundingSharePercent: number;
      reusedInCounties: string[];
      governanceStatus: string;
    }>;
    stories: Array<{
      county: string;
      headlineMetricValue: string;
      headlineMetricLabel: string;
      storyTitle: string;
      speakerNameAndRole: string;
      beforeToOutcomeChain: string;
    }>;
    summaryHeadline: {
      nationalResilienceIndex: number;
      avgLocalFundingPercent: number;
      avgPostDonorMonths: number;
      totalCrossCountyReuses: number;
      totalCountiesCovered: number;
    };
  };
  projectTitle?: string;
  audience: ImpactBriefAudience;
  generatedAtIso?: string;
}

export function buildImpactBriefFilename(
  countyScope: string,
  projectScope: string,
  ext: 'csv' | 'pdf'
): string {
  const scope =
    projectScope && projectScope !== 'all'
      ? projectScope
      : countyScope && countyScope !== 'all'
        ? countyScope
        : 'national-kenya';
  const slug = scope
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return `peacenet-impact-brief-${slug || 'summary'}.${ext}`;
}

export function buildImpactBriefCsv(input: ImpactBriefExportInput): string {
  const generatedAt = formatEastAfricaTime(input.generatedAtIso ?? new Date().toISOString());
  const scopeCountyLabel =
    input.overview.scopeCounty === 'all' ? 'All 47 Kenyan Counties' : `${input.overview.scopeCounty} County`;
  const scopeProjectLabel = input.projectTitle || 'All Cross-Sector Coalition Projects';

  const lines: string[] = [
    ['PeaceNet Kenya — Social Impact & Sustainability Brief'].map(escapeCsvCell).join(','),
    ['1+1=3 Collision', input.overview.collisionFormula].map(escapeCsvCell).join(','),
    [
      'Prepared For',
      input.audience,
      'County Scope',
      scopeCountyLabel,
      'Project Scope',
      scopeProjectLabel,
      'Generated (EAT)',
      generatedAt,
    ]
      .map(escapeCsvCell)
      .join(','),
    [
      'National Resilience Index',
      `${input.overview.summaryHeadline.nationalResilienceIndex}/100`,
      'Avg Local Funding Share',
      `${input.overview.summaryHeadline.avgLocalFundingPercent}%`,
      'Avg Post-Donor Continuity',
      `${input.overview.summaryHeadline.avgPostDonorMonths} months`,
      'Cross-County Toolkit Reuses',
      input.overview.summaryHeadline.totalCrossCountyReuses,
    ]
      .map(escapeCsvCell)
      .join(','),
    '',
    'SECTION 1: COUNTY & NATIONAL PEACE RESILIENCE SCORECARD',
    ['Pillar', 'Value', 'Unit', 'Baseline', 'Target', 'Progress (%)', 'Highlights']
      .map(escapeCsvCell)
      .join(','),
  ];

  for (const card of input.overview.scorecard) {
    lines.push(
      [
        card.label,
        card.value,
        card.unit,
        card.baseline,
        card.target,
        `${card.progressPercent}%`,
        card.deltaLabel,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }

  lines.push('');
  lines.push('SECTION 2: SUSTAINABILITY LOOP TRACKER (POST-DONOR CONTINUITY)');
  lines.push(
    [
      'Initiative',
      'County',
      'Lead CBO / Partner',
      'Local Funding Share (%)',
      'Post-Donor Continuity (Months)',
      'Cross-County Toolkit Reuses',
      'Governance Status',
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  for (const loop of input.overview.sustainabilityLoops) {
    lines.push(
      [
        loop.title,
        loop.county,
        loop.leadCbo,
        `${loop.localFundingSharePercent}%`,
        loop.postDonorMonthsActive,
        loop.reusedInCounties.join('; '),
        loop.governanceStatus,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }

  lines.push('');
  lines.push('SECTION 3: COUNTY PEACE RESILIENCE BREAKDOWN');
  lines.push(
    [
      'County',
      'Region',
      'Resilience Score (/100)',
      'Conflicts De-escalated',
      'Active Coalitions',
      'Inclusion Rate (%)',
      'Civic Education Reach',
      'Capacity Transfers',
      'Local Funding (%)',
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  for (const row of input.overview.countyRows) {
    lines.push(
      [
        row.county,
        row.region,
        row.resilienceScore,
        row.conflictsDeescalated,
        row.activeCoalitions,
        `${row.inclusionRatePercent}%`,
        row.civicEducationReach,
        row.capacityTransfers,
        `${row.localFundingSharePercent}%`,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }

  lines.push('');
  lines.push('SECTION 4: STORY + DATA COMMUNITY EVIDENCE');
  lines.push(
    ['County', 'Metric Anchor', 'Community Story', 'Speaker & Role', 'Change Chain']
      .map(escapeCsvCell)
      .join(',')
  );

  for (const story of input.overview.stories) {
    lines.push(
      [
        story.county,
        `${story.headlineMetricValue} (${story.headlineMetricLabel})`,
        story.storyTitle,
        story.speakerNameAndRole,
        story.beforeToOutcomeChain,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }

  return lines.join('\r\n');
}

export function buildImpactBriefPdfBytes(input: ImpactBriefExportInput): Uint8Array {
  const PAGE_W = 595.28;
  const PAGE_H = 841.89;
  const MARGIN = 40;
  const generatedAt = formatEastAfricaTime(input.generatedAtIso ?? new Date().toISOString());
  const scopeCountyLabel =
    input.overview.scopeCounty === 'all' ? 'All 47 Kenyan Counties' : `${input.overview.scopeCounty} County`;
  const scopeProjectLabel = input.projectTitle || 'All Cross-Sector Coalition Projects';

  const pageStreams: string[] = [];
  let cmds: string[] = [];
  let cursorY = PAGE_H - MARGIN;

  const pushText = (
    text: string,
    x: number,
    y: number,
    size: number,
    font: 'F1' | 'F2' = 'F1',
    rgb: [number, number, number] = [0.12, 0.16, 0.14]
  ) => {
    cmds.push(
      `BT /${font} ${size} Tf ${rgb[0].toFixed(3)} ${rgb[1].toFixed(3)} ${rgb[2].toFixed(3)} rg 1 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)} Tm (${pdfEscapeText(text)}) Tj ET`
    );
  };

  const pushRect = (
    x: number,
    y: number,
    w: number,
    h: number,
    fillRgb: [number, number, number],
    strokeRgb?: [number, number, number]
  ) => {
    cmds.push(`${fillRgb[0].toFixed(3)} ${fillRgb[1].toFixed(3)} ${fillRgb[2].toFixed(3)} rg`);
    if (strokeRgb) {
      cmds.push(
        `${strokeRgb[0].toFixed(3)} ${strokeRgb[1].toFixed(3)} ${strokeRgb[2].toFixed(3)} RG 0.6 w`
      );
      cmds.push(`${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re B`);
    } else {
      cmds.push(`${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`);
    }
  };

  const startNewPage = () => {
    if (cmds.length > 0) pageStreams.push(cmds.join('\n'));
    cmds = [];
    cursorY = PAGE_H - MARGIN - 10;
    pushText(
      'PeaceNet Kenya - Social Impact & Sustainability Brief (Continued)',
      MARGIN,
      cursorY,
      10,
      'F2',
      [0.18, 0.36, 0.25]
    );
    cursorY -= 22;
  };

  const ensureSpace = (neededPt: number) => {
    if (cursorY - neededPt < MARGIN + 34) {
      startNewPage();
    }
  };

  // Banner
  pushRect(0, PAGE_H - 104, PAGE_W, 104, [0.15, 0.32, 0.23]);
  pushText(
    'PEACENET KENYA · SOCIAL IMPACT & SUSTAINABILITY BRIEF',
    MARGIN,
    PAGE_H - 32,
    9.5,
    'F2',
    [0.85, 0.92, 0.87]
  );
  pushText(
    `${scopeCountyLabel} · Impact Accountability Report`,
    MARGIN,
    PAGE_H - 56,
    17,
    'F2',
    [1, 1, 1]
  );
  pushText(
    `Prepared for: ${input.audience} | Project: ${truncateText(scopeProjectLabel, 42)}`,
    MARGIN,
    PAGE_H - 76,
    8.5,
    'F1',
    [0.88, 0.94, 0.90]
  );
  pushText(
    `1+1=3 Collision: [Peacebuilding Activity] + [Local Sustainability] = [Transparent Impact Intelligence] | ${generatedAt}`,
    MARGIN,
    PAGE_H - 91,
    7.8,
    'F1',
    [0.82, 0.9, 0.85]
  );

  cursorY = PAGE_H - 124;

  // Headline 4 KPI blocks
  const kpiW = (PAGE_W - MARGIN * 2 - 24) / 4;
  const headlineCards = [
    {
      label: 'RESILIENCE INDEX',
      value: `${input.overview.summaryHeadline.nationalResilienceIndex}/100`,
      sub: `${input.overview.summaryHeadline.totalCountiesCovered} county scope`,
    },
    {
      label: 'LOCAL FUNDING',
      value: `${input.overview.summaryHeadline.avgLocalFundingPercent}%`,
      sub: 'Non-donor diversification',
    },
    {
      label: 'POST-DONOR LIFE',
      value: `${input.overview.summaryHeadline.avgPostDonorMonths} mo`,
      sub: 'Avg active continuity',
    },
    {
      label: 'TOOLKIT REUSE',
      value: String(input.overview.summaryHeadline.totalCrossCountyReuses),
      sub: 'Cross-county adoptions',
    },
  ];

  headlineCards.forEach((kpi, idx) => {
    const x = MARGIN + idx * (kpiW + 8);
    pushRect(x, cursorY - 52, kpiW, 52, [0.97, 0.96, 0.94], [0.84, 0.82, 0.78]);
    pushText(kpi.label, x + 9, cursorY - 15, 7.2, 'F2', [0.42, 0.45, 0.43]);
    pushText(kpi.value, x + 9, cursorY - 33, 14.5, 'F2', [0.15, 0.32, 0.23]);
    pushText(kpi.sub, x + 9, cursorY - 45, 7.2, 'F1', [0.46, 0.49, 0.47]);
  });

  cursorY -= 72;

  // Section 1: 5-Pillar Scorecard
  pushText(
    '1. County & National Peace Resilience Scorecard',
    MARGIN,
    cursorY,
    12,
    'F2',
    [0.15, 0.32, 0.23]
  );
  cursorY -= 16;

  input.overview.scorecard.forEach((metric, idx) => {
    ensureSpace(32);
    if (idx % 2 === 0) {
      pushRect(MARGIN, cursorY - 24, PAGE_W - MARGIN * 2, 24, [0.985, 0.98, 0.965]);
    }
    pushText(truncateText(metric.label, 42), MARGIN + 8, cursorY - 11, 8.5, 'F2');
    pushText(truncateText(metric.deltaLabel, 48), MARGIN + 8, cursorY - 21, 7.2, 'F1', [0.4, 0.44, 0.42]);
    pushText(
      `${formatNumber(metric.value)} ${metric.unit} (Target ${formatNumber(metric.target)})`,
      MARGIN + 280,
      cursorY - 14,
      8,
      'F1'
    );
    pushRect(MARGIN + 435, cursorY - 15, 50, 6, [0.89, 0.9, 0.88]);
    pushRect(
      MARGIN + 435,
      cursorY - 15,
      Math.max(2, (50 * metric.progressPercent) / 100),
      6,
      [0.18, 0.36, 0.25]
    );
    pushText(`${metric.progressPercent}%`, MARGIN + 490, cursorY - 14, 8, 'F2', [0.15, 0.32, 0.23]);
    cursorY -= 26;
  });

  cursorY -= 10;

  // Inclusion bar
  ensureSpace(38);
  const inc = input.overview.inclusion;
  pushRect(MARGIN, cursorY - 26, PAGE_W - MARGIN * 2, 26, [0.93, 0.96, 0.94], [0.8, 0.85, 0.82]);
  pushText(
    `Inclusion Breakdown: Women ${inc.womenPercent}% | Youth ${inc.youthPercent}% | PWDs ${inc.pwdPercent}% | Accessible Barazas (Art. 54): ${inc.accessibleBarazasPercent}%`,
    MARGIN + 10,
    cursorY - 16,
    8.2,
    'F2',
    [0.15, 0.32, 0.23]
  );
  cursorY -= 40;

  // Section 2: Sustainability Loop Tracker
  ensureSpace(70);
  pushText(
    '2. Sustainability Loop Tracker (Local Funding & Post-Donor Continuity)',
    MARGIN,
    cursorY,
    12,
    'F2',
    [0.15, 0.32, 0.23]
  );
  cursorY -= 16;

  input.overview.sustainabilityLoops.forEach((loop, idx) => {
    ensureSpace(44);
    pushRect(
      MARGIN,
      cursorY - 36,
      PAGE_W - MARGIN * 2,
      36,
      idx % 2 === 0 ? [0.98, 0.975, 0.96] : [1, 1, 1],
      [0.88, 0.86, 0.83]
    );
    pushText(truncateText(`${loop.county}: ${loop.title}`, 64), MARGIN + 8, cursorY - 13, 8.6, 'F2');
    pushText(
      `${loop.localFundingSharePercent}% local funding | ${loop.postDonorMonthsActive} mo post-donor`,
      PAGE_W - MARGIN - 175,
      cursorY - 13,
      7.8,
      'F2',
      [0.18, 0.36, 0.25]
    );
    pushText(
      `Steward: ${truncateText(loop.leadCbo, 36)} | Status: ${loop.governanceStatus} | Reused in: ${truncateText(loop.reusedInCounties.join(', '), 32)}`,
      MARGIN + 8,
      cursorY - 27,
      7.4,
      'F1',
      [0.35, 0.38, 0.36]
    );
    cursorY -= 42;
  });

  cursorY -= 10;

  // Section 3: Story + Data Evidence
  ensureSpace(64);
  pushText(
    '3. Community Story + Data Evidence Highlights',
    MARGIN,
    cursorY,
    12,
    'F2',
    [0.15, 0.32, 0.23]
  );
  cursorY -= 16;

  input.overview.stories.slice(0, 4).forEach((story) => {
    ensureSpace(56);
    pushRect(MARGIN, cursorY - 46, PAGE_W - MARGIN * 2, 46, [0.975, 0.97, 0.955], [0.88, 0.86, 0.83]);
    pushText(
      `${story.county} (${story.headlineMetricValue} ${truncateText(story.headlineMetricLabel, 24)}): ${truncateText(story.storyTitle, 50)}`,
      MARGIN + 8,
      cursorY - 14,
      8.5,
      'F2'
    );
    pushText(truncateText(story.beforeToOutcomeChain, 92), MARGIN + 8, cursorY - 27, 7.6, 'F1', [0.22, 0.26, 0.24]);
    pushText(`Voice: ${truncateText(story.speakerNameAndRole, 76)}`, MARGIN + 8, cursorY - 39, 7.3, 'F1', [0.42, 0.45, 0.43]);
    cursorY -= 52;
  });

  pageStreams.push(cmds.join('\n'));

  const totalPages = pageStreams.length;
  const finalizedStreams = pageStreams.map((stream, index) => {
    const footer = [
      `0.82 0.82 0.80 RG 0.5 w ${MARGIN} 34 m ${(PAGE_W - MARGIN).toFixed(2)} 34 l S`,
      `BT /F1 7.5 Tf 0.45 0.48 0.46 rg 1 0 0 1 ${MARGIN} 22 Tm (${pdfEscapeText(
        `PeaceNet Kenya (Peace and Development Network Trust, Est. 1992) - Social Impact & Sustainability Brief | Page ${index + 1} of ${totalPages}`
      )}) Tj ET`,
    ].join('\n');
    return `${stream}\n${footer}`;
  });

  const encoder = new TextEncoder();
  const objects: string[] = [];
  const pageObjIds: number[] = [];
  let nextObjId = 5;

  const pagePairs = finalizedStreams.map((stream) => {
    const contentId = nextObjId++;
    const pageId = nextObjId++;
    pageObjIds.push(pageId);
    return { stream, contentId, pageId };
  });

  objects[1] = '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n';
  objects[2] = `2 0 obj\n<< /Type /Pages /Kids [${pageObjIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageObjIds.length} >>\nendobj\n`;
  objects[3] = '3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n';
  objects[4] = '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n';

  for (const pair of pagePairs) {
    const byteLen = encoder.encode(pair.stream).length;
    objects[pair.contentId] = `${pair.contentId} 0 obj\n<< /Length ${byteLen} >>\nstream\n${pair.stream}\nendstream\nendobj\n`;
    objects[pair.pageId] = `${pair.pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W.toFixed(2)} ${PAGE_H.toFixed(2)}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${pair.contentId} 0 R >>\nendobj\n`;
  }

  let pdfStr = '%PDF-1.4\n';
  const offsets: number[] = [0];

  for (let id = 1; id < nextObjId; id++) {
    offsets[id] = encoder.encode(pdfStr).length;
    pdfStr += objects[id];
  }

  const xrefOffset = encoder.encode(pdfStr).length;
  pdfStr += `xref\n0 ${nextObjId}\n`;
  pdfStr += '0000000000 65535 f \n';
  for (let id = 1; id < nextObjId; id++) {
    pdfStr += `${String(offsets[id]).padStart(10, '0')} 00000 n \n`;
  }

  pdfStr += `trailer\n<< /Size ${nextObjId} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return encoder.encode(pdfStr);
}

export function buildSmsDispatchFilename(countyFilter: string = 'all'): string {
  const slug =
    countyFilter === 'all'
      ? 'all-counties'
      : countyFilter
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '');
  return `peacenet-sms-dispatch-receipts-${slug}.csv`;
}

/**
 * Exports Africa's Talking emergency SMS dispatch broadcast history and
 * per-recipient masked delivery confirmation receipts as a formatted RFC-4180 CSV.
 */
export function buildSmsDispatchCsv(
  dispatches: SmsDispatchRecord[],
  countyFilter: string = 'all',
  generatedAtIso?: string
): string {
  const filtered =
    countyFilter === 'all'
      ? dispatches
      : dispatches.filter((d) => d.county.toLowerCase() === countyFilter.toLowerCase());

  const totalReceipts = filtered.reduce((sum, d) => sum + d.receipts.length, 0);
  const deliveredCount = filtered.reduce(
    (sum, d) => sum + d.receipts.filter((r) => r.status === 'Delivered').length,
    0
  );

  const lines: string[] = [
    ['PeaceNet Kenya — Emergency SMS Dispatch & Delivery Confirmation Receipts'].map(escapeCsvCell).join(','),
    [
      'Generated (EAT)',
      formatEastAfricaTime(generatedAtIso ?? new Date().toISOString()),
      'County Scope',
      countyFilter === 'all' ? 'All Counties' : countyFilter,
      'Broadcast Batches',
      filtered.length,
      'Total Delivery Receipts',
      totalReceipts,
      'Confirmed Delivered',
      deliveredCount,
    ]
      .map(escapeCsvCell)
      .join(','),
    '',
    [
      'Dispatch ID',
      'Dispatched At (EAT)',
      'County',
      'Constituency',
      'Urgency',
      'Taskforce Group',
      'Sender Role',
      'Monitor Alias',
      'Gateway Channel',
      'Sync State',
      'Recipient (Masked)',
      'Delivery Status',
      'AT Status Code',
      'AT Message ID',
      'Cost (KES)',
      'Delivered At (EAT)',
      'PII Scrubbed',
      'Sanitized Alert Text',
    ]
      .map(escapeCsvCell)
      .join(','),
  ];

  for (const dispatch of filtered) {
    const receiptRows =
      dispatch.receipts.length > 0
        ? dispatch.receipts
        : [
            {
              recipientMasked: '+2547•••0000',
              status: 'Queued_Offline' as const,
              statusCode: 102,
              costKes: `KES ${dispatch.estimatedCostKes.toFixed(2)}`,
              messageId: `LOCAL_${dispatch.id}`,
              deliveredAt: dispatch.dispatchedAt,
            },
          ];

    for (const receipt of receiptRows) {
      lines.push(
        [
          dispatch.id,
          formatEastAfricaTime(dispatch.dispatchedAt),
          dispatch.county,
          dispatch.constituency,
          dispatch.urgency,
          dispatch.taskforceLabel,
          dispatch.senderRole,
          dispatch.senderAlias,
          dispatch.channel,
          dispatch.syncState,
          receipt.recipientMasked,
          receipt.status,
          receipt.statusCode,
          receipt.messageId,
          receipt.costKes,
          formatEastAfricaTime(receipt.deliveredAt),
          dispatch.piiStripped ? 'Yes' : 'No',
          dispatch.messageBody,
        ]
          .map(escapeCsvCell)
          .join(',')
      );
    }
  }

  return lines.join('\r\n');
}




