import test from 'node:test';
import assert from 'node:assert/strict';
import { createConnectTimeoutSignal, parseGenAiError } from './gemini-server';

test('parseGenAiError extracts statusCode, message, and quota flag from nested data$ errors', () => {
  const sdkErr = Object.assign(new Error('429 error'), {
    statusCode: 429,
    data$: {
      error: {
        code: 429,
        status: 'RESOURCE_EXHAUSTED',
        message: 'You exceeded your current quota, please check your plan and billing details.',
      },
    },
  });

  const parsed = parseGenAiError(sdkErr);
  assert.equal(parsed.statusCode, 429);
  assert.equal(parsed.status, 'RESOURCE_EXHAUSTED');
  assert.equal(parsed.isQuotaOrRateLimit, true);
  assert.match(parsed.message, /exceeded your current quota/);
});

test('parseGenAiError handles standard Error instances without data$', () => {
  const parsed = parseGenAiError(new Error('Network timeout'));
  assert.equal(parsed.statusCode, undefined);
  assert.equal(parsed.isQuotaOrRateLimit, false);
  assert.equal(parsed.message, 'Network timeout');
});

test('createConnectTimeoutSignal aborts on parent signal and clears timer cleanly', async () => {
  const parent = new AbortController();
  const handle = createConnectTimeoutSignal(parent.signal, 5000);
  assert.equal(handle.signal.aborted, false);
  handle.clearTimer();
  parent.abort(new Error('client disconnect'));
  assert.equal(handle.signal.aborted, true);
  handle.cleanup();
});

test('createConnectTimeoutSignal aborts when connect timeout elapses', async () => {
  const handle = createConnectTimeoutSignal(undefined, 25);
  await new Promise((resolve) => setTimeout(resolve, 60));
  assert.equal(handle.signal.aborted, true);
  handle.cleanup();
});

