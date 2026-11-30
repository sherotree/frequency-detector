/**
 * Shared types and errors for fundamental frequency detection.
 */

/** Default analysis window: first two minutes. */
export const DEFAULT_MAX_DURATION_SECONDS = 120;

/** A4 reference frequency for optional 12-tone equal temperament helpers. */
export const A4_FREQUENCY_HZ = 440;

/**
 * Options for analyzing fundamental frequency from an audio file or PCM buffer.
 */
export interface AnalyzeOptions {
  /**
   * Maximum duration in seconds to analyze from the start of the audio.
   * Defaults to {@link DEFAULT_MAX_DURATION_SECONDS} (120).
   * Set to `Infinity` (or a very large number) to analyze the entire file.
   * This is not a hard file-size limit — only a time window.
   */
  maxDurationSeconds?: number;

  /**
   * Frame (analysis window) size in samples. Default: 2048.
   */
  frameSize?: number;

  /**
   * Hop size between frames in samples. Default: 512.
   */
  hopSize?: number;

  /**
   * Target sample rate for decoding compressed formats via FFmpeg.
   * Default: 44100. Ignored when analyzing an already-decoded PCM buffer
   * (use the buffer's own sample rate).
   */
  sampleRate?: number;

  /**
   * YIN absolute threshold (lower = stricter). Default: 0.15.
   */
  yinThreshold?: number;

  /**
   * Minimum detectable frequency in Hz. Default: 65 (~C2).
   */
  minFrequencyHz?: number;

  /**
   * Maximum detectable frequency in Hz. Default: 2093 (~C7).
   */
  maxFrequencyHz?: number;

  /**
   * Path or command name for FFmpeg. Default: `"ffmpeg"`.
   * Required for MP3, M4A, and AAC (and for WAV formats that are not
   * uncompressed PCM). Pure PCM WAV is decoded without FFmpeg.
   */
  ffmpegPath?: string;
}

/**
 * One frame of the frequency contour.
 */
export interface FrequencyFrame {
  /** Time at the start of the frame, in seconds. */
  timeSeconds: number;
  /**
   * Estimated fundamental frequency in Hz, or `null` when the frame is
   * unvoiced / below the YIN threshold.
   */
  frequencyHz: number | null;
  /** YIN clarity / periodicity estimate in `[0, 1]`, or `null` if unvoiced. */
  clarity: number | null;
}

/**
 * Summary statistics over voiced frames (Hz meter style: current / min / avg / max).
 */
export interface FrequencySummary {
  /**
   * Most recent voiced frequency in Hz (end of the analyzed window), or `null`
   * if no voiced frames were found.
   */
  currentFrequencyHz: number | null;
  /** Arithmetic mean of voiced frequencies in Hz, or `null`. */
  averageFrequencyHz: number | null;
  /** Minimum voiced frequency in Hz, or `null`. */
  minFrequencyHz: number | null;
  /** Maximum voiced frequency in Hz, or `null`. */
  maxFrequencyHz: number | null;
  /** Count of frames with a detected frequency. */
  voicedFrameCount: number;
  /** Total frames analyzed (voiced + unvoiced). */
  totalFrameCount: number;
}

/**
 * Full frequency analysis result.
 */
export interface FrequencyAnalysis {
  /** Time series of per-frame frequency estimates. */
  contour: FrequencyFrame[];
  /** Aggregate Hz stats over voiced frames. */
  summary: FrequencySummary;
  /** Sample rate of the analyzed PCM (Hz). */
  sampleRate: number;
  /** Full decoded duration before applying the analysis window (seconds). */
  durationSeconds: number;
  /** Duration actually analyzed after applying `maxDurationSeconds` (seconds). */
  analyzedDurationSeconds: number;
}

/**
 * Decoded mono PCM buffer ready for frequency analysis.
 */
export interface DecodedAudio {
  /** Mono samples in `[-1, 1]`. */
  samples: Float32Array;
  /** Sample rate in Hz. */
  sampleRate: number;
}

/**
 * Result of mapping a frequency to the nearest equal-temperament note
 * (optional helper — not the primary API).
 */
export interface NoteMapping {
  /** Note name with octave, e.g. `"A4"`. */
  note: string;
  /** Ideal frequency of that note in Hz (A4 = 440). */
  exactFrequencyHz: number;
  /** Cents deviation from the ideal note frequency. */
  cents: number;
  /** MIDI note number (A4 = 69). */
  midi: number;
}

/**
 * Error thrown when analysis requires an external dependency that is missing.
 */
export class MissingDependencyError extends Error {
  /** Name of the missing dependency (e.g. `"ffmpeg"`). */
  readonly dependency: string;

  constructor(dependency: string, instructions: string) {
    super(`Missing dependency: ${dependency}\n\n${instructions}`);
    this.name = 'MissingDependencyError';
    this.dependency = dependency;
  }
}

/**
 * Error thrown when the input audio format is not supported or cannot be decoded.
 */
export class UnsupportedFormatError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UnsupportedFormatError';
  }
}
