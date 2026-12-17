'use client';

import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from './firebase';
import { handleFirestoreError, OperationType } from './firestore-errors';
import type { MemoryItem } from './ihab-persona';
import {
  DEFAULT_USER_SETTINGS,
  sanitizeAttachmentNames,
  sanitizeMemoryContent,
  sanitizeMessageContent,
  sanitizePreview,
  sanitizeSourceUrls,
  sanitizeTitle,
  type AgentTaskStatus,
  type MemoryCategory,
  type UserSettings,
} from './validation';

export interface ConversationRecord {
  id: string;
  userId: string;
  title: string;
  lastMessagePreview: string;
  messageCount: number;
  mode: 'chat' | 'voice';
  createdAtMs: number;
  updatedAtMs: number;
}

export interface ChatSource {
  url: string;
  title?: string;
}

export interface MessageRecord {
  id: string;
  userId: string;
  conversationId: string;
  role: 'user' | 'assistant';
  content: string;
  attachmentNames?: string[];
  sourceUrls?: string[];
  createdAtMs: number;
}

export interface MemoryRecord extends MemoryItem {
  userId: string;
  sourceConversationId?: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface AgentTaskRecord {
  id: string;
  userId: string;
  title: string;
  details: string;
  toolName: string;
  status: AgentTaskStatus;
  resultSummary?: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export function createSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  const ts = Date.now().toString(36);
  return `${prefix}_${ts}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
}

function toMs(value: unknown): number {
  if (value instanceof Timestamp) return value.toMillis();
  if (typeof value === 'number') return value;
  return Date.now();
}

export async function ensureUserProfile(user: User): Promise<UserSettings> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data();
      return {
        preferredModel: data.preferredModel ?? DEFAULT_USER_SETTINGS.preferredModel,
        thinkingLevel: data.thinkingLevel ?? DEFAULT_USER_SETTINGS.thinkingLevel,
        voiceName: data.voiceName ?? DEFAULT_USER_SETTINGS.voiceName,
        autoMemory: typeof data.autoMemory === 'boolean' ? data.autoMemory : true,
        webSearchEnabled:
          typeof data.webSearchEnabled === 'boolean' ? data.webSearchEnabled : true,
        dialectTone: data.dialectTone ?? DEFAULT_USER_SETTINGS.dialectTone,
      };
    }

    const payload: Record<string, unknown> = {
      uid: user.uid,
      ...DEFAULT_USER_SETTINGS,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (user.displayName) payload.displayName = user.displayName.slice(0, 120);
    if (user.email) payload.email = user.email.slice(0, 254);

    await setDoc(ref, payload);
    return { ...DEFAULT_USER_SETTINGS };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveUserSettingsToFirestore(
  uid: string,
  settings: UserSettings
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      preferredModel: settings.preferredModel,
      thinkingLevel: settings.thinkingLevel,
      voiceName: settings.voiceName,
      autoMemory: settings.autoMemory,
      webSearchEnabled: settings.webSearchEnabled,
      dialectTone: settings.dialectTone,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function loadConversationsFromFirestore(uid: string): Promise<ConversationRecord[]> {
  const path = `users/${uid}/conversations`;
  try {
    const q = query(collection(db, 'users', uid, 'conversations'), where('userId', '==', uid), limit(50));
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        userId: String(data.userId || uid),
        title: String(data.title || 'محادثة'),
        lastMessagePreview: String(data.lastMessagePreview || ''),
        messageCount: Number(data.messageCount || 0),
        mode: (data.mode === 'voice' ? 'voice' : 'chat') as 'chat' | 'voice',
        createdAtMs: toMs(data.createdAt),
        updatedAtMs: toMs(data.updatedAt),
      };
    });
    items.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
    return items;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createConversationInFirestore(
  uid: string,
  conversationId: string,
  title: string,
  mode: 'chat' | 'voice' = 'chat'
): Promise<ConversationRecord> {
  const path = `users/${uid}/conversations/${conversationId}`;
  const cleanTitle = sanitizeTitle(title);
  try {
    await setDoc(doc(db, 'users', uid, 'conversations', conversationId), {
      userId: uid,
      title: cleanTitle,
      lastMessagePreview: '',
      messageCount: 0,
      mode,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const now = Date.now();
    return {
      id: conversationId,
      userId: uid,
      title: cleanTitle,
      lastMessagePreview: '',
      messageCount: 0,
      mode,
      createdAtMs: now,
      updatedAtMs: now,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateConversationInFirestore(
  uid: string,
  conversationId: string,
  updates: {
    title?: string;
    lastMessagePreview?: string;
    messageCount?: number;
    mode?: 'chat' | 'voice';
  }
): Promise<void> {
  const path = `users/${uid}/conversations/${conversationId}`;
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (updates.title !== undefined) payload.title = sanitizeTitle(updates.title);
  if (updates.lastMessagePreview !== undefined) {
    payload.lastMessagePreview = sanitizePreview(updates.lastMessagePreview);
  }
  if (updates.messageCount !== undefined) {
    payload.messageCount = Math.max(0, Math.min(100000, Math.round(updates.messageCount)));
  }
  if (updates.mode !== undefined) payload.mode = updates.mode;

  try {
    await updateDoc(doc(db, 'users', uid, 'conversations', conversationId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function loadMessagesFromFirestore(
  uid: string,
  conversationId: string
): Promise<MessageRecord[]> {
  const path = `users/${uid}/conversations/${conversationId}/messages`;
  try {
    const q = query(
      collection(db, 'users', uid, 'conversations', conversationId, 'messages'),
      where('userId', '==', uid),
      limit(100)
    );
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        userId: String(data.userId || uid),
        conversationId: String(data.conversationId || conversationId),
        role: (data.role === 'user' ? 'user' : 'assistant') as 'user' | 'assistant',
        content: String(data.content || ''),
        attachmentNames: Array.isArray(data.attachmentNames) ? data.attachmentNames : undefined,
        sourceUrls: Array.isArray(data.sourceUrls) ? data.sourceUrls : undefined,
        createdAtMs: toMs(data.createdAt),
      };
    });
    items.sort((a, b) => a.createdAtMs - b.createdAtMs);
    return items;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addMessageToFirestore(
  uid: string,
  conversationId: string,
  message: {
    id: string;
    role: 'user' | 'assistant';
    content: string;
    attachmentNames?: string[];
    sourceUrls?: string[];
  }
): Promise<MessageRecord> {
  const path = `users/${uid}/conversations/${conversationId}/messages/${message.id}`;
  const cleanContent = sanitizeMessageContent(message.content) || ' ';
  const cleanAttachments = message.attachmentNames
    ? sanitizeAttachmentNames(message.attachmentNames)
    : [];
  const cleanSources = message.sourceUrls ? sanitizeSourceUrls(message.sourceUrls) : [];

  const docPayload: Record<string, unknown> = {
    userId: uid,
    conversationId,
    role: message.role,
    content: cleanContent,
    createdAt: serverTimestamp(),
  };
  if (cleanAttachments.length > 0) docPayload.attachmentNames = cleanAttachments;
  if (cleanSources.length > 0) docPayload.sourceUrls = cleanSources;

  try {
    await setDoc(
      doc(db, 'users', uid, 'conversations', conversationId, 'messages', message.id),
      docPayload
    );
    return {
      id: message.id,
      userId: uid,
      conversationId,
      role: message.role,
      content: cleanContent,
      attachmentNames: cleanAttachments.length > 0 ? cleanAttachments : undefined,
      sourceUrls: cleanSources.length > 0 ? cleanSources : undefined,
      createdAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteConversationFromFirestore(
  uid: string,
  conversationId: string
): Promise<void> {
  const convPath = `users/${uid}/conversations/${conversationId}`;
  try {
    const msgsQuery = query(
      collection(db, 'users', uid, 'conversations', conversationId, 'messages'),
      where('userId', '==', uid),
      limit(100)
    );
    const msgsSnap = await getDocs(msgsQuery);
    await Promise.all(msgsSnap.docs.map((m) => deleteDoc(m.ref)));
    await deleteDoc(doc(db, 'users', uid, 'conversations', conversationId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, convPath);
  }
}

export async function loadMemoriesFromFirestore(uid: string): Promise<MemoryRecord[]> {
  const path = `users/${uid}/memories`;
  try {
    const q = query(collection(db, 'users', uid, 'memories'), where('userId', '==', uid), limit(80));
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        userId: String(data.userId || uid),
        content: String(data.content || ''),
        category: (data.category || 'fact') as MemoryCategory,
        importance: Number(data.importance || 3),
        active: Boolean(data.active ?? true),
        sourceConversationId:
          typeof data.sourceConversationId === 'string' ? data.sourceConversationId : undefined,
        createdAtMs: toMs(data.createdAt),
        updatedAtMs: toMs(data.updatedAt),
      };
    });
    items.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
    return items;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createMemoryInFirestore(
  uid: string,
  input: {
    id: string;
    content: string;
    category: MemoryCategory;
    importance: number;
    sourceConversationId?: string;
  }
): Promise<MemoryRecord> {
  const path = `users/${uid}/memories/${input.id}`;
  const cleanContent = sanitizeMemoryContent(input.content);
  const importance = Math.min(Math.max(Math.round(input.importance), 1), 5);
  const payload: Record<string, unknown> = {
    userId: uid,
    content: cleanContent,
    category: input.category,
    importance,
    active: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (input.sourceConversationId) {
    payload.sourceConversationId = input.sourceConversationId.slice(0, 128);
  }

  try {
    await setDoc(doc(db, 'users', uid, 'memories', input.id), payload);
    const now = Date.now();
    return {
      id: input.id,
      userId: uid,
      content: cleanContent,
      category: input.category,
      importance,
      active: true,
      sourceConversationId: input.sourceConversationId,
      createdAtMs: now,
      updatedAtMs: now,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateMemoryInFirestore(
  uid: string,
  memoryId: string,
  updates: { content?: string; category?: MemoryCategory; importance?: number; active?: boolean }
): Promise<void> {
  const path = `users/${uid}/memories/${memoryId}`;
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (updates.content !== undefined) payload.content = sanitizeMemoryContent(updates.content);
  if (updates.category !== undefined) payload.category = updates.category;
  if (updates.importance !== undefined) {
    payload.importance = Math.min(Math.max(Math.round(updates.importance), 1), 5);
  }
  if (updates.active !== undefined) payload.active = updates.active;

  try {
    await updateDoc(doc(db, 'users', uid, 'memories', memoryId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteMemoryFromFirestore(uid: string, memoryId: string): Promise<void> {
  const path = `users/${uid}/memories/${memoryId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'memories', memoryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function loadTasksFromFirestore(uid: string): Promise<AgentTaskRecord[]> {
  const path = `users/${uid}/tasks`;
  try {
    const q = query(collection(db, 'users', uid, 'tasks'), where('userId', '==', uid), limit(50));
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        userId: String(data.userId || uid),
        title: String(data.title || ''),
        details: String(data.details || ''),
        toolName: String(data.toolName || 'action_plan'),
        status: (data.status || 'pending') as AgentTaskStatus,
        resultSummary: typeof data.resultSummary === 'string' ? data.resultSummary : undefined,
        createdAtMs: toMs(data.createdAt),
        updatedAtMs: toMs(data.updatedAt),
      };
    });
    items.sort((a, b) => b.createdAtMs - a.createdAtMs);
    return items;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createTaskInFirestore(
  uid: string,
  input: { id: string; title: string; details: string; toolName: string }
): Promise<AgentTaskRecord> {
  const path = `users/${uid}/tasks/${input.id}`;
  const title = input.title.trim().slice(0, 200) || 'مهمة مقترحة';
  const details = input.details.trim().slice(0, 2000);
  const toolName = input.toolName.trim().slice(0, 100) || 'action_plan';

  try {
    await setDoc(doc(db, 'users', uid, 'tasks', input.id), {
      userId: uid,
      title,
      details,
      toolName,
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const now = Date.now();
    return {
      id: input.id,
      userId: uid,
      title,
      details,
      toolName,
      status: 'pending',
      createdAtMs: now,
      updatedAtMs: now,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateTaskStatusInFirestore(
  uid: string,
  taskId: string,
  status: AgentTaskStatus,
  resultSummary?: string
): Promise<void> {
  const path = `users/${uid}/tasks/${taskId}`;
  const payload: Record<string, unknown> = {
    status,
    updatedAt: serverTimestamp(),
  };
  if (resultSummary !== undefined) {
    payload.resultSummary = resultSummary.slice(0, 4000);
  }
  try {
    await updateDoc(doc(db, 'users', uid, 'tasks', taskId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export const DEMO_MEMORIES: MemoryRecord[] = [
  {
    id: 'mem_demo_1',
    userId: 'guest',
    content: 'يفضل الردود بالعامية المصرية الذكية والعملية بدون تطويل ممل.',
    category: 'preference',
    importance: 5,
    active: true,
    createdAtMs: Date.now() - 86400000 * 3,
    updatedAtMs: Date.now() - 86400000 * 3,
  },
  {
    id: 'mem_demo_2',
    userId: 'guest',
    content: 'مهتم بتطوير تطبيقات الويب الحديثة والذكاء الاصطناعي العملي.',
    category: 'project',
    importance: 4,
    active: true,
    createdAtMs: Date.now() - 86400000 * 2,
    updatedAtMs: Date.now() - 86400000 * 2,
  },
];
