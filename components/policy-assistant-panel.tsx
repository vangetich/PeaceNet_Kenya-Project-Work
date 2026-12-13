'use client';

import React, { useState } from 'react';
import Markdown from 'react-markdown';
import { AlertCircle, BookOpen, Send, Sparkles, Trash2 } from 'lucide-react';
import { TRANSLATIONS } from '@/lib/i18n';
import { formatEastAfricaTime } from '@/lib/utils';
import type {
  CollisionLink,
  FieldReport,
  LanguageCode,
  PeaceMapEvent,
  PolicyAssistantMessage,
  UserRole,
} from '@/lib/types';
import { Button, SectionHeader, Surface } from './ui/primitives';

let policyMsgSeq = 0;
function nextPolicyMsgId(prefix: 'u' | 'a'): string {
  policyMsgSeq += 1;
  return `pol_${prefix}_${Date.now().toString(36)}_${policyMsgSeq}`;
}

const QUICK_PROMPTS: Record<LanguageCode, string[]> = {
  en: [
    'Draft a 3-point county policy brief for Baringo dry-season borehole mediation linking Kerio Valley Elders and county water engineers.',
    'Summarize how Peace Service Operations in Tana River turned seasonal grazing tensions into a 14-corridor community accord.',
    'Recommend inclusive youth & women peace committee actions for Turkana cross-border livestock markets.',
    'Outline key SDG 16 Peace Dividend indicators to present to the National Cohesion and Integration Commission.',
  ],
  sw: [
    'Andaa muhtasari wa sera wa pointi 3 kwa upatanishi wa visima vya maji Baringo ukishirikisha wazee wa Kerio Valley.',
    'Eleza jinsi Operesheni za Huduma za Amani huko Tana River zilivyoleta mkataba wa njia 14 za malisho.',
    'Pendekeza hatua jumuishi za vijana na wanawake kwa masoko ya mipakani kaunti ya Turkana.',
    'Orodhesha viashiria vikuu vya SDG 16 vya faida za amani kwa ripoti ya kitaifa.',
  ],
};

export function PolicyAssistantPanel({
  language,
  role,
  isOnline,
  selectedCounty,
  reports,
  events,
  collisions,
  messages,
  onAppendMessage,
  onClearMessages,
}: {
  language: LanguageCode;
  role: UserRole;
  isOnline: boolean;
  selectedCounty: string;
  reports: FieldReport[];
  events: PeaceMapEvent[];
  collisions: CollisionLink[];
  messages: PolicyAssistantMessage[];
  onAppendMessage: (message: PolicyAssistantMessage) => void;
  onClearMessages: () => void;
}) {
  const t = TRANSLATIONS[language];
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const openAlertsCount = reports.filter((r) => r.status !== 'resolved').length;
  const verifiedAccordsCount = events.filter((e) => e.status === 'verified_accord').length;
  const activeOpsCount = collisions.filter(
    (c) => c.status === 'activated' || c.status === 'completed'
  ).length;

  const sendQuestion = async (textToSend: string) => {
    const cleaned = textToSend.trim();
    if (cleaned.length < 4 || loading) return;

    if (!isOnline) {
      setErrorMsg(
        language === 'sw'
          ? 'Msaidizi wa Sera wa Gemini AI anahitaji mtandao. Zima "Jaribu Nje ya Mtandao" ili kutuma swali.'
          : 'The Gemini AI Policy Assistant requires an active connection. Disable Offline Drill to query live policy synthesis.'
      );
      return;
    }

    setErrorMsg(null);
    const userMsg: PolicyAssistantMessage = {
      id: nextPolicyMsgId('u'),
      role: 'user',
      content: cleaned,
      countyFocus: selectedCounty !== 'all' ? selectedCounty : undefined,
      createdAt: new Date().toISOString(),
    };
    onAppendMessage(userMsg);
    setPrompt('');
    setLoading(true);

    try {
      const response = await fetch('/api/policy-assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: cleaned,
          language,
          countyFocus: selectedCounty !== 'all' ? selectedCounty : 'National (Kenya)',
          role,
          contextSummary: {
            openSignals: openAlertsCount,
            verifiedAccords: verifiedAccordsCount,
            activeOperations: activeOpsCount,
            topCountyAlerts: reports
              .filter((r) => r.status !== 'resolved')
              .slice(0, 4)
              .map((r) => `${r.county} (${r.subCounty}): ${r.title}`),
          },
        }),
      });

      const data = (await response.json()) as {
        answer?: string;
        error?: string;
        generatedAt?: string;
      };

      if (!response.ok || !data.answer) {
        throw new Error(data.error || `Policy assistant returned HTTP ${response.status}`);
      }

      onAppendMessage({
        id: nextPolicyMsgId('a'),
        role: 'assistant',
        content: data.answer,
        countyFocus: selectedCounty !== 'all' ? selectedCounty : undefined,
        createdAt: data.generatedAt || new Date().toISOString(),
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Unable to reach the Gemini AI Policy Assistant right now.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendQuestion(prompt);
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title={t.sections.policyAssistantTitle}
        description={t.sections.policyAssistantDesc}
        action={
          messages.length > 0 ? (
            <Button variant="ghost" size="sm" onClick={onClearMessages}>
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{language === 'sw' ? 'Futa Mazungumzo' : 'Clear Thread'}</span>
            </Button>
          ) : undefined
        }
      />

      {/* Live Observatory Grounding Context Bar */}
      <Surface className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs bg-[var(--sage-soft)]/50">
        <div className="flex items-center gap-2 text-[var(--ink)]">
          <BookOpen className="w-4 h-4 text-[var(--accent)] shrink-0" aria-hidden="true" />
          <span>
            <strong>{language === 'sw' ? 'Muktadha Halisi wa Data:' : 'Live Observatory Grounding:'}</strong>{' '}
            {selectedCounty === 'all' ? 'All 8 Kenyan Regions' : `${selectedCounty} County`} ·{' '}
            {openAlertsCount} open signals · {verifiedAccordsCount} accords · {activeOpsCount} Peace Service Operations
          </span>
        </div>
        <span className="font-mono text-[11px] text-[var(--ink-muted)]">
          Server-Side Gemini API · EN / SW
        </span>
      </Surface>

      {/* Quick Policy Brief Starters */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {QUICK_PROMPTS[language].map((starter) => (
          <button
            key={starter}
            type="button"
            disabled={loading}
            onClick={() => void sendQuestion(starter)}
            className="text-left p-3.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-muted)] transition-colors cursor-pointer disabled:opacity-60"
          >
            <div className="flex items-start gap-2.5">
              <Sparkles className="w-4 h-4 text-[var(--ochre)] shrink-0 mt-0.5" aria-hidden="true" />
              <span className="text-xs text-[var(--ink)] leading-relaxed">{starter}</span>
            </div>
          </button>
        ))}
      </div>

      {/* Error Alert */}
      {errorMsg && (
        <div
          role="alert"
          className="p-4 rounded-lg bg-[var(--ochre-soft)] border border-[var(--ochre)]/40 flex items-start gap-2.5 text-xs text-[var(--ink)]"
        >
          <AlertCircle className="w-4 h-4 text-[var(--ochre)] shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <p className="font-semibold text-[var(--ochre)]">
              {language === 'sw' ? 'Hitilafu ya Huduma ya Sera' : 'Policy Assistant Notice'}
            </p>
            <p className="mt-0.5">{errorMsg}</p>
          </div>
        </div>
      )}

      {/* Conversation Thread */}
      <Surface className="p-5 space-y-4 min-h-[240px]">
        {messages.length === 0 ? (
          <div className="py-8 text-center space-y-2 max-w-lg mx-auto">
            <p className="text-sm font-medium text-[var(--ink)]">
              {language === 'sw'
                ? 'Uliza swali la sera ya amani au chagua mwongozo hapo juu'
                : 'Ask a Kenyan peace policy question or select a brief starter above'}
            </p>
            <p className="text-xs text-[var(--ink-muted)] leading-relaxed">
              {language === 'sw'
                ? 'Msaidizi huyu hutumia data halisi ya PeaceNet Kenya kuandaa mapendekezo yenye usawa kwa viongozi wa kaunti, mashirika ya CSO, na watafiti.'
                : 'Responses are grounded in live county early-warning feeds, Peace Service Operations linkages, and conflict-sensitive Kenyan mediation practice.'}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {messages.map((msg) => (
              <article
                key={msg.id}
                className={`p-4 rounded-lg border ${
                  msg.role === 'user'
                    ? 'bg-[var(--canvas)] border-[var(--border)] ml-0 sm:ml-10'
                    : 'bg-[var(--sage-soft)]/45 border-[var(--accent)]/25 mr-0 sm:mr-6'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--ink-muted)] mb-2">
                  <span className="font-semibold text-[var(--ink)]">
                    {msg.role === 'user'
                      ? language === 'sw'
                        ? 'Mtafiti / Mshirika'
                        : 'PeaceNet Practitioner'
                      : language === 'sw'
                        ? 'Msaidizi wa Sera wa Gemini AI'
                        : 'Gemini AI Policy Assistant'}
                  </span>
                  <span className="font-mono tabular-nums">{formatEastAfricaTime(msg.createdAt)}</span>
                </div>
                {msg.role === 'assistant' ? (
                  <div className="prose prose-sm max-w-none text-[var(--ink)] prose-headings:text-[var(--ink)] prose-strong:text-[var(--ink)] prose-li:my-0.5 text-sm leading-relaxed">
                    <Markdown>{msg.content}</Markdown>
                  </div>
                ) : (
                  <p className="text-sm text-[var(--ink)] leading-relaxed">{msg.content}</p>
                )}
              </article>
            ))}

            {loading && (
              <div className="p-4 rounded-lg border border-[var(--border)] bg-[var(--canvas)] text-xs text-[var(--ink-muted)]">
                {language === 'sw'
                  ? 'Inaandaa uchambuzi wa sera kulingana na data ya PeaceNet Kenya...'
                  : 'Synthesizing conflict-sensitive policy guidance from PeaceNet Kenya observatory data...'}
              </div>
            )}
          </div>
        )}

        {/* Composer Form */}
        <form onSubmit={handleSubmit} className="pt-4 border-t border-[var(--border)] flex flex-col sm:flex-row gap-2.5">
          <label htmlFor="policy-assistant-input" className="sr-only">
            {language === 'sw' ? 'Andika swali la sera ya amani' : 'Enter a peace policy question'}
          </label>
          <input
            id="policy-assistant-input"
            type="text"
            maxLength={900}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder={
              language === 'sw'
                ? 'Uliza kuhusu mshikamano wa kaunti, mikataba ya maji, au muhtasari wa sera...'
                : 'Ask for a county policy brief, mediation option, or SDG 16 peace dividend synthesis...'
            }
            className="flex-1 px-3.5 py-2.5 text-sm rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)]"
          />
          <Button type="submit" variant="primary" disabled={loading || prompt.trim().length < 4}>
            <Send className="w-4 h-4" aria-hidden="true" />
            <span>
              {loading
                ? language === 'sw'
                  ? 'Inatuma...'
                  : 'Drafting...'
                : language === 'sw'
                  ? 'Uliza Msaidizi'
                  : 'Generate Brief'}
            </span>
          </Button>
        </form>
      </Surface>
    </div>
  );
}
