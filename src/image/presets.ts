/**
 * Ready-made images people can pick instead of uploading their own.
 *
 * To add or replace one: put the PNG (or JPG / GIF) in `public/presets/`, then add or edit one line below.
 * `width` and `height` are the file's own size in pixels. Make it twice the size it is shown at (up to 256 px on
 * the long side) so it stays sharp on high-density screens. The signature shows it at up to 128 × 128 and keeps
 * its proportions, like an uploaded image.
 *
 * Files live on this site, like the icons: copied signatures link to them. Never delete or rename a file that
 * has been used in a copied signature. Add a new one instead.
 *
 * PLACEHOLDERS: the three below are stand-ins (grey boxes labelled PRESET 1 to 3) until the real images arrive.
 */
export interface Preset {
  id: string;
  /** Shown to screen readers and as the tooltip. */
  label: string;
  /** Path on this site. */
  src: string;
  width: number;
  height: number;
}

export const PRESETS: Preset[] = [
  { id: 'preset-1', label: 'Preset 1', src: '/presets/preset-1.png', width: 256, height: 256 },
  { id: 'preset-2', label: 'Preset 2', src: '/presets/preset-2.png', width: 256, height: 256 },
  { id: 'preset-3', label: 'Preset 3', src: '/presets/preset-3.png', width: 256, height: 160 },
];

export const presetById = (id: string | null | undefined): Preset | undefined => PRESETS.find((p) => p.id === id);
