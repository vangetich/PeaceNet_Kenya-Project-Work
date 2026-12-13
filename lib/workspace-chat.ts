import type { PartnerSectorType, WorkspaceTaskItem } from './partnership-hub';

export type WorkspaceChatChannelTag =
  | 'deescalation_step'
  | 'situation_update'
  | 'logistics'
  | 'accord_draft';

export interface WorkspaceChatMessage {
  id: string;
  clientMessageId?: string;
  workspaceId: string;
  senderName: string;
  senderOrg: string;
  senderSector: PartnerSectorType;
  channelTag: WorkspaceChatChannelTag;
  body: string;
  promotedToTaskId?: string;
  createdAt: string;
}

export const CHAT_CHANNEL_TAG_META: Record<
  WorkspaceChatChannelTag,
  { label: string; labelSw: string }
> = {
  deescalation_step: {
    label: 'De-escalation Step',
    labelSw: 'Hatua ya Kupunguza Mvutano',
  },
  situation_update: {
    label: 'Ground Situation',
    labelSw: 'Hali ya Nyanjani',
  },
  logistics: {
    label: 'Team Logistics',
    labelSw: 'Mpangilio wa Timu',
  },
  accord_draft: {
    label: 'Accord Language',
    labelSw: 'Rasimu ya Makubaliano',
  },
};

export const DEESCALATION_QUICK_STEPS: string[] = [
  ' elders & youth stewards dispatched to verify ward rumour before dusk.',
  'Confirming bilingual calm radio spot with inter-faith co-chairs.',
  'Sharing safe-route escort update with women market committee.',
  'Watering point rotation slot confirmed and posted to county Nerve Centre.',
].map((s) => s.trim().replace(/^./, (c) => c.toUpperCase()));

const VALID_TAGS = new Set<WorkspaceChatChannelTag>([
  'deescalation_step',
  'situation_update',
  'logistics',
  'accord_draft',
]);

const VALID_SECTORS = new Set<PartnerSectorType>([
  'cbo',
  'local_ngo',
  'interfaith',
  'cso_network',
  'policy_research',
]);

export const SEED_WORKSPACE_CHAT_MESSAGES: Record<string, WorkspaceChatMessage[]> = {
  ws_kerio_corridor: [
    {
      id: 'wmsg_kerio_01',
      workspaceId: 'ws_kerio_corridor',
      senderName: 'Mzee Kiprotich Rotich',
      senderOrg: 'Kerio Valley Elders & Youth Mediation CBO',
      senderSector: 'cbo',
      channelTag: 'situation_update',
      body: 'Herds from Tiaty and Marigat are converging near Chemolingot borehole #2 ahead of tomorrow market day. Atmosphere is calm but queues need clear dawn/afternoon slots.',
      createdAt: '2026-12-12T06:15:00Z',
    },
    {
      id: 'wmsg_kerio_02',
      workspaceId: 'ws_kerio_corridor',
      senderName: 'Rev. Canon Peter Maina',
      senderOrg: 'Rift Valley Inter-Faith Dialogue Council',
      senderSector: 'interfaith',
      channelTag: 'deescalation_step',
      body: 'Sheikh Ibrahim and I are dispatching two neutral ward mediators to co-chair the 4:00 PM elders & youth herder briefing so both wards sign the timetable before sunset.',
      createdAt: '2026-12-12T06:24:00Z',
    },
    {
      id: 'wmsg_kerio_03',
      workspaceId: 'ws_kerio_corridor',
      senderName: 'Dr. Wanjiku Gathoni',
      senderOrg: 'Kenya Civic Peace & Devolution Policy Institute',
      senderSector: 'policy_research',
      channelTag: 'accord_draft',
      body: 'Logging today’s agreed water rotation numbers straight into the Baringo CIDP solar borehole rehabilitation annex for the County Assembly peace committee.',
      createdAt: '2026-12-12T06:32:00Z',
    },
  ],
  ws_lake_inclusive_civic: [
    {
      id: 'wmsg_lake_01',
      workspaceId: 'ws_lake_inclusive_civic',
      senderName: 'Brian Odhiambo',
      senderOrg: 'Lake Basin Youth & Boda-Boda Peace Alliance',
      senderSector: 'cso_network',
      channelTag: 'deescalation_step',
      body: 'Stage stewards in Kondele verified that the viral petrol-strike voice note is false; 35 youth ambassadors are circulating the calm fact-check across boda stages now.',
      createdAt: '2026-12-12T07:05:00Z',
    },
    {
      id: 'wmsg_lake_02',
      workspaceId: 'ws_lake_inclusive_civic',
      senderName: 'Fatuma Bakari',
      senderOrg: 'Pwani Inclusive Peace & Disability Rights Network',
      senderSector: 'local_ngo',
      channelTag: 'logistics',
      body: 'Two Kenyan Sign Language interpreters and wheelchair ramp stewards are confirmed on site for tomorrow’s inclusive ward dialogue.',
      createdAt: '2026-12-12T07:18:00Z',
    },
  ],
};

export interface ValidatedWorkspaceChatInput {
  ok: boolean;
  errors: string[];
  normalized?: {
    workspaceId: string;
    senderName: string;
    senderOrg: string;
    senderSector: PartnerSectorType;
    channelTag: WorkspaceChatChannelTag;
    body: string;
    clientMessageId?: string;
  };
}

export function validateWorkspaceChatInput(
  workspaceId: string,
  payload: unknown
): ValidatedWorkspaceChatInput {
  const errors: string[] = [];
  const cleanRoomId = workspaceId.trim();
  if (!/^[a-zA-Z0-9_-]{3,100}$/.test(cleanRoomId)) {
    errors.push('Invalid workspace identifier.');
  }

  if (!payload || typeof payload !== 'object') {
    return { ok: false, errors: ['Message payload must be a JSON object.'] };
  }

  const raw = payload as Record<string, unknown>;
  const senderName =
    typeof raw.senderName === 'string' && raw.senderName.trim().length >= 2
      ? raw.senderName.trim().slice(0, 80)
      : '';
  const senderOrg =
    typeof raw.senderOrg === 'string' && raw.senderOrg.trim().length >= 2
      ? raw.senderOrg.trim().slice(0, 120)
      : '';
  const body =
    typeof raw.body === 'string'
      ? raw.body.replace(/\s+/g, ' ').trim().slice(0, 600)
      : '';

  if (!senderName) errors.push('Sender name must be at least 2 characters.');
  if (!senderOrg) errors.push('Sender organization must be specified.');
  if (body.length < 3) errors.push('Coordination message must be at least 3 characters.');

  const channelTag: WorkspaceChatChannelTag =
    typeof raw.channelTag === 'string' && VALID_TAGS.has(raw.channelTag as WorkspaceChatChannelTag)
      ? (raw.channelTag as WorkspaceChatChannelTag)
      : 'deescalation_step';

  const senderSector: PartnerSectorType =
    typeof raw.senderSector === 'string' && VALID_SECTORS.has(raw.senderSector as PartnerSectorType)
      ? (raw.senderSector as PartnerSectorType)
      : 'cbo';

  const clientMessageId =
    typeof raw.clientMessageId === 'string' && /^[a-zA-Z0-9_-]{4,80}$/.test(raw.clientMessageId)
      ? raw.clientMessageId
      : undefined;

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    errors: [],
    normalized: {
      workspaceId: cleanRoomId,
      senderName,
      senderOrg,
      senderSector,
      channelTag,
      body,
      clientMessageId,
    },
  };
}

export function mergeWorkspaceMessagesIdempotent(
  existing: WorkspaceChatMessage[],
  incoming: WorkspaceChatMessage[]
): WorkspaceChatMessage[] {
  const byKey = new Map<string, WorkspaceChatMessage>();
  for (const msg of existing) {
    byKey.set(msg.id, msg);
  }
  for (const msg of incoming) {
    const duplicateClient =
      msg.clientMessageId &&
      Array.from(byKey.values()).find(
        (m) => m.clientMessageId && m.clientMessageId === msg.clientMessageId
      );
    if (duplicateClient) {
      byKey.delete(duplicateClient.id);
    }
    byKey.set(msg.id, msg);
  }
  return Array.from(byKey.values()).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export function messageToWorkspaceTask(msg: WorkspaceChatMessage): WorkspaceTaskItem {
  const tagLabel = CHAT_CHANNEL_TAG_META[msg.channelTag].label;
  return {
    id: `task_chat_${msg.id.slice(-8)}`,
    title: `[${tagLabel}] ${msg.body.slice(0, 110)}${msg.body.length > 110 ? '…' : ''}`,
    assignedOrg: msg.senderOrg,
    dueLabel: 'Immediate / Today',
    status: 'in_progress',
  };
}

// =========================================================================
// Server-Side In-Memory Room Store + Real-Time SSE Subscriber Registry
// =========================================================================

type RoomSubscriber = (msg: WorkspaceChatMessage) => void;

interface WorkspaceChatHubStore {
  rooms: Map<string, WorkspaceChatMessage[]>;
  subscribers: Map<string, Set<RoomSubscriber>>;
}

const globalForChat = globalThis as unknown as {
  __peacenetWorkspaceChatStore?: WorkspaceChatHubStore;
};

function getHubStore(): WorkspaceChatHubStore {
  if (!globalForChat.__peacenetWorkspaceChatStore) {
    const rooms = new Map<string, WorkspaceChatMessage[]>();
    for (const [roomId, msgs] of Object.entries(SEED_WORKSPACE_CHAT_MESSAGES)) {
      rooms.set(roomId, [...msgs]);
    }
    globalForChat.__peacenetWorkspaceChatStore = {
      rooms,
      subscribers: new Map(),
    };
  }
  return globalForChat.__peacenetWorkspaceChatStore;
}

export function getWorkspaceRoomMessages(workspaceId: string): WorkspaceChatMessage[] {
  const store = getHubStore();
  if (!store.rooms.has(workspaceId)) {
    store.rooms.set(workspaceId, []);
  }
  return [...(store.rooms.get(workspaceId) ?? [])];
}

export function appendWorkspaceRoomMessage(
  workspaceId: string,
  input: NonNullable<ValidatedWorkspaceChatInput['normalized']>
): { message: WorkspaceChatMessage; deduplicated: boolean } {
  const store = getHubStore();
  const current = store.rooms.get(workspaceId) ?? [];

  if (input.clientMessageId) {
    const existing = current.find((m) => m.clientMessageId === input.clientMessageId);
    if (existing) {
      return { message: existing, deduplicated: true };
    }
  }

  const created: WorkspaceChatMessage = {
    id: `wmsg_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    clientMessageId: input.clientMessageId,
    workspaceId,
    senderName: input.senderName,
    senderOrg: input.senderOrg,
    senderSector: input.senderSector,
    channelTag: input.channelTag,
    body: input.body,
    createdAt: new Date().toISOString(),
  };

  const next = [...current, created].slice(-120);
  store.rooms.set(workspaceId, next);

  const listeners = store.subscribers.get(workspaceId);
  if (listeners) {
    for (const listener of listeners) {
      try {
        listener(created);
      } catch {
        // Ignore stale subscriber write errors
      }
    }
  }

  return { message: created, deduplicated: false };
}

export function subscribeWorkspaceRoom(
  workspaceId: string,
  listener: RoomSubscriber
): () => void {
  const store = getHubStore();
  let listeners = store.subscribers.get(workspaceId);
  if (!listeners) {
    listeners = new Set();
    store.subscribers.set(workspaceId, listeners);
  }
  listeners.add(listener);

  return () => {
    const active = store.subscribers.get(workspaceId);
    if (!active) return;
    active.delete(listener);
    if (active.size === 0) {
      store.subscribers.delete(workspaceId);
    }
  };
}
