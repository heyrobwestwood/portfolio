// Makes the dark-mode versions of the color logos on the home page (the ones shown on rollover).
//
// For every color logo in assets/logos (logo_NAME.png, not the _bw ones) it writes assets/logos/dark/logo_NAME.png: the same image with
// its black and near-black pixels turned white. Everything else (colors, transparency, soft edges) is left as it was. The page shows
// these instead of the originals when the site is in dark mode (src/pages/index.astro).
//
// Run this after adding or replacing a color logo:   node scripts/make-dark-logos.mjs
import { mkdir, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const SRC = fileURLToPath(new URL('../assets/logos/', import.meta.url));
const OUT = fileURLToPath(new URL('../assets/logos/dark/', import.meta.url));

// Brightness (0-255) at or below DARK is fully turned white; above LIGHT is left untouched; in between it blends, so soft edges stay soft
const DARK = 40;
const LIGHT = 80;

await mkdir(OUT, { recursive: true });
const files = (await readdir(SRC)).filter((f) => /^logo_.+\.png$/.test(f) && !f.endsWith('_bw.png'));

for (const file of files) {
	const { data, info } = await sharp(SRC + file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
	let changed = 0;
	for (let i = 0; i < data.length; i += 4) {
		if (data[i + 3] === 0) continue;
		const brightness = (data[i] + data[i + 1] + data[i + 2]) / 3;
		const amount = Math.min(1, Math.max(0, (LIGHT - brightness) / (LIGHT - DARK)));
		if (amount === 0) continue;
		for (let c = 0; c < 3; c++) data[i + c] = Math.round(data[i + c] * (1 - amount) + 255 * amount);
		changed++;
	}
	await sharp(data, { raw: info }).png().toFile(OUT + file);
	console.log(`${file}: ${((100 * changed) / (info.width * info.height)).toFixed(1)}% of pixels lightened`);
}
