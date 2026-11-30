import { assert, assertAlmostEquals, assertEquals } from '@std/assert';
import { detectFrequencyYin } from '../mod.ts';

function sine(frequencyHz: number, sampleRate: number, seconds: number): Float32Array {
  const n = Math.floor(sampleRate * seconds);
  const samples = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    samples[i] = 0.5 * Math.sin((2 * Math.PI * frequencyHz * i) / sampleRate);
  }
  return samples;
}

Deno.test('detectFrequencyYin finds A4 (440 Hz)', () => {
  const sampleRate = 44100;
  const samples = sine(440, sampleRate, 0.1);
  const result = detectFrequencyYin(samples, sampleRate);
  assert(result !== null);
  assertAlmostEquals(result!.frequencyHz, 440, 2);
  assert(result!.clarity > 0.8);
});

Deno.test('detectFrequencyYin finds C4 (~261.63 Hz)', () => {
  const sampleRate = 44100;
  const samples = sine(261.6255653005986, sampleRate, 0.12);
  const result = detectFrequencyYin(samples, sampleRate, {
    minFrequencyHz: 80,
    maxFrequencyHz: 1000,
  });
  assert(result !== null);
  assertAlmostEquals(result!.frequencyHz, 261.63, 2);
});

Deno.test('detectFrequencyYin finds guitar low E (~82.41 Hz)', () => {
  const sampleRate = 44100;
  const samples = sine(82.4068892280295, sampleRate, 0.25);
  const result = detectFrequencyYin(samples, sampleRate, {
    minFrequencyHz: 60,
    maxFrequencyHz: 200,
    // Larger window helps resolve low fundamentals.
  });
  assert(result !== null);
  assertAlmostEquals(result!.frequencyHz, 82.41, 2);
});

Deno.test('detectFrequencyYin finds 1000 Hz', () => {
  const sampleRate = 44100;
  const samples = sine(1000, sampleRate, 0.1);
  const result = detectFrequencyYin(samples, sampleRate, {
    minFrequencyHz: 100,
    maxFrequencyHz: 2000,
  });
  assert(result !== null);
  assertAlmostEquals(result!.frequencyHz, 1000, 5);
});

Deno.test('detectFrequencyYin returns null for silence', () => {
  const samples = new Float32Array(2048);
  const result = detectFrequencyYin(samples, 44100);
  assertEquals(result, null);
});
