/**
 * Generate small audio fixtures for tests.
 * Run: deno run -A tests/generate_fixtures.ts
 */

import { encodeWav } from '../mod.ts';

const FIXTURES = new URL('./fixtures/', import.meta.url);
await Deno.mkdir(FIXTURES, { recursive: true });

function sine(frequencyHz: number, sampleRate: number, seconds: number): Float32Array {
  const n = Math.floor(sampleRate * seconds);
  const samples = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    samples[i] = 0.4 * Math.sin((2 * Math.PI * frequencyHz * i) / sampleRate);
  }
  return samples;
}

const sampleRate = 44100;
const a4 = sine(440, sampleRate, 0.5);
const c4 = sine(261.6255653005986, sampleRate, 0.5);

const a4Wav = new URL('a4-440.wav', FIXTURES);
const c4Wav = new URL('c4-261.wav', FIXTURES);
await Deno.writeFile(a4Wav, encodeWav(a4, sampleRate));
await Deno.writeFile(c4Wav, encodeWav(c4, sampleRate));
console.log('Wrote', a4Wav.pathname);
console.log('Wrote', c4Wav.pathname);

// Optional compressed fixtures via FFmpeg
async function maybeEncode(
  inputWav: URL,
  outputName: string,
  args: string[],
): Promise<void> {
  const output = new URL(outputName, FIXTURES);
  try {
    const cmd = new Deno.Command('ffmpeg', {
      args: [
        '-hide_banner',
        '-loglevel',
        'error',
        '-y',
        '-i',
        inputWav.pathname,
        ...args,
        output.pathname,
      ],
      stdout: 'null',
      stderr: 'piped',
    });
    const { success, stderr } = await cmd.output();
    if (!success) {
      console.warn(
        'Skip',
        outputName,
        new TextDecoder().decode(stderr).trim(),
      );
      return;
    }
    console.log('Wrote', output.pathname);
  } catch {
    console.warn('Skip', outputName, '(ffmpeg unavailable)');
  }
}

await maybeEncode(a4Wav, 'a4-440.mp3', ['-c:a', 'libmp3lame', '-b:a', '128k']);
await maybeEncode(a4Wav, 'a4-440.m4a', ['-c:a', 'aac', '-b:a', '128k']);
await maybeEncode(a4Wav, 'a4-440.aac', ['-c:a', 'aac', '-b:a', '128k']);
