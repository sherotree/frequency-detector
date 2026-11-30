/**
 * Pure PCM WAV decoder (no external dependencies).
 *
 * Supports uncompressed PCM integer (8/16/24/32-bit) and IEEE float (32/64-bit)
 * WAVE files. Multi-channel audio is mixed down to mono.
 */

import { UnsupportedFormatError } from './types.ts';
import type { DecodedAudio } from './types.ts';

/**
 * Decode a RIFF/WAVE buffer into mono float samples.
 *
 * @throws {UnsupportedFormatError} If the buffer is not a supported PCM WAV.
 */
export function decodeWav(data: Uint8Array): DecodedAudio {
  if (data.byteLength < 44) {
    throw new UnsupportedFormatError('WAV file is too short.');
  }

  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  if (readFourCC(view, 0) !== 'RIFF' || readFourCC(view, 8) !== 'WAVE') {
    throw new UnsupportedFormatError('Not a RIFF/WAVE file.');
  }

  let offset = 12;
  let audioFormat = -1;
  let numChannels = 0;
  let sampleRate = 0;
  let bitsPerSample = 0;
  let dataOffset = -1;
  let dataSize = 0;

  while (offset + 8 <= view.byteLength) {
    const chunkId = readFourCC(view, offset);
    const chunkSize = view.getUint32(offset + 4, true);
    const chunkData = offset + 8;

    if (chunkId === 'fmt ') {
      if (chunkSize < 16) {
        throw new UnsupportedFormatError('Invalid WAV fmt chunk.');
      }
      audioFormat = view.getUint16(chunkData, true);
      numChannels = view.getUint16(chunkData + 2, true);
      sampleRate = view.getUint32(chunkData + 4, true);
      bitsPerSample = view.getUint16(chunkData + 14, true);
    } else if (chunkId === 'data') {
      dataOffset = chunkData;
      dataSize = chunkSize;
      break;
    }

    offset = chunkData + chunkSize + (chunkSize % 2);
  }

  if (dataOffset < 0 || numChannels < 1 || sampleRate < 1) {
    throw new UnsupportedFormatError('WAV is missing fmt/data chunks.');
  }

  // 1 = PCM integer, 3 = IEEE float
  if (audioFormat !== 1 && audioFormat !== 3) {
    throw new UnsupportedFormatError(
      `Unsupported WAV audio format ${audioFormat}. Only PCM and IEEE float are decoded natively; use FFmpeg for other encodings.`,
    );
  }

  const bytesPerSample = bitsPerSample / 8;
  if (!Number.isInteger(bytesPerSample) || bytesPerSample < 1) {
    throw new UnsupportedFormatError(`Unsupported bits per sample: ${bitsPerSample}`);
  }

  const frameSize = bytesPerSample * numChannels;
  const frameCount = Math.floor(dataSize / frameSize);
  const samples = new Float32Array(frameCount);
  const end = Math.min(dataOffset + dataSize, view.byteLength);

  for (let frame = 0; frame < frameCount; frame++) {
    const frameOffset = dataOffset + frame * frameSize;
    if (frameOffset + frameSize > end) break;

    let mono = 0;
    for (let ch = 0; ch < numChannels; ch++) {
      const sampleOffset = frameOffset + ch * bytesPerSample;
      mono += readSample(view, sampleOffset, bitsPerSample, audioFormat);
    }
    samples[frame] = mono / numChannels;
  }

  return { samples, sampleRate };
}

/**
 * Encode mono float samples as a 16-bit PCM WAV buffer.
 * Useful for tests and examples.
 */
export function encodeWav(
  samples: Float32Array,
  sampleRate: number,
): Uint8Array {
  const numChannels = 1;
  const bitsPerSample = 16;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const byteRate = sampleRate * blockAlign;
  const dataSize = samples.length * blockAlign;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  writeString(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeString(view, 8, 'WAVE');
  writeString(view, 12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);
  writeString(view, 36, 'data');
  view.setUint32(40, dataSize, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]!));
    const intSample = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
    view.setInt16(offset, Math.round(intSample), true);
    offset += 2;
  }

  return new Uint8Array(buffer);
}

function readSample(
  view: DataView,
  offset: number,
  bitsPerSample: number,
  audioFormat: number,
): number {
  if (audioFormat === 3) {
    if (bitsPerSample === 32) return view.getFloat32(offset, true);
    if (bitsPerSample === 64) return view.getFloat64(offset, true);
    throw new UnsupportedFormatError(`Unsupported float bits: ${bitsPerSample}`);
  }

  if (bitsPerSample === 8) {
    return (view.getUint8(offset) - 128) / 128;
  }
  if (bitsPerSample === 16) {
    return view.getInt16(offset, true) / 0x8000;
  }
  if (bitsPerSample === 24) {
    const b0 = view.getUint8(offset);
    const b1 = view.getUint8(offset + 1);
    const b2 = view.getUint8(offset + 2);
    let value = (b2 << 16) | (b1 << 8) | b0;
    if (value & 0x800000) value |= ~0xffffff;
    return value / 0x800000;
  }
  if (bitsPerSample === 32) {
    return view.getInt32(offset, true) / 0x80000000;
  }
  throw new UnsupportedFormatError(`Unsupported PCM bits: ${bitsPerSample}`);
}

function readFourCC(view: DataView, offset: number): string {
  return String.fromCharCode(
    view.getUint8(offset),
    view.getUint8(offset + 1),
    view.getUint8(offset + 2),
    view.getUint8(offset + 3),
  );
}

function writeString(view: DataView, offset: number, value: string): void {
  for (let i = 0; i < value.length; i++) {
    view.setUint8(offset + i, value.charCodeAt(i));
  }
}

/** True when the buffer looks like a RIFF/WAVE container. */
export function isWav(data: Uint8Array): boolean {
  if (data.byteLength < 12) return false;
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  return readFourCC(view, 0) === 'RIFF' && readFourCC(view, 8) === 'WAVE';
}
