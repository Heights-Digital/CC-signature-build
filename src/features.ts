/**
 * The Image upload is switched off for now (8 Dec 2026): the form shows only the Preset section. All the upload
 * code is still here, so it can come back in a later version. To see it, build with `--mode upload`
 * (`npx vite build --mode upload`, or `npm run dev -- --mode upload`); the browser tests do this for the
 * tests whose name ends in [upload]. A normal build (and the live site) has it off.
 */
export const IMAGE_UPLOAD: boolean = __IMAGE_UPLOAD__;
