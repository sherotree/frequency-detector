# frequency-detector

[Frequency Detector](https://www.uwarp.design/frequency-detector)

Portable TypeScript library that estimates fundamental frequency in Hz from audio buffers or file bytes. Uses the YIN algorithm to produce a frequency contour plus current / min / average / max Hz summary stats. Headless analysis only — no microphone access, waveform UI, or network I/O.

Package: **`@sherotree/frequency-detector`** on [JSR](https://jsr.io/@sherotree/frequency-detector) (`0.1.0`).

> **Best results:** Use monophonic, relatively dry recordings (one voice or one instrument). Primary output is raw Hz — this is not a chromatic tuner (optional note helpers are available).

## Install

```bash
deno add jsr:@sherotree/frequency-detector
# or
npx jsr add @sherotree/frequency-detector
```

## Quick start

```ts
import { analyzeBuffer, formatHz } from '@sherotree/frequency-detector';

const result = analyzeBuffer(monoSamples, 44100);

console.log(formatHz(result.summary.currentFrequencyHz!));
console.log(formatHz(result.summary.averageFrequencyHz!));
console.log(
  formatHz(result.summary.minFrequencyHz!),
  formatHz(result.summary.maxFrequencyHz!),
);

for (const frame of result.contour) {
  if (frame.frequencyHz == null) continue;
  console.log(frame.timeSeconds.toFixed(3), formatHz(frame.frequencyHz));
}
```

## System dependencies

| Input | Dependency | Notes |
| --- | --- | --- |
| Uncompressed PCM WAV | None | Pure TypeScript decode |
| MP3 / M4A / AAC / non-PCM WAV | **FFmpeg** (`ffmpeg` on PATH) | Documented runtime dependency |

```bash
# macOS
brew install ffmpeg

# Ubuntu / Debian
apt-get install ffmpeg
```

Pass `ffmpegPath` in options if the binary is not named `ffmpeg`.

There is **no hard file-size limit**. Very long files default to analyzing the **first two minutes**; override with `maxDurationSeconds` (including `Infinity` for the full file).

## API

| Export | Role |
| --- | --- |
| `analyzeBuffer(samples, sampleRate, options?)` | Analyze already-decoded mono PCM (no FFmpeg) |
| `analyze(bytes, options?)` | Decode file bytes and return Hz contour + summary |
| `analyzeFile(path, options?)` | Same, reading from a filesystem path |
| `detectFrequencyYin(frame, sampleRate, options?)` | Single-frame YIN estimate |
| `formatHz(hz)` | Format Hz to two decimal places |
| `frequencyToNote(hz)` | Optional helper: Hz → note name, cents, MIDI |
| `decodeAudio(bytes, options?)` | Decode to mono PCM |
| `encodeWav(samples, sampleRate)` | Encode mono float PCM as 16-bit WAV |
| `MissingDependencyError` | Thrown when FFmpeg is required but missing |
| `UnsupportedFormatError` | Thrown when audio cannot be decoded |

### Options

```ts
interface AnalyzeOptions {
  /** Max seconds to analyze from the start. Default: 120. Use Infinity for full file. */
  maxDurationSeconds?: number;
  /** Analysis window size in samples. Default: 2048. */
  frameSize?: number;
  /** Hop between frames in samples. Default: 512. */
  hopSize?: number;
  /** Target sample rate when decoding via FFmpeg. Default: 44100. */
  sampleRate?: number;
  /** YIN threshold (lower = stricter). Default: 0.15. */
  yinThreshold?: number;
  /** Minimum frequency (Hz). Default: 65. */
  minFrequencyHz?: number;
  /** Maximum frequency (Hz). Default: 2093. */
  maxFrequencyHz?: number;
  /** FFmpeg binary path. Default: "ffmpeg". */
  ffmpegPath?: string;
}
```

### Result shape

```ts
interface FrequencyFrame {
  timeSeconds: number;
  frequencyHz: number | null; // null = unvoiced
  clarity: number | null;     // YIN periodicity in [0, 1]
}

interface FrequencySummary {
  currentFrequencyHz: number | null;  // last voiced frame
  averageFrequencyHz: number | null;
  minFrequencyHz: number | null;
  maxFrequencyHz: number | null;
  voicedFrameCount: number;
  totalFrameCount: number;
}

interface FrequencyAnalysis {
  contour: FrequencyFrame[];
  summary: FrequencySummary;
  sampleRate: number;
  durationSeconds: number;
  analyzedDurationSeconds: number;
}
```

## Examples

### Analyze a buffer without decoding

```ts
import { analyzeBuffer } from '@sherotree/frequency-detector';

const result = analyzeBuffer(monoSamples, 44100, {
  maxDurationSeconds: Infinity,
});
console.log(result.summary);
```

### Decode file bytes (WAV without FFmpeg)

```ts
import { analyze } from '@sherotree/frequency-detector';

const bytes = await Deno.readFile('tone.wav');
const result = await analyze(bytes);
console.log(result.summary.averageFrequencyHz);
```

### Override the default two-minute window

```ts
import { analyze } from '@sherotree/frequency-detector';

const bytes = await Deno.readFile('long-take.mp3');

// Analyze only the first 30 seconds
await analyze(bytes, { maxDurationSeconds: 30 });

// Analyze the entire file
await analyze(bytes, { maxDurationSeconds: Infinity });
```

## Tips

- Prefer a single voice or solo instrument; dense mixes confuse YIN.
- Uncompressed WAV often yields cleaner contours than low-bitrate MP3.
- Reduce background noise and reverb when possible.
- Empty / unvoiced frames on the contour are normal for silence and noisy segments.

## Checks

```bash
deno task check
deno task test
deno task publish:dry-run
```

## License

MIT. See [LICENSE](./LICENSE).

## Author

[Sherotree](https://github.com/sherotree)
