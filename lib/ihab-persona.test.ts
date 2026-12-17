import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildInteractionTools,
  buildSystemInstruction,
  getCairoTimeInfo,
  normalizeArabicText,
  retrieveRelevantMemories,
  safeCalculate,
  type MemoryItem,
} from './ihab-persona';

test('normalizeArabicText normalizes Hamza, Taa Marbuta, and diacritics', () => {
  assert.equal(normalizeArabicText('أَحْمَدُ بِالقَاهِرَةِ'), 'احمد بالقاهره');
  assert.equal(normalizeArabicText('إيهاب عَلَى المكتب'), 'ايهاب علي المكتب');
});

test('retrieveRelevantMemories ranks keyword-matched active memories highest and skips inactive', () => {
  const memories: MemoryItem[] = [
    { id: '1', content: 'بحب القهوة السادة الصبح', category: 'preference', importance: 4, active: true },
    { id: '2', content: 'شغال على مشروع تطبيق Next.js للذكاء الاصطناعي', category: 'project', importance: 5, active: true },
    { id: '3', content: 'ذاكرة متوقفة عن مشروع قديم', category: 'project', importance: 5, active: false },
    { id: '4', content: 'ساكن في المعادي القاهرة', category: 'fact', importance: 3, active: true },
  ];

  const results = retrieveRelevantMemories('عايز اظبط مشروع Next.js النهاردة', memories, 3);
  assert.equal(results.length, 3);
  assert.equal(results[0].id, '2');
  assert.equal(results.some((m) => m.id === '3'), false);
});

test('safeCalculate evaluates valid math safely and rejects code injection', () => {
  assert.deepEqual(safeCalculate('(1500 * 1.14) / 3'), { ok: true, result: 570 });
  assert.deepEqual(safeCalculate('2^10 + 24'), { ok: true, result: 1048 });
  assert.equal(safeCalculate('10 / 0').ok, false);
  assert.equal(safeCalculate('process.exit(1)').ok, false);
  assert.equal(safeCalculate('alert("xss")').ok, false);
});

test('buildSystemInstruction enforces Egyptian Arabic and injects active memories', () => {
  const prompt = buildSystemInstruction({
    settings: { dialectTone: 'cairo-chill' },
    memories: [
      { id: 'm1', content: 'اسمه ايهاب وبيحب البرمجة', category: 'fact', importance: 5, active: true },
    ],
    mode: 'chat',
    userName: 'Ihab',
  });

  assert.match(prompt, /بالعامية المصرية الطبيعية/);
  assert.match(prompt, /ممنوع تماماً/);
  assert.match(prompt, /اسمه ايهاب وبيحب البرمجة/);
});

test('getCairoTimeInfo returns Cairo timezone metadata', () => {
  const info = getCairoTimeInfo();
  assert.equal(info.timezone, 'Africa/Cairo (EET/EEST)');
  assert.ok(info.cairoIso.length > 10);
});

test('buildInteractionTools composes google_search and custom function declarations', () => {
  const tools = buildInteractionTools({ enableTools: true, enableWebSearch: true });
  assert.equal(tools.length, 5);
  assert.equal(tools[0].type, 'google_search');
  assert.equal(tools[1].name, 'save_memory');
});
