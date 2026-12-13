import { GoogleGenAI } from '@google/genai';
import { NextRequest, NextResponse } from 'next/server';

function getGeminiClient(): GoogleGenAI {
  return new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
  });
}

const ALLOWED_ROLES = new Set([
  'field_monitor',
  'cso_partner',
  'policy_researcher',
  'public_visitor',
]);

interface PolicyContextPayload {
  cohesionIndex?: number;
  openAlertsCount?: number;
  verifiedAccordsCount?: number;
  activeOperationsCount?: number;
  selectedRegion?: string;
  selectedCounty?: string;
  recentSignals?: Array<{
    county: string;
    subCounty: string;
    title: string;
    priority: string;
    status: string;
  }>;
  metricsSummary?: Array<{
    county: string;
    indicator: string;
    value: number;
    target: number;
    unit: string;
  }>;
}

export async function POST(req: NextRequest) {
  if (!process.env.GEMINI_API_KEY) {
    return NextResponse.json(
      {
        error:
          'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Vercel environment variables to enable the Policy Assistant.',
      },
      { status: 503 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request payload.' }, { status: 400 });
  }

  if (!body || typeof body !== 'object') {
    return NextResponse.json({ error: 'Request body must be a JSON object.' }, { status: 400 });
  }

  const raw = body as Record<string, unknown>;
  const question = typeof raw.question === 'string' ? raw.question.trim() : '';
  const language = raw.language === 'sw' ? 'sw' : 'en';
  const role =
    typeof raw.role === 'string' && ALLOWED_ROLES.has(raw.role)
      ? raw.role
      : 'policy_researcher';
  const context =
    raw.context && typeof raw.context === 'object'
      ? (raw.context as PolicyContextPayload)
      : {};

  if (question.length < 4 || question.length > 1200) {
    return NextResponse.json(
      { error: 'Please enter a policy question between 4 and 1,200 characters.' },
      { status: 400 }
    );
  }

  const signalsText = Array.isArray(context.recentSignals)
    ? context.recentSignals
        .slice(0, 8)
        .map(
          (s) =>
            `- [${String(s.county).slice(0, 40)} / ${String(s.subCounty).slice(0, 40)}] (${String(s.priority).slice(0, 16)}, ${String(s.status).slice(0, 20)}): ${String(s.title).slice(0, 160)}`
        )
        .join('\n')
    : 'No field signals provided.';

  const metricsText = Array.isArray(context.metricsSummary)
    ? context.metricsSummary
        .slice(0, 6)
        .map(
          (m) =>
            `- ${String(m.county).slice(0, 40)}: ${String(m.indicator).slice(0, 140)} (${Number(m.value) || 0}/${Number(m.target) || 0} ${String(m.unit).slice(0, 30)})`
        )
        .join('\n')
    : 'No county metrics provided.';

  const systemInstruction = `You are the PeaceNet Kenya Policy & Peacebuilding Assistant supporting the Peace and Development Network Trust (founded in 1992).
Your tone is calm, grounded, people-centred, non-partisan, and teamwork-driven—never alarmist or sensationalist.
Respond in ${language === 'sw' ? 'Kiswahili (clear, respectful Kenyan Kiswahili)' : 'English'}.
Tailor your recommendations to the user's active role: ${role.replace('_', ' ')}.
Ground every response in Kenya's county governance context (County Peace Committees, CSOs, CBOs, Inter-Faith Councils, Women Peacebuilders, and Peace Service Operations).
Keep your response concise (under 280 words), structured with clear markdown headings or bullets:
1. Grounded Situation Assessment
2. Recommended Peace Service Operations & Local Partners
3. County Policy & Sustainability Action Steps`;

  const prompt = `Live PeaceNet Kenya Observatory Snapshot:
- National Cohesion Pulse: ${Number(context.cohesionIndex) || 83}/100
- Active Peace Service Operations: ${Number(context.activeOperationsCount) || 3}
- Verified Peace Accords: ${Number(context.verifiedAccordsCount) || 2}
- Open Field Signals: ${Number(context.openAlertsCount) || 4}
- Active Filter: Region=${String(context.selectedRegion || 'All Regions').slice(0, 40)}, County=${String(context.selectedCounty || 'All Counties').slice(0, 40)}

Recent Field Signals:
${signalsText}

County Sustainability & Peace Dividend Indicators:
${metricsText}

User Question:
${question}`;

  try {
    const modelName = process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash';
    const ai = getGeminiClient();
    const response = await ai.models.generateContent({
      model: modelName,
      contents: prompt,
      config: {
        systemInstruction,
      },
    });

    const answer = response.text?.trim();
    if (!answer) {
      return NextResponse.json(
        { error: 'The policy assistant returned an empty response. Please try again.' },
        { status: 502 }
      );
    }

    return NextResponse.json({
      answer,
      model: modelName,
      generatedAt: new Date().toISOString(),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unable to reach Gemini API';
    const status = message.includes('429') || message.includes('RESOURCE_EXHAUSTED')
      ? 429
      : message.includes('403') || message.includes('PERMISSION_DENIED') || message.includes('API_KEY')
        ? 403
        : 502;
    return NextResponse.json(
      {
        error: `Policy assistant request failed: ${message}. Verify GEMINI_API_KEY in your deployment environment variables if the issue persists.`,
      },
      { status }
    );
  }
}
