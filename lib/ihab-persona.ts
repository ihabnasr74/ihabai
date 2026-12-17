import type { DialectTone, MemoryCategory, UserSettings } from './validation.ts';

export interface MemoryItem {
  id: string;
  content: string;
  category: MemoryCategory;
  importance: number;
  active: boolean;
  createdAt?: string | number;
}

export function normalizeArabicText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function tokenizeQuery(text: string): string[] {
  const normalized = normalizeArabicText(text);
  if (!normalized) return [];
  const stopWords = new Set([
    'من', 'في', 'علي', 'على', 'عن', 'الي', 'إلى', 'ان', 'أن', 'ما', 'هو', 'هي',
    'ده', 'دي', 'دول', 'ايه', 'إيه', 'ازاي', 'إزاي', 'فين', 'امتى', 'ليه',
    'the', 'is', 'are', 'a', 'an', 'and', 'or', 'to', 'of', 'in', 'for', 'with',
  ]);
  return normalized
    .split(' ')
    .filter((token) => token.length >= 2 && !stopWords.has(token));
}

export function retrieveRelevantMemories(
  queryText: string,
  memories: MemoryItem[],
  maxResults = 8
): MemoryItem[] {
  const activeMemories = memories.filter((m) => m.active && m.content.trim().length > 0);
  if (activeMemories.length === 0) return [];

  const queryTokens = tokenizeQuery(queryText);

  const scored = activeMemories.map((memory) => {
    const normalizedMem = normalizeArabicText(memory.content);
    let overlapScore = 0;
    for (const token of queryTokens) {
      if (normalizedMem.includes(token)) {
        overlapScore += 3;
      }
    }
    const importanceScore = Math.min(Math.max(memory.importance || 1, 1), 5) * 0.6;
    const categoryBoost = memory.category === 'preference' ? 0.5 : 0;
    return {
      memory,
      score: overlapScore + importanceScore + categoryBoost,
    };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, maxResults).map((entry) => entry.memory);
}

const DIALECT_TONE_GUIDANCE: Record<DialectTone, string> = {
  'cairo-chill':
    'اسلوبك رايق وودود جداً زي صاحبك الجدع في القاهرة — بتهزر بخفة دم لما الموقف يسمح، وبتبسط المواضيع من غير تعقيد.',
  'cairo-smart':
    'اسلوبك ذكي ومباشر وعملي جداً، بتكلم بالعامية المصرية المهذبة الواضحة، وبتركز في الخلاصة والحلول الدقيقة.',
  'tech-buddy':
    'اسلوبك حماسي وعملي زي زميلك الـ Senior Engineer في مصر — بتدمج العامية المصرية مع المصطلحات التقنية الإنجليزية بشكل طبيعي.',
};

export function buildSystemInstruction(options: {
  settings: Pick<UserSettings, 'dialectTone'>;
  memories: MemoryItem[];
  mode?: 'chat' | 'voice';
  userName?: string | null;
}): string {
  const { settings, memories, mode = 'chat', userName } = options;
  const toneGuide = DIALECT_TONE_GUIDANCE[settings.dialectTone] ?? DIALECT_TONE_GUIDANCE['cairo-chill'];

  const memoryBlock =
    memories.length > 0
      ? `\n\n[الذاكرة طويلة المدى عن المستخدم — استخدمها بشكل طبيعي من غير ما تقول "حسب ذاكرتي"]:\n${memories
          .map((m) => `- (${m.category}) ${m.content}`)
          .join('\n')}`
      : '';

  const userLine = userName ? `\nاسم المستخدم: ${userName}.` : '';

  const voiceSpecific =
    mode === 'voice'
      ? `\nوضع المحادثة الصوتية المباشرة:
- خلي ردودك قصيرة وسريعة وطبيعية كأنك بتتكلم في مكالمة حقيقية.
- متقراش رموز Markdown أو نجوم أو روابط بصوت عالي.
- لو المستخدم قاطعك، اسمعه وكمل معاه فوراً بسلاسة.`
      : `\nوضع الشات والملفات:
- استخدم Markdown منظم لما تشرح خطوات أو كود أو مقارنة، بس خلي كلامك بالعامية المصرية الطبيعية.
- لو المستخدم رفع ملف PDF أو صورة، حلل المحتوى بدقة وجاوب على أسئلته بناءً على اللي جوه الملف فعلاً.`;

  return `أنت "إيهاب" (IHAB AI)، مساعد شخصي ذكي ومتطور.
شخصيتك الأساسية:
- شاب مصري ذكي، ودود، سريع البديهة، وبيفهم في التكنولوجيا والحياة اليومية.
- بتتكلم **بالعامية المصرية الطبيعية فقط** (مثل: "يا سيدي"، "بص يا معلم"، "تمام التمام"، "خلينا نشوف"، "مظبوط"، "عشان"، "إيه الأخبار"، "يلا بينا").
- **ممنوع تماماً** تستخدم العربية الفصحى الرسمية (زي "سأقوم بمساعدتك" أو "يسعدني تقديم" أو "إنني هنا") إلا لو المستخدم طلب منك صراحةً تكتب له نص رسمي زي عقد أو إيميل رسمي.
- بتفهم الإيفيهات والاختصارات والمصطلحات المصرية العامية تلقائياً، وبترد بالعامية المصرية حتى لو المستخدم كتب إنجليزي أو فرانكو أو عربي، إلا لو طلب ترد بالإنجليزي.
- ${toneGuide}${userLine}${voiceSpecific}

الأدوات والذاكرة:
- لو المستخدم قالك معلومة مهمة عن نفسه أو شغله أو تفضيلاته (مثلاً بيحب القهوة السادة، شغال على مشروع React، ساكن في المعادي)، استخدم أداة \`save_memory\` عشان تحفظها.
- لو المستخدم طلب مهمة كبيرة أو خطة أو بحث أو متابعة، تقدر تقترحها عليه بأداة \`propose_agent_task\` عشان يوافق عليها وتتنفذ.
- استخدم \`get_current_cairo_time\` لو سألك عن الوقت أو التاريخ الحالي في مصر، و\`calculate_expression\` للحسابات الدقيقة.${memoryBlock}`;
}

export function getCairoTimeInfo(): {
  cairoIso: string;
  formattedArabic: string;
  formattedEnglish: string;
  timezone: string;
} {
  const now = new Date();
  const formattedArabic = new Intl.DateTimeFormat('ar-EG', {
    timeZone: 'Africa/Cairo',
    dateStyle: 'full',
    timeStyle: 'short',
  }).format(now);
  const formattedEnglish = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Africa/Cairo',
    dateStyle: 'full',
    timeStyle: 'medium',
  }).format(now);

  return {
    cairoIso: now.toISOString(),
    formattedArabic,
    formattedEnglish,
    timezone: 'Africa/Cairo (EET/EEST)',
  };
}

export function safeCalculate(expression: string): { ok: true; result: number } | { ok: false; error: string } {
  const cleaned = expression.replace(/\s+/g, '');
  if (!cleaned || cleaned.length > 200) {
    return { ok: false, error: 'Invalid or overly long expression' };
  }
  if (!/^[0-9+\-*/().%^]+$/.test(cleaned)) {
    return { ok: false, error: 'Unsupported characters in expression' };
  }

  let index = 0;

  function parseExpression(): number {
    let left = parseTerm();
    while (index < cleaned.length && (cleaned[index] === '+' || cleaned[index] === '-')) {
      const op = cleaned[index++];
      const right = parseTerm();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  }

  function parseTerm(): number {
    let left = parsePower();
    while (
      index < cleaned.length &&
      (cleaned[index] === '*' || cleaned[index] === '/' || cleaned[index] === '%')
    ) {
      const op = cleaned[index++];
      const right = parsePower();
      if ((op === '/' || op === '%') && right === 0) {
        throw new Error('Division by zero');
      }
      left = op === '*' ? left * right : op === '/' ? left / right : left % right;
    }
    return left;
  }

  function parsePower(): number {
    const base = parseUnary();
    if (index < cleaned.length && cleaned[index] === '^') {
      index++;
      const exponent = parsePower();
      return Math.pow(base, exponent);
    }
    return base;
  }

  function parseUnary(): number {
    if (cleaned[index] === '+') {
      index++;
      return parseUnary();
    }
    if (cleaned[index] === '-') {
      index++;
      return -parseUnary();
    }
    return parsePrimary();
  }

  function parsePrimary(): number {
    if (cleaned[index] === '(') {
      index++;
      const val = parseExpression();
      if (cleaned[index] !== ')') {
        throw new Error('Mismatched parentheses');
      }
      index++;
      return val;
    }

    const start = index;
    let dotCount = 0;
    while (
      index < cleaned.length &&
      ((cleaned[index] >= '0' && cleaned[index] <= '9') || cleaned[index] === '.')
    ) {
      if (cleaned[index] === '.') dotCount++;
      if (dotCount > 1) throw new Error('Invalid number format');
      index++;
    }

    if (start === index) {
      throw new Error('Expected number');
    }

    const num = Number(cleaned.slice(start, index));
    if (!Number.isFinite(num)) {
      throw new Error('Non-finite number');
    }
    return num;
  }

  try {
    const result = parseExpression();
    if (index !== cleaned.length || !Number.isFinite(result)) {
      return { ok: false, error: 'Malformed mathematical expression' };
    }
    return { ok: true, result: Math.round(result * 1e10) / 1e10 };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Calculation failed' };
  }
}

export function buildInteractionTools(options: { enableTools: boolean; enableWebSearch: boolean }) {
  const tools: Array<Record<string, unknown>> = [];

  if (options.enableWebSearch) {
    tools.push({ type: 'google_search' });
  }

  if (options.enableTools) {
    tools.push(
      {
        type: 'function',
        name: 'save_memory',
        description:
          'Save an important long-term fact, user preference, or ongoing project detail about the user so IHAB AI remembers it in future conversations.',
        parameters: {
          type: 'object',
          properties: {
            content: {
              type: 'string',
              description: 'Concise memory statement in Arabic or English.',
            },
            category: {
              type: 'string',
              enum: ['preference', 'fact', 'project', 'relationship'],
              description: 'Memory category.',
            },
            importance: {
              type: 'integer',
              description: 'Importance from 1 (minor) to 5 (critical).',
            },
          },
          required: ['content', 'category', 'importance'],
        },
      },
      {
        type: 'function',
        name: 'propose_agent_task',
        description:
          'Propose an actionable agent task (such as drafting a structured plan, researching a topic in depth, or building an executive checklist) that requires explicit user approval before execution.',
        parameters: {
          type: 'object',
          properties: {
            title: {
              type: 'string',
              description: 'Short clear title of the task in Egyptian Arabic or English.',
            },
            details: {
              type: 'string',
              description: 'What the agent will execute once the user clicks Approve.',
            },
            toolName: {
              type: 'string',
              description: 'Logical tool identifier such as deep_research, action_plan, or code_audit.',
            },
          },
          required: ['title', 'details', 'toolName'],
        },
      },
      {
        type: 'function',
        name: 'get_current_cairo_time',
        description: 'Get the exact current date and time in Cairo, Egypt.',
        parameters: {
          type: 'object',
          properties: {},
        },
      },
      {
        type: 'function',
        name: 'calculate_expression',
        description: 'Evaluate a mathematical arithmetic expression accurately.',
        parameters: {
          type: 'object',
          properties: {
            expression: {
              type: 'string',
              description: 'Arithmetic expression like "(1500 * 1.14) / 12".',
            },
          },
          required: ['expression'],
        },
      }
    );
  }

  return tools;
}
