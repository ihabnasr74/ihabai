import { NextRequest, NextResponse } from 'next/server';
import { ai, INTERACTION_NO_RETRY_OPTIONS, parseGenAiError } from '@/lib/gemini-server';
import { ALLOWED_MEMORY_CATEGORIES, type MemoryCategory } from '@/lib/validation';

interface ExtractedMemory {
  content: string;
  category: MemoryCategory;
  importance: number;
}

export async function POST(req: NextRequest) {
  if (!process.env.GEMINI_API_KEY) {
    return NextResponse.json({ memories: [] });
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const userMessage = typeof body.userMessage === 'string' ? body.userMessage.slice(0, 4000) : '';
  const assistantMessage =
    typeof body.assistantMessage === 'string' ? body.assistantMessage.slice(0, 4000) : '';
  const existingMemories = Array.isArray(body.existingMemories)
    ? (body.existingMemories as Array<{ content?: string }>)
        .map((m) => (typeof m.content === 'string' ? m.content : ''))
        .filter(Boolean)
        .slice(0, 30)
    : [];

  if (!userMessage.trim()) {
    return NextResponse.json({ memories: [] });
  }

  try {
    const prompt = `Analyze this conversation turn between a user and IHAB AI.
Extract 0 to 2 durable, high-value long-term facts, preferences, or ongoing projects about the user that would be useful to remember in future conversations (e.g., name, job, city, tech stack, personal preferences, goals).
Do NOT extract temporary greetings, one-off questions, or anything already covered by existing memories.
Write each memory concisely in natural Arabic or English matching the user's phrasing.

Existing memories:
${existingMemories.length > 0 ? existingMemories.map((m) => `- ${m}`).join('\n') : '(none)'}

User message: ${userMessage}
Assistant reply: ${assistantMessage}`;

    const interaction = await ai.interactions.create(
      {
        model: 'gemini-3.5-flash-lite',
        input: prompt,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              memories: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    content: { type: 'string' },
                    category: {
                      type: 'string',
                      enum: ['preference', 'fact', 'project', 'relationship'],
                    },
                    importance: { type: 'integer' },
                  },
                  required: ['content', 'category', 'importance'],
                },
              },
            },
            required: ['memories'],
          },
        },
      },
      {
        ...INTERACTION_NO_RETRY_OPTIONS,
        timeout_ms: 15000,
        signal: req.signal,
      }
    );

    const rawJson = interaction.output_text?.trim() || '{"memories":[]}';
    const parsed = JSON.parse(rawJson) as { memories?: ExtractedMemory[] };
    const clean = (parsed.memories ?? [])
      .filter((m) => m && typeof m.content === 'string' && m.content.trim().length >= 3)
      .slice(0, 2)
      .map((m) => ({
        content: m.content.trim().slice(0, 1000),
        category: ALLOWED_MEMORY_CATEGORIES.includes(m.category) ? m.category : 'fact',
        importance: Math.min(Math.max(Math.round(Number(m.importance) || 3), 1), 5),
      }));

    return NextResponse.json({ memories: clean });
  } catch (err) {
    const parsed = parseGenAiError(err);
    console.error('Memory extraction failed:', parsed.statusCode ?? '', parsed.message);
    return NextResponse.json({ memories: [] });
  }
}
