/**
 * Portable TypeScript library for estimating fundamental frequency in Hz
 * from audio buffers or file bytes.
 *
 * Accepts MP3, WAV, M4A, and AAC; estimates frequency over time with the YIN
 * algorithm; and returns a Hz contour plus current / min / average / max
 * summary stats. This is a headless analysis library — no microphone access,
 * waveform UI, or network I/O.
 *
 * Web tool: https://www.uwarp.design/frequency-detector
 *
 * **Decoding:** Uncompressed PCM WAV is decoded in pure TypeScript. MP3, M4A,
 * AAC, and non-PCM WAV require FFmpeg on PATH (or a custom `ffmpegPath`).
 *
 * @example
 * ```ts
 * import { analyzeBuffer } from '@sherotree/frequency-detector';
 *
 * const result = analyzeBuffer(monoSamples, 44100);
 * console.log(result.summary.averageFrequencyHz);
 * console.log(result.summary.minFrequencyHz, result.summary.maxFrequencyHz);
 * ```
 *
 * @module
 */

export {
  analyze,
  analyzeFile,
  analyzeBuffer,
} from './src/analyze.ts';

export { decodeAudio, decodeAudioFile } from './src/decode.ts';
export { decodeWav, encodeWav, isWav } from './src/wav.ts';
export { detectFrequencyYin } from './src/yin.ts';
export { formatHz } from './src/format.ts';
export {
  frequencyToNote,
  midiToFrequency,
  noteNameToFrequency,
} from './src/notes.ts';

export type {
  AnalyzeOptions,
  DecodedAudio,
  FrequencyAnalysis,
  FrequencyFrame,
  FrequencySummary,
  NoteMapping,
} from './src/types.ts';

export {
  A4_FREQUENCY_HZ,
  DEFAULT_MAX_DURATION_SECONDS,
  MissingDependencyError,
  UnsupportedFormatError,
} from './src/types.ts';

export type { YinOptions, YinResult } from './src/yin.ts';
export type { DecodeOptions } from './src/decode.ts';
