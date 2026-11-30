import { assertAlmostEquals, assertEquals, assertThrows } from '@std/assert';
import {
  formatHz,
  frequencyToNote,
  midiToFrequency,
  noteNameToFrequency,
} from '../mod.ts';

Deno.test('frequencyToNote maps A4 = 440 Hz exactly', () => {
  const mapping = frequencyToNote(440);
  assertEquals(mapping.note, 'A4');
  assertEquals(mapping.midi, 69);
  assertAlmostEquals(mapping.cents, 0, 1e-9);
  assertAlmostEquals(mapping.exactFrequencyHz, 440, 1e-9);
});

Deno.test('frequencyToNote reports cents for sharp/flat pitches', () => {
  const sharp = frequencyToNote(440 * 2 ** (25 / 1200)); // +25 cents
  assertEquals(sharp.note, 'A4');
  assertAlmostEquals(sharp.cents, 25, 0.01);

  const flat = frequencyToNote(440 * 2 ** (-30 / 1200));
  assertEquals(flat.note, 'A4');
  assertAlmostEquals(flat.cents, -30, 0.01);
});

Deno.test('noteNameToFrequency round-trips common notes', () => {
  assertAlmostEquals(noteNameToFrequency('A4'), 440, 1e-9);
  assertAlmostEquals(noteNameToFrequency('C4'), midiToFrequency(60), 1e-9);
  assertAlmostEquals(noteNameToFrequency('C#4'), midiToFrequency(61), 1e-9);
});

Deno.test('frequencyToNote rejects non-positive frequencies', () => {
  assertThrows(() => frequencyToNote(0), RangeError);
  assertThrows(() => frequencyToNote(-1), RangeError);
});

Deno.test('formatHz uses two decimal places', () => {
  assertEquals(formatHz(440), '440.00');
  assertEquals(formatHz(261.6255653005986), '261.63');
  assertEquals(formatHz(82.4068892280295), '82.41');
});
