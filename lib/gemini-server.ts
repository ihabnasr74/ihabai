import { GoogleGenAI } from '@google/genai';

export const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

export const liveAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

export const INTERACTION_NO_RETRY_OPTIONS = {
  retries: { strategy: 'none' as const },
};

export function createConnectTimeoutSignal(
  parentSignal: AbortSignal | undefined,
  timeoutMs: number
): { signal: AbortSignal; clearTimer: () => void; cleanup: () => void } {
  const controller = new AbortController();
  const onParentAbort = () => controller.abort(parentSignal?.reason);

  if (parentSignal) {
    if (parentSignal.aborted) {
      controller.abort(parentSignal.reason);
    } else {
      parentSignal.addEventListener('abort', onParentAbort, { once: true });
    }
  }

  const timer = setTimeout(() => {
    controller.abort(new Error('انتهت مهلة الاتصال بنموذج الذكاء الاصطناعي.'));
  }, timeoutMs);

  const clearTimer = () => {
    clearTimeout(timer);
  };

  const cleanup = () => {
    clearTimeout(timer);
    parentSignal?.removeEventListener('abort', onParentAbort);
  };

  return { signal: controller.signal, clearTimer, cleanup };
}

export interface ParsedGenAiError {
  statusCode?: number;
  status?: string;
  message: string;
  isQuotaOrRateLimit: boolean;
}

export function parseGenAiError(err: unknown): ParsedGenAiError {
  const errObj = (err && typeof err === 'object' ? err : {}) as Record<string, unknown>;
  const dataContainer = (
    errObj.data$ && typeof errObj.data$ === 'object' ? errObj.data$ : {}
  ) as Record<string, unknown>;
  const nestedError = (
    dataContainer.error && typeof dataContainer.error === 'object' ? dataContainer.error : {}
  ) as Record<string, unknown>;

  const statusCode =
    typeof errObj.statusCode === 'number'
      ? errObj.statusCode
      : typeof nestedError.code === 'number'
        ? nestedError.code
        : typeof errObj.status === 'number'
          ? errObj.status
          : undefined;

  const status =
    typeof nestedError.status === 'string'
      ? nestedError.status
      : typeof errObj.status === 'string'
        ? errObj.status
        : undefined;

  const rawMessage =
    typeof nestedError.message === 'string'
      ? nestedError.message
      : err instanceof Error
        ? err.message
        : 'Unexpected Gemini API error.';

  const lower = `${status ?? ''} ${rawMessage}`.toLowerCase();
  const isQuotaOrRateLimit =
    statusCode === 429 ||
    lower.includes('resource_exhausted') ||
    lower.includes('exceeded your current quota') ||
    lower.includes('rate-limit') ||
    lower.includes('rate limit');

  return {
    statusCode,
    status,
    message: rawMessage,
    isQuotaOrRateLimit,
  };
}
