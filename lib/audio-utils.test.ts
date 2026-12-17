import test from 'node:test';
import assert from 'node:assert/strict';
import { base64ToFloat32, computeRmsAmplitude, float32ToInt16Base64 } from './audio-utils';

test('PCM float32 <-> base64 roundtrip preserves audio waveform within 16-bit quantization', () => {
  const input = new Float32Array([0, 0.5, -0.5, 0.9, -0.9]);
  const encoded = float32ToInt16Base64(input);
  assert.ok(encoded.length > 0);
  const decoded = base64ToFloat32(encoded);
  assert.equal(decoded.length, input.length);
  for (let i = 0; i < input.length; i++) {
    assert.ok(Math.abs(decoded[i] - input[i]) < 0.001);
  }
});

test('computeRmsAmplitude computes bounded amplitude in [0, 1]', () => {
  assert.equal(computeRmsAmplitude(new Float32Array(0)), 0);
  assert.equal(computeRmsAmplitude(new Float32Array([0, 0, 0])), 0);
  const loud = computeRmsAmplitude(new Float32Array([0.8, -0.8, 0.8, -0.8]));
  assert.ok(loud > 0.5 && loud <= 1);
});
