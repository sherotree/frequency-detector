/**
 * Optional 12-tone equal temperament note helpers (A4 = 440 Hz).
 *
 * Note names are not the primary API of this library — use them only when
 * you need a chromatic mapping of an already-detected frequency in Hz.
 */

import { A4_FREQUENCY_HZ } from './types.ts';
import type { NoteMapping } from './types.ts';

const NOTE_NAMES = [
  'C',
  'C#',
  'D',
  'D#',
  'E',
  'F',
  'F#',
  'G',
  'G#',
  'A',
  'A#',
  'B',
] as const;

/** MIDI number for A4. */
const A4_MIDI = 69;

/**
 * Convert a frequency in Hz to the nearest 12-TET note.
 *
 * @param frequencyHz - Fundamental frequency in Hz (must be positive)
 * @param referenceA4Hz - A4 reference frequency (default 440)
 */
export function frequencyToNote(
  frequencyHz: number,
  referenceA4Hz: number = A4_FREQUENCY_HZ,
): NoteMapping {
  if (!(frequencyHz > 0) || !Number.isFinite(frequencyHz)) {
    throw new RangeError(`frequencyHz must be a positive finite number, got ${frequencyHz}`);
  }
  if (!(referenceA4Hz > 0) || !Number.isFinite(referenceA4Hz)) {
    throw new RangeError(
      `referenceA4Hz must be a positive finite number, got ${referenceA4Hz}`,
    );
  }

  const midiFloat = A4_MIDI + 12 * Math.log2(frequencyHz / referenceA4Hz);
  const midi = Math.round(midiFloat);
  const cents = (midiFloat - midi) * 100;
  const noteIndex = ((midi % 12) + 12) % 12;
  const octave = Math.floor(midi / 12) - 1;
  const note = `${NOTE_NAMES[noteIndex]}${octave}`;
  const exactFrequencyHz = referenceA4Hz * 2 ** ((midi - A4_MIDI) / 12);

  return { note, exactFrequencyHz, cents, midi };
}

/**
 * Ideal equal-temperament frequency for a MIDI note number.
 */
export function midiToFrequency(
  midi: number,
  referenceA4Hz: number = A4_FREQUENCY_HZ,
): number {
  return referenceA4Hz * 2 ** ((midi - A4_MIDI) / 12);
}

/**
 * Ideal equal-temperament frequency for a note name such as `"A4"` or `"C#3"`.
 */
export function noteNameToFrequency(
  noteName: string,
  referenceA4Hz: number = A4_FREQUENCY_HZ,
): number {
  const match = /^([A-G])(#|b)?(-?\d+)$/.exec(noteName.trim());
  if (!match) {
    throw new RangeError(`Invalid note name: ${noteName}`);
  }
  const letter = match[1]!;
  const accidental = match[2] ?? '';
  const octave = Number(match[3]);

  let semitone = NOTE_NAMES.indexOf(letter as (typeof NOTE_NAMES)[number]);
  if (semitone < 0) {
    throw new RangeError(`Invalid note letter: ${letter}`);
  }
  if (accidental === '#') semitone += 1;
  if (accidental === 'b') semitone -= 1;

  const midi = (octave + 1) * 12 + semitone;
  return midiToFrequency(midi, referenceA4Hz);
}
