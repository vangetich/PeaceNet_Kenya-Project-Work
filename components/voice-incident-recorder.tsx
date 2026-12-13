'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  CloudOff,
  Mic,
  Sparkles,
  Square,
  Trash2,
  Upload,
} from 'lucide-react';
import { KENYA_COUNTIES } from '@/lib/seed-data';
import type {
  FieldReport,
  LanguageCode,
  OfflineAudioClip,
  ReportCategory,
  ReportPriority,
} from '@/lib/types';
import { Button, Surface } from './ui/primitives';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function formatTimer(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('Failed to read audio recording'));
    reader.readAsDataURL(blob);
  });
}

export function VoiceIncidentRecorder({
  language,
  isOnline,
  defaultCounty,
  onQueueVoiceIncident,
}: {
  language: LanguageCode;
  isOnline: boolean;
  defaultCounty?: string;
  onQueueVoiceIncident: (input: {
    title: string;
    summary: string;
    county: string;
    subCounty: string;
    lat: number;
    lng: number;
    category: ReportCategory;
    priority: ReportPriority;
    forceOfflineQueue?: boolean;
    audio?: {
      mimeType: string;
      dataUrl: string;
      durationSec: number;
      transcript: string;
      transcribedBy: OfflineAudioClip['transcribedBy'];
    };
  }) => Promise<FieldReport>;
}) {
  const initialCounty =
    defaultCounty && defaultCounty !== 'all' && KENYA_COUNTIES.some((c) => c.county === defaultCounty)
      ? defaultCounty
      : 'Baringo';
  const initialSubCounty =
    KENYA_COUNTIES.find((c) => c.county === initialCounty)?.subCounties[0] ?? 'Marigat';

  const [county, setCounty] = useState(initialCounty);
  const [subCounty, setSubCounty] = useState(initialSubCounty);
  const [category, setCategory] = useState<ReportCategory>('climate_water');
  const [priority, setPriority] = useState<ReportPriority>('elevated');
  const [queueDirectlyOffline, setQueueDirectlyOffline] = useState(true);

  const [isRecording, setIsRecording] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [audioLevel, setAudioLevel] = useState(0);
  const [recordedDataUrl, setRecordedDataUrl] = useState<string | null>(null);
  const [recordedMime, setRecordedMime] = useState<string>('audio/webm');
  const [recordedDuration, setRecordedDuration] = useState<number>(0);

  const [headline, setHeadline] = useState('');
  const [transcript, setTranscript] = useState('');
  const [transcribedBy, setTranscribedBy] =
    useState<OfflineAudioClip['transcribedBy']>('manual_note');
  const [transcribing, setTranscribing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [savedFeedback, setSavedFeedback] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(0);

  const stopAudioMeter = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setAudioLevel(0);
  };

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      stopAudioMeter();
      mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
      try {
        recognitionRef.current?.stop();
      } catch {
        // Ignore cleanup errors
      }
    };
  }, []);

  const handleCountyChange = (nextCounty: string) => {
    setCounty(nextCounty);
    const info = KENYA_COUNTIES.find((c) => c.county === nextCounty);
    if (info && info.subCounties.length > 0) {
      setSubCounty(info.subCounties[0]);
    }
  };

  const startRecording = async () => {
    setStatusError(null);
    setSavedFeedback(null);

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia
    ) {
      setStatusError(
        language === 'sw'
          ? 'Kivinjari hiki hakiauni maikrofoni ya moja kwa moja. Tumia kitufe cha kupakia sauti au andika muhtasari hapa chini.'
          : 'Microphone capture is unavailable in this browser context. You can upload an audio clip or dictate directly into the note field below.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      chunksRef.current = [];

      const preferredMime =
        typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
          ? 'audio/webm;codecs=opus'
          : typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported('audio/webm')
            ? 'audio/webm'
            : typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported('audio/mp4')
              ? 'audio/mp4'
              : '';

      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);

      mediaRecorderRef.current = recorder;
      setRecordedMime(recorder.mimeType || preferredMime || 'audio/webm');

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        const finalMime = recorder.mimeType || preferredMime || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: finalMime });
        const durSec = Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000));
        setRecordedDuration(durSec);
        try {
          const dataUrl = await blobToDataUrl(blob);
          setRecordedDataUrl(dataUrl);
          setRecordedMime(finalMime);
        } catch {
          setStatusError('Could not encode audio clip for local IndexedDB storage.');
        }
        stream.getTracks().forEach((track) => track.stop());
        mediaStreamRef.current = null;
      };

      // Live level meter
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          audioCtxRef.current = ctx;
          const source = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 256;
          source.connect(analyser);
          const dataArray = new Uint8Array(analyser.frequencyBinCount);
          const tick = () => {
            analyser.getByteFrequencyData(dataArray);
            const avg =
              dataArray.reduce((sum, v) => sum + v, 0) / Math.max(1, dataArray.length);
            setAudioLevel(Math.min(100, Math.round((avg / 128) * 100)));
            rafRef.current = requestAnimationFrame(tick);
          };
          rafRef.current = requestAnimationFrame(tick);
        }
      } catch {
        // Level meter is optional
      }

      // Optional live browser SpeechRecognition for instant dictation
      try {
        const win = window as unknown as {
          SpeechRecognition?: SpeechRecognitionCtor;
          webkitSpeechRecognition?: SpeechRecognitionCtor;
        };
        const RecCtor = win.SpeechRecognition || win.webkitSpeechRecognition;
        if (RecCtor) {
          const recognition = new RecCtor();
          recognition.lang = language === 'sw' ? 'sw-KE' : 'en-KE';
          recognition.continuous = true;
          recognition.interimResults = true;
          recognition.onresult = (event) => {
            let finalSegment = '';
            for (let i = event.resultIndex; i < event.results.length; i++) {
              const res = event.results[i];
              if (res.isFinal && res[0]?.transcript) {
                finalSegment += `${res[0].transcript.trim()} `;
              }
            }
            if (finalSegment.trim()) {
              setTranscript((prev) => `${prev ? `${prev.trim()} ` : ''}${finalSegment.trim()}`);
              setTranscribedBy('live_speech');
            }
          };
          recognition.onerror = () => {
            // Keep MediaRecorder running even if SpeechRecognition fails offline
          };
          recognition.start();
          recognitionRef.current = recognition;
        }
      } catch {
        // Graceful fallback to MediaRecorder only
      }

      startTimeRef.current = Date.now();
      setElapsedSec(0);
      setIsRecording(true);
      recorder.start(250);

      timerRef.current = setInterval(() => {
        setElapsedSec((prev) => prev + 1);
      }, 1000);
    } catch (err) {
      const msg =
        err instanceof Error && err.name === 'NotAllowedError'
          ? language === 'sw'
            ? 'Ruhusa ya maikrofoni ilikataliwa. Tafadhali ruhusu maikrofoni kwenye kivinjari au pakia faili la sauti.'
            : 'Microphone permission was denied. Allow microphone access in your browser settings or upload an audio memo instead.'
          : language === 'sw'
            ? 'Haikuweza kuanzisha maikrofoni kwenye kifaa hiki. Unaweza kupakia faili la sauti au kuandika kumbukumbu.'
            : 'No active microphone detected on this device. You can upload a recorded audio clip or dictate/type the incident log directly.';
      setStatusError(msg);
    }
  };

  const stopRecording = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    stopAudioMeter();
    try {
      recognitionRef.current?.stop();
    } catch {
      // Ignore
    }
    recognitionRef.current = null;

    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  };

  const handleUploadAudioFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setStatusError(null);
    setSavedFeedback(null);

    if (file.size > 4_500_000) {
      setStatusError('Audio file exceeds the 4.5 MB limit for offline IndexedDB storage.');
      return;
    }

    try {
      const dataUrl = await blobToDataUrl(file);
      setRecordedDataUrl(dataUrl);
      setRecordedMime(file.type || 'audio/webm');
      setRecordedDuration(Math.max(1, Math.round(file.size / 16000)));
      if (!headline.trim()) {
        setHeadline(`Voice Incident Memo — ${subCounty}, ${county}`);
      }
    } catch {
      setStatusError('Could not read the selected audio file.');
    }
  };

  const handleTranscribeWithGemini = async () => {
    if (!recordedDataUrl) return;
    if (!isOnline) {
      setStatusError(
        language === 'sw'
          ? 'Unahitaji mtandao kwa unukuzi wa Gemini. Hifadhi rekodi hii kwenye foleni ya nje ya mtandao kwanza.'
          : 'Device is offline. Queue this voice recording into IndexedDB now and transcribe once connected.'
      );
      return;
    }

    setStatusError(null);
    setTranscribing(true);
    try {
      const commaIdx = recordedDataUrl.indexOf(',');
      const base64 = commaIdx >= 0 ? recordedDataUrl.slice(commaIdx + 1) : recordedDataUrl;

      const response = await fetch('/api/transcribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          audioBase64: base64,
          mimeType: recordedMime,
          language,
          county,
        }),
      });

      const data = (await response.json()) as { transcript?: string; error?: string };
      if (!response.ok || !data.transcript) {
        throw new Error(data.error || `Transcription failed (HTTP ${response.status})`);
      }

      setTranscript(data.transcript);
      setTranscribedBy('gemini_transcribe');
      if (!headline.trim()) {
        const firstSentence = data.transcript.split(/[.!?]/)[0]?.trim() ?? '';
        setHeadline(
          firstSentence.length >= 8
            ? firstSentence.slice(0, 96)
            : `Voice Incident Log — ${subCounty}, ${county}`
        );
      }
    } catch (err) {
      setStatusError(
        err instanceof Error
          ? err.message
          : 'Unable to transcribe audio recording via Gemini right now.'
      );
    } finally {
      setTranscribing(false);
    }
  };

  const handleClearRecording = () => {
    setRecordedDataUrl(null);
    setRecordedDuration(0);
    setElapsedSec(0);
    setStatusError(null);
  };

  const handleQueueIncident = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusError(null);
    setSavedFeedback(null);

    const hasAudio = Boolean(recordedDataUrl);
    const cleanedTranscript = transcript.trim();
    const cleanedHeadline = headline.trim();

    if (!hasAudio && cleanedTranscript.length < 10) {
      setStatusError(
        language === 'sw'
          ? 'Rekodi sauti kwa maikrofoni, pakia faili la sauti, au andika angalau herufi 10 za ripoti.'
          : 'Record a voice clip with the microphone, attach an audio memo, or enter at least 10 characters of dictated notes.'
      );
      return;
    }

    const countyInfo = KENYA_COUNTIES.find((c) => c.county === county) ?? KENYA_COUNTIES[0];
    const finalTitle =
      cleanedHeadline.length >= 4
        ? cleanedHeadline.slice(0, 160)
        : `Voice Incident Log — ${subCounty}, ${county} (${formatTimer(recordedDuration || 1)})`;

    const finalSummary =
      cleanedTranscript.length >= 10
        ? cleanedTranscript.slice(0, 1200)
        : `Field monitor recorded a ${recordedDuration || 1}s audio incident log in ${subCounty}, ${county} County (${category.replace(/_/g, ' ')}). Audio clip stored locally in IndexedDB awaiting transcription and dispatch.`;

    setSubmitting(true);
    try {
      await onQueueVoiceIncident({
        title: finalTitle,
        summary: finalSummary,
        county,
        subCounty,
        lat: countyInfo.lat,
        lng: countyInfo.lng,
        category,
        priority,
        forceOfflineQueue: !isOnline || queueDirectlyOffline,
        audio: recordedDataUrl
          ? {
              mimeType: recordedMime,
              dataUrl: recordedDataUrl,
              durationSec: recordedDuration || 1,
              transcript: finalSummary,
              transcribedBy:
                cleanedTranscript.length >= 10 ? transcribedBy : 'pending_online',
            }
          : undefined,
      });

      setHeadline('');
      setTranscript('');
      setRecordedDataUrl(null);
      setRecordedDuration(0);
      setElapsedSec(0);
      setSavedFeedback(
        !isOnline || queueDirectlyOffline
          ? language === 'sw'
            ? 'Ripoti ya sauti imehifadhiwa moja kwa moja kwenye foleni ya IndexedDB nje ya mtandao.'
            : 'Voice incident log queued directly in the IndexedDB offline outbox and matched by Peace Service Operations.'
          : language === 'sw'
            ? 'Ripoti ya sauti imewasilishwa na kuunganishwa na Operesheni za Amani.'
            : 'Voice incident log recorded and matched by Peace Service Operations.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Surface
      data-testid="voice-incident-recorder"
      className="p-5 space-y-4 border-[var(--accent)]/30"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3 border-b border-[var(--border)]">
        <div className="flex items-center gap-2.5">
          <span className="w-8 h-8 rounded-md bg-[var(--sage-soft)] text-[var(--accent)] flex items-center justify-center shrink-0">
            <Mic className="w-4 h-4" aria-hidden="true" />
          </span>
          <div>
            <h3 className="text-sm font-semibold text-[var(--ink)]">
              {language === 'sw'
                ? 'Kirekodi Sauti cha Ripoti za Haraka (Nje ya Mtandao)'
                : 'Field Monitor Voice Incident Dictation (Offline-Ready)'}
            </h3>
            <p className="text-xs text-[var(--ink-muted)]">
              {language === 'sw'
                ? 'Rekodi ujumbe mfupi wa sauti na uingize moja kwa moja kwenye foleni ya IndexedDB'
                : 'Dictate quick incident logs via microphone directly into the IndexedDB offline queue — with optional Gemini transcription when online'}
            </p>
          </div>
        </div>
        {!isOnline && (
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--ochre)] shrink-0">
            <CloudOff className="w-3.5 h-3.5" aria-hidden="true" />
            {language === 'sw' ? 'Hifadhi ya IndexedDB Hai' : 'Offline Queue Active'}
          </span>
        )}
      </div>

      {statusError && (
        <div
          role="alert"
          className="p-3 rounded-md bg-[var(--ochre-soft)] border border-[var(--ochre)]/40 flex items-start gap-2 text-xs text-[var(--ink)]"
        >
          <AlertCircle className="w-4 h-4 text-[var(--ochre)] shrink-0 mt-0.5" aria-hidden="true" />
          <span>{statusError}</span>
        </div>
      )}

      {savedFeedback && (
        <div
          role="status"
          data-testid="voice-feedback-banner"
          className="p-3 rounded-md bg-[var(--sage-soft)] border border-[var(--accent)]/30 flex items-start gap-2 text-xs text-[var(--ink)]"
        >
          <CheckCircle2 className="w-4 h-4 text-[var(--accent)] shrink-0 mt-0.5" aria-hidden="true" />
          <span>{savedFeedback}</span>
        </div>
      )}

      <form onSubmit={handleQueueIncident} className="space-y-4">
        {/* Compact County / Sub-County / Theme / Priority Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label htmlFor="voice-county" className="block text-xs font-medium text-[var(--ink)] mb-1">
              {language === 'sw' ? 'Kaunti' : 'County'}
            </label>
            <select
              id="voice-county"
              value={county}
              onChange={(e) => handleCountyChange(e.target.value)}
              className="w-full px-2.5 py-2 text-xs rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)]"
            >
              {KENYA_COUNTIES.map((c) => (
                <option key={c.county} value={c.county}>
                  {c.county} ({c.region})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="voice-subcounty" className="block text-xs font-medium text-[var(--ink)] mb-1">
              {language === 'sw' ? 'Kaunti Ndogo' : 'Sub-County / Ward'}
            </label>
            <input
              id="voice-subcounty"
              type="text"
              maxLength={64}
              value={subCounty}
              onChange={(e) => setSubCounty(e.target.value)}
              className="w-full px-2.5 py-2 text-xs rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)]"
            />
          </div>

          <div>
            <label htmlFor="voice-category" className="block text-xs font-medium text-[var(--ink)] mb-1">
              {language === 'sw' ? 'Mada' : 'Theme'}
            </label>
            <select
              id="voice-category"
              value={category}
              onChange={(e) => setCategory(e.target.value as ReportCategory)}
              className="w-full px-2.5 py-2 text-xs rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)]"
            >
              <option value="climate_water">Climate & Water</option>
              <option value="resource_grazing">Grazing & Land</option>
              <option value="intercommunal_dialogue">Inter-Faith / Dialogue</option>
              <option value="civic_election">Civic Cohesion</option>
              <option value="youth_inclusion">Youth Inclusion</option>
              <option value="cross_border">Cross-Border Trade</option>
            </select>
          </div>

          <div>
            <label htmlFor="voice-priority" className="block text-xs font-medium text-[var(--ink)] mb-1">
              {language === 'sw' ? 'Kipaumbele' : 'Priority'}
            </label>
            <select
              id="voice-priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value as ReportPriority)}
              className="w-full px-2.5 py-2 text-xs rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)]"
            >
              <option value="observe">Community Watch</option>
              <option value="elevated">Elevated Dialogue Need</option>
              <option value="urgent">Priority Mediation</option>
            </select>
          </div>
        </div>

        {/* Microphone Capture Strip */}
        <div className="p-4 rounded-md bg-[var(--canvas)] border border-[var(--border)] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              {!isRecording ? (
                <Button
                  variant="primary"
                  size="sm"
                  data-testid="voice-record-btn"
                  onClick={() => void startRecording()}
                >
                  <Mic className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {language === 'sw' ? 'Anza Kurekodi Sauti' : 'Start Voice Recording'}
                  </span>
                </Button>
              ) : (
                <Button
                  variant="ochre"
                  size="sm"
                  data-testid="voice-stop-btn"
                  onClick={stopRecording}
                >
                  <Square className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {language === 'sw' ? 'Simamisha' : 'Stop Recording'} ({formatTimer(elapsedSec)})
                  </span>
                </Button>
              )}

              <label className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-[var(--border)] bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--surface-muted)] cursor-pointer min-h-[38px]">
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{language === 'sw' ? 'Pakia Faili la Sauti' : 'Attach Audio File'}</span>
                <input
                  type="file"
                  accept="audio/*"
                  onChange={(e) => void handleUploadAudioFile(e)}
                  className="sr-only"
                />
              </label>

              {recordedDataUrl && isOnline && (
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={transcribing}
                  onClick={() => void handleTranscribeWithGemini()}
                >
                  <Sparkles className="w-3.5 h-3.5 text-[var(--ochre)]" aria-hidden="true" />
                  <span>
                    {transcribing
                      ? language === 'sw'
                        ? 'Inanukuu...'
                        : 'Transcribing...'
                      : language === 'sw'
                        ? 'Nukuu na Gemini'
                        : 'Transcribe with Gemini'}
                  </span>
                </Button>
              )}
            </div>

            {isRecording && (
              <div className="flex items-center gap-2 text-xs font-mono text-[var(--ochre)]">
                <span className="w-2.5 h-2.5 rounded-full bg-[var(--ochre)] animate-pulse" aria-hidden="true" />
                <span>REC {formatTimer(elapsedSec)}</span>
              </div>
            )}
          </div>

          {/* Live Level Bar while Recording */}
          {isRecording && (
            <div className="space-y-1">
              <div className="h-2 w-full rounded-full bg-[var(--surface-muted)] overflow-hidden">
                <div
                  className="h-full bg-[var(--ochre)] transition-all duration-100 rounded-full"
                  style={{ width: `${Math.max(8, audioLevel)}%` }}
                />
              </div>
              <p className="text-[11px] text-[var(--ink-muted)]">
                {language === 'sw'
                  ? 'Zungumza wazi kwa Kiingereza au Kiswahili. Sauti inarekodiwa kwenye kifaa.'
                  : 'Speak clearly in English or Kiswahili. Audio is captured locally on this device for offline queueing.'}
              </p>
            </div>
          )}

          {/* Recorded Clip Playback Preview */}
          {recordedDataUrl && !isRecording && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-[var(--border)]">
              <div className="flex items-center gap-3 flex-1 min-w-0">
                <audio controls src={recordedDataUrl} className="h-9 max-w-full flex-1" />
                <span className="text-[11px] font-mono text-[var(--ink-muted)] shrink-0">
                  {formatTimer(recordedDuration)} · {recordedMime.split(';')[0]}
                </span>
              </div>
              <button
                type="button"
                onClick={handleClearRecording}
                aria-label="Remove recorded audio clip"
                className="inline-flex items-center gap-1 text-xs text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{language === 'sw' ? 'Futa Sauti' : 'Discard'}</span>
              </button>
            </div>
          )}
        </div>

        {/* Dictated / Editable Headline & Transcript */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5">
            <label htmlFor="voice-headline" className="block text-xs font-medium text-[var(--ink)] mb-1">
              {language === 'sw' ? 'Kichwa Fupi (Hiari ikiwa kuna sauti)' : 'Incident Headline (Optional if audio recorded)'}
            </label>
            <input
              id="voice-headline"
              type="text"
              maxLength={160}
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              placeholder={
                language === 'sw'
                  ? 'Mfano: Ripoti ya sauti kuhusu kisima cha Marigat'
                  : 'e.g., Voice report on Marigat water point queue'
              }
              className="w-full px-3 py-2 text-sm rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)]"
            />
          </div>
          <div className="md:col-span-7">
            <label htmlFor="voice-transcript" className="block text-xs font-medium text-[var(--ink)] mb-1">
              {language === 'sw' ? 'Nakala ya Sauti / Maelezo ya Haraka' : 'Dictated Transcript / Field Notes'}
            </label>
            <textarea
              id="voice-transcript"
              data-testid="voice-transcript-input"
              rows={2}
              maxLength={1200}
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
              placeholder={
                language === 'sw'
                  ? 'Maneno yaliyonukuliwa yataonekana hapa au andika muhtasari mfupi...'
                  : 'Live speech dictation or Gemini transcript appears here — or type a quick note to queue alongside the audio...'
              }
              className="w-full px-3 py-2 text-sm rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)]"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <label className="inline-flex items-center gap-2 text-xs text-[var(--ink)] cursor-pointer select-none">
            <input
              type="checkbox"
              data-testid="voice-offline-direct-toggle"
              checked={!isOnline || queueDirectlyOffline}
              disabled={!isOnline}
              onChange={(e) => setQueueDirectlyOffline(e.target.checked)}
              className="w-4 h-4 accent-[var(--accent)] rounded"
            />
            <span>
              {language === 'sw'
                ? 'Hifadhi moja kwa moja kwenye foleni ya nje ya mtandao (IndexedDB)'
                : 'Queue directly into offline IndexedDB outbox (sync later)'}
            </span>
          </label>
          <Button
            type="submit"
            variant="primary"
            size="sm"
            data-testid="voice-queue-submit-btn"
            disabled={submitting || isRecording}
          >
            <Mic className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              {submitting
                ? language === 'sw'
                  ? 'Inahifadhi...'
                  : 'Queueing...'
                : !isOnline || queueDirectlyOffline
                  ? language === 'sw'
                    ? 'Hifadhi Ripoti ya Sauti (Foleni ya Nje ya Mtandao)'
                    : 'Queue Voice Log Offline'
                  : language === 'sw'
                    ? 'Wasilisha Ripoti ya Sauti'
                    : 'Submit Voice Incident Log'}
            </span>
          </Button>
        </div>
      </form>
    </Surface>
  );
}
