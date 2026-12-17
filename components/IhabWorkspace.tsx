'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { Check, ChevronDown, Menu, Mic, Settings } from 'lucide-react';
import { auth, logOutUser, signInWithGoogle } from '@/lib/firebase';
import {
  addMessageToFirestore,
  createConversationInFirestore,
  createMemoryInFirestore,
  createSafeId,
  createTaskInFirestore,
  deleteConversationFromFirestore,
  deleteMemoryFromFirestore,
  DEMO_MEMORIES,
  ensureUserProfile,
  loadConversationsFromFirestore,
  loadMemoriesFromFirestore,
  loadMessagesFromFirestore,
  loadTasksFromFirestore,
  saveUserSettingsToFirestore,
  updateConversationInFirestore,
  updateMemoryInFirestore,
  updateTaskStatusInFirestore,
  type AgentTaskRecord,
  type ChatSource,
  type ConversationRecord,
  type MemoryRecord,
  type MessageRecord,
} from '@/lib/ihab-store';
import {
  ALLOWED_MODELS,
  DEFAULT_USER_SETTINGS,
  sanitizeTitle,
  type MemoryCategory,
  type UserSettings,
} from '@/lib/validation';
import { AiOrb, type OrbState } from './AiOrb';
import { ChatView, type LiveToolNotice } from './ChatView';
import { Composer, type PendingAttachment } from './Composer';
import { CosmicBackdrop } from './CosmicBackdrop';
import { ErrorBoundary } from './ErrorBoundary';
import { MemoryPanel } from './MemoryPanel';
import { SettingsModal } from './SettingsModal';
import { Sidebar, type WorkspacePanel } from './Sidebar';
import { TasksPanel } from './TasksPanel';
import { VoiceOverlay } from './VoiceOverlay';

const GUEST_STORAGE_KEY = 'ihab_ai_guest_workspace_v1';

interface GuestSnapshot {
  conversations: ConversationRecord[];
  messagesByConv: Record<string, MessageRecord[]>;
  memories: MemoryRecord[];
  tasks: AgentTaskRecord[];
  settings: UserSettings;
}

const MODEL_SHORT_LABELS: Record<UserSettings['preferredModel'], string> = {
  'gemini-3.5-flash-lite': 'Gemini 3.5 Lite',
  'gemini-3.8-flash': 'Gemini 3.8 Flash',
  'gemini-4-hydrogen': 'Gemini 4 Flash',
};

function IhabWorkspaceInner() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [settings, setSettings] = useState<UserSettings>(DEFAULT_USER_SETTINGS);
  const [conversations, setConversations] = useState<ConversationRecord[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [messagesByConv, setMessagesByConv] = useState<Record<string, MessageRecord[]>>({});
  const [memories, setMemories] = useState<MemoryRecord[]>(DEMO_MEMORIES);
  const [tasks, setTasks] = useState<AgentTaskRecord[]>([]);

  const [activePanel, setActivePanel] = useState<WorkspacePanel>('chat');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [modelMenuOpen, setModelMenuOpen] = useState(false);
  const [openFileSignal, setOpenFileSignal] = useState(0);

  const [toolsEnabled, setToolsEnabled] = useState(true);
  const [webSearchEnabled, setWebSearchEnabled] = useState<boolean>(
    DEFAULT_USER_SETTINGS.webSearchEnabled
  );

  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingText, setStreamingText] = useState('');
  const [streamingSources, setStreamingSources] = useState<ChatSource[]>([]);
  const [liveTools, setLiveTools] = useState<LiveToolNotice[]>([]);
  const [memoriesUsedCount, setMemoriesUsedCount] = useState(0);
  const [executingTaskId, setExecutingTaskId] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);
  const modelMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (modelMenuRef.current && !modelMenuRef.current.contains(e.target as Node)) {
        setModelMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);

      if (nextUser) {
        try {
          const [profileSettings, convs, mems, loadedTasks] = await Promise.all([
            ensureUserProfile(nextUser),
            loadConversationsFromFirestore(nextUser.uid),
            loadMemoriesFromFirestore(nextUser.uid),
            loadTasksFromFirestore(nextUser.uid),
          ]);
          setSettings(profileSettings);
          setWebSearchEnabled(profileSettings.webSearchEnabled);
          setConversations(convs);
          setMemories(mems);
          setTasks(loadedTasks);
          setActiveConversationId(null);
          setMessagesByConv({});
        } catch (err) {
          console.error('Failed loading Firestore workspace:', err);
          setErrorBanner('حصلت مشكلة أثناء تحميل بياناتك من السحابة.');
        }
      } else {
        try {
          const saved = localStorage.getItem(GUEST_STORAGE_KEY);
          if (saved) {
            const parsed = JSON.parse(saved) as Partial<GuestSnapshot>;
            if (Array.isArray(parsed.conversations)) setConversations(parsed.conversations);
            if (parsed.messagesByConv && typeof parsed.messagesByConv === 'object') {
              setMessagesByConv(parsed.messagesByConv);
            }
            if (Array.isArray(parsed.memories) && parsed.memories.length > 0) {
              setMemories(parsed.memories);
            } else {
              setMemories(DEMO_MEMORIES);
            }
            if (Array.isArray(parsed.tasks)) setTasks(parsed.tasks);
            if (parsed.settings) {
              const safeModel = ALLOWED_MODELS.includes(parsed.settings.preferredModel)
                ? parsed.settings.preferredModel
                : DEFAULT_USER_SETTINGS.preferredModel;
              const safeSettings: UserSettings = {
                ...DEFAULT_USER_SETTINGS,
                ...parsed.settings,
                preferredModel: safeModel,
              };
              setSettings(safeSettings);
              setWebSearchEnabled(safeSettings.webSearchEnabled);
            }
          }
        } catch {
          // ignore
        }
      }
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!authReady || user) return;
    try {
      const payload: GuestSnapshot = {
        conversations: conversations.slice(0, 30),
        messagesByConv,
        memories: memories.slice(0, 50),
        tasks: tasks.slice(0, 30),
        settings,
      };
      localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // ignore
    }
  }, [authReady, user, conversations, messagesByConv, memories, tasks, settings]);

  useEffect(() => {
    if (!user || !activeConversationId) return;
    if (messagesByConv[activeConversationId]) return;

    let cancelled = false;
    loadMessagesFromFirestore(user.uid, activeConversationId)
      .then((loaded) => {
        if (!cancelled) {
          setMessagesByConv((prev) => ({ ...prev, [activeConversationId]: loaded }));
        }
      })
      .catch((err) => {
        console.error('Failed loading conversation messages:', err);
      });

    return () => {
      cancelled = true;
    };
  }, [user, activeConversationId, messagesByConv]);

  const activeMessages = useMemo(() => {
    if (!activeConversationId) return [];
    return messagesByConv[activeConversationId] ?? [];
  }, [activeConversationId, messagesByConv]);

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeConversationId) ?? null,
    [conversations, activeConversationId]
  );

  const orbState: OrbState = errorBanner
    ? 'error'
    : isStreaming
      ? streamingText
        ? 'speaking'
        : 'thinking'
      : 'idle';

  const handleSignIn = async () => {
    try {
      setErrorBanner(null);
      await signInWithGoogle();
    } catch (err) {
      console.error('Sign in failed:', err);
      setErrorBanner('تعذر تسجيل الدخول بجوجل. تأكد إن النوافذ المنبثقة مسموحة.');
    }
  };

  const handleSignOut = async () => {
    try {
      await logOutUser();
      setConversations([]);
      setMessagesByConv({});
      setActiveConversationId(null);
      setMemories(DEMO_MEMORIES);
      setTasks([]);
    } catch (err) {
      console.error('Sign out failed:', err);
    }
  };

  const handleAddMemory = useCallback(
    async (input: { content: string; category: MemoryCategory; importance: number }) => {
      const id = createSafeId('mem');
      const now = Date.now();
      const duplicate = memories.some(
        (m) => m.content.trim().toLowerCase() === input.content.trim().toLowerCase()
      );
      if (duplicate) return;

      if (user) {
        try {
          const created = await createMemoryInFirestore(user.uid, {
            id,
            content: input.content,
            category: input.category,
            importance: input.importance,
            sourceConversationId: activeConversationId ?? undefined,
          });
          setMemories((prev) => [created, ...prev]);
        } catch (err) {
          console.error('Failed saving memory:', err);
        }
      } else {
        setMemories((prev) => [
          {
            id,
            userId: 'guest',
            content: input.content,
            category: input.category,
            importance: input.importance,
            active: true,
            createdAtMs: now,
            updatedAtMs: now,
          },
          ...prev,
        ]);
      }
    },
    [memories, user, activeConversationId]
  );

  const handleToggleMemory = async (id: string, active: boolean) => {
    setMemories((prev) =>
      prev.map((m) => (m.id === id ? { ...m, active, updatedAtMs: Date.now() } : m))
    );
    if (user) {
      try {
        await updateMemoryInFirestore(user.uid, id, { active });
      } catch (err) {
        console.error('Failed updating memory:', err);
      }
    }
  };

  const handleDeleteMemory = async (id: string) => {
    setMemories((prev) => prev.filter((m) => m.id !== id));
    if (user) {
      try {
        await deleteMemoryFromFirestore(user.uid, id);
      } catch (err) {
        console.error('Failed deleting memory:', err);
      }
    }
  };

  const handleCreateTask = useCallback(
    async (input: { title: string; details: string; toolName: string }) => {
      const id = createSafeId('task');
      const now = Date.now();
      if (user) {
        try {
          const created = await createTaskInFirestore(user.uid, { id, ...input });
          setTasks((prev) => [created, ...prev]);
        } catch (err) {
          console.error('Failed creating task:', err);
        }
      } else {
        setTasks((prev) => [
          {
            id,
            userId: 'guest',
            title: input.title,
            details: input.details,
            toolName: input.toolName,
            status: 'pending',
            createdAtMs: now,
            updatedAtMs: now,
          },
          ...prev,
        ]);
      }
    },
    [user]
  );

  const handleApproveAndExecuteTask = async (task: AgentTaskRecord) => {
    if (executingTaskId) return;
    setExecutingTaskId(task.id);
    setErrorBanner(null);

    setTasks((prev) =>
      prev.map((t) => (t.id === task.id ? { ...t, status: 'approved', updatedAtMs: Date.now() } : t))
    );
    if (user && task.status === 'pending') {
      try {
        await updateTaskStatusInFirestore(user.uid, task.id, 'approved');
      } catch (err) {
        console.error('Failed approving task:', err);
      }
    }

    try {
      const res = await fetch('/api/agent/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: task.title,
          details: task.details,
          toolName: task.toolName,
          model: settings.preferredModel,
        }),
      });
      const data = (await res.json()) as { resultSummary?: string; error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'تعذر تنفيذ المهمة.');
      }

      const resultSummary = data.resultSummary || 'تم التنفيذ بنجاح.';
      setTasks((prev) =>
        prev.map((t) =>
          t.id === task.id
            ? { ...t, status: 'executed', resultSummary, updatedAtMs: Date.now() }
            : t
        )
      );
      if (user) {
        await updateTaskStatusInFirestore(user.uid, task.id, 'executed', resultSummary);
      }
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'حصلت مشكلة أثناء تنفيذ المهمة.');
    } finally {
      setExecutingTaskId(null);
    }
  };

  const handleDismissTask = async (taskId: string) => {
    setTasks((prev) =>
      prev.map((t) => (t.id === taskId ? { ...t, status: 'dismissed', updatedAtMs: Date.now() } : t))
    );
    if (user) {
      try {
        await updateTaskStatusInFirestore(user.uid, taskId, 'dismissed');
      } catch (err) {
        console.error('Failed dismissing task:', err);
      }
    }
  };

  const handleSendMessage = async (text: string, attachments: PendingAttachment[]) => {
    if (isStreaming) return;
    setErrorBanner(null);
    setActivePanel('chat');

    let convId = activeConversationId;
    const attachmentNames = attachments.map((a) => a.name);
    const now = Date.now();

    if (!convId) {
      convId = createSafeId('conv');
      const title = sanitizeTitle(text);
      if (user) {
        try {
          const created = await createConversationInFirestore(user.uid, convId, title, 'chat');
          setConversations((prev) => [created, ...prev]);
        } catch (err) {
          setErrorBanner('تعذر إنشاء محادثة جديدة في السحابة.');
          console.error(err);
          return;
        }
      } else {
        setConversations((prev) => [
          {
            id: convId!,
            userId: 'guest',
            title,
            lastMessagePreview: text.slice(0, 120),
            messageCount: 0,
            mode: 'chat',
            createdAtMs: now,
            updatedAtMs: now,
          },
          ...prev,
        ]);
      }
      setActiveConversationId(convId);
    }

    const userMsgId = createSafeId('msg');
    const userMsg: MessageRecord = {
      id: userMsgId,
      userId: user?.uid || 'guest',
      conversationId: convId,
      role: 'user',
      content: text,
      attachmentNames: attachmentNames.length > 0 ? attachmentNames : undefined,
      createdAtMs: now,
    };

    const existingMsgs = messagesByConv[convId] ?? [];
    const updatedThread = [...existingMsgs, userMsg];
    setMessagesByConv((prev) => ({ ...prev, [convId!]: updatedThread }));

    if (user) {
      try {
        await addMessageToFirestore(user.uid, convId, {
          id: userMsgId,
          role: 'user',
          content: text,
          attachmentNames,
        });
      } catch (err) {
        console.error('Failed persisting user message:', err);
      }
    }

    setIsStreaming(true);
    setStreamingText('');
    setStreamingSources([]);
    setLiveTools([]);
    setMemoriesUsedCount(0);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    let accumulated = '';
    let collectedSources: ChatSource[] = [];
    let streamErrorMessage: string | null = null;
    let timedOut = false;
    let inactivityTimer: ReturnType<typeof setTimeout> | null = null;

    const resetInactivityTimer = () => {
      if (inactivityTimer) clearTimeout(inactivityTimer);
      inactivityTimer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, 45000);
    };

    resetInactivityTimer();

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          messages: updatedThread.map((m) => ({ role: m.role, content: m.content })),
          attachments: attachments.map((a) => ({
            name: a.name,
            mimeType: a.mimeType,
            base64: a.base64,
            size: a.size,
          })),
          settings,
          memories: memories.filter((m) => m.active),
          enableTools: toolsEnabled,
          enableWebSearch: webSearchEnabled,
          userName: user?.displayName || null,
        }),
      });

      if (!response.ok || !response.body) {
        const errData = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(errData.error || 'تعذر الاتصال بخادم المحادثة.');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        resetInactivityTimer();
        buffer += decoder.decode(value, { stream: true });

        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed.startsWith('data:')) continue;
          const jsonStr = trimmed.slice(5).trim();
          if (!jsonStr) continue;

          let evt: Record<string, unknown>;
          try {
            evt = JSON.parse(jsonStr) as Record<string, unknown>;
          } catch {
            continue;
          }

          if (evt.type === 'delta' && typeof evt.text === 'string') {
            accumulated += evt.text;
            setStreamingText(accumulated);
          } else if (evt.type === 'memories_used' && typeof evt.count === 'number') {
            setMemoriesUsedCount(evt.count);
          } else if (evt.type === 'tool_call' && typeof evt.summary === 'string') {
            setLiveTools((prev) => [
              ...prev,
              {
                id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                name: String(evt.name || 'tool'),
                summary: evt.summary as string,
              },
            ]);
          } else if (evt.type === 'memory_saved' && evt.memory) {
            void handleAddMemory(
              evt.memory as { content: string; category: MemoryCategory; importance: number }
            );
          } else if (evt.type === 'agent_task' && evt.task) {
            void handleCreateTask(
              evt.task as { title: string; details: string; toolName: string }
            );
          } else if (evt.type === 'sources' && Array.isArray(evt.sources)) {
            collectedSources = evt.sources as ChatSource[];
            setStreamingSources(collectedSources);
          } else if (evt.type === 'error' && typeof evt.message === 'string') {
            streamErrorMessage = evt.message;
            setErrorBanner(evt.message);
          }
        }
      }
    } catch (err) {
      if (timedOut) {
        streamErrorMessage =
          'انتهت مهلة انتظار الرد. جرب تبعت رسالتك تاني أو اختار نموذج Gemini 3.5 Lite السريع.';
        setErrorBanner(streamErrorMessage);
      } else if ((err as Error)?.name !== 'AbortError') {
        streamErrorMessage =
          err instanceof Error ? err.message : 'حصل خطأ في الاتصال بالذكاء الاصطناعي.';
        setErrorBanner(streamErrorMessage);
      }
    } finally {
      if (inactivityTimer) clearTimeout(inactivityTimer);
      setIsStreaming(false);
      abortControllerRef.current = null;

      if (accumulated.trim()) {
        const assistantMsgId = createSafeId('msg');
        const sourceUrls = collectedSources.map((s) => s.url);
        const assistantMsg: MessageRecord = {
          id: assistantMsgId,
          userId: user?.uid || 'guest',
          conversationId: convId,
          role: 'assistant',
          content: accumulated,
          sourceUrls: sourceUrls.length > 0 ? sourceUrls : undefined,
          createdAtMs: Date.now(),
        };

        const finalThread = [...updatedThread, assistantMsg];
        setMessagesByConv((prev) => ({ ...prev, [convId!]: finalThread }));
        setConversations((prev) =>
          prev
            .map((c) =>
              c.id === convId
                ? {
                    ...c,
                    lastMessagePreview: accumulated.slice(0, 140),
                    messageCount: finalThread.length,
                    updatedAtMs: Date.now(),
                  }
                : c
            )
            .sort((a, b) => b.updatedAtMs - a.updatedAtMs)
        );

        if (user) {
          try {
            await Promise.all([
              addMessageToFirestore(user.uid, convId, {
                id: assistantMsgId,
                role: 'assistant',
                content: accumulated,
                sourceUrls,
              }),
              updateConversationInFirestore(user.uid, convId, {
                lastMessagePreview: accumulated,
                messageCount: finalThread.length,
              }),
            ]);
          } catch (err) {
            console.error('Failed saving assistant message:', err);
          }
        }

        if (settings.autoMemory) {
          fetch('/api/memory/extract', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              userMessage: text,
              assistantMessage: accumulated,
              existingMemories: memories.slice(0, 20),
            }),
          })
            .then((r) => r.json())
            .then(
              (data: {
                memories?: Array<{ content: string; category: MemoryCategory; importance: number }>;
              }) => {
                for (const mem of data.memories ?? []) {
                  void handleAddMemory(mem);
                }
              }
            )
            .catch(() => {
              // ignore background extraction errors
            });
        }
      } else {
        const fallbackAssistantText = streamErrorMessage
          ? `⚠️ تعذر إكمال الرد حالياً:\n\n${streamErrorMessage}`
          : 'تم إيقاف الرد قبل اكتماله. جرب تبعت رسالتك تاني.';

        const errorMsgRecord: MessageRecord = {
          id: createSafeId('msg'),
          userId: user?.uid || 'guest',
          conversationId: convId,
          role: 'assistant',
          content: fallbackAssistantText,
          createdAtMs: Date.now(),
        };

        const finalThread = [...updatedThread, errorMsgRecord];
        setMessagesByConv((prev) => ({ ...prev, [convId!]: finalThread }));
        setConversations((prev) =>
          prev
            .map((c) =>
              c.id === convId
                ? {
                    ...c,
                    lastMessagePreview: fallbackAssistantText.slice(0, 140),
                    messageCount: finalThread.length,
                    updatedAtMs: Date.now(),
                  }
                : c
            )
            .sort((a, b) => b.updatedAtMs - a.updatedAtMs)
        );
      }

      setStreamingText('');
      setStreamingSources([]);
      setLiveTools([]);
    }
  };

  const handleStopStreaming = () => {
    abortControllerRef.current?.abort();
  };

  const handleDeleteConversation = async (id: string) => {
    setConversations((prev) => prev.filter((c) => c.id !== id));
    setMessagesByConv((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
    if (activeConversationId === id) {
      setActiveConversationId(null);
    }
    if (user) {
      try {
        await deleteConversationFromFirestore(user.uid, id);
      } catch (err) {
        console.error('Failed deleting conversation:', err);
      }
    }
  };

  const handleUpdateSettings = async (next: UserSettings) => {
    setSettings(next);
    setWebSearchEnabled(next.webSearchEnabled);
    if (user) {
      try {
        await saveUserSettingsToFirestore(user.uid, next);
      } catch (err) {
        console.error('Failed saving settings:', err);
      }
    }
  };

  const handleExportConversations = () => {
    const data = conversations.map((c) => ({
      ...c,
      messages: messagesByConv[c.id] ?? [],
    }));
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ihab-ai-conversations-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleClearAllConversations = async () => {
    const ids = conversations.map((c) => c.id);
    setConversations([]);
    setMessagesByConv({});
    setActiveConversationId(null);
    if (user) {
      await Promise.all(ids.map((id) => deleteConversationFromFirestore(user.uid, id)));
    }
  };

  const handleVoiceClose = async (
    transcriptLog: Array<{ role: 'user' | 'assistant'; text: string }>
  ) => {
    setVoiceOpen(false);
    if (transcriptLog.length === 0) return;

    const convId = createSafeId('conv');
    const firstUserText =
      transcriptLog.find((t) => t.role === 'user')?.text || 'مكالمة صوتية مع إيهاب';
    const title = sanitizeTitle(`مكالمة: ${firstUserText}`);
    const now = Date.now();

    const newMessages: MessageRecord[] = transcriptLog.map((t, idx) => ({
      id: createSafeId(`vmsg${idx}`),
      userId: user?.uid || 'guest',
      conversationId: convId,
      role: t.role,
      content: t.text,
      createdAtMs: now + idx,
    }));

    const lastPreview = newMessages[newMessages.length - 1]?.content.slice(0, 140) || '';

    setConversations((prev) => [
      {
        id: convId,
        userId: user?.uid || 'guest',
        title,
        lastMessagePreview: lastPreview,
        messageCount: newMessages.length,
        mode: 'voice',
        createdAtMs: now,
        updatedAtMs: now,
      },
      ...prev,
    ]);
    setMessagesByConv((prev) => ({ ...prev, [convId]: newMessages }));
    setActiveConversationId(convId);
    setActivePanel('chat');

    if (user) {
      try {
        await createConversationInFirestore(user.uid, convId, title, 'voice');
        for (const msg of newMessages) {
          await addMessageToFirestore(user.uid, convId, {
            id: msg.id,
            role: msg.role,
            content: msg.content,
          });
        }
        await updateConversationInFirestore(user.uid, convId, {
          lastMessagePreview: lastPreview,
          messageCount: newMessages.length,
        });
      } catch (err) {
        console.error('Failed saving voice transcript:', err);
      }
    }
  };

  const pendingTaskCount = tasks.filter(
    (t) => t.status === 'pending' || t.status === 'approved'
  ).length;

  const isEmptyChat = activeMessages.length === 0 && !isStreaming && !streamingText;

  const composerElement = (
    <Composer
      onSend={(t, atts) => void handleSendMessage(t, atts)}
      isStreaming={isStreaming}
      onStopStreaming={handleStopStreaming}
      webSearchEnabled={webSearchEnabled}
      onToggleWebSearch={() => setWebSearchEnabled((prev) => !prev)}
      toolsEnabled={toolsEnabled}
      onToggleTools={() => setToolsEnabled((prev) => !prev)}
      onOpenVoice={() => setVoiceOpen(true)}
      openFileSignal={openFileSignal}
      variant={isEmptyChat ? 'hero' : 'docked'}
    />
  );

  return (
    <div
      dir="ltr"
      className="relative h-screen w-full overflow-hidden bg-[#060714] text-[#F5F7FF] flex"
    >
      <CosmicBackdrop />
      <div className="fixed inset-0 ihab-grain z-40" aria-hidden="true" />
      <div className="fixed inset-0 ihab-vignette z-40" aria-hidden="true" />

      {/* Left Sidebar matching OrionAI primary layout */}
      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        user={user}
        authReady={authReady}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
        conversations={conversations}
        activeConversationId={activeConversationId}
        onSelectConversation={setActiveConversationId}
        onNewChat={() => setActiveConversationId(null)}
        onDeleteConversation={handleDeleteConversation}
        activePanel={activePanel}
        onSelectPanel={setActivePanel}
        onOpenVoice={() => setVoiceOpen(true)}
        onOpenFileAnalyzer={() => {
          setActivePanel('chat');
          setOpenFileSignal((n) => n + 1);
        }}
        onActivateWebSearch={() => {
          setActivePanel('chat');
          setWebSearchEnabled(true);
        }}
        onOpenSettings={() => setSettingsOpen(true)}
        memoryCount={memories.filter((m) => m.active).length}
        pendingTaskCount={pendingTaskCount}
      />

      {/* Main Workspace Canvas */}
      <main className="relative z-10 flex-1 flex flex-col min-w-0 h-full">
        <header className="flex items-center justify-between gap-4 px-4 sm:px-6 py-3 border-b border-white/[0.06] bg-[#060714]/65 backdrop-blur-xl relative z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="فتح القائمة الجانبية"
              className="lg:hidden min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#9AA3C2] hover:text-[#F5F7FF] hover:bg-white/[0.08] transition-colors shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="hidden sm:block">
              <AiOrb state={orbState} size="compact" />
            </div>

            <div dir="auto" className="min-w-0 text-left">
              <div className="text-sm font-semibold text-[#F5F7FF] truncate">
                {activePanel === 'memory'
                  ? 'الذاكرة طويلة المدى'
                  : activePanel === 'tasks'
                    ? 'نظام الوكيل والمهام'
                    : activeConversation?.title || 'IHAB AI'}
              </div>
              {!user && authReady && (
                <div className="hidden sm:block text-[11px] text-[#9AA3C2] truncate">
                  وضع المعاينة المحلي · سجل بجوجل لحفظ محادثاتك سحابياً
                </div>
              )}
            </div>
          </div>

          {/* Top-right OrionAI Model Selector + Voice + Settings */}
          <div className="flex items-center gap-2 shrink-0">
            <div ref={modelMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setModelMenuOpen((prev) => !prev)}
                aria-expanded={modelMenuOpen}
                aria-label="اختيار نموذج الذكاء الاصطناعي"
                className="min-h-[40px] px-3.5 py-2 rounded-xl glass-panel border border-white/[0.12] hover:border-[#8B5CF6]/55 text-xs font-medium text-[#F5F7FF] flex items-center gap-2 transition-all whitespace-nowrap shrink-0"
              >
                <span className="font-[family-name:var(--font-display)]">
                  {MODEL_SHORT_LABELS[settings.preferredModel]}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-[#9AA3C2]" />
              </button>

              {modelMenuOpen && (
                <div
                  dir="rtl"
                  className="absolute right-0 mt-2 w-60 rounded-2xl glass-panel border border-[#8B5CF6]/40 shadow-[0_12px_36px_rgba(6,7,20,0.85)] p-1.5 space-y-1 z-50"
                >
                  {ALLOWED_MODELS.map((modelId) => {
                    const selected = settings.preferredModel === modelId;
                    return (
                      <button
                        key={modelId}
                        type="button"
                        onClick={() => {
                          void handleUpdateSettings({ ...settings, preferredModel: modelId });
                          setModelMenuOpen(false);
                        }}
                        className={`w-full px-3 py-2.5 rounded-xl text-right text-xs flex items-center justify-between gap-2 transition-colors ${
                          selected
                            ? 'bg-[#8B5CF6]/25 text-[#F5F7FF] font-semibold'
                            : 'text-[#9AA3C2] hover:bg-white/[0.06] hover:text-[#F5F7FF]'
                        }`}
                      >
                        <div>
                          <div>{MODEL_SHORT_LABELS[modelId]}</div>
                          <div className="text-[11px] text-[#9AA3C2]/80 mt-0.5">
                            {modelId === 'gemini-3.5-flash-lite'
                              ? 'فائق السرعة (الافتراضي)'
                              : modelId === 'gemini-3.8-flash'
                                ? 'متطور وعميق'
                                : 'متوازن (حصة محدودة)'}
                          </div>
                        </div>
                        {selected && <Check className="w-4 h-4 text-[#22D3EE] shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setVoiceOpen(true)}
              className="min-h-[40px] px-3.5 py-2 rounded-xl glass-panel border border-[#22D3EE]/30 text-xs font-medium text-[#F5F7FF] hover:border-[#22D3EE]/65 hover:bg-[#22D3EE]/12 flex items-center gap-2 transition-all whitespace-nowrap shrink-0"
            >
              <Mic className="w-3.5 h-3.5 text-[#22D3EE] shrink-0" />
              <span className="hidden sm:inline">صوت مباشر</span>
            </button>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label="فتح الإعدادات"
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl glass-panel border border-white/[0.1] text-[#9AA3C2] hover:text-[#F5F7FF] hover:border-[#8B5CF6]/50 transition-all"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </header>

        <AnimatePresence mode="wait">
          {activePanel === 'memory' ? (
            <MemoryPanel
              key="panel-memory"
              memories={memories}
              onAddMemory={handleAddMemory}
              onToggleMemory={handleToggleMemory}
              onDeleteMemory={handleDeleteMemory}
              onBackToChat={() => setActivePanel('chat')}
            />
          ) : activePanel === 'tasks' ? (
            <TasksPanel
              key="panel-tasks"
              tasks={tasks}
              executingTaskId={executingTaskId}
              onCreateTask={handleCreateTask}
              onApproveAndExecuteTask={handleApproveAndExecuteTask}
              onDismissTask={handleDismissTask}
              onBackToChat={() => setActivePanel('chat')}
            />
          ) : (
            <ChatView
              key="panel-chat"
              messages={activeMessages}
              streamingText={streamingText}
              streamingSources={streamingSources}
              liveTools={liveTools}
              isStreaming={isStreaming}
              orbState={orbState}
              errorBanner={errorBanner}
              onDismissError={() => setErrorBanner(null)}
              onQuickPrompt={(prompt) => void handleSendMessage(prompt, [])}
              onOpenVoice={() => setVoiceOpen(true)}
              tasks={tasks}
              executingTaskId={executingTaskId}
              onApproveAndExecuteTask={handleApproveAndExecuteTask}
              onDismissTask={handleDismissTask}
              memoriesUsedCount={memoriesUsedCount}
              composerSlot={composerElement}
            />
          )}
        </AnimatePresence>
      </main>

      <VoiceOverlay
        isOpen={voiceOpen}
        onClose={(log) => void handleVoiceClose(log)}
        settings={settings}
        memories={memories}
        userName={user?.displayName || null}
        onSaveMemory={(m) => void handleAddMemory(m)}
        onProposeTask={(t) => void handleCreateTask(t)}
      />

      <SettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        onUpdateSettings={(next) => void handleUpdateSettings(next)}
        onExportConversations={handleExportConversations}
        onClearAllConversations={() => void handleClearAllConversations()}
        conversationCount={conversations.length}
      />
    </div>
  );
}

export function IhabWorkspace() {
  return (
    <ErrorBoundary>
      <IhabWorkspaceInner />
    </ErrorBoundary>
  );
}
