import { describe, expect, it } from 'vitest';
import { ICON_PATH, missingFromEmail, toSignatureData, type FormState } from '../../src/builder/data';
import { FIELDS, type TextKey } from '../../src/builder/fields';
import { buildSignatureHtml } from '../../src/template/signature';
import { PRESETS, presetById } from '../../src/image/presets';
import { imageDimensionProblem } from '../../src/image/check';
import { isEmail } from '../../src/template/format';
import type { ClientConfig } from '../../src/config/types';

const blank = () => Object.fromEntries(FIELDS.map((f) => [f.key, ''])) as Record<TextKey, string>;
const client: ClientConfig = { id: 'x', name: 'X Ltd' };
const live = (src: string) => new URL(src, 'https://signatures.heights.digital/').href;
const local = (src: string) => new URL(src, 'http://localhost:5173/').href;

function form(over: Partial<FormState> = {}): FormState {
  return { values: { ...blank(), name: 'Jane', title: 'CTO' }, image: null, preset: null, ...over };
}

describe('form → signature data', () => {
  it('icons are full public links on the live site, and left out (and reported) on a local machine', () => {
    const values = { ...blank(), name: 'J', title: 'T', website: 'x.com' };
    expect(toSignatureData(form({ values }), client, 'email', live).icons?.website).toEqual({
      light: 'https://signatures.heights.digital/icons/v3/website.png', // a tile: no dark version needed
    });
    expect(toSignatureData(form({ values }), client, 'email', local).icons).toEqual({});
    expect(missingFromEmail(form({ values }), local)).toContain('icons');
  });
  it('always has the CTA button: "Book a demo" until text is typed, and the link once there is one', () => {
    const blankCta = toSignatureData(form(), client, 'preview', live).cta!;
    expect([blankCta.text, blankCta.href]).toEqual(['Book a demo', '']); // shown in the preview even before the link is added
    const d = toSignatureData(form({ values: { ...blank(), name: 'J', title: 'T', ctaText: 'Book a call', ctaLink: 'cal.com/j' } }), client, 'email', live);
    expect(d.cta).toEqual({ text: 'Book a call', href: 'https://cal.com/j', arrow: 'https://signatures.heights.digital/icons/cta-arrow.png', arrowDark: 'https://signatures.heights.digital/icons/cta-arrow-dark.png' });
  });
  it('leaves the arrow chip out of the email on a local machine, and says so', () => {
    expect(toSignatureData(form(), client, 'email', local).cta?.arrow).toBeUndefined();
    expect(missingFromEmail(form(), local)).toEqual(['icons']);
    expect(missingFromEmail(form(), live)).toEqual([]);
  });
  it('ignores links that aren’t LinkedIn in the LinkedIn field', () => {
    const d = toSignatureData(form({ values: { ...blank(), name: 'J', title: 'T', linkedin: 'twitter.com/j' } }), client, 'email', live);
    expect(d.linkedin).toBeUndefined();
  });
});

describe('the 200 × 128 image', () => {
  const image = { preview: 'data:image/gif;base64,xx', hosted: 'https://res.cloudinary.com/i.gif', width: 200, height: 60 };

  it('uses the uploaded image: the local copy in the preview, the hosted one in the email', () => {
    const s = form({ image });
    const e = toSignatureData(s, client, 'email', live);
    expect(e.image).toEqual({ src: 'https://res.cloudinary.com/i.gif', width: 200, height: 60, alt: 'X Ltd' }); // the size it's shown at, not forced to 200 × 128
    expect(toSignatureData(s, client, 'preview', live).image?.src).toBe('data:image/gif;base64,xx');
    expect(missingFromEmail(s, live)).toEqual([]);
  });
  it('has no image, and no placeholder, in the preview or the email until one is uploaded or a preset is picked', () => {
    expect(toSignatureData(form(), client, 'preview', live).image).toBeUndefined();
    expect(buildSignatureHtml(toSignatureData(form(), client, 'preview', live))).not.toContain('data-placeholder');
    const e = toSignatureData(form(), client, 'email', live);
    expect(e.image).toBeUndefined();
    expect(missingFromEmail(form(), live)).toEqual([]);
  });
  it('leaves an un-hosted image out of the email and says so', () => {
    const s = form({ image: { preview: 'data:image' } });
    expect(toSignatureData(s, client, 'email', live).image).toBeUndefined();
    expect(missingFromEmail(s, live)).toEqual(['image']);
  });
});

describe('the one Email field: always written out in full under the job title', () => {
  const field = FIELDS.find((f) => f.key === 'email')!;
  const make = (v: string) => toSignatureData(form({ values: { ...blank(), name: 'J', title: 'T', email: v } }), client, 'email', live);

  it('is a single optional field, in Contact & Social links', () => {
    expect(field.section).toBe('contact');
    expect(FIELDS.filter((f) => /email/i.test(f.key))).toHaveLength(1);
    expect(make('').emailLine).toBeUndefined();
  });
  it('writes the address under the job title, never as an icon', () => {
    const d = make('  jane@company.com ');
    expect(d.emailLine).toBe('jane@company.com');
    expect(Object.keys(d.icons ?? {})).not.toContain('email');
    const html = buildSignatureHtml(d);
    expect(html).not.toContain('icons/email'); // no envelope icon
    expect(html).toContain('>jane@company.com</a>');
  });
  it('accepts a normal address', () => {
    expect(field.check!('jane@company.com', blank())).toBeNull();
    expect(field.check!('jane.smith+news@sub.company.co.uk', blank())).toBeNull();
  });
  it('turns away anything without an @, saying so', () => {
    for (const bad of ['jane', 'jane.company.com', 'company.com', 'Jane Smith']) {
      expect(field.check!(bad, blank())).toMatch(/needs an @/);
      expect(make(bad).emailLine).toBeUndefined();
    }
  });
  it('turns away an address that has an @ but isn’t complete', () => {
    for (const bad of ['jane@', '@company.com', 'jane@company', 'jane@company.', 'jane@@company.com', 'jane @company.com', 'jane@com pany.com', 'jane@company.c']) {
      expect(field.check!(bad, blank()), bad).toMatch(/looks incomplete/);
      expect(isEmail(bad), bad).toBe(false);
      expect(make(bad).emailLine, bad).toBeUndefined();
    }
  });
});

describe('contact icon paths', () => {
  it('uses the tile icons in icons/v3 (v2 and the originals in icons/ stay for signatures copied earlier)', () => {
    for (const k of ['website', 'phone', 'linkedin'] as const) expect(ICON_PATH(k)).toBe(`/icons/v3/${k}.png`);
  });
});

describe('preset images', () => {
  const p = PRESETS[0];
  const upload = { preview: 'data:image/png;base64,xx', hosted: 'https://res.cloudinary.com/u.png', width: 128, height: 128 };

  it('has at least one preset, each with its own id, a label, a file on this site and its real size', () => {
    expect(PRESETS.length).toBeGreaterThan(0);
    expect(new Set(PRESETS.map((x) => x.id)).size).toBe(PRESETS.length);
    for (const x of PRESETS) {
      expect(x.label).toBeTruthy();
      expect(x.src).toMatch(/^\/presets\/.+\.(png|jpe?g|gif)$/);
      expect(x.width).toBeGreaterThanOrEqual(200);
      expect(x.height).toBeGreaterThanOrEqual(128);
    }
    expect(presetById(p.id)).toBe(p);
    expect(presetById('nope')).toBeUndefined();
    expect(presetById(null)).toBeUndefined();
  });
  it('has the two presets, in this order, named for their tooltips', () => {
    expect(PRESETS.map((x) => x.label)).toEqual(['Product Showcase', 'Product Showcase - Square']);
  });
  it('keeps every preset sharp: at least as big as the 200 × 128 image space on one side, and not an extreme shape', () => {
    for (const x of PRESETS) expect(imageDimensionProblem(x.width, x.height)).toBeNull();
  });
  it('shows a square preset at 128 × 128, the full height, like a square upload', () => {
    const d = toSignatureData(form({ preset: 'email-signature-animation' }), client, 'preview', local);
    expect([d.image?.width, d.image?.height]).toEqual([128, 128]);
  });
  it('shows in the preview straight away, from this site, at 200 × 128', () => {
    const d = toSignatureData(form({ preset: p.id }), client, 'preview', local);
    expect(d.image).toEqual({ src: `http://localhost:5173${p.src}`, width: 200, height: 128, alt: 'X Ltd' });
  });
  it('goes into the email as a full public link on the live site', () => {
    const d = toSignatureData(form({ preset: p.id }), client, 'email', live);
    expect(d.image?.src).toBe(`https://signatures.heights.digital${p.src}`);
    expect(missingFromEmail(form({ preset: p.id }), live)).toEqual([]);
    expect(buildSignatureHtml(d)).toContain(`<img src="https://signatures.heights.digital${p.src}"`);
  });
  it('is left out of the email on a local machine, and reported', () => {
    expect(toSignatureData(form({ preset: p.id }), client, 'email', local).image).toBeUndefined();
    expect(missingFromEmail(form({ preset: p.id }), local)).toEqual(['preset', 'icons']);
  });
  it('replaces an uploaded image while selected, and the upload is used again when it is not', () => {
    const both = form({ preset: p.id, image: upload });
    expect(toSignatureData(both, client, 'email', live).image?.src).toBe(`https://signatures.heights.digital${p.src}`);
    expect(missingFromEmail(form({ preset: p.id, image: { preview: 'data:x' } }), live)).toEqual([]); // the unused upload isn't reported
    expect(toSignatureData(form({ image: upload }), client, 'email', live).image?.src).toBe(upload.hosted);
  });
  it('shows no image when no preset is picked, and ignores an unknown preset id', () => {
    expect(toSignatureData(form(), client, 'preview', live).image).toBeUndefined();
    expect(toSignatureData(form({ preset: 'unknown-id' }), client, 'preview', live).image).toBeUndefined();
  });
});
