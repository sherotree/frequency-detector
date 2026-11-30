/**
 * Minimal example: synthesize an A4 tone, analyze frequency, print summary.
 *
 * Run: deno task example
 */

import {
  analyzeBuffer,
  encodeWav,
  formatHz,
} from '../mod.ts';

const sampleRate = 44100;
const durationSeconds = 1;
const frequencyHz = 440;
const samples = new Float32Array(Math.floor(sampleRate * durationSeconds));

for (let i = 0; i < samples.length; i++) {
  samples[i] = 0.4 * Math.sin((2 * Math.PI * frequencyHz * i) / sampleRate);
}

const analysis = analyzeBuffer(samples, sampleRate, {
  maxDurationSeconds: Infinity,
});

console.log('Current Hz:', formatHz(analysis.summary.currentFrequencyHz!));
console.log('Average Hz:', formatHz(analysis.summary.averageFrequencyHz!));
console.log(
  'Range:',
  formatHz(analysis.summary.minFrequencyHz!),
  '-',
  formatHz(analysis.summary.maxFrequencyHz!),
);
console.log(
  'Voiced frames:',
  analysis.summary.voicedFrameCount,
  '/',
  analysis.summary.totalFrameCount,
);

const outPath = new URL('../tests/fixtures/a4-440.wav', import.meta.url);
await Deno.mkdir(new URL('.', outPath), { recursive: true });
await Deno.writeFile(outPath, encodeWav(samples, sampleRate));
console.log('Wrote', outPath.pathname);
