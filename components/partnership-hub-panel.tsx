'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Building2,
  CheckCircle2,
  ClipboardList,
  Download,
  FileText,
  FolderKanban,
  GitMerge,
  Handshake,
  Lightbulb,
  MapPin,
  MessageSquare,
  NotebookPen,
  Plus,
  Radio,
  Search,
  Send,
  Sparkles,
  Upload,
  UserCheck,
  Users,
} from 'lucide-react';
import { ALL_47_KENYA_COUNTIES, findKenyaCounty47 } from '@/lib/kenya-counties-47';
import { getPeaceNetSocket } from '@/lib/api-client';
import {
  buildWorkspaceFromMatch,
  CAPACITY_TAG_META,
  computeCoalitionMatches,
  filterCapacityExchange,
  filterPartnerDirectory,
  MATCHMAKER_PRESETS,
  PARTNER_SECTOR_META,
  RESOURCE_TYPE_META,
  sanitizeSharedDocumentUpload,
  SEED_CAPACITY_EXCHANGE,
  SEED_PARTNER_DIRECTORY,
  SEED_TEAMWORK_WORKSPACES,
  SPECIALIZED_THEMATIC_META,
  THEMATIC_FOCUS_META,
  type CapacityExchangeItem,
  type CapacityResourceType,
  type CapacityTagId,
  type CoalitionChallengeInput,
  type PartnerOrgProfile,
  type PartnerSectorType,
  type SpecializedThematicId,
  type TeamworkWorkspaceRoom,
  type ThematicFocusId,
  type WorkspaceTaskStatus,
} from '@/lib/partnership-hub';
import {
  buildPartnershipDirectoryPdfBytes,
  buildPartnershipPdfFilename,
  triggerBrowserDownload,
} from '@/lib/report-export';
import {
  CHAT_CHANNEL_TAG_META,
  DEESCALATION_QUICK_STEPS,
  mergeWorkspaceMessagesIdempotent,
  messageToWorkspaceTask,
  SEED_WORKSPACE_CHAT_MESSAGES,
  type WorkspaceChatChannelTag,
  type WorkspaceChatMessage,
} from '@/lib/workspace-chat';
import { formatEastAfricaTime, formatNumber } from '@/lib/utils';
import type { LanguageCode } from '@/lib/types';
import { Button, MetricCell, Surface } from './ui/primitives';

type HubSubTab = 'directory' | 'matchmaker' | 'workspaces' | 'exchange';

const STORAGE_KEY_DIR = 'peacenet_partnership_directory_v1';
const STORAGE_KEY_WS = 'peacenet_partnership_workspaces_v1';
const STORAGE_KEY_EX = 'peacenet_partnership_exchange_v1';
const STORAGE_KEY_CHAT_CACHE = 'peacenet_workspace_chat_cache_v1';

const ALL_THEMES = Object.keys(THEMATIC_FOCUS_META) as ThematicFocusId[];
const ALL_SPECIALIZED_THEMES = Object.keys(SPECIALIZED_THEMATIC_META) as SpecializedThematicId[];
const ALL_CAPACITIES = Object.keys(CAPACITY_TAG_META) as CapacityTagId[];
const ALL_SECTORS = Object.keys(PARTNER_SECTOR_META) as PartnerSectorType[];
const ALL_RESOURCE_TYPES = Object.keys(RESOURCE_TYPE_META) as CapacityResourceType[];
const ALL_CHAT_TAGS = Object.keys(CHAT_CHANNEL_TAG_META) as WorkspaceChatChannelTag[];

function loadStoredArray<T>(key: string, fallback: T[]): T[] {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? (parsed as T[]) : fallback;
  } catch {
    return fallback;
  }
}

export function PartnershipHubPanel({
  language,
  onNotify,
}: {
  language: LanguageCode;
  onNotify?: (message: string) => void;
}) {
  const [subTab, setSubTab] = useState<HubSubTab>('directory');

  // Persisted Hub state (SSR starts with deterministic seeds; client hydrates asynchronously)
  const [directory, setDirectory] = useState<PartnerOrgProfile[]>(SEED_PARTNER_DIRECTORY);
  const [workspaces, setWorkspaces] = useState<TeamworkWorkspaceRoom[]>(SEED_TEAMWORK_WORKSPACES);
  const [exchangeItems, setExchangeItems] = useState<CapacityExchangeItem[]>(SEED_CAPACITY_EXCHANGE);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (cancelled) return;
      setDirectory(loadStoredArray(STORAGE_KEY_DIR, SEED_PARTNER_DIRECTORY));
      setWorkspaces(loadStoredArray(STORAGE_KEY_WS, SEED_TEAMWORK_WORKSPACES));
      setExchangeItems(loadStoredArray(STORAGE_KEY_EX, SEED_CAPACITY_EXCHANGE));
      setHydrated(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!hydrated || typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(STORAGE_KEY_DIR, JSON.stringify(directory));
    } catch {
      // Ignore storage quota issues
    }
  }, [directory, hydrated]);

  useEffect(() => {
    if (!hydrated || typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(STORAGE_KEY_WS, JSON.stringify(workspaces));
    } catch {
      // Ignore storage quota issues
    }
  }, [workspaces, hydrated]);

  useEffect(() => {
    if (!hydrated || typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(STORAGE_KEY_EX, JSON.stringify(exchangeItems));
    } catch {
      // Ignore storage quota issues
    }
  }, [exchangeItems, hydrated]);

  // --- Tab 1: Living Network Directory filters & registration ---
  const [dirSearch, setDirSearch] = useState('');
  const [dirCounty, setDirCounty] = useState('all');
  const [dirSector, setDirSector] = useState<PartnerSectorType | 'all'>('all');
  const [dirTheme, setDirTheme] = useState<ThematicFocusId | 'all'>('all');
  const [dirSpecializedThemes, setDirSpecializedThemes] = useState<SpecializedThematicId[]>([]);
  const [dirThemeMatchMode, setDirThemeMatchMode] = useState<'any' | 'all'>('any');
  const [dirNeed, setDirNeed] = useState<CapacityTagId | 'all'>('all');
  const [showRegisterOrg, setShowRegisterOrg] = useState(false);

  const [newOrgName, setNewOrgName] = useState('');
  const [newOrgSector, setNewOrgSector] = useState<PartnerSectorType>('cbo');
  const [newOrgCounty, setNewOrgCounty] = useState('Nakuru');
  const [newOrgFocal, setNewOrgFocal] = useState('');
  const [newOrgSummary, setNewOrgSummary] = useState('');
  const [newOrgThemes, setNewOrgThemes] = useState<ThematicFocusId[]>(['conflict_transformation']);
  const [newOrgOffers, setNewOrgOffers] = useState<CapacityTagId[]>(['mediation_training']);
  const [newOrgNeeds, setNewOrgNeeds] = useState<CapacityTagId[]>(['grant_cofunding']);

  // --- Tab 2: 1+1=3 Coalition Matchmaker ---
  const [challenge, setChallenge] = useState<CoalitionChallengeInput>(MATCHMAKER_PRESETS[0].challenge);

  // --- Tab 3: Shared Teamwork Workspaces + Real-Time De-escalation Messaging ---
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string>(SEED_TEAMWORK_WORKSPACES[0].id);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskOrg, setNewTaskOrg] = useState('');
  const [newTaskDue, setNewTaskDue] = useState('Next 7 days');
  const [newMilestoneLabel, setNewMilestoneLabel] = useState('');
  const [newNoteRecorder, setNewNoteRecorder] = useState('');
  const [newNoteSummary, setNewNoteSummary] = useState('');
  const [newNoteDecision, setNewNoteDecision] = useState('');
  const [newRoleOrg, setNewRoleOrg] = useState('');
  const [newRoleFocal, setNewRoleFocal] = useState('');
  const [newRoleTitle, setNewRoleTitle] = useState('');
  const [docUploadNotes, setDocUploadNotes] = useState('');
  const [docUploadError, setDocUploadError] = useState<string | null>(null);

  const [chatMessages, setChatMessages] = useState<WorkspaceChatMessage[]>(
    SEED_WORKSPACE_CHAT_MESSAGES[SEED_TEAMWORK_WORKSPACES[0].id] ?? []
  );
  const [chatConnectionState, setChatConnectionState] = useState<
    'connecting' | 'live' | 'offline_fallback'
  >('connecting');
  const [chatRoleIdx, setChatRoleIdx] = useState(0);
  const [chatTag, setChatTag] = useState<WorkspaceChatChannelTag>('deescalation_step');
  const [chatBody, setChatBody] = useState('');
  const [chatSending, setChatSending] = useState(false);

  // --- Tab 4: Grassroots Capacity Exchange ---
  const [exSearch, setExSearch] = useState('');
  const [exType, setExType] = useState<CapacityResourceType | 'all'>('all');
  const [exTheme, setExTheme] = useState<ThematicFocusId | 'all'>('all');
  const [requestedIds, setRequestedIds] = useState<string[]>([]);
  const [showShareResource, setShowShareResource] = useState(false);
  const [newResTitle, setNewResTitle] = useState('');
  const [newResType, setNewResType] = useState<CapacityResourceType>('training_toolkit');
  const [newResProvider, setNewResProvider] = useState('');
  const [newResCounty, setNewResCounty] = useState('Nairobi');
  const [newResSummary, setNewResSummary] = useState('');
  const [newResSustainability, setNewResSustainability] = useState('');
  const [newResTheme, setNewResTheme] = useState<ThematicFocusId>('conflict_transformation');

  // Derived data
  const directoryCounties = useMemo(() => {
    const set = new Set(directory.map((o) => o.county));
    return Array.from(set).sort();
  }, [directory]);

  const filteredDirectory = useMemo(
    () =>
      filterPartnerDirectory(directory, {
        search: dirSearch,
        county: dirCounty,
        sector: dirSector,
        theme: dirTheme,
        specializedAreas: dirSpecializedThemes,
        themeMatchMode: dirThemeMatchMode,
        capacityNeed: dirNeed,
      }),
    [directory, dirSearch, dirCounty, dirSector, dirTheme, dirSpecializedThemes, dirThemeMatchMode, dirNeed]
  );

  const matchResult = useMemo(
    () => computeCoalitionMatches(challenge, directory),
    [challenge, directory]
  );

  const activeWorkspace = useMemo(
    () => workspaces.find((w) => w.id === activeWorkspaceId) ?? workspaces[0],
    [workspaces, activeWorkspaceId]
  );

  // Real-time Server-Sent Events (SSE) subscription for the active Shared Teamwork Workspace
  const activeRoomId = activeWorkspace?.id ?? '';
  useEffect(() => {
    if (!activeRoomId || typeof window === 'undefined') return;
    let cancelled = false;
    const seededFallback = SEED_WORKSPACE_CHAT_MESSAGES[activeRoomId] ?? [];

    void Promise.resolve().then(() => {
      if (cancelled) return;
      setChatConnectionState('connecting');
      try {
        const cachedRaw = window.localStorage.getItem(`${STORAGE_KEY_CHAT_CACHE}_${activeRoomId}`);
        const cached = cachedRaw ? (JSON.parse(cachedRaw) as WorkspaceChatMessage[]) : [];
        setChatMessages(mergeWorkspaceMessagesIdempotent(seededFallback, cached));
      } catch {
        setChatMessages(seededFallback);
      }
    });

    let bc: BroadcastChannel | null = null;
    if ('BroadcastChannel' in window) {
      bc = new BroadcastChannel(`peacenet_ws_chat_${activeRoomId}`);
      bc.onmessage = (evt: MessageEvent) => {
        if (evt.data && typeof evt.data === 'object' && 'id' in evt.data) {
          setChatMessages((prev) => mergeWorkspaceMessagesIdempotent(prev, [evt.data as WorkspaceChatMessage]));
        }
      };
    }

    let eventSource: EventSource | null = null;
    if ('EventSource' in window) {
      eventSource = new EventSource(`/api/workspaces/${encodeURIComponent(activeRoomId)}/messages?stream=1`);
      eventSource.addEventListener('snapshot', (event: MessageEvent) => {
        if (cancelled) return;
        try {
          const parsed = JSON.parse(event.data) as { messages?: WorkspaceChatMessage[] };
          if (Array.isArray(parsed.messages)) {
            setChatMessages((prev) => {
              const merged = mergeWorkspaceMessagesIdempotent(prev, parsed.messages ?? []);
              try {
                window.localStorage.setItem(`${STORAGE_KEY_CHAT_CACHE}_${activeRoomId}`, JSON.stringify(merged));
              } catch {
                // Ignore quota errors
              }
              return merged;
            });
          }
          setChatConnectionState('live');
        } catch {
          setChatConnectionState('offline_fallback');
        }
      });

      eventSource.addEventListener('message', (event: MessageEvent) => {
        if (cancelled) return;
        try {
          const incoming = JSON.parse(event.data) as WorkspaceChatMessage;
          setChatMessages((prev) => {
            const merged = mergeWorkspaceMessagesIdempotent(prev, [incoming]);
            try {
              window.localStorage.setItem(`${STORAGE_KEY_CHAT_CACHE}_${activeRoomId}`, JSON.stringify(merged));
            } catch {
              // Ignore quota errors
            }
            return merged;
          });
          setChatConnectionState('live');
        } catch {
          // Ignore malformed event
        }
      });

      eventSource.onerror = () => {
        if (!cancelled) {
          setChatConnectionState('offline_fallback');
        }
      };
    } else {
      void Promise.resolve().then(() => {
        if (!cancelled) setChatConnectionState('offline_fallback');
      });
    }

    const socket = getPeaceNetSocket();
    const handleSocketMessage = (incoming: WorkspaceChatMessage) => {
      if (cancelled || incoming.workspaceId !== activeRoomId) return;
      setChatMessages((prev) => {
        const merged = mergeWorkspaceMessagesIdempotent(prev, [incoming]);
        try {
          window.localStorage.setItem(`${STORAGE_KEY_CHAT_CACHE}_${activeRoomId}`, JSON.stringify(merged));
        } catch {
          // Ignore quota errors
        }
        return merged;
      });
      setChatConnectionState('live');
    };
    if (socket) {
      socket.emit('workspace:join', activeRoomId);
      socket.on('workspace:message', handleSocketMessage);
    }

    return () => {
      cancelled = true;
      if (socket) {
        socket.emit('workspace:leave', activeRoomId);
        socket.off('workspace:message', handleSocketMessage);
      }
      if (eventSource) eventSource.close();
      if (bc) bc.close();
    };
  }, [activeRoomId]);

  const filteredExchange = useMemo(
    () =>
      filterCapacityExchange(exchangeItems, {
        search: exSearch,
        resourceType: exType,
        theme: exTheme,
      }),
    [exchangeItems, exSearch, exType, exTheme]
  );

  const totalMembers = useMemo(
    () => directory.reduce((sum, o) => sum + o.memberCount, 0),
    [directory]
  );

  const coFundingCount = useMemo(
    () => exchangeItems.filter((i) => i.resourceType === 'co_funding').length,
    [exchangeItems]
  );

  // Handlers
  const toggleInList = <T,>(list: T[], value: T): T[] =>
    list.includes(value) ? (list.length > 1 ? list.filter((v) => v !== value) : list) : [...list, value];

  const toggleSpecializedFilter = (area: SpecializedThematicId) => {
    setDirSpecializedThemes((prev) =>
      prev.includes(area) ? prev.filter((item) => item !== area) : [...prev, area]
    );
  };

  const handleExportPartnershipPdf = () => {
    const scopeParts = [
      dirCounty === 'all' ? 'All Counties' : `${dirCounty} County`,
      dirSector === 'all' ? 'All Sectors' : PARTNER_SECTOR_META[dirSector].shortLabel,
      dirTheme === 'all' ? '' : THEMATIC_FOCUS_META[dirTheme].label,
    ].filter(Boolean);

    const pdfBytes = buildPartnershipDirectoryPdfBytes({
      filteredDirectory,
      totalDirectoryCount: directory.length,
      activeFilterSummary: scopeParts.join(' · ') || 'National Directory',
      selectedSpecializedAreas: dirSpecializedThemes,
      matchResult,
    });
    const filename = buildPartnershipPdfFilename(
      dirCounty !== 'all' ? dirCounty : matchResult.challenge.county
    );
    triggerBrowserDownload(pdfBytes, filename, 'application/pdf');
    onNotify?.(
      `Downloaded formatted PDF report (${filteredDirectory.length} directory partners + ${matchResult.synergyScore}% Partnership coalition match).`
    );
  };

  const handleSendChatMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeWorkspace || chatBody.trim().length < 3 || chatSending) return;
    const senderRole = activeWorkspace.roles[chatRoleIdx] ?? activeWorkspace.roles[0];
    const senderName = senderRole?.focalPerson ?? 'Coalition Coordinator';
    const senderOrg = senderRole?.orgName ?? 'PeaceNet Coalition';
    const senderSector = senderRole?.sector ?? 'cbo';
    const clientMessageId = `cmsg_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const cleanText = chatBody.trim();

    setChatSending(true);
    try {
      const res = await fetch(
        `/api/workspaces/${encodeURIComponent(activeWorkspace.id)}/messages`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            senderName,
            senderOrg,
            senderSector,
            channelTag: chatTag,
            body: cleanText,
            clientMessageId,
          }),
        }
      );

      if (res.ok) {
        const data = (await res.json()) as { message: WorkspaceChatMessage };
        setChatMessages((prev) => {
          const merged = mergeWorkspaceMessagesIdempotent(prev, [data.message]);
          try {
            window.localStorage.setItem(
              `${STORAGE_KEY_CHAT_CACHE}_${activeWorkspace.id}`,
              JSON.stringify(merged)
            );
          } catch {
            // Ignore quota issues
          }
          return merged;
        });
        if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
          const bc = new BroadcastChannel(`peacenet_ws_chat_${activeWorkspace.id}`);
          bc.postMessage(data.message);
          bc.close();
        }
        setChatBody('');
        onNotify?.(`Live de-escalation step posted by ${senderName}.`);
      } else {
        throw new Error(`HTTP ${res.status}`);
      }
    } catch {
      const localMsg: WorkspaceChatMessage = {
        id: `local_${clientMessageId}`,
        clientMessageId,
        workspaceId: activeWorkspace.id,
        senderName,
        senderOrg,
        senderSector,
        channelTag: chatTag,
        body: cleanText,
        createdAt: new Date().toISOString(),
      };
      setChatMessages((prev) => {
        const merged = mergeWorkspaceMessagesIdempotent(prev, [localMsg]);
        try {
          window.localStorage.setItem(
            `${STORAGE_KEY_CHAT_CACHE}_${activeWorkspace.id}`,
            JSON.stringify(merged)
          );
        } catch {
          // Ignore quota issues
        }
        return merged;
      });
      setChatBody('');
      onNotify?.('Offline fallback: Coordination step cached locally in workspace room.');
    } finally {
      setChatSending(false);
    }
  };

  const handlePromoteMessageToTask = (msg: WorkspaceChatMessage) => {
    if (!activeWorkspace) return;
    const task = messageToWorkspaceTask(msg);
    updateActiveWorkspace((room) => {
      if (room.tasks.some((t) => t.id === task.id)) return room;
      return {
        ...room,
        tasks: [task, ...room.tasks],
      };
    });
    setChatMessages((prev) =>
      prev.map((m) => (m.id === msg.id ? { ...m, promotedToTaskId: task.id } : m))
    );
    onNotify?.(`Promoted coordination step to Shared Task Board (${msg.senderOrg}).`);
  };

  const handleRegisterOrg = (e: React.FormEvent) => {
    e.preventDefault();
    if (newOrgName.trim().length < 3 || newOrgSummary.trim().length < 10) {
      onNotify?.('Please enter an organization name and brief peacebuilding summary.');
      return;
    }
    const countyInfo = findKenyaCounty47(newOrgCounty) ?? ALL_47_KENYA_COUNTIES[0];
    const profile: PartnerOrgProfile = {
      id: `hub_org_${Date.now().toString(36)}`,
      name: newOrgName.trim(),
      sector: newOrgSector,
      county: countyInfo.county,
      region: countyInfo.region,
      lat: countyInfo.lat,
      lng: countyInfo.lng,
      foundedYear: 2024,
      memberCount: 120,
      focalPerson: newOrgFocal.trim() || 'Community Focal Lead',
      summary: newOrgSummary.trim(),
      thematicFocuses: newOrgThemes,
      capacityOffers: newOrgOffers,
      capacityNeeds: newOrgNeeds,
      verified: true,
    };
    setDirectory((prev) => [profile, ...prev]);
    setNewOrgName('');
    setNewOrgFocal('');
    setNewOrgSummary('');
    setShowRegisterOrg(false);
    onNotify?.(`Added ${profile.name} (${profile.county}) to the Living Network Directory.`);
  };

  const handleMatchFromDirectory = (org: PartnerOrgProfile) => {
    setChallenge({
      title: `Cross-Sector Peace Initiative in ${org.county} County`,
      summary: `${org.name} is seeking complementary PeaceNet Kenya partners to strengthen ${org.thematicFocuses
        .map((t) => THEMATIC_FOCUS_META[t].label)
        .join(' & ')} and address ${org.capacityNeeds
        .map((n) => CAPACITY_TAG_META[n])
        .join(', ')}.`,
      postingOrgName: org.name,
      postingSector: org.sector,
      county: org.county,
      thematicFocuses: org.thematicFocuses,
      capacityNeeds: org.capacityNeeds.length > 0 ? org.capacityNeeds : ['grant_cofunding', 'policy_research'],
    });
    setSubTab('matchmaker');
    onNotify?.(`Loaded ${org.name} into the Partnership Coalition Matchmaker.`);
  };

  const handleLaunchWorkspace = () => {
    const newRoom = buildWorkspaceFromMatch(matchResult);
    setWorkspaces((prev) => [newRoom, ...prev]);
    setActiveWorkspaceId(newRoom.id);
    setSubTab('workspaces');
    onNotify?.(
      `Launched Shared Teamwork Workspace "${newRoom.title}" with ${newRoom.roles.length} transparent partner roles.`
    );
  };

  const updateActiveWorkspace = (updater: (room: TeamworkWorkspaceRoom) => TeamworkWorkspaceRoom) => {
    if (!activeWorkspace) return;
    setWorkspaces((prev) => prev.map((w) => (w.id === activeWorkspace.id ? updater(w) : w)));
  };

  const handleAdvanceTask = (taskId: string, nextStatus: WorkspaceTaskStatus) => {
    updateActiveWorkspace((room) => ({
      ...room,
      tasks: room.tasks.map((t) => (t.id === taskId ? { ...t, status: nextStatus } : t)),
    }));
  };

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeWorkspace || newTaskTitle.trim().length < 4) return;
    const assigned = newTaskOrg.trim() || activeWorkspace.roles[0]?.orgName || 'Coalition Team';
    updateActiveWorkspace((room) => ({
      ...room,
      tasks: [
        ...room.tasks,
        {
          id: `task_${Date.now().toString(36)}`,
          title: newTaskTitle.trim(),
          assignedOrg: assigned,
          dueLabel: newTaskDue.trim() || 'Next 7 days',
          status: 'todo',
        },
      ],
    }));
    setNewTaskTitle('');
    onNotify?.('Added task to the Shared Teamwork Board.');
  };

  const handleToggleMilestone = (milestoneId: string) => {
    updateActiveWorkspace((room) => ({
      ...room,
      milestones: room.milestones.map((m) => (m.id === milestoneId ? { ...m, done: !m.done } : m)),
    }));
  };

  const handleAddMilestone = (e: React.FormEvent) => {
    e.preventDefault();
    if (newMilestoneLabel.trim().length < 4) return;
    updateActiveWorkspace((room) => ({
      ...room,
      milestones: [
        ...room.milestones,
        {
          id: `ms_${Date.now().toString(36)}`,
          label: newMilestoneLabel.trim(),
          targetDate: 'Q1 2027',
          done: false,
        },
      ],
    }));
    setNewMilestoneLabel('');
  };

  const handleAddMeetingNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeWorkspace || newNoteSummary.trim().length < 8) return;
    updateActiveWorkspace((room) => ({
      ...room,
      meetingNotes: [
        {
          id: `note_${Date.now().toString(36)}`,
          dateLabel: `${new Date().toLocaleDateString('en-KE', { day: '2-digit', month: 'short', year: 'numeric' })} · Coalition Sync`,
          recorder: newNoteRecorder.trim() || activeWorkspace.roles[0]?.focalPerson || 'Workspace Coordinator',
          orgName: activeWorkspace.roles[0]?.orgName || 'PeaceNet Coalition',
          summary: newNoteSummary.trim(),
          decisions: newNoteDecision.trim()
            ? newNoteDecision
                .split('\n')
                .map((d) => d.trim())
                .filter(Boolean)
            : ['Shared update logged for all coalition partners.'],
        },
        ...room.meetingNotes,
      ],
    }));
    setNewNoteSummary('');
    setNewNoteDecision('');
    onNotify?.('Saved coalition meeting note to Shared Workspace.');
  };

  const handleAssignRole = (e: React.FormEvent) => {
    e.preventDefault();
    if (newRoleOrg.trim().length < 3 || newRoleTitle.trim().length < 3) return;
    updateActiveWorkspace((room) => ({
      ...room,
      roles: [
        ...room.roles,
        {
          id: `role_${Date.now().toString(36)}`,
          orgId: `custom_${Date.now().toString(36)}`,
          orgName: newRoleOrg.trim(),
          sector: 'cbo',
          focalPerson: newRoleFocal.trim() || 'Partner Focal Lead',
          roleTitle: newRoleTitle.trim(),
          responsibilities: 'Co-lead assigned workstream transparently within the coalition charter.',
        },
      ],
    }));
    setNewRoleOrg('');
    setNewRoleFocal('');
    setNewRoleTitle('');
    onNotify?.('Updated transparent role assignments.');
  };

  const handleDocumentUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const validation = sanitizeSharedDocumentUpload({
      filename: file.name,
      sizeBytes: file.size,
    });
    if (!validation.ok) {
      setDocUploadError(validation.error);
      e.target.value = '';
      return;
    }
    setDocUploadError(null);

    let previewText: string | undefined;
    if (['TXT', 'MD', 'CSV'].includes(validation.extension)) {
      try {
        const text = await file.text();
        previewText = text.slice(0, 1200);
      } catch {
        previewText = undefined;
      }
    }

    updateActiveWorkspace((room) => ({
      ...room,
      documents: [
        {
          id: `doc_${Date.now().toString(36)}`,
          title: validation.safeFilename.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' '),
          filename: validation.safeFilename,
          fileType: `${validation.extension} Document`,
          sizeLabel: validation.sizeLabel,
          uploadedBy: activeWorkspace?.roles[0]?.orgName ?? 'Coalition Member',
          uploadedAtLabel: 'Just now',
          notes: docUploadNotes.trim() || 'Uploaded to shared coalition project room.',
          contentPreview:
            previewText ??
            `PeaceNet Kenya Shared Workspace Document\nFilename: ${validation.safeFilename}\nSize: ${validation.sizeLabel}\nUploaded by: ${
              activeWorkspace?.roles[0]?.orgName ?? 'Coalition Member'
            }\n`,
        },
        ...room.documents,
      ],
    }));
    setDocUploadNotes('');
    e.target.value = '';
    onNotify?.(`Shared document "${validation.safeFilename}" added to workspace.`);
  };

  const handleDownloadResource = (item: CapacityExchangeItem) => {
    const content = [
      `PEACENET KENYA — GRASSROOTS CAPACITY EXCHANGE`,
      `Resource: ${item.title}`,
      `Type: ${RESOURCE_TYPE_META[item.resourceType].label}`,
      `Shared By: ${item.providerOrg} (${item.county} County)`,
      item.fundingCeilingKes ? `Co-Funding Ceiling: ${item.fundingCeilingKes}` : '',
      item.deadlineLabel ? `Window: ${item.deadlineLabel}` : '',
      ``,
      `SUMMARY`,
      item.summary,
      ``,
      `LONG-TERM SUSTAINABILITY APPROACH`,
      item.sustainabilityNote,
      ``,
      `IMPLEMENTATION CHECKLIST`,
      ...item.actionChecklist.map((step, i) => `${i + 1}. ${step}`),
    ]
      .filter(Boolean)
      .join('\n');

    const slug = item.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 48);
    triggerBrowserDownload(content, `peacenet-${slug}.txt`, 'text/plain;charset=utf-8');
    onNotify?.(`Downloaded "${item.title}" toolkit summary.`);
  };

  const handleTogglePeerRequest = (itemId: string, title: string) => {
    const alreadyRequested = requestedIds.includes(itemId);
    setRequestedIds((prev) =>
      alreadyRequested ? prev.filter((id) => id !== itemId) : [...prev, itemId]
    );
    setExchangeItems((prev) =>
      prev.map((item) =>
        item.id === itemId
          ? { ...item, peerRequestsCount: item.peerRequestsCount + (alreadyRequested ? -1 : 1) }
          : item
      )
    );
    if (!alreadyRequested) {
      onNotify?.(`Peer exchange & mentorship request logged for "${title}".`);
    }
  };

  const handlePublishResource = (e: React.FormEvent) => {
    e.preventDefault();
    if (newResTitle.trim().length < 5 || newResSummary.trim().length < 10) {
      onNotify?.('Please enter a resource title and practical description.');
      return;
    }
    const created: CapacityExchangeItem = {
      id: `cap_res_${Date.now().toString(36)}`,
      title: newResTitle.trim(),
      resourceType: newResType,
      providerOrg: newResProvider.trim() || 'PeaceNet Member Organization',
      providerSector: 'local_ngo',
      county: newResCounty,
      thematicFocuses: [newResTheme],
      capacityTags: ['mediation_training'],
      formatLabel: RESOURCE_TYPE_META[newResType].label,
      sustainabilityNote:
        newResSustainability.trim() ||
        'Shared peer-to-peer to build lasting grassroots institutional capability.',
      summary: newResSummary.trim(),
      actionChecklist: [
        'Adapt template to local ward language (English / Kiswahili / local dialect)',
        'Co-facilitate with grassroots CBO & inter-faith peers',
      ],
      peerRequestsCount: 1,
    };
    setExchangeItems((prev) => [created, ...prev]);
    setNewResTitle('');
    setNewResSummary('');
    setNewResSustainability('');
    setShowShareResource(false);
    onNotify?.(`Published "${created.title}" to the Grassroots Capacity Exchange.`);
  };

  const completedMilestones = activeWorkspace
    ? activeWorkspace.milestones.filter((m) => m.done).length
    : 0;
  const milestonePct =
    activeWorkspace && activeWorkspace.milestones.length > 0
      ? Math.round((completedMilestones / activeWorkspace.milestones.length) * 100)
      : 0;

  return (
    <div className="space-y-6">
      {/* Header & Sub-Tab Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4 pb-4 border-b border-[var(--border)]">
        <div className="space-y-1.5">
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--ink)]">
            {language === 'sw'
              ? 'Kituo cha Ushirikiano na Mtandao wa PeaceNet Kenya'
              : 'PeaceNet Kenya Networking & Partnership Hub'}
          </h1>
          <p className="text-sm text-[var(--ink-muted)] max-w-3xl leading-relaxed">
            {language === 'sw'
              ? 'Kuimarisha CSOs, NGOs za ndani, CBOs, na makundi ya dini mbalimbali kupitia ushirikiano wa Partnership na kubadilishana uwezo endelevu.'
              : 'Strengthening Kenyan CSOs, local NGOs, CBOs, and inter-faith peace groups through teamwork, transparent shared workspaces, and peer-to-peer institutional sustainability.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: 'directory', label: `Living Directory (${directory.length})`, icon: Building2 },
              { id: 'matchmaker', label: 'Partnership Matchmaker', icon: GitMerge },
              { id: 'workspaces', label: `Workspaces (${workspaces.length})`, icon: FolderKanban },
              { id: 'exchange', label: `Capacity Exchange (${exchangeItems.length})`, icon: BookOpen },
            ] as Array<{ id: HubSubTab; label: string; icon: React.ComponentType<{ className?: string }> }>
          ).map((tab) => {
            const Icon = tab.icon;
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                aria-pressed={active}
                onClick={() => setSubTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border transition-colors cursor-pointer min-h-[38px] ${
                  active
                    ? 'bg-[var(--accent)] text-[var(--accent-ink)] border-[var(--accent)]'
                    : 'bg-[var(--surface)] text-[var(--ink)] border-[var(--border)] hover:bg-[var(--surface-muted)]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Explicit 1+1=3 Collision Architecture Banner */}
      <Surface className="p-4 sm:p-5 bg-[var(--surface)] border-l-4 border-l-[var(--accent)]">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-2">
          <div>
            <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--accent)] font-semibold">
              Partnership Architecture · Civil Society Teamwork Engine
            </div>
            <p className="mt-1 text-sm font-medium text-[var(--ink)]">
              [Grassroots Organization Profiles] + [Collaborative Action Workspaces] ={' '}
              <span className="text-[var(--accent)] font-semibold">
                [Self-Organizing Cross-Sector Peace Coalitions]
              </span>
            </p>
          </div>
          <div className="text-xs font-mono text-[var(--ink-muted)] shrink-0">
            CSOs · Local NGOs · CBOs · Inter-Faith Councils
          </div>
        </div>
      </Surface>

      {/* Partnership Hub KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCell
          label="Living Network Members"
          value={String(directory.length)}
          subtext={`${formatNumber(totalMembers)} grassroots practitioners`}
          emphasis="forest"
        />
        <MetricCell
          label="Cross-Sector Workspaces"
          value={String(workspaces.length)}
          subtext="Shared task boards & role charters"
          emphasis="forest"
        />
        <MetricCell
          label="Capacity Exchange Toolkits"
          value={String(exchangeItems.length)}
          subtext={`${coFundingCount} open consortium co-funding calls`}
        />
        <MetricCell
          label="Counties Connected"
          value={`${directoryCounties.length} / 47`}
          subtext="All 47 Kenyan counties matchable"
          emphasis="ochre"
        />
      </div>

      {/* ============================================================
          TAB 1: LIVING NETWORK DIRECTORY
         ============================================================ */}
      {subTab === 'directory' && (
        <div className="space-y-5">
          <Surface className="p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h2 className="text-xl font-semibold text-[var(--ink)]">
                  Living Network Directory — CSOs, Local NGOs, CBOs &amp; Inter-Faith Groups
                </h2>
                <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                  Search and multi-select filter member organizations by county, specialized thematic areas, and capacity needs.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  data-testid="export-partnership-pdf-btn"
                  onClick={handleExportPartnershipPdf}
                >
                  <Download className="w-4 h-4" aria-hidden="true" />
                  <span>Export PDF Summary</span>
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => setShowRegisterOrg((v) => !v)}
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>{showRegisterOrg ? 'Close Form' : 'Register Organization'}</span>
                </Button>
              </div>
            </div>

            {showRegisterOrg && (
              <form
                onSubmit={handleRegisterOrg}
                className="p-4 rounded-md border border-[var(--border)] bg-[var(--canvas)] space-y-4"
              >
                <h3 className="text-sm font-semibold text-[var(--ink)]">
                  Add Grassroots Organization Profile to Living Directory
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label htmlFor="org-name" className="block text-xs font-medium text-[var(--ink)] mb-1">
                      Organization Name
                    </label>
                    <input
                      id="org-name"
                      type="text"
                      required
                      value={newOrgName}
                      onChange={(e) => setNewOrgName(e.target.value)}
                      placeholder="e.g., Kajiado Women & Youth Peace CBO"
                      className="w-full px-3 py-2 text-sm rounded-md bg-[var(--surface)] border border-[var(--border)] text-[var(--ink)]"
                    />
                  </div>
                  <div>
                    <label htmlFor="org-sector" className="block text-xs font-medium text-[var(--ink)] mb-1">
                      Organization Sector
                    </label>
                    <select
                      id="org-sector"
                      value={newOrgSector}
                      onChange={(e) => setNewOrgSector(e.target.value as PartnerSectorType)}
                      className="w-full px-3 py-2 text-sm rounded-md bg-[var(--surface)] border border-[var(--border)] text-[var(--ink)]"
                    >
                      {ALL_SECTORS.map((s) => (
                        <option key={s} value={s}>
                          {PARTNER_SECTOR_META[s].label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="org-county" className="block text-xs font-medium text-[var(--ink)] mb-1">
                      County (All 47)
                    </label>
                    <select
                      id="org-county"
                      value={newOrgCounty}
                      onChange={(e) => setNewOrgCounty(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-md bg-[var(--surface)] border border-[var(--border)] text-[var(--ink)]"
                    >
                      {ALL_47_KENYA_COUNTIES.map((c) => (
                        <option key={c.code} value={c.county}>
                          {c.code} · {c.county} ({c.region})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="org-focal" className="block text-xs font-medium text-[var(--ink)] mb-1">
                      Focal Person(s)
                    </label>
                    <input
                      id="org-focal"
                      type="text"
                      value={newOrgFocal}
                      onChange={(e) => setNewOrgFocal(e.target.value)}
                      placeholder="e.g., Mary Naserian & Elder Peter ole Ntimama"
                      className="w-full px-3 py-2 text-sm rounded-md bg-[var(--surface)] border border-[var(--border)] text-[var(--ink)]"
                    />
                  </div>
                  <div>
                    <label htmlFor="org-summary" className="block text-xs font-medium text-[var(--ink)] mb-1">
                      Mission &amp; Groundwork Summary
                    </label>
                    <input
                      id="org-summary"
                      type="text"
                      required
                      value={newOrgSummary}
                      onChange={(e) => setNewOrgSummary(e.target.value)}
                      placeholder="Describe ward-level peacebuilding activities..."
                      className="w-full px-3 py-2 text-sm rounded-md bg-[var(--surface)] border border-[var(--border)] text-[var(--ink)]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                  <div>
                    <div className="font-medium text-[var(--ink)] mb-1.5">Thematic Focus</div>
                    <div className="flex flex-wrap gap-1.5">
                      {ALL_THEMES.map((theme) => (
                        <button
                          key={theme}
                          type="button"
                          onClick={() => setNewOrgThemes((prev) => toggleInList(prev, theme))}
                          className={`px-2 py-1 rounded border cursor-pointer ${
                            newOrgThemes.includes(theme)
                              ? 'bg-[var(--accent)] text-[var(--accent-ink)] border-[var(--accent)]'
                              : 'bg-[var(--surface)] text-[var(--ink-muted)] border-[var(--border)]'
                          }`}
                        >
                          {THEMATIC_FOCUS_META[theme].label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <div className="font-medium text-[var(--ink)] mb-1.5">Strengths Offered</div>
                    <div className="flex flex-wrap gap-1.5">
                      {ALL_CAPACITIES.slice(0, 6).map((cap) => (
                        <button
                          key={cap}
                          type="button"
                          onClick={() => setNewOrgOffers((prev) => toggleInList(prev, cap))}
                          className={`px-2 py-1 rounded border cursor-pointer ${
                            newOrgOffers.includes(cap)
                              ? 'bg-[var(--sage-soft)] text-[var(--accent)] border-[var(--accent)]'
                              : 'bg-[var(--surface)] text-[var(--ink-muted)] border-[var(--border)]'
                          }`}
                        >
                          {CAPACITY_TAG_META[cap]}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <div className="font-medium text-[var(--ink)] mb-1.5">Capacity Needs</div>
                    <div className="flex flex-wrap gap-1.5">
                      {ALL_CAPACITIES.slice(0, 6).map((cap) => (
                        <button
                          key={cap}
                          type="button"
                          onClick={() => setNewOrgNeeds((prev) => toggleInList(prev, cap))}
                          className={`px-2 py-1 rounded border cursor-pointer ${
                            newOrgNeeds.includes(cap)
                              ? 'bg-[var(--ochre-soft)] text-[var(--ochre)] border-[var(--ochre)]'
                              : 'bg-[var(--surface)] text-[var(--ink-muted)] border-[var(--border)]'
                          }`}
                        >
                          {CAPACITY_TAG_META[cap]}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="flex justify-end gap-2">
                  <Button variant="ghost" size="sm" onClick={() => setShowRegisterOrg(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" variant="primary" size="sm">
                    Save Member Profile
                  </Button>
                </div>
              </form>
            )}

            {/* Filter Row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <div className="relative">
                <Search
                  className="w-4 h-4 text-[var(--ink-muted)] absolute left-3 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  aria-label="Search member organizations"
                  value={dirSearch}
                  onChange={(e) => setDirSearch(e.target.value)}
                  placeholder="Search CSOs, CBOs, counties..."
                  className="w-full pl-9 pr-3 py-2 text-sm rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)]"
                />
              </div>

              <select
                aria-label="Filter directory by county"
                value={dirCounty}
                onChange={(e) => setDirCounty(e.target.value)}
                className="px-3 py-2 text-sm rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)]"
              >
                <option value="all">All Counties ({directoryCounties.length})</option>
                {directoryCounties.map((c) => (
                  <option key={c} value={c}>
                    {c} County
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter directory by thematic focus"
                value={dirTheme}
                onChange={(e) => setDirTheme(e.target.value as ThematicFocusId | 'all')}
                className="px-3 py-2 text-sm rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)]"
              >
                <option value="all">All Thematic Focuses</option>
                {ALL_THEMES.map((theme) => (
                  <option key={theme} value={theme}>
                    {THEMATIC_FOCUS_META[theme].label}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter directory by capacity needs"
                value={dirNeed}
                onChange={(e) => setDirNeed(e.target.value as CapacityTagId | 'all')}
                className="px-3 py-2 text-sm rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)]"
              >
                <option value="all">All Capacity Needs</option>
                {ALL_CAPACITIES.map((cap) => (
                  <option key={cap} value={cap}>
                    Needs: {CAPACITY_TAG_META[cap]}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter directory by sector"
                value={dirSector}
                onChange={(e) => setDirSector(e.target.value as PartnerSectorType | 'all')}
                className="px-3 py-2 text-sm rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)]"
              >
                <option value="all">All Sectors</option>
                {ALL_SECTORS.map((s) => (
                  <option key={s} value={s}>
                    {PARTNER_SECTOR_META[s].shortLabel}
                  </option>
                ))}
              </select>
            </div>

            {/* Multi-Select Specialized Thematic Filter Strip */}
            <div className="pt-3 border-t border-[var(--border)] space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-[var(--ink)]">
                  <span>Multi-Select Specialized Thematic Areas</span>
                  {dirSpecializedThemes.length > 0 && (
                    <span className="font-mono text-[var(--accent)]">
                      ({dirSpecializedThemes.length} selected)
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <span className="text-[var(--ink-muted)]">Match:</span>
                  <button
                    type="button"
                    aria-pressed={dirThemeMatchMode === 'any'}
                    onClick={() => setDirThemeMatchMode('any')}
                    className={`px-2 py-1 rounded border cursor-pointer ${
                      dirThemeMatchMode === 'any'
                        ? 'bg-[var(--accent)] text-[var(--accent-ink)] border-[var(--accent)]'
                        : 'bg-[var(--canvas)] text-[var(--ink-muted)] border-[var(--border)]'
                    }`}
                  >
                    Any Selected
                  </button>
                  <button
                    type="button"
                    aria-pressed={dirThemeMatchMode === 'all'}
                    onClick={() => setDirThemeMatchMode('all')}
                    className={`px-2 py-1 rounded border cursor-pointer ${
                      dirThemeMatchMode === 'all'
                        ? 'bg-[var(--accent)] text-[var(--accent-ink)] border-[var(--accent)]'
                        : 'bg-[var(--canvas)] text-[var(--ink-muted)] border-[var(--border)]'
                    }`}
                  >
                    All Selected
                  </button>
                  {dirSpecializedThemes.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setDirSpecializedThemes([])}
                      className="text-[var(--ochre)] underline underline-offset-2 cursor-pointer ml-1"
                    >
                      Clear themes
                    </button>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Specialized thematic area multi-select">
                {ALL_SPECIALIZED_THEMES.map((spec) => {
                  const selected = dirSpecializedThemes.includes(spec);
                  const meta = SPECIALIZED_THEMATIC_META[spec];
                  return (
                    <button
                      key={spec}
                      type="button"
                      data-testid={`spec-filter-${spec}`}
                      aria-pressed={selected}
                      onClick={() => toggleSpecializedFilter(spec)}
                      className={`px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                        selected
                          ? 'bg-[var(--accent)] text-[var(--accent-ink)] border-[var(--accent)]'
                          : 'bg-[var(--canvas)] text-[var(--ink)] border-[var(--border)] hover:bg-[var(--surface-muted)]'
                      }`}
                    >
                      {language === 'sw' ? meta.labelSw : meta.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </Surface>

          {/* Directory Results */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {filteredDirectory.map((org) => (
              <Surface key={org.id} as="article" className="p-5 flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--ink-muted)]">
                        <span className="font-semibold text-[var(--accent)]">
                          {PARTNER_SECTOR_META[org.sector].shortLabel}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3 h-3" aria-hidden="true" />
                          {org.county} ({org.region})
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>Est. {org.foundedYear}</span>
                      </div>
                      <h3 className="text-lg font-semibold text-[var(--ink)]">{org.name}</h3>
                    </div>
                    <span className="text-xs font-mono text-[var(--ink-muted)] shrink-0">
                      {formatNumber(org.memberCount)} members
                    </span>
                  </div>

                  <p className="text-sm text-[var(--ink-muted)] leading-relaxed">{org.summary}</p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[var(--border)] text-xs">
                    <div>
                      <div className="font-semibold text-[var(--accent)] mb-1">
                        Thematic Focus &amp; Specialized Strengths
                      </div>
                      <p className="text-[var(--ink)]">
                        {org.thematicFocuses.map((t) => THEMATIC_FOCUS_META[t].label).join(' · ')}
                      </p>
                      {org.specializedAreas && org.specializedAreas.length > 0 && (
                        <p className="mt-1 text-[var(--accent)] font-medium">
                          {org.specializedAreas.map((s) => SPECIALIZED_THEMATIC_META[s]?.label ?? s).join(' · ')}
                        </p>
                      )}
                      <p className="mt-1 text-[var(--ink-muted)]">
                        Offers: {org.capacityOffers.map((c) => CAPACITY_TAG_META[c]).join(', ')}
                      </p>
                    </div>
                    <div>
                      <div className="font-semibold text-[var(--ochre)] mb-1">
                        Capacity Needs (Seeking Peers)
                      </div>
                      <p className="text-[var(--ink)]">
                        {org.capacityNeeds.map((c) => CAPACITY_TAG_META[c]).join(' · ')}
                      </p>
                      <p className="mt-1 text-[var(--ink-muted)]">Focal: {org.focalPerson}</p>
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-[var(--border)] flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs text-[var(--accent)] inline-flex items-center gap-1 font-medium">
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    Verified PeaceNet Member
                  </span>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => handleMatchFromDirectory(org)}
                  >
                    <GitMerge className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Match in Partnership Coalition</span>
                  </Button>
                </div>
              </Surface>
            ))}

            {filteredDirectory.length === 0 && (
              <Surface className="p-8 text-center lg:col-span-2 space-y-2">
                <p className="text-sm font-medium text-[var(--ink)]">
                  No organizations match those exact filters.
                </p>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setDirSearch('');
                    setDirCounty('all');
                    setDirSector('all');
                    setDirTheme('all');
                    setDirSpecializedThemes([]);
                    setDirNeed('all');
                  }}
                >
                  Reset Directory Filters
                </Button>
              </Surface>
            )}
          </div>
        </div>
      )}

      {/* ============================================================
          TAB 2: "1+1=3 COALITION MATCHMAKER"
         ============================================================ */}
      {subTab === 'matchmaker' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Challenge / Initiative Form */}
          <Surface className="lg:col-span-5 p-5 space-y-4">
            <div>
              <h2 className="text-xl font-semibold text-[var(--ink)]">
                Post a Challenge or Peace Initiative
              </h2>
              <p className="text-xs text-[var(--ink-muted)] mt-1">
                Our Partnership Coalition Matchmaker pairs your organization with complementary sectors—uniting grassroots CBOs, inter-faith councils, and national policy partners.
              </p>
            </div>

            <div className="space-y-1.5">
              <div className="text-xs font-medium text-[var(--ink-muted)]">
                Load Kenyan Coalition Scenario Preset:
              </div>
              <div className="flex flex-wrap gap-1.5">
                {MATCHMAKER_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setChallenge(preset.challenge)}
                    className="px-2.5 py-1.5 text-xs rounded-md border border-[var(--border)] bg-[var(--canvas)] text-[var(--ink)] hover:bg-[var(--surface-muted)] cursor-pointer text-left"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3 pt-2 border-t border-[var(--border)]">
              <div>
                <label htmlFor="mm-org" className="block text-xs font-medium text-[var(--ink)] mb-1">
                  Posting Organization
                </label>
                <input
                  id="mm-org"
                  type="text"
                  value={challenge.postingOrgName}
                  onChange={(e) => setChallenge((c) => ({ ...c, postingOrgName: e.target.value }))}
                  className="w-full px-3 py-2 text-sm rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="mm-sector" className="block text-xs font-medium text-[var(--ink)] mb-1">
                    Your Sector
                  </label>
                  <select
                    id="mm-sector"
                    value={challenge.postingSector}
                    onChange={(e) =>
                      setChallenge((c) => ({ ...c, postingSector: e.target.value as PartnerSectorType }))
                    }
                    className="w-full px-3 py-2 text-sm rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)]"
                  >
                    {ALL_SECTORS.map((s) => (
                      <option key={s} value={s}>
                        {PARTNER_SECTOR_META[s].shortLabel}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="mm-county" className="block text-xs font-medium text-[var(--ink)] mb-1">
                    Target County (All 47)
                  </label>
                  <select
                    id="mm-county"
                    value={challenge.county}
                    onChange={(e) => setChallenge((c) => ({ ...c, county: e.target.value }))}
                    className="w-full px-3 py-2 text-sm rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)]"
                  >
                    {ALL_47_KENYA_COUNTIES.map((c) => (
                      <option key={c.code} value={c.county}>
                        {c.code} · {c.county} ({c.region})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="mm-title" className="block text-xs font-medium text-[var(--ink)] mb-1">
                  Challenge or Initiative Title
                </label>
                <input
                  id="mm-title"
                  type="text"
                  value={challenge.title}
                  onChange={(e) => setChallenge((c) => ({ ...c, title: e.target.value }))}
                  className="w-full px-3 py-2 text-sm rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)]"
                />
              </div>

              <div>
                <label htmlFor="mm-summary" className="block text-xs font-medium text-[var(--ink)] mb-1">
                  Context &amp; Desired Outcome
                </label>
                <textarea
                  id="mm-summary"
                  rows={3}
                  value={challenge.summary}
                  onChange={(e) => setChallenge((c) => ({ ...c, summary: e.target.value }))}
                  className="w-full px-3 py-2 text-sm rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)]"
                />
              </div>

              <div>
                <div className="text-xs font-medium text-[var(--ink)] mb-1.5">Thematic Focuses</div>
                <div className="flex flex-wrap gap-1.5">
                  {ALL_THEMES.map((theme) => {
                    const selected = challenge.thematicFocuses.includes(theme);
                    return (
                      <button
                        key={theme}
                        type="button"
                        aria-pressed={selected}
                        onClick={() =>
                          setChallenge((c) => ({
                            ...c,
                            thematicFocuses: toggleInList(c.thematicFocuses, theme),
                          }))
                        }
                        className={`px-2.5 py-1 text-xs rounded-md border cursor-pointer ${
                          selected
                            ? 'bg-[var(--accent)] text-[var(--accent-ink)] border-[var(--accent)]'
                            : 'bg-[var(--canvas)] text-[var(--ink-muted)] border-[var(--border)]'
                        }`}
                      >
                        {THEMATIC_FOCUS_META[theme].label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="text-xs font-medium text-[var(--ink)] mb-1.5">
                  Capacity Needs to Fill via Partners
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {ALL_CAPACITIES.map((cap) => {
                    const selected = challenge.capacityNeeds.includes(cap);
                    return (
                      <button
                        key={cap}
                        type="button"
                        aria-pressed={selected}
                        onClick={() =>
                          setChallenge((c) => ({
                            ...c,
                            capacityNeeds: toggleInList(c.capacityNeeds, cap),
                          }))
                        }
                        className={`px-2.5 py-1 text-xs rounded-md border cursor-pointer ${
                          selected
                            ? 'bg-[var(--ochre-soft)] text-[var(--ochre)] border-[var(--ochre)] font-medium'
                            : 'bg-[var(--canvas)] text-[var(--ink-muted)] border-[var(--border)]'
                        }`}
                      >
                        {CAPACITY_TAG_META[cap]}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </Surface>

          {/* 1+1=3 Matchmaker Recommendation Output */}
          <Surface className="lg:col-span-7 p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[var(--border)]">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent)]">
                  <Sparkles className="w-4 h-4" aria-hidden="true" />
                  <span>Partnership Coalition Matchmaker Recommendation</span>
                </div>
                <h2 className="text-xl font-semibold text-[var(--ink)]">
                  {matchResult.emergentCoalitionTitle}
                </h2>
                <p className="text-xs text-[var(--ink-muted)]">
                  {matchResult.challenge.county} County · {matchResult.region} Region ·{' '}
                  {matchResult.sectorCount} Distinct Sectors United
                </p>
              </div>
              <div className="text-right">
                <div className="text-xs text-[var(--ink-muted)]">Coalition Synergy</div>
                <div className="text-2xl font-mono font-semibold text-[var(--accent)] tabular-nums">
                  {matchResult.synergyScore}%
                </div>
              </div>
            </div>

            <div className="p-4 rounded-md bg-[var(--sage-soft)] border border-[var(--accent)]/25 text-sm text-[var(--ink)] leading-relaxed">
              {matchResult.collisionSummary}
            </div>

            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-[var(--ink)]">
                Recommended Cross-Sector Coalition Partners ({matchResult.partners.length})
              </h3>
              {matchResult.partners.map((match) => (
                <div
                  key={match.org.id}
                  className="p-4 rounded-md border border-[var(--border)] bg-[var(--canvas)] space-y-2"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="text-xs font-semibold text-[var(--accent)]">
                        {PARTNER_SECTOR_META[match.org.sector].label} · {match.org.county} ({match.distanceKm} km)
                      </div>
                      <h4 className="text-base font-semibold text-[var(--ink)]">{match.org.name}</h4>
                    </div>
                    <span className="text-xs font-mono font-semibold px-2 py-1 rounded bg-[var(--surface)] border border-[var(--border)] text-[var(--accent)]">
                      Match {match.score}%
                    </span>
                  </div>

                  <p className="text-xs text-[var(--ink-muted)]">
                    <strong className="text-[var(--ink)]">Proposed Role:</strong> {match.proposedRole} · Focal:{' '}
                    {match.org.focalPerson}
                  </p>

                  {match.filledNeeds.length > 0 && (
                    <div className="text-xs text-[var(--accent)]">
                      <strong>Fills Your Capacity Needs:</strong>{' '}
                      {match.filledNeeds.map((n) => CAPACITY_TAG_META[n]).join(' · ')}
                    </div>
                  )}
                  {match.matchedThemes.length > 0 && (
                    <div className="text-xs text-[var(--ink-muted)]">
                      Shared Themes: {match.matchedThemes.map((t) => THEMATIC_FOCUS_META[t].label).join(' · ')}
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div className="pt-3 border-t border-[var(--border)] flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-[var(--ink-muted)]">
                Launching creates a Shared Teamwork Workspace with transparent roles, live messaging, and task board.
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  data-testid="matchmaker-export-pdf-btn"
                  onClick={handleExportPartnershipPdf}
                >
                  <Download className="w-4 h-4" aria-hidden="true" />
                  <span>Export Match &amp; Directory PDF</span>
                </Button>
                <Button variant="primary" size="md" onClick={handleLaunchWorkspace}>
                  <Handshake className="w-4 h-4" aria-hidden="true" />
                  <span>Launch Shared Teamwork Workspace</span>
                </Button>
              </div>
            </div>
          </Surface>
        </div>
      )}

      {/* ============================================================
          TAB 3: SHARED TEAMWORK WORKSPACES
         ============================================================ */}
      {subTab === 'workspaces' && activeWorkspace && (
        <div className="space-y-5">
          {/* Room Switcher */}
          <div className="flex flex-wrap items-center gap-2">
            {workspaces.map((room) => {
              const active = room.id === activeWorkspace.id;
              return (
                <button
                  key={room.id}
                  type="button"
                  onClick={() => setActiveWorkspaceId(room.id)}
                  className={`px-3.5 py-2 rounded-md border text-xs font-medium transition-colors cursor-pointer text-left ${
                    active
                      ? 'bg-[var(--accent)] text-[var(--accent-ink)] border-[var(--accent)]'
                      : 'bg-[var(--surface)] text-[var(--ink)] border-[var(--border)] hover:bg-[var(--surface-muted)]'
                  }`}
                >
                  <div className="font-semibold">{room.title}</div>
                  <div className={active ? 'text-white/80' : 'text-[var(--ink-muted)]'}>
                    {room.county} · {room.roles.length} partners · Synergy {room.synergyScore}%
                  </div>
                </button>
              );
            })}
          </div>

          {/* Active Project Room Header */}
          <Surface className="p-5 sm:p-6 space-y-4">
            <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
              <div className="space-y-1.5">
                <div className="text-xs font-mono text-[var(--accent)] uppercase tracking-wider">
                  Shared Teamwork Workspace · {activeWorkspace.county} ({activeWorkspace.region}) · Status:{' '}
                  {activeWorkspace.status}
                </div>
                <h2 className="text-2xl font-semibold text-[var(--ink)]">{activeWorkspace.title}</h2>
                <p className="text-sm text-[var(--ink-muted)] max-w-3xl leading-relaxed">
                  {activeWorkspace.summary}
                </p>
              </div>
              <div className="min-w-[190px] p-3 rounded-md bg-[var(--canvas)] border border-[var(--border)]">
                <div className="flex items-center justify-between text-xs font-medium text-[var(--ink)]">
                  <span>Milestone Progress</span>
                  <span className="font-mono text-[var(--accent)]">{milestonePct}%</span>
                </div>
                <div className="mt-2 h-2 rounded bg-[var(--surface-muted)] overflow-hidden">
                  <div
                    className="h-full bg-[var(--accent)] transition-all"
                    style={{ width: `${milestonePct}%` }}
                  />
                </div>
                <div className="mt-1.5 text-[11px] text-[var(--ink-muted)]">
                  {completedMilestones} of {activeWorkspace.milestones.length} coalition milestones complete
                </div>
              </div>
            </div>

            {/* Transparent Role Assignments */}
            <div className="pt-4 border-t border-[var(--border)] space-y-3">
              <div className="flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-[var(--accent)]" aria-hidden="true" />
                <h3 className="text-base font-semibold text-[var(--ink)]">
                  Transparent Role Assignments ({activeWorkspace.roles.length} Partners)
                </h3>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {activeWorkspace.roles.map((r) => (
                  <div
                    key={r.id}
                    className="p-3.5 rounded-md border border-[var(--border)] bg-[var(--canvas)] space-y-1"
                  >
                    <div className="text-[11px] font-semibold text-[var(--accent)]">
                      {PARTNER_SECTOR_META[r.sector].shortLabel}
                    </div>
                    <div className="text-sm font-semibold text-[var(--ink)]">{r.orgName}</div>
                    <div className="text-xs font-medium text-[var(--ink)]">{r.roleTitle}</div>
                    <div className="text-xs text-[var(--ink-muted)]">Focal: {r.focalPerson}</div>
                    <p className="text-xs text-[var(--ink-muted)] pt-1">{r.responsibilities}</p>
                  </div>
                ))}
              </div>

              <form onSubmit={handleAssignRole} className="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-1">
                <input
                  type="text"
                  value={newRoleOrg}
                  onChange={(e) => setNewRoleOrg(e.target.value)}
                  placeholder="Add partner organization..."
                  aria-label="Partner organization name"
                  className="px-3 py-1.5 text-xs rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)]"
                />
                <input
                  type="text"
                  value={newRoleFocal}
                  onChange={(e) => setNewRoleFocal(e.target.value)}
                  placeholder="Focal person..."
                  aria-label="Partner focal person"
                  className="px-3 py-1.5 text-xs rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)]"
                />
                <input
                  type="text"
                  value={newRoleTitle}
                  onChange={(e) => setNewRoleTitle(e.target.value)}
                  placeholder="Assigned role title..."
                  aria-label="Assigned role title"
                  className="px-3 py-1.5 text-xs rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)]"
                />
                <Button type="submit" variant="secondary" size="sm">
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Assign Role</span>
                </Button>
              </form>
            </div>
          </Surface>

          {/* Real-Time Coalition De-escalation Channel (SSE Server-Authoritative) */}
          <Surface className="p-5 space-y-4 border-l-4 border-l-[var(--ochre)]">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3 border-b border-[var(--border)]">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <MessageSquare className="w-4 h-4 text-[var(--accent)]" aria-hidden="true" />
                  <h3 className="text-lg font-semibold text-[var(--ink)]">
                    Real-Time De-escalation &amp; Coordination Channel
                  </h3>
                </div>
                <p className="text-xs text-[var(--ink-muted)]">
                  Instant cross-sector coordination stream for {activeWorkspace.county} coalition members to sequence mediation steps and promote urgent messages into tasks.
                </p>
              </div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-[var(--border)] bg-[var(--canvas)] text-xs font-mono shrink-0">
                <Radio
                  className={`w-3.5 h-3.5 ${
                    chatConnectionState === 'live' ? 'text-[var(--accent)]' : 'text-[var(--ochre)]'
                  }`}
                  aria-hidden="true"
                />
                <span>
                  {chatConnectionState === 'live'
                    ? 'Live SSE Channel Connected'
                    : chatConnectionState === 'connecting'
                      ? 'Connecting Stream...'
                      : 'Local Fallback Ready'}
                </span>
              </div>
            </div>

            <div
              data-testid="workspace-chat-feed"
              aria-live="polite"
              className="max-h-[300px] overflow-y-auto space-y-2.5 pr-1"
            >
              {chatMessages.map((msg) => (
                <div
                  key={msg.id}
                  className="p-3 rounded-md border border-[var(--border)] bg-[var(--canvas)] space-y-1.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                      <span className="font-semibold text-[var(--ink)]">{msg.senderName}</span>
                      <span className="text-[var(--ink-muted)]">· {msg.senderOrg}</span>
                      <span className="px-1.5 py-0.5 rounded bg-[var(--sage-soft)] text-[var(--accent)] font-medium text-[11px]">
                        {CHAT_CHANNEL_TAG_META[msg.channelTag]?.label ?? msg.channelTag}
                      </span>
                    </div>
                    <span className="text-[11px] font-mono text-[var(--ink-muted)]">
                      {formatEastAfricaTime(msg.createdAt)}
                    </span>
                  </div>
                  <p className="text-sm text-[var(--ink)] leading-relaxed">{msg.body}</p>
                  <div className="flex justify-end">
                    <button
                      type="button"
                      disabled={Boolean(msg.promotedToTaskId)}
                      onClick={() => handlePromoteMessageToTask(msg)}
                      className={`text-[11px] font-medium px-2 py-1 rounded border cursor-pointer ${
                        msg.promotedToTaskId
                          ? 'bg-[var(--sage-soft)] text-[var(--accent)] border-[var(--accent)]/30 cursor-default'
                          : 'bg-[var(--surface)] text-[var(--ink-muted)] border-[var(--border)] hover:text-[var(--ink)]'
                      }`}
                    >
                      {msg.promotedToTaskId ? 'Promoted to Task Board' : 'Promote Step to Task Board'}
                    </button>
                  </div>
                </div>
              ))}
              {chatMessages.length === 0 && (
                <p className="text-xs text-[var(--ink-muted)] py-3 text-center">
                  No messages yet in this room. Post the first de-escalation step below.
                </p>
              )}
            </div>

            {/* Quick Step Templates + Composer */}
            <div className="space-y-2.5 pt-2 border-t border-[var(--border)]">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-medium text-[var(--ink-muted)]">Quick Step:</span>
                {DEESCALATION_QUICK_STEPS.map((tpl, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setChatBody(tpl)}
                    className="px-2 py-1 text-[11px] rounded border border-[var(--border)] bg-[var(--canvas)] text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer text-left"
                  >
                    {tpl.slice(0, 44)}…
                  </button>
                ))}
              </div>

              <form onSubmit={(e) => void handleSendChatMessage(e)} className="space-y-2">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <select
                    aria-label="Posting partner identity"
                    value={chatRoleIdx}
                    onChange={(e) => setChatRoleIdx(Number(e.target.value))}
                    className="px-3 py-2 text-xs rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)]"
                  >
                    {activeWorkspace.roles.map((r, i) => (
                      <option key={r.id} value={i}>
                        {r.focalPerson} — {r.orgName}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Message channel tag"
                    value={chatTag}
                    onChange={(e) => setChatTag(e.target.value as WorkspaceChatChannelTag)}
                    className="px-3 py-2 text-xs rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)]"
                  >
                    {ALL_CHAT_TAGS.map((tag) => (
                      <option key={tag} value={tag}>
                        {CHAT_CHANNEL_TAG_META[tag].label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    required
                    data-testid="workspace-chat-input"
                    value={chatBody}
                    onChange={(e) => setChatBody(e.target.value)}
                    placeholder="Coordinate immediate de-escalation step, mediator dispatch, or ward check..."
                    aria-label="Coalition coordination message"
                    className="flex-1 px-3 py-2 text-sm rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)]"
                  />
                  <Button
                    type="submit"
                    variant="primary"
                    size="sm"
                    disabled={chatSending || chatBody.trim().length < 3}
                    data-testid="workspace-chat-send-btn"
                  >
                    <Send className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{chatSending ? 'Sending...' : 'Send Live Update'}</span>
                  </Button>
                </div>
              </form>
            </div>
          </Surface>

          {/* Shared Task Board */}
          <Surface className="p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div className="flex items-center gap-2">
                <ClipboardList className="w-4 h-4 text-[var(--accent)]" aria-hidden="true" />
                <h3 className="text-lg font-semibold text-[var(--ink)]">Shared Task Board</h3>
              </div>
              <form onSubmit={handleAddTask} className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                <input
                  type="text"
                  value={newTaskTitle}
                  onChange={(e) => setNewTaskTitle(e.target.value)}
                  placeholder="New shared task..."
                  aria-label="New shared task title"
                  className="px-3 py-2 text-xs rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)] w-full sm:w-auto sm:flex-1 sm:min-w-[190px]"
                />
                <input
                  type="text"
                  value={newTaskOrg}
                  onChange={(e) => setNewTaskOrg(e.target.value)}
                  placeholder="Assigned partner..."
                  aria-label="Assigned partner organization"
                  className="px-3 py-2 text-xs rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)] w-full sm:w-[160px]"
                />
                <input
                  type="text"
                  value={newTaskDue}
                  onChange={(e) => setNewTaskDue(e.target.value)}
                  placeholder="Due window"
                  aria-label="Task due window"
                  className="px-3 py-2 text-xs rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)] w-full sm:w-[110px]"
                />
                <Button type="submit" variant="primary" size="sm" className="w-full sm:w-auto">
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Add Task</span>
                </Button>
              </form>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {(
                [
                  { status: 'todo', label: 'To Do' },
                  { status: 'in_progress', label: 'In Progress' },
                  { status: 'completed', label: 'Completed' },
                ] as Array<{ status: WorkspaceTaskStatus; label: string }>
              ).map((col) => {
                const colTasks = activeWorkspace.tasks.filter((t) => t.status === col.status);
                return (
                  <div
                    key={col.status}
                    className="p-3.5 rounded-md border border-[var(--border)] bg-[var(--canvas)] space-y-2.5"
                  >
                    <div className="flex items-center justify-between text-xs font-semibold text-[var(--ink)] pb-2 border-b border-[var(--border)]">
                      <span>{col.label}</span>
                      <span className="font-mono text-[var(--ink-muted)]">{colTasks.length}</span>
                    </div>
                    {colTasks.map((task) => (
                      <div
                        key={task.id}
                        className="p-3 rounded-md bg-[var(--surface)] border border-[var(--border)] space-y-2"
                      >
                        <div className="text-sm font-medium text-[var(--ink)]">{task.title}</div>
                        <div className="text-xs text-[var(--ink-muted)]">
                          {task.assignedOrg} · Due: {task.dueLabel}
                        </div>
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {col.status !== 'in_progress' && col.status !== 'completed' && (
                            <button
                              type="button"
                              onClick={() => handleAdvanceTask(task.id, 'in_progress')}
                              className="px-2 py-1 text-[11px] font-medium rounded border border-[var(--border)] bg-[var(--canvas)] text-[var(--ink)] hover:bg-[var(--surface-muted)] cursor-pointer"
                            >
                              Start
                            </button>
                          )}
                          {col.status !== 'completed' && (
                            <button
                              type="button"
                              onClick={() => handleAdvanceTask(task.id, 'completed')}
                              className="px-2 py-1 text-[11px] font-medium rounded bg-[var(--accent)] text-[var(--accent-ink)] cursor-pointer"
                            >
                              Mark Done
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                    {colTasks.length === 0 && (
                      <p className="text-xs text-[var(--ink-muted)] py-2">No tasks in this column.</p>
                    )}
                  </div>
                );
              })}
            </div>
          </Surface>

          {/* Milestones, Meeting Notes & Shared Document Uploads */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Milestones + Meeting Notes */}
            <div className="lg:col-span-7 space-y-5">
              <Surface className="p-5 space-y-3">
                <h3 className="text-base font-semibold text-[var(--ink)]">Milestone Checklist</h3>
                <ul className="space-y-2">
                  {activeWorkspace.milestones.map((ms) => (
                    <li
                      key={ms.id}
                      className="flex items-center justify-between gap-3 p-2.5 rounded-md bg-[var(--canvas)] border border-[var(--border)] text-sm"
                    >
                      <label className="flex items-center gap-2.5 cursor-pointer min-w-0">
                        <input
                          type="checkbox"
                          checked={ms.done}
                          onChange={() => handleToggleMilestone(ms.id)}
                          className="w-4 h-4 accent-[var(--accent)] cursor-pointer shrink-0"
                        />
                        <span className={ms.done ? 'line-through text-[var(--ink-muted)]' : 'text-[var(--ink)]'}>
                          {ms.label}
                        </span>
                      </label>
                      <span className="text-xs font-mono text-[var(--ink-muted)] shrink-0">
                        {ms.targetDate}
                      </span>
                    </li>
                  ))}
                </ul>
                <form onSubmit={handleAddMilestone} className="flex gap-2 pt-1">
                  <input
                    type="text"
                    value={newMilestoneLabel}
                    onChange={(e) => setNewMilestoneLabel(e.target.value)}
                    placeholder="Add coalition milestone..."
                    aria-label="New milestone label"
                    className="flex-1 px-3 py-1.5 text-xs rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)]"
                  />
                  <Button type="submit" variant="secondary" size="sm">
                    Add Milestone
                  </Button>
                </form>
              </Surface>

              <Surface className="p-5 space-y-4">
                <div className="flex items-center gap-2">
                  <NotebookPen className="w-4 h-4 text-[var(--accent)]" aria-hidden="true" />
                  <h3 className="text-base font-semibold text-[var(--ink)]">
                    Shared Meeting Notes &amp; Decisions
                  </h3>
                </div>

                <form onSubmit={handleAddMeetingNote} className="space-y-2.5 p-3.5 rounded-md bg-[var(--canvas)] border border-[var(--border)]">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={newNoteRecorder}
                      onChange={(e) => setNewNoteRecorder(e.target.value)}
                      placeholder="Recorder name (e.g., Grace Chebet)"
                      aria-label="Meeting note recorder"
                      className="px-3 py-1.5 text-xs rounded-md bg-[var(--surface)] border border-[var(--border)] text-[var(--ink)]"
                    />
                    <input
                      type="text"
                      value={newNoteDecision}
                      onChange={(e) => setNewNoteDecision(e.target.value)}
                      placeholder="Key action decision..."
                      aria-label="Key action decision"
                      className="px-3 py-1.5 text-xs rounded-md bg-[var(--surface)] border border-[var(--border)] text-[var(--ink)]"
                    />
                  </div>
                  <textarea
                    rows={2}
                    value={newNoteSummary}
                    onChange={(e) => setNewNoteSummary(e.target.value)}
                    placeholder="Log joint baraza or steering call notes for all partners..."
                    aria-label="Meeting note summary"
                    className="w-full px-3 py-1.5 text-xs rounded-md bg-[var(--surface)] border border-[var(--border)] text-[var(--ink)]"
                  />
                  <div className="flex justify-end">
                    <Button type="submit" variant="primary" size="sm">
                      Log Meeting Note
                    </Button>
                  </div>
                </form>

                <div className="space-y-3">
                  {activeWorkspace.meetingNotes.map((note) => (
                    <div
                      key={note.id}
                      className="p-3.5 rounded-md border border-[var(--border)] bg-[var(--canvas)] space-y-1.5"
                    >
                      <div className="text-xs font-semibold text-[var(--accent)]">
                        {note.dateLabel} · {note.recorder} ({note.orgName})
                      </div>
                      <p className="text-sm text-[var(--ink)] leading-relaxed">{note.summary}</p>
                      <ul className="list-disc pl-5 text-xs text-[var(--ink-muted)] space-y-0.5">
                        {note.decisions.map((d, idx) => (
                          <li key={idx}>{d}</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </Surface>
            </div>

            {/* Shared Document Uploads */}
            <Surface className="lg:col-span-5 p-5 space-y-4">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-[var(--accent)]" aria-hidden="true" />
                <h3 className="text-base font-semibold text-[var(--ink)]">
                  Shared Document Uploads ({activeWorkspace.documents.length})
                </h3>
              </div>

              <div className="p-4 rounded-md border border-dashed border-[var(--border)] bg-[var(--canvas)] space-y-2.5">
                <input
                  type="text"
                  value={docUploadNotes}
                  onChange={(e) => setDocUploadNotes(e.target.value)}
                  placeholder="Optional note (e.g., Draft MOU, Ward Budget, Baraza Agenda)..."
                  aria-label="Document upload notes"
                  className="w-full px-3 py-1.5 text-xs rounded-md bg-[var(--surface)] border border-[var(--border)] text-[var(--ink)]"
                />
                <label className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-md bg-[var(--accent)] text-[var(--accent-ink)] text-xs font-medium cursor-pointer hover:opacity-95">
                  <Upload className="w-4 h-4" aria-hidden="true" />
                  <span>Upload Shared Document (PDF, DOCX, CSV, MD, TXT)</span>
                  <input
                    type="file"
                    accept=".pdf,.doc,.docx,.txt,.md,.csv,.xlsx,.pptx"
                    onChange={(e) => void handleDocumentUpload(e)}
                    className="sr-only"
                  />
                </label>
                {docUploadError && (
                  <p role="alert" className="text-xs text-[var(--ochre)] font-medium">
                    {docUploadError}
                  </p>
                )}
              </div>

              <div className="space-y-3">
                {activeWorkspace.documents.map((doc) => (
                  <div
                    key={doc.id}
                    className="p-3.5 rounded-md border border-[var(--border)] bg-[var(--canvas)] space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[var(--ink)]">{doc.title}</div>
                        <div className="text-[11px] font-mono text-[var(--ink-muted)] truncate">
                          {doc.filename} · {doc.sizeLabel} · {doc.uploadedAtLabel}
                        </div>
                      </div>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() =>
                          triggerBrowserDownload(
                            doc.contentPreview ?? `${doc.title}\n${doc.notes}`,
                            doc.filename,
                            'text/plain;charset=utf-8'
                          )
                        }
                      >
                        <Download className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Download</span>
                      </Button>
                    </div>
                    <p className="text-xs text-[var(--ink-muted)]">{doc.notes}</p>
                    <div className="text-[11px] text-[var(--ink-muted)]">
                      Uploaded by: {doc.uploadedBy}
                    </div>
                  </div>
                ))}
              </div>
            </Surface>
          </div>
        </div>
      )}

      {/* ============================================================
          TAB 4: GRASSROOTS CAPACITY EXCHANGE
         ============================================================ */}
      {subTab === 'exchange' && (
        <div className="space-y-5">
          <Surface className="p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h2 className="text-xl font-semibold text-[var(--ink)]">
                  Grassroots Capacity Exchange — Peer Toolkits &amp; Co-Funding Board
                </h2>
                <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                  Established NGOs, inter-faith councils, and local CBOs exchange training toolkits, mediation guides, facilitation templates, and consortium co-funding—building lasting institutional sustainability rather than one-off aid.
                </p>
              </div>
              <Button
                variant="primary"
                size="sm"
                onClick={() => setShowShareResource((v) => !v)}
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>{showShareResource ? 'Close Form' : 'Share Resource / Co-Funding'}</span>
              </Button>
            </div>

            {showShareResource && (
              <form
                onSubmit={handlePublishResource}
                className="p-4 rounded-md border border-[var(--border)] bg-[var(--canvas)] space-y-3"
              >
                <h3 className="text-sm font-semibold text-[var(--ink)]">
                  Publish a Peer-to-Peer Toolkit, Template, or Co-Funding Opportunity
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <input
                    type="text"
                    required
                    value={newResTitle}
                    onChange={(e) => setNewResTitle(e.target.value)}
                    placeholder="Resource or Co-Funding Call Title..."
                    aria-label="Resource title"
                    className="px-3 py-2 text-sm rounded-md bg-[var(--surface)] border border-[var(--border)] text-[var(--ink)]"
                  />
                  <select
                    aria-label="Resource type"
                    value={newResType}
                    onChange={(e) => setNewResType(e.target.value as CapacityResourceType)}
                    className="px-3 py-2 text-sm rounded-md bg-[var(--surface)] border border-[var(--border)] text-[var(--ink)]"
                  >
                    {ALL_RESOURCE_TYPES.map((rt) => (
                      <option key={rt} value={rt}>
                        {RESOURCE_TYPE_META[rt].label}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Resource thematic focus"
                    value={newResTheme}
                    onChange={(e) => setNewResTheme(e.target.value as ThematicFocusId)}
                    className="px-3 py-2 text-sm rounded-md bg-[var(--surface)] border border-[var(--border)] text-[var(--ink)]"
                  >
                    {ALL_THEMES.map((t) => (
                      <option key={t} value={t}>
                        {THEMATIC_FOCUS_META[t].label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <input
                    type="text"
                    value={newResProvider}
                    onChange={(e) => setNewResProvider(e.target.value)}
                    placeholder="Sharing Organization (e.g., Turkana Women Peacebuilders)"
                    aria-label="Sharing organization"
                    className="px-3 py-2 text-sm rounded-md bg-[var(--surface)] border border-[var(--border)] text-[var(--ink)]"
                  />
                  <select
                    aria-label="Provider county"
                    value={newResCounty}
                    onChange={(e) => setNewResCounty(e.target.value)}
                    className="px-3 py-2 text-sm rounded-md bg-[var(--surface)] border border-[var(--border)] text-[var(--ink)]"
                  >
                    {ALL_47_KENYA_COUNTIES.map((c) => (
                      <option key={c.code} value={c.county}>
                        {c.county} County
                      </option>
                    ))}
                  </select>
                </div>

                <textarea
                  rows={2}
                  required
                  value={newResSummary}
                  onChange={(e) => setNewResSummary(e.target.value)}
                  placeholder="Describe how grassroots CBOs can use this toolkit or co-apply..."
                  aria-label="Resource summary"
                  className="w-full px-3 py-2 text-sm rounded-md bg-[var(--surface)] border border-[var(--border)] text-[var(--ink)]"
                />
                <input
                  type="text"
                  value={newResSustainability}
                  onChange={(e) => setNewResSustainability(e.target.value)}
                  placeholder="Long-term institutional sustainability note (e.g., includes peer coaching)..."
                  aria-label="Sustainability note"
                  className="w-full px-3 py-2 text-sm rounded-md bg-[var(--surface)] border border-[var(--border)] text-[var(--ink)]"
                />
                <div className="flex justify-end gap-2">
                  <Button variant="ghost" size="sm" onClick={() => setShowShareResource(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" variant="primary" size="sm">
                    Publish to Exchange
                  </Button>
                </div>
              </form>
            )}

            {/* Resource Filters */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="relative">
                <Search
                  className="w-4 h-4 text-[var(--ink-muted)] absolute left-3 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  aria-label="Search capacity exchange resources"
                  value={exSearch}
                  onChange={(e) => setExSearch(e.target.value)}
                  placeholder="Search toolkits, mediation guides, grants..."
                  className="w-full pl-9 pr-3 py-2 text-sm rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)]"
                />
              </div>

              <select
                aria-label="Filter by resource type"
                value={exType}
                onChange={(e) => setExType(e.target.value as CapacityResourceType | 'all')}
                className="px-3 py-2 text-sm rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)]"
              >
                <option value="all">All Resource Categories</option>
                {ALL_RESOURCE_TYPES.map((rt) => (
                  <option key={rt} value={rt}>
                    {RESOURCE_TYPE_META[rt].label}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter capacity exchange by thematic focus"
                value={exTheme}
                onChange={(e) => setExTheme(e.target.value as ThematicFocusId | 'all')}
                className="px-3 py-2 text-sm rounded-md bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink)]"
              >
                <option value="all">All Thematic Focuses</option>
                {ALL_THEMES.map((t) => (
                  <option key={t} value={t}>
                    {THEMATIC_FOCUS_META[t].label}
                  </option>
                ))}
              </select>
            </div>
          </Surface>

          {/* Capacity Exchange Resource Cards */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {filteredExchange.map((item) => {
              const isRequested = requestedIds.includes(item.id);
              const isCoFunding = item.resourceType === 'co_funding';
              return (
                <Surface key={item.id} as="article" className="p-5 flex flex-col justify-between gap-4">
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span
                            className={`font-semibold ${
                              isCoFunding ? 'text-[var(--ochre)]' : 'text-[var(--accent)]'
                            }`}
                          >
                            {RESOURCE_TYPE_META[item.resourceType].label}
                          </span>
                          <span className="text-[var(--ink-muted)]" aria-hidden="true">
                            ·
                          </span>
                          <span className="text-[var(--ink-muted)]">{item.formatLabel}</span>
                        </div>
                        <h3 className="text-lg font-semibold text-[var(--ink)]">{item.title}</h3>
                        <p className="text-xs text-[var(--ink-muted)]">
                          Shared by <strong className="text-[var(--ink)]">{item.providerOrg}</strong> ({item.county} County)
                        </p>
                      </div>
                      <span className="text-xs font-mono text-[var(--ink-muted)] shrink-0">
                        {item.peerRequestsCount} peer adoptions
                      </span>
                    </div>

                    {item.fundingCeilingKes && (
                      <div className="p-3 rounded-md bg-[var(--ochre-soft)] border border-[var(--ochre)]/30 text-xs text-[var(--ink)]">
                        <strong className="text-[var(--ochre)]">Co-Funding Ceiling:</strong>{' '}
                        {item.fundingCeilingKes}
                        {item.deadlineLabel ? ` · ${item.deadlineLabel}` : ''}
                      </div>
                    )}

                    <p className="text-sm text-[var(--ink-muted)] leading-relaxed">{item.summary}</p>

                    <div className="p-3 rounded-md bg-[var(--sage-soft)] text-xs text-[var(--ink)] flex items-start gap-2">
                      <Lightbulb className="w-4 h-4 text-[var(--accent)] shrink-0 mt-0.5" aria-hidden="true" />
                      <span>
                        <strong>Sustainability Focus:</strong> {item.sustainabilityNote}
                      </span>
                    </div>

                    <ul className="list-disc pl-5 text-xs text-[var(--ink-muted)] space-y-1">
                      {item.actionChecklist.map((step, idx) => (
                        <li key={idx}>{step}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="pt-3 border-t border-[var(--border)] flex flex-wrap items-center justify-between gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => handleDownloadResource(item)}
                    >
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Download Guide</span>
                    </Button>
                    <Button
                      variant={isRequested ? 'ochre' : 'primary'}
                      size="sm"
                      onClick={() => handleTogglePeerRequest(item.id, item.title)}
                    >
                      <Users className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        {isRequested
                          ? isCoFunding
                            ? 'Co-Application Joined'
                            : 'Peer Coaching Requested'
                          : isCoFunding
                            ? 'Join Co-Funding Pool'
                            : 'Request Peer Coaching'}
                      </span>
                    </Button>
                  </div>
                </Surface>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
