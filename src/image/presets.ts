/**
 * Ready-made images people can pick instead of uploading their own.
 *
 * To add or replace one: put the PNG (or JPG / GIF) in `public/presets/`, then add or edit one line below.
 * Every preset is 25:16, to fill the 200 × 128 image space exactly. `width` and `height` are the file's own size in
 * pixels: make it 400 × 256 (twice the size it is shown at) so it stays sharp on high-density screens.
 *
 * Files live on this site, like the icons: copied signatures link to them. Never delete or rename a file that
 * has been used in a copied signature. Add a new one instead.
 *
 * Both are real animated GIFs: Product Showcase (the product suite, 1.7 MB) and Product Showcase - Square (the email
 * signature animation, 1 MB, square so it shows at 128 × 128).
 */
export interface Preset {
  id: string;
  /** Shown in the tooltip when hovering the preset, and read out by screen readers. */
  label: string;
  /** Path on this site. */
  src: string;
  width: number;
  height: number;
}

export const PRESETS: Preset[] = [
  { id: 'cc-product-suite', label: 'Product Showcase', src: '/presets/cc-product-suite.gif', width: 400, height: 256 },
  { id: 'email-signature-animation', label: 'Product Showcase - Square', src: '/presets/email-signature-animation.gif', width: 256, height: 256 },
];

export const presetById = (id: string | null | undefined): Preset | undefined => PRESETS.find((p) => p.id === id);
