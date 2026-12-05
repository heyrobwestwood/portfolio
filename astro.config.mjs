import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'astro/config';

const GLOBAL_CSS = fileURLToPath(new URL('./src/styles/global.css', import.meta.url));

// Each color the swatch pickers (ColorSwatches.astro) can set, and the line in global.css that holds its default.
// $1 is the text before the color and $2 the text after it, so only the color itself is replaced.
// The same patterns work for both themes: each is applied to that theme's part of the file.
const COLOR_RULES = {
	primary: [/(--color-primary: )#[0-9a-f]{6}(;)/i],
	secondary: [/(--color-secondary: )#[0-9a-f]{6}(;)/i],
	copy: [/(--color-text: var\(--copy-override, )#[0-9a-f]{6}(\);)/i, /(--color-accent: var\(--copy-override, )#[0-9a-f]{6}(\);)/i],
	accent: [/(--color-sub: var\(--accent-override, )[^;]*?(\);)/i],
	background: [/(--color-bg: var\(--bg-override, )#[0-9a-f]{6}(\);)/i],
};

// Extra lines that follow a color: dark mode's body paints a gradient, which a saved dark background replaces with the flat color
const EXTRA_RULES = {
	dark: {
		background: [/(:root\[data-theme='dark'\] body \{\s*background: )(?:linear-gradient\([^;]*\)|#[0-9a-f]{6})( no-repeat;)/],
	},
};

const DARK_BLOCK = ":root[data-theme='dark'] {";

// Dev only (Vite's configureServer never runs in a build): lets the swatch pickers' Save button write the chosen colors
// into global.css as the site's new defaults. Accepts POST /__save-colors with a JSON body like
// {"light": {"primary": "#3f465e"}, "dark": {"background": "#101010"}}.
function saveColorsPlugin() {
	return {
		name: 'save-swatch-colors',
		configureServer(server) {
			server.middlewares.use('/__save-colors', (req, res) => {
				const reply = (status, body) => {
					res.statusCode = status;
					res.setHeader('Content-Type', 'application/json');
					res.end(JSON.stringify(body));
				};
				if (req.method !== 'POST') return reply(405, { error: 'POST only' });

				let raw = '';
				req.on('data', (chunk) => (raw += chunk));
				req.on('end', () => {
					try {
						const colors = JSON.parse(raw);
						let css = readFileSync(GLOBAL_CSS, 'utf8');
						// The light colors live in the first :root block, the dark ones from the dark block on
						const split = css.indexOf(DARK_BLOCK);
						if (split === -1) return reply(500, { error: 'Could not find the dark theme block in global.css' });
						const parts = { light: css.slice(0, split), dark: css.slice(split) };
						const saved = [];
						for (const theme of ['light', 'dark']) {
							for (const [key, color] of Object.entries(colors[theme] ?? {})) {
								if (!COLOR_RULES[key]) return reply(400, { error: `Unknown swatch ${key}` });
								if (!/^#[0-9a-f]{6}$/i.test(color)) return reply(400, { error: `Invalid ${theme} color for ${key}` });
								for (const pattern of [...COLOR_RULES[key], ...(EXTRA_RULES[theme]?.[key] ?? [])]) {
									if (!pattern.test(parts[theme])) return reply(500, { error: `Could not find the ${theme} ${key} color in global.css` });
									parts[theme] = parts[theme].replace(pattern, `$1${color.toLowerCase()}$2`);
								}
								saved.push(`${theme}.${key}`);
							}
						}
						writeFileSync(GLOBAL_CSS, parts.light + parts.dark);
						reply(200, { saved });
					} catch (error) {
						reply(400, { error: String(error) });
					}
				});
			});
		},
	};
}

// https://astro.build/config
export default defineConfig({
  site: 'https://www.robertwestwood.com',
  vite: { plugins: [saveColorsPlugin()] },
});
