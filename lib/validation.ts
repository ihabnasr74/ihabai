export const VALIDATION_LIMITS = {
  idPattern: /^[a-zA-Z0-9_-]+$/,
  idMaxLength: 128,
  displayNameMaxLength: 120,
  emailMaxLength: 254,
  conversationTitleMaxLength: 160,
  conversationPreviewMaxLength: 300,
  messageContentMaxLength: 50000,
  attachmentNamesMaxItems: 5,
  attachmentNameMaxLength: 255,
  sourceUrlsMaxItems: 15,
  sourceUrlMaxLength: 1024,
  memoryContentMinLength: 2,
  memoryContentMaxLength: 1000,
  taskTitleMaxLength: 200,
  taskDetailsMaxLength: 2000,
  taskToolNameMaxLength: 100,
  taskResultMaxLength: 4000,
} as const;

export const ALLOWED_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3.8-flash',
  'gemini-4-hydrogen',
] as const;
export type AllowedModel = (typeof ALLOWED_MODELS)[number];
export const FALLBACK_MODEL: AllowedModel = 'gemini-3.5-flash-lite';

export const ALLOWED_THINKING_LEVELS = ['low', 'medium', 'high'] as const;
export type ThinkingLevelOption = (typeof ALLOWED_THINKING_LEVELS)[number];

export const ALLOWED_VOICES = ['Zephyr', 'Puck', 'Charon', 'Kore', 'Fenrir'] as const;
export type VoiceOption = (typeof ALLOWED_VOICES)[number];

export const ALLOWED_DIALECT_TONES = ['cairo-chill', 'cairo-smart', 'tech-buddy'] as const;
export type DialectTone = (typeof ALLOWED_DIALECT_TONES)[number];

export const ALLOWED_MEMORY_CATEGORIES = ['preference', 'fact', 'project', 'relationship'] as const;
export type MemoryCategory = (typeof ALLOWED_MEMORY_CATEGORIES)[number];

export const ALLOWED_TASK_STATUSES = ['pending', 'approved', 'executed', 'dismissed'] as const;
export type AgentTaskStatus = (typeof ALLOWED_TASK_STATUSES)[number];

export interface UserSettings {
  preferredModel: AllowedModel;
  thinkingLevel: ThinkingLevelOption;
  voiceName: VoiceOption;
  autoMemory: boolean;
  webSearchEnabled: boolean;
  dialectTone: DialectTone;
}

export const DEFAULT_USER_SETTINGS: UserSettings = {
  preferredModel: 'gemini-3.5-flash-lite',
  thinkingLevel: 'low',
  voiceName: 'Zephyr',
  autoMemory: true,
  webSearchEnabled: false,
  dialectTone: 'cairo-chill',
};

export function isValidId(id: string): boolean {
  return (
    typeof id === 'string' &&
    id.length >= 1 &&
    id.length <= VALIDATION_LIMITS.idMaxLength &&
    VALIDATION_LIMITS.idPattern.test(id)
  );
}

export function sanitizeTitle(input: string): string {
  const cleaned = input.trim().replace(/\s+/g, ' ');
  if (!cleaned) return 'محادثة جديدة';
  return cleaned.slice(0, VALIDATION_LIMITS.conversationTitleMaxLength);
}

export function sanitizePreview(input: string): string {
  const cleaned = input.trim().replace(/\s+/g, ' ');
  return cleaned.slice(0, VALIDATION_LIMITS.conversationPreviewMaxLength);
}

export function sanitizeMessageContent(input: string): string {
  return input.slice(0, VALIDATION_LIMITS.messageContentMaxLength);
}

export function sanitizeAttachmentNames(names: string[]): string[] {
  return names
    .filter((n) => typeof n === 'string' && n.trim().length > 0)
    .slice(0, VALIDATION_LIMITS.attachmentNamesMaxItems)
    .map((n) => n.trim().slice(0, VALIDATION_LIMITS.attachmentNameMaxLength));
}

export function sanitizeSourceUrls(urls: string[]): string[] {
  return urls
    .filter((u) => {
      if (typeof u !== 'string') return false;
      try {
        const parsed = new URL(u);
        return parsed.protocol === 'http:' || parsed.protocol === 'https:';
      } catch {
        return false;
      }
    })
    .slice(0, VALIDATION_LIMITS.sourceUrlsMaxItems)
    .map((u) => u.slice(0, VALIDATION_LIMITS.sourceUrlMaxLength));
}

export function sanitizeMemoryContent(input: string): string {
  const trimmed = input.trim();
  return trimmed.slice(0, VALIDATION_LIMITS.memoryContentMaxLength);
}

export function validateUserProfilePayload(
  payload: Record<string, unknown>,
  expectedUid: string
): { valid: boolean; reason?: string } {
  const required = [
    'uid',
    'preferredModel',
    'thinkingLevel',
    'voiceName',
    'autoMemory',
    'webSearchEnabled',
    'dialectTone',
    'createdAt',
    'updatedAt',
  ];
  const allowed = new Set([...required, 'displayName', 'email']);

  for (const key of required) {
    if (!(key in payload)) return { valid: false, reason: `Missing required field: ${key}` };
  }
  for (const key of Object.keys(payload)) {
    if (!allowed.has(key)) return { valid: false, reason: `Unexpected shadow field: ${key}` };
  }
  if (typeof payload.uid !== 'string' || !isValidId(payload.uid) || payload.uid !== expectedUid) {
    return { valid: false, reason: 'Identity mismatch or invalid uid' };
  }
  if (!ALLOWED_MODELS.includes(payload.preferredModel as AllowedModel)) {
    return { valid: false, reason: 'Invalid preferredModel' };
  }
  if (!ALLOWED_THINKING_LEVELS.includes(payload.thinkingLevel as ThinkingLevelOption)) {
    return { valid: false, reason: 'Invalid thinkingLevel' };
  }
  if (!ALLOWED_VOICES.includes(payload.voiceName as VoiceOption)) {
    return { valid: false, reason: 'Invalid voiceName' };
  }
  if (typeof payload.autoMemory !== 'boolean' || typeof payload.webSearchEnabled !== 'boolean') {
    return { valid: false, reason: 'Invalid boolean preference' };
  }
  if (!ALLOWED_DIALECT_TONES.includes(payload.dialectTone as DialectTone)) {
    return { valid: false, reason: 'Invalid dialectTone' };
  }
  if (
    'displayName' in payload &&
    (typeof payload.displayName !== 'string' ||
      payload.displayName.length > VALIDATION_LIMITS.displayNameMaxLength)
  ) {
    return { valid: false, reason: 'Invalid displayName' };
  }
  if (
    'email' in payload &&
    (typeof payload.email !== 'string' || payload.email.length > VALIDATION_LIMITS.emailMaxLength)
  ) {
    return { valid: false, reason: 'Invalid email' };
  }
  return { valid: true };
}

export function validateAgentTaskTransition(
  currentStatus: AgentTaskStatus,
  nextStatus: AgentTaskStatus
): boolean {
  if (currentStatus === 'executed' || currentStatus === 'dismissed') {
    return false;
  }
  if (currentStatus === 'pending') {
    return nextStatus === 'approved' || nextStatus === 'executed' || nextStatus === 'dismissed';
  }
  if (currentStatus === 'approved') {
    return nextStatus === 'executed' || nextStatus === 'dismissed';
  }
  return false;
}
