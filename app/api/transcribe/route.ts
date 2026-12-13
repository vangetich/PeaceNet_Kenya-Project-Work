import { GoogleGenAI } from '@google/genai';
import { NextRequest, NextResponse } from 'next/server';
import { normalizeAudioMimeType } from '@/lib/report-export';

function getGeminiClient(): GoogleGenAI {
  return new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
  });
}

// Max ~6 MB base64 (~4.5 MB audio clip) for rural short incident logs
const MAX_BASE64_LENGTH = 6_200_000;

export async function POST(req: NextRequest) {
  try {
    if (!process.env.GEMINI_API_KEY) {
      return NextResponse.json(
        {
          error:
            'GEMINI_API_KEY is not configured on the server. Add GEMINI_API_KEY in Vercel environment variables to transcribe field audio.',
        },
        { status: 503 }
      );
    }

    const body = (await req.json()) as {
      audioBase64?: unknown;
      mimeType?: unknown;
      language?: unknown;
      county?: unknown;
    };

    const audioBase64 = typeof body.audioBase64 === 'string' ? body.audioBase64.trim() : '';
    const rawMime = typeof body.mimeType === 'string' ? body.mimeType : '';
    const mimeType = normalizeAudioMimeType(rawMime);
    const language = body.language === 'sw' ? 'Kiswahili' : 'English or Kiswahili';
    const county =
      typeof body.county === 'string' && body.county.trim().length > 0
        ? body.county.trim().slice(0, 64)
        : 'Kenya';

    if (!audioBase64 || audioBase64.length < 32) {
      return NextResponse.json(
        { error: 'Recorded audio payload is empty or too short to transcribe.' },
        { status: 400 }
      );
    }

    if (audioBase64.length > MAX_BASE64_LENGTH) {
      return NextResponse.json(
        { error: 'Audio clip exceeds the 4.5 MB limit for field incident dictation.' },
        { status: 413 }
      );
    }

    if (!mimeType) {
      return NextResponse.json(
        { error: 'Unsupported audio format. Please record or upload WebM, WAV, OGG, MP4, or MP3 audio.' },
        { status: 400 }
      );
    }

    const transcribeModel = process.env.GEMINI_TRANSCRIBE_MODEL?.trim() || 'gemini-2.5-flash';
    const ai = getGeminiClient();
    const response = await ai.models.generateContent({
      model: transcribeModel,
      contents: {
        parts: [
          {
            inlineData: {
              mimeType,
              data: audioBase64,
            },
          },
          {
            text: `Transcribe this PeaceNet Kenya field monitor voice incident log recorded in ${county} County (${language}). Return only the clean, faithful verbatim transcript without timestamps or extra commentary.`,
          },
        ],
      },
    });

    const transcript = (response.text ?? '').trim();
    if (!transcript) {
      return NextResponse.json(
        { error: 'No speech could be transcribed from this recording. Please try recording closer to the microphone.' },
        { status: 422 }
      );
    }

    return NextResponse.json({
      transcript,
      model: transcribeModel,
      transcribedAt: new Date().toISOString(),
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Unable to transcribe audio recording.';
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
