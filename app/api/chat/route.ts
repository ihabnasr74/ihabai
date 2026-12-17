import { NextRequest, NextResponse } from 'next/server';
import {
  ai,
  createConnectTimeoutSignal,
  INTERACTION_NO_RETRY_OPTIONS,
  parseGenAiError,
} from '@/lib/gemini-server';

export const dynamic = 'force-dynamic';
import {
  buildInteractionTools,
  buildSystemInstruction,
  getCairoTimeInfo,
  retrieveRelevantMemories,
  safeCalculate,
  type MemoryItem,
} from '@/lib/ihab-persona';
import {
  ALLOWED_DIALECT_TONES,
  ALLOWED_MODELS,
  ALLOWED_THINKING_LEVELS,
  DEFAULT_USER_SETTINGS,
  FALLBACK_MODEL,
  sanitizeSourceUrls,
  type AllowedModel,
  type DialectTone,
  type MemoryCategory,
  type ThinkingLevelOption,
} from '@/lib/validation';

interface IncomingMessage {
  role: 'user' | 'assistant';
  content: string;
}

interface IncomingAttachment {
  name: string;
  mimeType: string;
  base64: string;
  size: number;
}

const MAX_ATTACHMENTS = 4;
const MAX_ATTACHMENT_BYTES = 8 * 1024 * 1024;
const ALLOWED_BINARY_MIMES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
]);
const ALLOWED_TEXT_MIMES = new Set([
  'text/plain',
  'text/markdown',
  'text/csv',
  'application/json',
]);

function executeLocalTool(
  name: string,
  args: Record<string, unknown>,
  emitEvent: (payload: Record<string, unknown>) => void
): Record<string, unknown> {
  if (name === 'get_current_cairo_time') {
    const info = getCairoTimeInfo();
    emitEvent({ type: 'tool_call', name, status: 'completed', summary: info.formattedArabic });
    return info;
  }

  if (name === 'calculate_expression') {
    const expr = typeof args.expression === 'string' ? args.expression : '';
    const calc = safeCalculate(expr);
    emitEvent({
      type: 'tool_call',
      name,
      status: calc.ok ? 'completed' : 'error',
      summary: calc.ok ? `${expr} = ${calc.result}` : calc.error,
    });
    return calc;
  }

  if (name === 'save_memory') {
    const content = typeof args.content === 'string' ? args.content.trim().slice(0, 1000) : '';
    const categoryRaw = typeof args.category === 'string' ? args.category : 'fact';
    const category = (['preference', 'fact', 'project', 'relationship'].includes(categoryRaw)
      ? categoryRaw
      : 'fact') as MemoryCategory;
    const importanceRaw = typeof args.importance === 'number' ? Math.round(args.importance) : 3;
    const importance = Math.min(Math.max(importanceRaw, 1), 5);

    if (content.length >= 2) {
      emitEvent({
        type: 'memory_saved',
        memory: { content, category, importance },
      });
      emitEvent({
        type: 'tool_call',
        name,
        status: 'completed',
        summary: `حفظت في الذاكرة: ${content.slice(0, 60)}`,
      });
      return { saved: true, content, category, importance };
    }
    return { saved: false, error: 'Memory content too short' };
  }

  if (name === 'propose_agent_task') {
    const title = typeof args.title === 'string' ? args.title.trim().slice(0, 200) : 'مهمة مقترحة';
    const details = typeof args.details === 'string' ? args.details.trim().slice(0, 2000) : '';
    const toolName =
      typeof args.toolName === 'string' ? args.toolName.trim().slice(0, 100) : 'action_plan';

    emitEvent({
      type: 'agent_task',
      task: { title, details, toolName },
    });
    emitEvent({
      type: 'tool_call',
      name,
      status: 'pending_approval',
      summary: `تم اقتراح مهمة: ${title}`,
    });
    return {
      proposed: true,
      status: 'awaiting_user_approval',
      message: 'Task card rendered for user approval.',
    };
  }

  return { error: `Unknown tool: ${name}` };
}

export async function POST(req: NextRequest) {
  if (!process.env.GEMINI_API_KEY) {
    return NextResponse.json(
      { error: 'GEMINI_API_KEY is not configured on the server.' },
      { status: 500 }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const rawMessages = Array.isArray(body.messages) ? (body.messages as IncomingMessage[]) : [];
  const rawAttachments = Array.isArray(body.attachments)
    ? (body.attachments as IncomingAttachment[])
    : [];
  const rawMemories = Array.isArray(body.memories) ? (body.memories as MemoryItem[]) : [];
  const rawSettings = (body.settings && typeof body.settings === 'object'
    ? body.settings
    : {}) as Record<string, unknown>;

  if (rawMessages.length === 0) {
    return NextResponse.json({ error: 'At least one message is required.' }, { status: 400 });
  }

  if (rawAttachments.length > MAX_ATTACHMENTS) {
    return NextResponse.json(
      { error: `Maximum ${MAX_ATTACHMENTS} attachments allowed per message.` },
      { status: 400 }
    );
  }

  const model: AllowedModel = ALLOWED_MODELS.includes(rawSettings.preferredModel as AllowedModel)
    ? (rawSettings.preferredModel as AllowedModel)
    : DEFAULT_USER_SETTINGS.preferredModel;

  const thinkingLevel: ThinkingLevelOption = ALLOWED_THINKING_LEVELS.includes(
    rawSettings.thinkingLevel as ThinkingLevelOption
  )
    ? (rawSettings.thinkingLevel as ThinkingLevelOption)
    : DEFAULT_USER_SETTINGS.thinkingLevel;

  const dialectTone: DialectTone = ALLOWED_DIALECT_TONES.includes(
    rawSettings.dialectTone as DialectTone
  )
    ? (rawSettings.dialectTone as DialectTone)
    : DEFAULT_USER_SETTINGS.dialectTone;

  const enableWebSearch =
    typeof body.enableWebSearch === 'boolean'
      ? body.enableWebSearch
      : Boolean(rawSettings.webSearchEnabled ?? true);
  const enableTools = typeof body.enableTools === 'boolean' ? body.enableTools : true;
  const userName = typeof body.userName === 'string' ? body.userName.slice(0, 80) : null;

  const sanitizedMessages = rawMessages
    .slice(-20)
    .filter(
      (m) =>
        m &&
        (m.role === 'user' || m.role === 'assistant') &&
        typeof m.content === 'string' &&
        m.content.trim().length > 0
    )
    .map((m) => ({
      role: m.role,
      content: m.content.slice(0, 50000),
    }));

  if (sanitizedMessages.length === 0) {
    return NextResponse.json({ error: 'Messages cannot be empty.' }, { status: 400 });
  }

  const latestUserMessage = sanitizedMessages[sanitizedMessages.length - 1];
  const relevantMemories = retrieveRelevantMemories(latestUserMessage.content, rawMemories, 8);
  const systemInstruction = buildSystemInstruction({
    settings: { dialectTone },
    memories: relevantMemories,
    mode: 'chat',
    userName,
  });

  const latestContentBlocks: Array<Record<string, unknown>> = [];

  for (const att of rawAttachments) {
    if (!att || typeof att.base64 !== 'string' || typeof att.mimeType !== 'string') continue;
    if (att.size > MAX_ATTACHMENT_BYTES || att.base64.length > MAX_ATTACHMENT_BYTES * 1.45) {
      return NextResponse.json(
        { error: `Attachment "${att.name}" exceeds the 8MB size limit.` },
        { status: 400 }
      );
    }

    if (att.mimeType === 'application/pdf') {
      latestContentBlocks.push({
        type: 'document',
        mime_type: 'application/pdf',
        data: att.base64,
      });
    } else if (ALLOWED_BINARY_MIMES.has(att.mimeType)) {
      latestContentBlocks.push({
        type: 'image',
        mime_type: att.mimeType,
        data: att.base64,
      });
    } else if (ALLOWED_TEXT_MIMES.has(att.mimeType)) {
      const decoded = Buffer.from(att.base64, 'base64').toString('utf8').slice(0, 30000);
      latestContentBlocks.push({
        type: 'text',
        text: `[ملف مرفق: ${att.name}]\n${decoded}`,
      });
    } else {
      return NextResponse.json(
        { error: `Unsupported file type: ${att.mimeType}` },
        { status: 400 }
      );
    }
  }

  latestContentBlocks.push({
    type: 'text',
    text: latestUserMessage.content,
  });

  const historyTurns = sanitizedMessages.slice(0, -1).map((m) => ({
    type: m.role === 'user' ? ('user_input' as const) : ('model_output' as const),
    content: [{ type: 'text' as const, text: m.content }],
  }));

  let currentInput: Array<Record<string, unknown>> = [
    ...historyTurns,
    {
      type: 'user_input',
      content: latestContentBlocks,
    },
  ];

  const tools = buildInteractionTools({ enableTools, enableWebSearch });
  const effectiveThinkingLevel =
    model === 'gemini-3.5-flash-lite' ? 'minimal' : thinkingLevel;

  const encoder = new TextEncoder();
  let streamCancelled = false;

  const stream = new ReadableStream({
    async start(controller) {
      const sendSse = (payload: Record<string, unknown>) => {
        if (streamCancelled || req.signal.aborted) return;
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
        } catch {
          streamCancelled = true;
        }
      };

      try {
        sendSse({ type: 'status', status: 'thinking' });

        if (relevantMemories.length > 0) {
          sendSse({
            type: 'memories_used',
            count: relevantMemories.length,
          });
        }

        const collectedSources = new Map<string, { url: string; title?: string }>();
        let activeTools = tools;
        let activeModel: AllowedModel = model;
        let loopCount = 0;
        const maxToolLoops = 3;

        while (loopCount < maxToolLoops && !streamCancelled && !req.signal.aborted) {
          loopCount++;

          let interactionStream;
          let streamCleanup: (() => void) | null = null;
          for (let attempt = 0; attempt < 3; attempt++) {
            const currentThinking =
              activeModel === 'gemini-3.5-flash-lite' ? 'minimal' : effectiveThinkingLevel;
            const connectCtrl = createConnectTimeoutSignal(req.signal, 35000);
            try {
              interactionStream = await ai.interactions.create(
                {
                  model: activeModel,
                  input: currentInput as never,
                  system_instruction: systemInstruction,
                  tools: activeTools.length > 0 ? (activeTools as never) : undefined,
                  generation_config: {
                    thinking_level: currentThinking,
                  },
                  stream: true,
                  store: false,
                },
                {
                  ...INTERACTION_NO_RETRY_OPTIONS,
                  signal: connectCtrl.signal,
                }
              );
              // Headers opened: stop the initial-connect timer, keep parent abort propagation until stream ends
              connectCtrl.clearTimer();
              streamCleanup = connectCtrl.cleanup;
              break;
            } catch (createErr) {
              connectCtrl.cleanup();
              if (streamCancelled || req.signal.aborted) {
                throw createErr;
              }
              const parsed = parseGenAiError(createErr);
              const isRetryable = parsed.isQuotaOrRateLimit || parsed.statusCode === 404;
              if (!isRetryable || attempt === 2) {
                throw createErr;
              }

              const hasGoogleSearch = activeTools.some((t) => t.type === 'google_search');
              if (hasGoogleSearch && attempt === 0) {
                activeTools = activeTools.filter((t) => t.type !== 'google_search');
                sendSse({
                  type: 'tool_call',
                  name: 'google_search',
                  status: 'error',
                  summary: 'بحث الويب وصل للحد الأقصى حالياً — جاري الإكمال بدون بحث',
                });
              } else if (activeModel !== FALLBACK_MODEL) {
                activeModel = FALLBACK_MODEL;
                sendSse({
                  type: 'tool_call',
                  name: 'model_fallback',
                  status: 'completed',
                  summary: 'تم التحويل تلقائياً إلى Gemini 3.5 Lite لتفادي حد الاستخدام',
                });
              } else {
                throw createErr;
              }
            }
          }

          if (!interactionStream) {
            throw new Error('تعذر بدء الاتصال بالنموذج.');
          }

          let completedSteps: Array<Record<string, unknown>> = [];

          try {
            for await (const event of interactionStream) {
              if (streamCancelled || req.signal.aborted) break;
              if (
                event.event_type === 'step.delta' &&
                event.delta?.type === 'text' &&
                event.delta.text
              ) {
                sendSse({ type: 'delta', text: event.delta.text });
              } else if (event.event_type === 'interaction.completed' && event.interaction?.steps) {
                completedSteps = event.interaction.steps as unknown as Array<Record<string, unknown>>;
              }
            }
          } finally {
            streamCleanup?.();
          }

          if (streamCancelled || req.signal.aborted) break;

          for (const step of completedSteps) {
            if (step.type === 'model_output' && Array.isArray(step.content)) {
              for (const block of step.content as Array<Record<string, unknown>>) {
                if (block.type === 'text' && Array.isArray(block.annotations)) {
                  for (const ann of block.annotations as Array<Record<string, unknown>>) {
                    if (ann.type === 'url_citation' && typeof ann.url === 'string') {
                      const safeUrls = sanitizeSourceUrls([ann.url]);
                      if (safeUrls.length > 0 && !collectedSources.has(safeUrls[0])) {
                        collectedSources.set(safeUrls[0], {
                          url: safeUrls[0],
                          title: typeof ann.title === 'string' ? ann.title : undefined,
                        });
                      }
                    }
                  }
                }
              }
            }
          }

          const functionCalls = completedSteps.filter((step) => step.type === 'function_call');

          if (functionCalls.length === 0) {
            break;
          }

          const resultSteps = functionCalls.map((call) => {
            const callName = typeof call.name === 'string' ? call.name : '';
            const callId = typeof call.id === 'string' ? call.id : '';
            const rawArgs =
              call.arguments && typeof call.arguments === 'object'
                ? (call.arguments as Record<string, unknown>)
                : {};
            const output = executeLocalTool(callName, rawArgs, sendSse);
            return {
              type: 'function_result',
              call_id: callId,
              name: callName,
              result: JSON.stringify(output),
            };
          });

          currentInput = [...currentInput, ...completedSteps, ...resultSteps];
        }

        if (!streamCancelled && !req.signal.aborted) {
          if (collectedSources.size > 0) {
            sendSse({
              type: 'sources',
              sources: Array.from(collectedSources.values()),
            });
          }

          sendSse({ type: 'done' });
        }
      } catch (err) {
        const parsed = parseGenAiError(err);
        console.error('IHAB AI Chat API Error:', parsed.statusCode ?? '', parsed.message);
        const message = parsed.isQuotaOrRateLimit
          ? 'تم الوصول للحد الأقصى لطلبات الذكاء الاصطناعي حالياً. جرب تاني بعد لحظات.'
          : parsed.message || 'حصلت مشكلة في الاتصال بالذكاء الاصطناعي.';
        sendSse({ type: 'error', message });
      } finally {
        if (!streamCancelled) {
          try {
            controller.close();
          } catch {
            // ignore if already closed
          }
        }
      }
    },
    cancel() {
      streamCancelled = true;
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    },
  });
}
