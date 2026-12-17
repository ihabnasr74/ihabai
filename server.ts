import http from 'node:http';
import { parse } from 'node:url';
import next from 'next';
import { WebSocketServer, WebSocket } from 'ws';
import {
  Modality,
  Type,
  type FunctionDeclaration,
  type LiveServerMessage,
} from '@google/genai';
import { liveAi } from './lib/gemini-server.ts';
import {
  buildSystemInstruction,
  getCairoTimeInfo,
  retrieveRelevantMemories,
  safeCalculate,
  type MemoryItem,
} from './lib/ihab-persona.ts';
import {
  ALLOWED_DIALECT_TONES,
  ALLOWED_VOICES,
  DEFAULT_USER_SETTINGS,
  type DialectTone,
  type MemoryCategory,
  type VoiceOption,
} from './lib/validation.ts';

const dev = process.env.NODE_ENV !== 'production';
const hostname = '0.0.0.0';
const port = Number(process.env.PORT || 3000);

const app = next({ dev, hostname, port });
const handle = app.getRequestHandler();

const liveTools: FunctionDeclaration[] = [
  {
    name: 'save_memory',
    description:
      'Save an important long-term fact, preference, or project detail about the user for future sessions.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        content: { type: Type.STRING, description: 'Concise memory statement.' },
        category: {
          type: Type.STRING,
          description: 'One of: preference, fact, project, relationship',
        },
        importance: { type: Type.INTEGER, description: 'Importance 1 to 5.' },
      },
      required: ['content', 'category', 'importance'],
    },
  },
  {
    name: 'propose_agent_task',
    description:
      'Propose an actionable task (research, checklist, action plan) for the user to approve in the UI.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING, description: 'Short task title.' },
        details: { type: Type.STRING, description: 'Detailed description of what will be executed.' },
        toolName: { type: Type.STRING, description: 'Logical tool name like deep_research or action_plan.' },
      },
      required: ['title', 'details', 'toolName'],
    },
  },
  {
    name: 'get_current_cairo_time',
    description: 'Get the exact current date and time in Cairo, Egypt.',
    parameters: {
      type: Type.OBJECT,
      properties: {},
    },
  },
  {
    name: 'calculate_expression',
    description: 'Evaluate a mathematical arithmetic expression.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        expression: { type: Type.STRING, description: 'Arithmetic expression e.g. 250*12' },
      },
      required: ['expression'],
    },
  },
];

function safeSend(ws: WebSocket, payload: Record<string, unknown>) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

app.prepare().then(() => {
  const server = http.createServer((req, res) => {
    const parsedUrl = parse(req.url || '/', true);
    handle(req, res, parsedUrl);
  });

  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (req, socket, head) => {
    const parsedUrl = parse(req.url || '/', true);
    if (parsedUrl.pathname === '/api/live') {
      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit('connection', ws, req);
      });
    } else {
      socket.destroy();
    }
  });

  wss.on('connection', (clientWs) => {
    let liveSession: Awaited<ReturnType<typeof liveAi.live.connect>> | null = null;
    let isClosed = false;
    let connecting = false;

    const cleanup = () => {
      isClosed = true;
      if (liveSession) {
        try {
          liveSession.close();
        } catch {
          // ignore
        }
        liveSession = null;
      }
    };

    const startLiveSession = async (setupPayload: Record<string, unknown>) => {
      if (connecting || liveSession || isClosed) return;
      connecting = true;

      if (!process.env.GEMINI_API_KEY) {
        safeSend(clientWs, {
          type: 'error',
          message: 'GEMINI_API_KEY is not configured on the server.',
        });
        cleanup();
        clientWs.close();
        return;
      }

      const voiceName: VoiceOption = ALLOWED_VOICES.includes(setupPayload.voiceName as VoiceOption)
        ? (setupPayload.voiceName as VoiceOption)
        : DEFAULT_USER_SETTINGS.voiceName;

      const dialectTone: DialectTone = ALLOWED_DIALECT_TONES.includes(
        setupPayload.dialectTone as DialectTone
      )
        ? (setupPayload.dialectTone as DialectTone)
        : DEFAULT_USER_SETTINGS.dialectTone;

      const rawMemories = Array.isArray(setupPayload.memories)
        ? (setupPayload.memories as MemoryItem[])
        : [];
      const relevantMemories = retrieveRelevantMemories('', rawMemories, 8);
      const userName =
        typeof setupPayload.userName === 'string' ? setupPayload.userName.slice(0, 80) : null;

      const systemInstruction = buildSystemInstruction({
        settings: { dialectTone },
        memories: relevantMemories,
        mode: 'voice',
        userName,
      });

      try {
        const session = await liveAi.live.connect({
          model: 'gemini-4-live',
          config: {
            responseModalities: [Modality.AUDIO],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName },
              },
            },
            inputAudioTranscription: {},
            outputAudioTranscription: {},
            tools: [{ functionDeclarations: liveTools }],
            systemInstruction,
          },
          callbacks: {
            onopen: () => {
              safeSend(clientWs, { type: 'ready', voiceName });
            },
            onmessage: (message: LiveServerMessage) => {
              if (isClosed) return;
              const content = message.serverContent;

              if (content?.interrupted) {
                safeSend(clientWs, { type: 'interrupted' });
              }

              if (content?.inputTranscription?.text) {
                safeSend(clientWs, {
                  type: 'inputTranscript',
                  text: content.inputTranscription.text,
                });
              }

              if (content?.outputTranscription?.text) {
                safeSend(clientWs, {
                  type: 'outputTranscript',
                  text: content.outputTranscription.text,
                });
              }

              for (const part of content?.modelTurn?.parts ?? []) {
                if (part.inlineData?.data) {
                  safeSend(clientWs, {
                    type: 'audio',
                    data: part.inlineData.data,
                  });
                }
              }

              if (content?.turnComplete) {
                safeSend(clientWs, { type: 'turnComplete' });
              }

              if (message.toolCall?.functionCalls && message.toolCall.functionCalls.length > 0) {
                const functionResponses = message.toolCall.functionCalls.map((call) => {
                  const args = (call.args || {}) as Record<string, unknown>;
                  let result: Record<string, unknown> = { ok: true };

                  if (call.name === 'get_current_cairo_time') {
                    result = getCairoTimeInfo();
                  } else if (call.name === 'calculate_expression') {
                    const expr = typeof args.expression === 'string' ? args.expression : '';
                    result = safeCalculate(expr);
                  } else if (call.name === 'save_memory') {
                    const memContent =
                      typeof args.content === 'string' ? args.content.trim().slice(0, 1000) : '';
                    const catRaw = typeof args.category === 'string' ? args.category : 'fact';
                    const category = (['preference', 'fact', 'project', 'relationship'].includes(
                      catRaw
                    )
                      ? catRaw
                      : 'fact') as MemoryCategory;
                    const importance = Math.min(
                      Math.max(Math.round(Number(args.importance) || 3), 1),
                      5
                    );
                    if (memContent.length >= 2) {
                      safeSend(clientWs, {
                        type: 'memory_saved',
                        memory: { content: memContent, category, importance },
                      });
                      result = { saved: true, content: memContent };
                    } else {
                      result = { saved: false };
                    }
                  } else if (call.name === 'propose_agent_task') {
                    const title =
                      typeof args.title === 'string'
                        ? args.title.trim().slice(0, 200)
                        : 'مهمة مقترحة';
                    const details =
                      typeof args.details === 'string' ? args.details.trim().slice(0, 2000) : '';
                    const toolName =
                      typeof args.toolName === 'string'
                        ? args.toolName.trim().slice(0, 100)
                        : 'action_plan';
                    safeSend(clientWs, {
                      type: 'agent_task',
                      task: { title, details, toolName },
                    });
                    result = { proposed: true, status: 'awaiting_user_approval' };
                  }

                  return {
                    id: call.id,
                    name: call.name,
                    response: result,
                  };
                });

                try {
                  session.sendToolResponse({ functionResponses });
                } catch (toolErr) {
                  console.error('Failed sending live tool response:', toolErr);
                }
              }
            },
            onerror: (err) => {
              console.error('Gemini Live session error:', err);
              safeSend(clientWs, {
                type: 'error',
                message: 'حصل خطأ في اتصال الصوت المباشر.',
              });
            },
            onclose: () => {
              safeSend(clientWs, { type: 'closed' });
              cleanup();
            },
          },
        });

        if (isClosed) {
          session.close();
          return;
        }
        liveSession = session;
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Unable to start Gemini Live session.';
        console.error('Failed to connect Gemini Live:', message);
        safeSend(clientWs, {
          type: 'error',
          message,
        });
        cleanup();
      }
    };

    clientWs.on('message', (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(raw.toString()) as Record<string, unknown>;
      } catch {
        return;
      }

      if (msg.type === 'setup') {
        void startLiveSession(msg);
      } else if (msg.type === 'audio' && typeof msg.data === 'string' && liveSession) {
        try {
          liveSession.sendRealtimeInput({
            audio: {
              data: msg.data,
              mimeType: 'audio/pcm;rate=16000',
            },
          });
        } catch (err) {
          console.error('Failed sending audio frame:', err);
        }
      } else if (msg.type === 'text' && typeof msg.text === 'string' && liveSession) {
        try {
          liveSession.sendRealtimeInput({ text: msg.text.slice(0, 2000) });
        } catch (err) {
          console.error('Failed sending text frame:', err);
        }
      } else if (msg.type === 'close') {
        cleanup();
        clientWs.close();
      }
    });

    clientWs.on('close', () => {
      cleanup();
    });

    clientWs.on('error', () => {
      cleanup();
    });
  });

  server.on('error', (err) => {
    console.error('HTTP server error:', err);
    process.exit(1);
  });

  const shutdown = () => {
    wss.close();
    server.close(() => {
      process.exit(0);
    });
    setTimeout(() => process.exit(0), 2000).unref();
  };

  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);

  server.listen(port, hostname, () => {
    console.log(`> IHAB AI ready on http://${hostname}:${port}`);
  });
}).catch((err) => {
  console.error('Failed to prepare Next.js server:', err);
  process.exit(1);
});
