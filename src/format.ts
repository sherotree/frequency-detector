/**
 * Display helpers for frequency values in Hz.
 */

/**
 * Format a frequency in Hz with two decimal places (e.g. `"440.00"`).
 *
 * @throws {RangeError} If `frequencyHz` is not a finite number.
 */
export function formatHz(frequencyHz: number): string {
  if (!Number.isFinite(frequencyHz)) {
    throw new RangeError(`frequencyHz must be a finite number, got ${frequencyHz}`);
  }
  return frequencyHz.toFixed(2);
}
