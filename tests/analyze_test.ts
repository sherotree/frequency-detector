import {
  assert,
  assertAlmostEquals,
  assertEquals,
  assertRejects,
} from '@std/assert';
import {
  analyze,
  analyzeBuffer,
  encodeWav,
  formatHz,
  UnsupportedFormatError,
} from '../mod.ts';

const FIXTURES = new URL('./fixtures/', import.meta.url);

function sine(
  frequencyHz: number,
  sampleRate: number,
  seconds: number,
  amplitude = 0.4,
): Float32Array {
  const n = Math.floor(sampleRate * seconds);
  const samples = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    samples[i] = amplitude * Math.sin((2 * Math.PI * frequencyHz * i) / sampleRate);
  }
  return samples;
}

Deno.test('analyzeBuffer detects 440 Hz contour and summary', () => {
  const sampleRate = 44100;
  const samples = sine(440, sampleRate, 0.5);
  const result = analyzeBuffer(samples, sampleRate, {
    maxDurationSeconds: Infinity,
  });

  assert(result.summary.voicedFrameCount > 10);
  assertAlmostEquals(result.summary.averageFrequencyHz!, 440, 3);
  assertAlmostEquals(result.summary.currentFrequencyHz!, 440, 3);
  assert(result.summary.minFrequencyHz! > 430);
  assert(result.summary.maxFrequencyHz! < 450);
  assert(/^\d+\.\d{2}$/.test(formatHz(result.summary.averageFrequencyHz!)));
});

Deno.test('analyzeBuffer detects C4 (~261.63 Hz)', () => {
  const sampleRate = 44100;
  const samples = sine(261.6255653005986, sampleRate, 0.5);
  const result = analyzeBuffer(samples, sampleRate, {
    maxDurationSeconds: Infinity,
  });
  assert(result.summary.voicedFrameCount > 10);
  assertAlmostEquals(result.summary.averageFrequencyHz!, 261.63, 3);
});

Deno.test('analyzeBuffer detects guitar low E (~82.41 Hz)', () => {
  const sampleRate = 44100;
  const samples = sine(82.4068892280295, sampleRate, 0.6);
  const result = analyzeBuffer(samples, sampleRate, {
    maxDurationSeconds: Infinity,
    frameSize: 4096,
    hopSize: 1024,
    minFrequencyHz: 60,
    maxFrequencyHz: 200,
  });
  assert(result.summary.voicedFrameCount > 5);
  assertAlmostEquals(result.summary.averageFrequencyHz!, 82.41, 2);
});

Deno.test('analyzeBuffer detects 1000 Hz', () => {
  const sampleRate = 44100;
  const samples = sine(1000, sampleRate, 0.4);
  const result = analyzeBuffer(samples, sampleRate, {
    maxDurationSeconds: Infinity,
    minFrequencyHz: 100,
    maxFrequencyHz: 2000,
  });
  assert(result.summary.voicedFrameCount > 10);
  assertAlmostEquals(result.summary.averageFrequencyHz!, 1000, 8);
});

Deno.test('analyze reads PCM WAV bytes without FFmpeg', async () => {
  const sampleRate = 44100;
  const wav = encodeWav(sine(440, sampleRate, 0.4), sampleRate);
  const result = await analyze(wav, { maxDurationSeconds: Infinity });
  assertAlmostEquals(result.summary.averageFrequencyHz!, 440, 3);
});

Deno.test('analyze honors maxDurationSeconds window', async () => {
  const sampleRate = 44100;
  // 1 s of 440 Hz then 1 s of 880 Hz — with a 0.4 s cap only ~440 should remain
  const a4 = sine(440, sampleRate, 1);
  const a5 = sine(880, sampleRate, 1);
  const combined = new Float32Array(a4.length + a5.length);
  combined.set(a4, 0);
  combined.set(a5, a4.length);

  const wav = encodeWav(combined, sampleRate);
  const capped = await analyze(wav, {
    maxDurationSeconds: 0.4,
    maxFrequencyHz: 2000,
  });
  assertAlmostEquals(capped.summary.averageFrequencyHz!, 440, 5);
  assert(capped.analyzedDurationSeconds <= 0.41);

  const full = await analyze(wav, {
    maxDurationSeconds: Infinity,
    maxFrequencyHz: 2000,
  });
  assert(full.analyzedDurationSeconds > 1.5);
  assert(full.summary.maxFrequencyHz! > 800);
});

Deno.test('fixture WAV files analyze correctly', async () => {
  const a4Path = new URL('a4-440.wav', FIXTURES);
  const c4Path = new URL('c4-261.wav', FIXTURES);
  const a4Bytes = await Deno.readFile(a4Path);
  const c4Bytes = await Deno.readFile(c4Path);

  const a4 = await analyze(a4Bytes, { maxDurationSeconds: Infinity });
  assertAlmostEquals(a4.summary.averageFrequencyHz!, 440, 3);

  const c4 = await analyze(c4Bytes, { maxDurationSeconds: Infinity });
  assertAlmostEquals(c4.summary.averageFrequencyHz!, 261.63, 3);
});

Deno.test('analyze rejects empty buffers', async () => {
  await assertRejects(
    () => analyze(new Uint8Array()),
    UnsupportedFormatError,
  );
});

Deno.test('compressed fixtures (MP3/M4A/AAC) analyze via FFmpeg', async () => {
  for (const name of ['a4-440.mp3', 'a4-440.m4a', 'a4-440.aac']) {
    const path = new URL(name, FIXTURES);
    try {
      await Deno.stat(path);
    } catch {
      continue;
    }
    const bytes = await Deno.readFile(path);
    const result = await analyze(bytes, { maxDurationSeconds: Infinity });
    assertAlmostEquals(result.summary.averageFrequencyHz!, 440, 10, name);
  }
});
