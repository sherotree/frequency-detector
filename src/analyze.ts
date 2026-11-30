/**
 * Fundamental frequency analysis over decoded audio.
 */

import { decodeAudio, decodeAudioFile } from './decode.ts';
import { detectFrequencyYin } from './yin.ts';
import {
  DEFAULT_MAX_DURATION_SECONDS,
} from './types.ts';
import type {
  AnalyzeOptions,
  DecodedAudio,
  FrequencyAnalysis,
  FrequencyFrame,
  FrequencySummary,
} from './types.ts';

/**
 * Analyze fundamental frequency from audio file bytes (MP3, WAV, M4A, or AAC).
 *
 * Returns raw Hz estimates plus min / average / max over voiced frames.
 * Monophonic, relatively dry recordings work best.
 */
export async function analyze(
  data: Uint8Array,
  options: AnalyzeOptions = {},
): Promise<FrequencyAnalysis> {
  const maxDurationSeconds = resolveMaxDuration(options.maxDurationSeconds);
  const decoded = await decodeAudio(data, {
    sampleRate: options.sampleRate,
    ffmpegPath: options.ffmpegPath,
    maxDurationSeconds: Number.isFinite(maxDurationSeconds)
      ? maxDurationSeconds
      : undefined,
  });
  return analyzeDecoded(decoded, options, maxDurationSeconds);
}

/**
 * Analyze fundamental frequency from an audio file path.
 */
export async function analyzeFile(
  path: string,
  options: AnalyzeOptions = {},
): Promise<FrequencyAnalysis> {
  const maxDurationSeconds = resolveMaxDuration(options.maxDurationSeconds);
  const decoded = await decodeAudioFile(path, {
    sampleRate: options.sampleRate,
    ffmpegPath: options.ffmpegPath,
    maxDurationSeconds: Number.isFinite(maxDurationSeconds)
      ? maxDurationSeconds
      : undefined,
  });
  return analyzeDecoded(decoded, options, maxDurationSeconds);
}

/**
 * Analyze fundamental frequency from an already-decoded mono PCM buffer.
 *
 * No FFmpeg dependency. `sampleRate` must match the buffer.
 */
export function analyzeBuffer(
  samples: Float32Array,
  sampleRate: number,
  options: AnalyzeOptions = {},
): FrequencyAnalysis {
  const maxDurationSeconds = resolveMaxDuration(options.maxDurationSeconds);
  return analyzeDecoded({ samples, sampleRate }, options, maxDurationSeconds);
}

function resolveMaxDuration(value: number | undefined): number {
  if (value === undefined) return DEFAULT_MAX_DURATION_SECONDS;
  if (value === Infinity) return Infinity;
  if (!(value > 0) || Number.isNaN(value)) {
    throw new RangeError(
      `maxDurationSeconds must be a positive number or Infinity, got ${value}`,
    );
  }
  return value;
}

function analyzeDecoded(
  decoded: DecodedAudio,
  options: AnalyzeOptions,
  maxDurationSeconds: number,
): FrequencyAnalysis {
  const { sampleRate } = decoded;
  const durationSeconds = decoded.samples.length / sampleRate;

  const maxSamples = Number.isFinite(maxDurationSeconds)
    ? Math.floor(maxDurationSeconds * sampleRate)
    : decoded.samples.length;
  const samples = decoded.samples.length > maxSamples
    ? decoded.samples.subarray(0, maxSamples)
    : decoded.samples;
  const analyzedDurationSeconds = samples.length / sampleRate;

  const frameSize = options.frameSize ?? 2048;
  const hopSize = options.hopSize ?? 512;
  if (frameSize < 4 || hopSize < 1) {
    throw new RangeError('frameSize must be >= 4 and hopSize must be >= 1');
  }

  const yinOpts = {
    threshold: options.yinThreshold ?? 0.15,
    minFrequencyHz: options.minFrequencyHz ?? 65,
    maxFrequencyHz: options.maxFrequencyHz ?? 2093,
  };

  const contour: FrequencyFrame[] = [];
  let frequencySum = 0;
  let minFrequencyHz: number | null = null;
  let maxFrequencyHz: number | null = null;
  let currentFrequencyHz: number | null = null;
  let voicedFrameCount = 0;

  for (let start = 0; start + frameSize <= samples.length; start += hopSize) {
    const frame = samples.subarray(start, start + frameSize);
    const timeSeconds = start / sampleRate;
    const yin = detectFrequencyYin(frame, sampleRate, yinOpts);

    if (!yin) {
      contour.push({
        timeSeconds,
        frequencyHz: null,
        clarity: null,
      });
      continue;
    }

    contour.push({
      timeSeconds,
      frequencyHz: yin.frequencyHz,
      clarity: yin.clarity,
    });

    voicedFrameCount++;
    frequencySum += yin.frequencyHz;
    currentFrequencyHz = yin.frequencyHz;
    minFrequencyHz = minFrequencyHz === null
      ? yin.frequencyHz
      : Math.min(minFrequencyHz, yin.frequencyHz);
    maxFrequencyHz = maxFrequencyHz === null
      ? yin.frequencyHz
      : Math.max(maxFrequencyHz, yin.frequencyHz);
  }

  const summary: FrequencySummary = {
    currentFrequencyHz,
    averageFrequencyHz: voicedFrameCount > 0
      ? frequencySum / voicedFrameCount
      : null,
    minFrequencyHz,
    maxFrequencyHz,
    voicedFrameCount,
    totalFrameCount: contour.length,
  };

  return {
    contour,
    summary,
    sampleRate,
    durationSeconds,
    analyzedDurationSeconds,
  };
}
