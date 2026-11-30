/**
 * Decode MP3 / WAV / M4A / AAC into mono PCM for frequency analysis.
 *
 * Uncompressed PCM WAV is decoded in pure TypeScript. Compressed formats
 * (and non-PCM WAV) require FFmpeg on PATH.
 */

import { isWav, decodeWav } from './wav.ts';
import {
  MissingDependencyError,
  UnsupportedFormatError,
} from './types.ts';
import type { DecodedAudio } from './types.ts';

export interface DecodeOptions {
  /** Target sample rate for FFmpeg decode. Default: 44100. */
  sampleRate?: number;
  /** FFmpeg binary name/path. Default: `"ffmpeg"`. */
  ffmpegPath?: string;
  /**
   * Optional max duration (seconds) to decode from the start.
   * Applied during FFmpeg decode for efficiency; WAV is trimmed after decode.
   */
  maxDurationSeconds?: number;
}

/**
 * Decode audio file bytes into mono float PCM.
 *
 * Supported containers/codecs: MP3, WAV, M4A, AAC (via FFmpeg when needed).
 */
export async function decodeAudio(
  data: Uint8Array,
  options: DecodeOptions = {},
): Promise<DecodedAudio> {
  if (data.byteLength === 0) {
    throw new UnsupportedFormatError('Audio buffer is empty.');
  }

  const sampleRate = options.sampleRate ?? 44100;
  const maxDuration = options.maxDurationSeconds;

  if (isWav(data)) {
    try {
      const decoded = decodeWav(data);
      return trimDecoded(decoded, maxDuration);
    } catch (error) {
      // Non-PCM WAV falls through to FFmpeg.
      if (!(error instanceof UnsupportedFormatError)) throw error;
    }
  }

  return await decodeWithFfmpeg(data, {
    sampleRate,
    ffmpegPath: options.ffmpegPath ?? 'ffmpeg',
    maxDurationSeconds: maxDuration,
  });
}

/**
 * Decode an audio file from a filesystem path.
 */
export async function decodeAudioFile(
  path: string,
  options: DecodeOptions = {},
): Promise<DecodedAudio> {
  const data = await Deno.readFile(path);
  return decodeAudio(data, options);
}

function trimDecoded(
  decoded: DecodedAudio,
  maxDurationSeconds: number | undefined,
): DecodedAudio {
  if (
    maxDurationSeconds === undefined ||
    !Number.isFinite(maxDurationSeconds) ||
    maxDurationSeconds <= 0
  ) {
    return decoded;
  }
  const maxSamples = Math.floor(maxDurationSeconds * decoded.sampleRate);
  if (decoded.samples.length <= maxSamples) return decoded;
  return {
    samples: decoded.samples.subarray(0, maxSamples),
    sampleRate: decoded.sampleRate,
  };
}

async function decodeWithFfmpeg(
  data: Uint8Array,
  options: {
    sampleRate: number;
    ffmpegPath: string;
    maxDurationSeconds?: number;
  },
): Promise<DecodedAudio> {
  await ensureFfmpeg(options.ffmpegPath);

  const tempDir = await Deno.makeTempDir({ prefix: 'frequency-detector-' });
  const inputPath = `${tempDir}/input.bin`;
  const outputPath = `${tempDir}/output.wav`;

  try {
    await Deno.writeFile(inputPath, data);

    const args = [
      '-hide_banner',
      '-loglevel',
      'error',
      '-i',
      inputPath,
    ];

    if (
      options.maxDurationSeconds !== undefined &&
      Number.isFinite(options.maxDurationSeconds) &&
      options.maxDurationSeconds > 0
    ) {
      args.push('-t', String(options.maxDurationSeconds));
    }

    args.push(
      '-ac',
      '1',
      '-ar',
      String(options.sampleRate),
      '-c:a',
      'pcm_s16le',
      '-y',
      outputPath,
    );

    const command = new Deno.Command(options.ffmpegPath, {
      args,
      stdout: 'null',
      stderr: 'piped',
    });
    const { success, stderr } = await command.output();
    if (!success) {
      const detail = new TextDecoder().decode(stderr).trim().split('\n').pop() ??
        '';
      throw new UnsupportedFormatError(
        detail
          ? `Failed to decode audio with FFmpeg: ${detail}`
          : 'Failed to decode audio. Supported formats: MP3, WAV, M4A, AAC.',
      );
    }

    const wavBytes = await Deno.readFile(outputPath);
    return decodeWav(wavBytes);
  } finally {
    try {
      await Deno.remove(tempDir, { recursive: true });
    } catch {
      // Ignore cleanup errors.
    }
  }
}

async function ensureFfmpeg(ffmpegPath: string): Promise<void> {
  try {
    const check = new Deno.Command(ffmpegPath, {
      args: ['-version'],
      stdout: 'null',
      stderr: 'null',
    });
    const { success } = await check.output();
    if (!success) throw new Error('ffmpeg check failed');
  } catch (error) {
    if (error instanceof MissingDependencyError) throw error;
    throw new MissingDependencyError(
      'ffmpeg',
      'Decoding MP3, M4A, AAC, or non-PCM WAV requires FFmpeg.\n\n' +
        'Install FFmpeg:\n' +
        '  - macOS: brew install ffmpeg\n' +
        '  - Ubuntu/Debian: apt-get install ffmpeg\n' +
        '  - Windows: https://ffmpeg.org/download.html\n' +
        '  - Or pass uncompressed PCM WAV to avoid the FFmpeg dependency.',
    );
  }
}
