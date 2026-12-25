// The encoder of a film, and whether this browser has one. Apart from the recorder (record.ts), which comes with the first
// film: the page that opens asks here (mount/film.ts).

/** The film's frames a second, whatever the clip's own rate. */
export const RATE = 60;

/** H.264 High, level 4.2: 1920x1080 at 60 a second, which phones play. In software: it writes the limited range players
 *  expect, where the encoder of a graphics card writes the full one. */
export const encoding = (width: number, height: number, bitrate: number): VideoEncoderConfig => ({
  codec: "avc1.64002A",
  width,
  height,
  bitrate,
  framerate: RATE,
  hardwareAcceleration: "prefer-software",
  latencyMode: "quality",
  avc: { format: "avc" },
});

/** The film's sound: AAC-LC in stereo, as phones and pages play it. */
export const SOUND_RATE = 48000;
export const SOUND = { codec: "mp4a.40.2", sampleRate: SOUND_RATE, numberOfChannels: 2, bitrate: 192000 } as const;

/** This browser has an encoder for the picture. */
export const canFilm = async () => typeof VideoEncoder === "function" && !!(await VideoEncoder.isConfigSupported(encoding(1920, 1080, 16e6)).catch(() => null))?.supported;
/** And one for the sound. */
export const canHear = async () => typeof AudioEncoder === "function" && !!(await AudioEncoder.isConfigSupported(SOUND).catch(() => null))?.supported;
