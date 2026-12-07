/**
 * Checks an uploaded file and explains, in plain words, exactly what's wrong and how to fix it.
 * Reads the file's first bytes, because names and browser-reported types can be wrong.
 */

export type Kind = 'jpg' | 'png' | 'heic' | 'avif' | 'webp' | 'gif' | 'pdf' | 'tiff' | 'bmp' | 'svg' | 'video' | 'empty' | 'unknown';

export interface Problem {
  what: string;
  fix: string;
}

export const MAX_BYTES = 10 * 1024 * 1024;

export function sniffBytes(b: Uint8Array): Kind {
  if (b.length === 0) return 'empty';
  const hex = [...b.slice(0, 16)].map((x) => x.toString(16).padStart(2, '0')).join('');
  const ascii = String.fromCharCode(...b.slice(0, 16));
  if (hex.startsWith('ffd8ff')) return 'jpg';
  if (hex.startsWith('89504e47')) return 'png';
  if (ascii.slice(4, 8) === 'ftyp') {
    const brand = ascii.slice(8, 12).toLowerCase();
    if (/heic|heix|hevc|mif1|msf1|heis/.test(brand)) return 'heic';
    if (/avif|avis/.test(brand)) return 'avif';
    return 'video';
  }
  if (ascii.startsWith('RIFF') && ascii.slice(8, 12) === 'WEBP') return 'webp';
  if (ascii.startsWith('GIF8')) return 'gif';
  if (ascii.startsWith('%PDF')) return 'pdf';
  if (hex.startsWith('49492a00') || hex.startsWith('4d4d002a')) return 'tiff';
  if (ascii.startsWith('BM')) return 'bmp';
  if (/^\s*<(\?xml|svg)/i.test(ascii)) return 'svg';
  return 'unknown';
}

const WRONG_TYPE: Record<Exclude<Kind, 'jpg' | 'png'>, Problem> = {
  heic: { what: 'This is an iPhone HEIC photo, which email apps can’t display.', fix: 'On iPhone: Settings › Camera › Formats › Most Compatible, then retake it. Or on a Mac, open it in Preview and choose File › Export › JPEG.' },
  avif: { what: 'This is an AVIF image, which most email apps can’t display.', fix: 'Open it in Preview (Mac) or Paint (Windows) and save it as JPG or PNG.' },
  webp: { what: 'This is a WebP image (common when saving pictures from websites), which Outlook can’t display.', fix: 'Open it in Preview (Mac) or Paint (Windows) and save it as JPG or PNG.' },
  gif: { what: 'This is a GIF, which doesn’t work well in a signature.', fix: 'Use a JPG or PNG instead.' },
  pdf: { what: 'This is a PDF document, not an image.', fix: 'Export the page as JPG or PNG, or take a screenshot.' },
  tiff: { what: 'This is a TIFF image, which email apps can’t display.', fix: 'Open it in Preview (Mac) or Photos (Windows) and export it as JPG.' },
  bmp: { what: 'This is a BMP image, which email apps can’t display.', fix: 'Open it in Paint or Preview and save it as JPG or PNG.' },
  svg: { what: 'This is an SVG. Gmail and Outlook don’t show SVGs, and they can contain code.', fix: 'Export it as PNG or JPG from your design tool.' },
  video: { what: 'This looks like a video, not an image.', fix: 'Pick a still image in JPG or PNG format.' },
  empty: { what: 'This file is empty (0 bytes). It may not have finished downloading or syncing.', fix: 'Check the file opens on your computer, then try again.' },
  unknown: { what: 'We couldn’t recognise this file as an image.', fix: 'Make sure it’s a JPG or PNG. If it came from a phone or cloud drive, download it fully first.' },
};

/** `gif: true` is for the 200 × 128 image upload, the only place GIFs are accepted. */
export function typeProblem(kind: Kind, fileName: string, opts: { gif?: boolean } = {}): Problem | null {
  if (kind === 'jpg' || kind === 'png' || (kind === 'gif' && opts.gif)) return null;
  const p = { ...WRONG_TYPE[kind] };
  if (opts.gif && kind === 'unknown') p.fix = p.fix.replace('a JPG or PNG', 'a JPG, PNG or GIF');
  const ext = (fileName.split('.').pop() ?? '').toUpperCase();
  const named = opts.gif ? /^(JPE?G|PNG|GIF)$/ : /^(JPE?G|PNG)$/;
  if (kind !== 'empty' && named.test(ext)) {
    p.what += ` It’s named “.${ext.toLowerCase()}”, but the file inside isn’t actually a ${ext === 'PNG' ? 'PNG' : ext === 'GIF' ? 'GIF' : 'JPG'}.`;
  }
  return p;
}

export const mb = (n: number) => (n / 1048576).toFixed(1) + ' MB';

export function sizeProblem(bytes: number): Problem | null {
  return bytes > MAX_BYTES
    ? { what: `This file is ${mb(bytes)}, and the limit is 10 MB.`, fix: 'Resize it first: on Mac, Preview › Tools › Adjust Size; on Windows, Photos › Resize. Around 1000 px wide is plenty.' }
    : null;
}

/** A GIF loads every time the email is opened, so the one we host has to stay under this. (Bigger ones are shrunk first.) */
export const MAX_GIF_BYTES = 1024 * 1024;

export function gifSizeProblem(bytes: number): Problem | null {
  return bytes > MAX_GIF_BYTES
    ? { what: `Even shrunk to fit, this GIF is ${mb(bytes)}. For a signature it needs to be under 1 MB, or emails load slowly.`, fix: 'Use a shorter GIF, or cut frames or colours first, for example in Photoshop (Save for Web) or ezgif.com.' }
    : null;
}

/** The box the image option is shown inside, in px (7 Dec 2026: was 128 × 128, then 256 × 128). */
export const IMAGE_W = 200;
export const IMAGE_H = 128;

/** How many times bigger than its shown size an image is: 1 = exactly the size it is shown at, 2 = twice that. */
export const fitRatio = (w: number, h: number) => Math.max(w / IMAGE_W, h / IMAGE_H);

/**
 * How big the image is shown: scaled to fit inside 200 × 128, keeping its proportions. A 25:16 image is exactly
 * 200 × 128; a squarer or taller one is narrower, and a very wide one is shorter, and the signature wraps tightly
 * around it (no white bars, nothing stretched or cropped). `times` gives the size to store it at (2 = twice as big).
 */
export function imageDisplaySize(w: number, h: number, times = 1): { width: number; height: number } {
  const scale = (times * 1) / fitRatio(w, h);
  return { width: Math.max(1, Math.round(w * scale)), height: Math.max(1, Math.round(h * scale)) };
}

/** Checks an image for the image option. Any shape is welcome (it keeps its proportions), within reason. */
export function imageDimensionProblem(w: number, h: number): Problem | null {
  if (fitRatio(w, h) < 1)
    return { what: `This image is only ${w}×${h} px, so it would look blurry at ${IMAGE_W} × ${IMAGE_H} px.`, fix: `Use one at least ${IMAGE_W} px wide or ${IMAGE_H} px tall, ideally ${IMAGE_W * 2} × ${IMAGE_H * 2} px.` };
  if (w / h > MAX_IMAGE_RATIO || h / w > MAX_IMAGE_RATIO)
    return { what: `This image is very ${w > h ? 'wide' : 'tall'} (${w}×${h} px), so it would be tiny at ${IMAGE_W} × ${IMAGE_H} px.`, fix: `Use a less extreme shape: no more than ${MAX_IMAGE_RATIO} times wider than it is tall (or the other way round).` };
  return null;
}

/** Any shape is welcome in the image option, within reason: it's shrunk to fit and the signature wraps around it. */
export const MAX_IMAGE_RATIO = 10;

export const multipleFiles = (n: number): Problem => ({ what: `You dropped ${n} files.`, fix: 'Drop just one image.' });
export const nothingDropped: Problem = { what: 'Nothing was dropped.', fix: 'If you dragged an image from a website or app, save it to your computer first, then drag the file in.' };
export const unreadable: Problem = { what: 'We couldn’t open this file.', fix: 'If it’s in iCloud, Google Drive or Dropbox, download it to your computer first, then upload it from there.' };
export const damaged = (kind: Kind): Problem => ({ what: `This ${kind.toUpperCase()} file looks damaged and won’t open.`, fix: 'Open it on your computer to check, then re-save or re-export it and try again.' });
