import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  isValidId,
  sanitizeAttachmentNames,
  sanitizeSourceUrls,
  validateAgentTaskTransition,
  validateUserProfilePayload,
} from './lib/validation';

test('firestore.rules includes default-deny safety net and Eight Pillars primitives', () => {
  const rulesPath = path.join(process.cwd(), 'firestore.rules');
  const rules = fs.readFileSync(rulesPath, 'utf8');

  assert.match(rules, /rules_version\s*=\s*'2';/);
  assert.match(rules, /match\s+\/\{document=\*\*\}\s*\{\s*allow read, write:\s*if false;/);
  assert.match(rules, /request\.auth\.token\.email_verified == true/);
  assert.match(rules, /allow list:\s*if false;/);
  assert.match(rules, /exists\(\/databases\/\$\(database\)\/documents\/users\/\$\(userId\)\/conversations\/\$\(conversationId\)\)/);
  assert.match(rules, /!\(existing\(\)\.status in \['executed', 'dismissed'\]\)/);
});

test('Dirty Dozen: rejects identity spoofing, shadow fields, ID poisoning, and terminal bypass', () => {
  const baseProfile = {
    uid: 'user_abc123',
    preferredModel: 'gemini-3.5-flash-lite',
    thinkingLevel: 'medium',
    voiceName: 'Zephyr',
    autoMemory: true,
    webSearchEnabled: true,
    dialectTone: 'cairo-chill',
    createdAt: '2026-12-16T00:00:00Z',
    updatedAt: '2026-12-16T00:00:00Z',
  };

  assert.equal(validateUserProfilePayload(baseProfile, 'user_abc123').valid, true);
  assert.equal(validateUserProfilePayload({ ...baseProfile, uid: 'user_other' }, 'user_abc123').valid, false);
  assert.equal(validateUserProfilePayload({ ...baseProfile, isAdmin: true }, 'user_abc123').valid, false);
  assert.equal(isValidId('bad/id/path'), false);
  assert.equal(isValidId('a'.repeat(200)), false);
  assert.equal(isValidId('conv_123-abc'), true);
  assert.equal(
    validateUserProfilePayload({ ...baseProfile, preferredModel: 'malicious-model' }, 'user_abc123').valid,
    false
  );
  assert.equal(sanitizeAttachmentNames(['a.pdf', 'b.pdf', 'c.pdf', 'd.pdf', 'e.pdf', 'f.pdf']).length, 5);
  assert.deepEqual(sanitizeSourceUrls(['javascript:alert(1)', 'https://example.com']), ['https://example.com']);
  assert.equal(validateAgentTaskTransition('executed', 'pending'), false);
  assert.equal(validateAgentTaskTransition('dismissed', 'approved'), false);
  assert.equal(validateAgentTaskTransition('pending', 'approved'), true);
});
