import { NextRequest, NextResponse } from 'next/server';
import {
  ai,
  createConnectTimeoutSignal,
  INTERACTION_NO_RETRY_OPTIONS,
  parseGenAiError,
} from '@/lib/gemini-server';
import { ALLOWED_MODELS, FALLBACK_MODEL, sanitizeSourceUrls, type AllowedModel } from '@/lib/validation';

export const dynamic = 'force-dynamic';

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
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const title = typeof body.title === 'string' ? body.title.trim().slice(0, 200) : '';
  const details = typeof body.details === 'string' ? body.details.trim().slice(0, 2000) : '';
  const toolName = typeof body.toolName === 'string' ? body.toolName.trim().slice(0, 100) : '';
  const requestedModel: AllowedModel = ALLOWED_MODELS.includes(body.model as AllowedModel)
    ? (body.model as AllowedModel)
    : FALLBACK_MODEL;

  if (!title) {
    return NextResponse.json({ error: 'Task title is required.' }, { status: 400 });
  }

  const systemInstruction = `أنت إيهاب (IHAB AI)، مساعد مصري ذكي. المستخدم وافق دلوقتي على تنفيذ مهمة محددة.
نفذ المهمة بشكل عملي ومباشر ومنظم جداً باستخدام Markdown، واكتب النتيجة بالعامية المصرية الطبيعية الممزوجة بمصطلحات واضحة.`;
  const inputPrompt = `المهمة المعتمدة: ${title}\nالأداة/النوع: ${toolName || 'action_plan'}\nالتفاصيل: ${details || title}\n\nنفذ المهمة وقدم النتيجة النهائية جاهزة للاستخدام.`;

  const connectTimeout = createConnectTimeoutSignal(req.signal, 35000);
  try {
    let interaction;
    let searchFallbackNote = '';

    try {
      interaction = await ai.interactions.create(
        {
          model: requestedModel,
          system_instruction: systemInstruction,
          input: inputPrompt,
          tools: [{ type: 'google_search' }],
          store: false,
        },
        {
          ...INTERACTION_NO_RETRY_OPTIONS,
          signal: connectTimeout.signal,
        }
      );
    } catch (searchErr) {
      const parsed = parseGenAiError(searchErr);
      if (!parsed.isQuotaOrRateLimit && parsed.statusCode !== 404) {
        throw searchErr;
      }
      interaction = await ai.interactions.create(
        {
          model: FALLBACK_MODEL,
          system_instruction: systemInstruction,
          input: inputPrompt,
          store: false,
        },
        {
          ...INTERACTION_NO_RETRY_OPTIONS,
          signal: connectTimeout.signal,
        }
      );
      searchFallbackNote =
        '> ملاحظة: تم تنفيذ المهمة مباشرة بدون بحث الويب الحي لأن حصة البحث وصلت للحد الأقصى مؤقتاً.\n\n';
    }

    const sources: Array<{ url: string; title?: string }> = [];
    for (const step of interaction.steps ?? []) {
      if (step.type === 'model_output') {
        for (const block of step.content ?? []) {
          if (block.type === 'text') {
            for (const ann of block.annotations ?? []) {
              if (ann.type === 'url_citation' && ann.url) {
                const valid = sanitizeSourceUrls([ann.url]);
                if (valid.length > 0) {
                  sources.push({ url: valid[0], title: ann.title });
                }
              }
            }
          }
        }
      }
    }

    const resultSummary = `${searchFallbackNote}${interaction.output_text || 'تم تنفيذ المهمة بنجاح.'}`.slice(
      0,
      4000
    );
    return NextResponse.json({
      resultSummary,
      sources,
    });
  } catch (err) {
    const parsed = parseGenAiError(err);
    console.error('Agent task execution error:', parsed.statusCode ?? '', parsed.message);
    return NextResponse.json(
      {
        error: parsed.isQuotaOrRateLimit
          ? 'تم الوصول للحد الأقصى لطلبات الذكاء الاصطناعي حالياً. جرب تاني بعد لحظات.'
          : parsed.message || 'Failed to execute agent task.',
      },
      { status: parsed.statusCode || 500 }
    );
  } finally {
    connectTimeout.cleanup();
  }
}
