import { describe, expect, it } from 'vitest';
import { gifFitsAsIs, gifSizesToTry } from '../../src/image/gif';
import { gifSizeProblem, imageDimensionProblem, imageDisplaySize, MAX_GIF_BYTES, sniffBytes, typeProblem } from '../../src/image/check';
import { explain } from '../../src/upload/cloudinary';

const bytes = (s: string) => new Uint8Array([...s].map((c) => c.charCodeAt(0)));

describe('GIFs are accepted only for the 200 × 128 image', () => {
  it('recognises a GIF by its first bytes', () => {
    expect(sniffBytes(bytes('GIF89a\x00\x01'))).toBe('gif');
    expect(sniffBytes(bytes('GIF87a\x00\x01'))).toBe('gif');
  });
  it('rejects a GIF where GIFs aren’t allowed, with the existing message', () => {
    expect(typeProblem('gif', 'a.gif')?.what).toMatch(/GIF, which doesn’t work well in a signature/);
  });
  it('accepts a GIF for the image option, and still accepts JPG and PNG', () => {
    expect(typeProblem('gif', 'a.gif', { gif: true })).toBeNull();
    expect(typeProblem('png', 'a.png', { gif: true })).toBeNull();
    expect(typeProblem('jpg', 'a.jpg', { gif: true })).toBeNull();
  });
  it('still rejects other formats there, and names GIF in the advice', () => {
    expect(typeProblem('webp', 'a.webp', { gif: true })?.what).toMatch(/WebP/);
    expect(typeProblem('unknown', 'a.bin', { gif: true })?.fix).toContain('JPG, PNG or GIF');
    expect(typeProblem('unknown', 'a.bin')?.fix).toContain('JPG or PNG.');
  });
  it('notices a file named .gif that isn’t one', () => {
    expect(typeProblem('webp', 'logo.gif', { gif: true })?.what).toMatch(/named “\.gif”, but the file inside isn’t actually a GIF/);
    expect(typeProblem('webp', 'logo.gif')?.what).not.toMatch(/named/); // only where GIFs are allowed
  });
  it('keeps the hosted GIF under 1 MB (bigger ones are shrunk first)', () => {
    expect(gifSizeProblem(MAX_GIF_BYTES)).toBeNull();
    expect(gifSizeProblem(MAX_GIF_BYTES + 1)?.what).toMatch(/under 1 MB/);
    expect(gifSizeProblem(MAX_GIF_BYTES + 1)?.what).toMatch(/Even shrunk to fit/);
  });
  it('explains an upload the hosting service refuses for a GIF as a setup issue, not the image', () => {
    const p = explain('Format gif not allowed', 'image.gif');
    expect(p.what).toMatch(/rejected this GIF/);
    expect(p.fix).toMatch(/setup issue/);
    expect(explain('Format gif not allowed', 'image.png').fix).toBe('Use a JPG or PNG.');
  });
});

describe('the image option is shown at up to 200 × 128, keeping its proportions', () => {
  it('shows a 200:128 image at exactly 200 × 128', () => {
    expect(imageDisplaySize(400, 256)).toEqual({ width: 200, height: 128 });
    expect(imageDisplaySize(200, 128)).toEqual({ width: 200, height: 128 });
    expect(imageDisplaySize(1000, 640)).toEqual({ width: 200, height: 128 });
  });
  it('shows a squarer image at its full height, narrower', () => {
    expect(imageDisplaySize(256, 256)).toEqual({ width: 128, height: 128 });
    expect(imageDisplaySize(1000, 1000)).toEqual({ width: 128, height: 128 });
  });
  it('shows a wider image at its own height, so the signature wraps tightly around it', () => {
    expect(imageDisplaySize(400, 200)).toEqual({ width: 200, height: 100 });
    expect(imageDisplaySize(300, 90)).toEqual({ width: 200, height: 60 });
    expect(imageDisplaySize(200, 90)).toEqual({ width: 200, height: 90 });
  });
  it('shows a taller image at its own width', () => {
    expect(imageDisplaySize(200, 400)).toEqual({ width: 64, height: 128 });
    expect(imageDisplaySize(90, 300)).toEqual({ width: 38, height: 128 });
  });
  it('never shows it bigger than 200 wide or 128 tall, or squashes it', () => {
    for (const [w, h] of [[640, 480], [333, 500], [4000, 1100], [201, 128], [1024, 300]]) {
      const d = imageDisplaySize(w, h);
      expect(d.width).toBeLessThanOrEqual(200);
      expect(d.height).toBeLessThanOrEqual(128);
      expect(d.width === 200 || d.height === 128).toBe(true); // it fills the box on at least one side
      expect(Math.abs(d.width / d.height - w / h)).toBeLessThan(0.05);
    }
  });
});

describe('200 × 128 image size checks', () => {
  it('asks for at least 200 px wide or 128 px tall (so it stays sharp)', () => {
    expect(imageDimensionProblem(100, 100)?.what).toMatch(/only 100×100 px/);
    expect(imageDimensionProblem(199, 127)?.what).toMatch(/only 199×127 px/);
    expect(imageDimensionProblem(200, 127)).toBeNull();
    expect(imageDimensionProblem(100, 128)).toBeNull();
    expect(imageDimensionProblem(128, 128)).toBeNull();
  });
  it('says what size to use, in the new shape', () => {
    const p = imageDimensionProblem(100, 100)!;
    expect(p.what).toContain('200 × 128');
    expect(p.fix).toContain('200 px wide or 128 px tall');
    expect(p.fix).toContain('400 × 256');
  });
  it('accepts an image shorter than 128 px, as long as its width is enough', () => {
    expect(imageDimensionProblem(300, 90)).toBeNull();
    expect(imageDimensionProblem(200, 90)).toBeNull();
    expect(imageDimensionProblem(90, 300)).toBeNull();
  });
  it('accepts any ordinary shape, GIFs included', () => {
    expect(imageDimensionProblem(400, 200)).toBeNull();
    expect(imageDimensionProblem(300, 500)).toBeNull();
    expect(imageDimensionProblem(300, 150)).toBeNull();
  });
  it('accepts wide and tall shapes too (they are shrunk to fit), e.g. a 6 : 1 banner', () => {
    expect(imageDimensionProblem(600, 100)).toBeNull();
    expect(imageDimensionProblem(100, 600)).toBeNull();
    expect(imageDimensionProblem(1200, 120)).toBeNull(); // exactly 10 : 1 is fine
  });
  it('turns away an extreme one, which would be a sliver', () => {
    expect(imageDimensionProblem(2000, 150)?.what).toMatch(/very wide/);
    expect(imageDimensionProblem(150, 2000)?.what).toMatch(/very tall/);
  });
});

describe('how a GIF is shrunk to fit', () => {
  it('shows a wide or tall one inside 200 × 128, keeping its proportions', () => {
    expect(imageDisplaySize(600, 100)).toEqual({ width: 200, height: 33 });
    expect(imageDisplaySize(100, 600)).toEqual({ width: 21, height: 128 });
    expect(imageDisplaySize(300, 150)).toEqual({ width: 200, height: 100 });
  });
  it('stores it at up to twice that size, with the same proportions, trying smaller if the file is heavy', () => {
    expect(imageDisplaySize(600, 100, 2)).toEqual({ width: 400, height: 67 });
    expect(imageDisplaySize(600, 100, 1.5)).toEqual({ width: 300, height: 50 });
    expect(gifSizesToTry(600, 100)).toEqual([2, 1.5, 1]);
  });
  it('never makes a GIF bigger than it was', () => {
    expect(gifSizesToTry(300, 150)).toEqual([1.5, 1]);
    expect(gifSizesToTry(250, 128)).toEqual([1]);
    expect(gifSizesToTry(200, 128)).toEqual([1]);
    expect(gifSizesToTry(190, 100)).toEqual([]);
  });
  it('leaves a GIF that is already small and light exactly as it was', () => {
    expect(gifFitsAsIs(400, 256, 500_000)).toBe(true);
    expect(gifFitsAsIs(256, 256, 500_000)).toBe(true);
    expect(gifFitsAsIs(300, 150, MAX_GIF_BYTES)).toBe(true);
    expect(gifFitsAsIs(401, 200, 1000)).toBe(false); // too big
    expect(gifFitsAsIs(400, 256, MAX_GIF_BYTES + 1)).toBe(false); // too heavy
  });
});
