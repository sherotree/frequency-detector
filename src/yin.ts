/**
 * YIN fundamental frequency detection (de Cheveigné & Kawahara, 2002).
 *
 * Time-domain estimator based on a cumulative mean normalized difference
 * function. Suitable for monophonic, relatively dry recordings.
 */

export interface YinOptions {
  /** Absolute threshold for CMND. Default: 0.15. */
  threshold?: number;
  /** Minimum frequency to consider (Hz). Default: 65. */
  minFrequencyHz?: number;
  /** Maximum frequency to consider (Hz). Default: 2093. */
  maxFrequencyHz?: number;
}

export interface YinResult {
  /** Estimated fundamental frequency in Hz. */
  frequencyHz: number;
  /** Periodicity / clarity in `[0, 1]` (1 - CMND at tau). */
  clarity: number;
}

/**
 * Estimate the fundamental frequency of a mono PCM frame with YIN.
 *
 * @returns Frequency and clarity, or `null` if no pitch is found.
 */
export function detectFrequencyYin(
  samples: Float32Array,
  sampleRate: number,
  options: YinOptions = {},
): YinResult | null {
  const threshold = options.threshold ?? 0.15;
  const minFrequencyHz = options.minFrequencyHz ?? 65;
  const maxFrequencyHz = options.maxFrequencyHz ?? 2093;

  if (samples.length < 4 || !(sampleRate > 0)) {
    return null;
  }

  // Use the largest power-of-two window that fits, matching common YIN ports.
  let bufferSize = 1;
  while (bufferSize * 2 <= samples.length) {
    bufferSize *= 2;
  }
  if (bufferSize < 4) return null;

  const yinBufferLength = bufferSize / 2;
  const yinBuffer = new Float32Array(yinBufferLength);

  const tauMin = Math.max(2, Math.floor(sampleRate / maxFrequencyHz));
  const tauMax = Math.min(
    yinBufferLength - 1,
    Math.ceil(sampleRate / minFrequencyHz),
  );
  if (tauMin >= tauMax) return null;

  // Step 2: difference function
  for (let tau = 1; tau < yinBufferLength; tau++) {
    let sum = 0;
    for (let i = 0; i < yinBufferLength; i++) {
      const delta = samples[i]! - samples[i + tau]!;
      sum += delta * delta;
    }
    yinBuffer[tau] = sum;
  }

  // Step 3: cumulative mean normalized difference
  yinBuffer[0] = 1;
  let runningSum = 0;
  for (let tau = 1; tau < yinBufferLength; tau++) {
    runningSum += yinBuffer[tau]!;
    yinBuffer[tau] = runningSum === 0 ? 1 : (yinBuffer[tau]! * tau) / runningSum;
  }

  // Step 4: absolute threshold
  let tau = tauMin;
  for (; tau <= tauMax; tau++) {
    if (yinBuffer[tau]! < threshold) {
      while (tau + 1 <= tauMax && yinBuffer[tau + 1]! < yinBuffer[tau]!) {
        tau++;
      }
      break;
    }
  }

  if (tau > tauMax || yinBuffer[tau]! >= threshold) {
    return null;
  }

  const clarity = 1 - yinBuffer[tau]!;
  if (clarity <= 0) return null;

  // Step 5: parabolic interpolation
  const betterTau = parabolicInterpolation(yinBuffer, tau);
  const frequencyHz = sampleRate / betterTau;

  if (
    !Number.isFinite(frequencyHz) ||
    frequencyHz < minFrequencyHz ||
    frequencyHz > maxFrequencyHz
  ) {
    return null;
  }

  return { frequencyHz, clarity };
}

function parabolicInterpolation(yinBuffer: Float32Array, tau: number): number {
  const x0 = tau < 1 ? tau : tau - 1;
  const x2 = tau + 1 < yinBuffer.length ? tau + 1 : tau;

  if (x0 === tau) {
    return yinBuffer[tau]! <= yinBuffer[x2]! ? tau : x2;
  }
  if (x2 === tau) {
    return yinBuffer[tau]! <= yinBuffer[x0]! ? tau : x0;
  }

  const s0 = yinBuffer[x0]!;
  const s1 = yinBuffer[tau]!;
  const s2 = yinBuffer[x2]!;
  const denom = 2 * (2 * s1 - s2 - s0);
  if (denom === 0) return tau;
  return tau + (s2 - s0) / denom;
}
