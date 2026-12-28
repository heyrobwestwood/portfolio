// Guides: a layout inspector toggled from the header. While on, every element on screen gets a 0.5px grey bounding box and a small
// badge at its top right naming the element as it appears in the code (tag, id and classes, e.g. "section#employers.snapshot.container").
//
// The boxes live in one fixed overlay, not on the elements themselves, so turning Guides on never changes the page's layout or
// clipping. The overlay is redrawn (once per frame at most) on scroll, resize, and whenever the page changes, which also covers the
// content PasswordGate inserts after the password is entered.

const SKIP = new Set(['SCRIPT', 'STYLE', 'TEMPLATE', 'NOSCRIPT', 'LINK', 'META', 'TITLE', 'HEAD', 'BR', 'WBR']);
const OVERLAY_ID = 'guides-overlay';
const GREY = '#8a8a8a';

let overlay: HTMLElement | null = null;
let frame = 0;
let observers: { mutation: MutationObserver; resize: ResizeObserver } | null = null;

// The element as written in the code: tag, then #id, then .classes (an svg's class is an attribute, not a string property)
const describe = (el: Element) => {
	let name = el.tagName.toLowerCase();
	if (el.id) name += `#${el.id}`;
	const classes = el.getAttribute('class')?.trim().split(/\s+/).filter(Boolean);
	if (classes?.length) name += `.${classes.join('.')}`;
	return name;
};

const draw = () => {
	frame = 0;
	if (!overlay) return;
	const vw = window.innerWidth;
	const vh = window.innerHeight;
	const fragment = document.createDocumentFragment();
	for (const el of document.body.querySelectorAll('*')) {
		if (SKIP.has(el.tagName) || overlay.contains(el)) continue;
		// Parts inside an svg are drawn as part of it; the svg itself still gets a box
		if (el.parentElement?.closest('svg')) continue;
		const rect = el.getBoundingClientRect();
		if (rect.width === 0 || rect.height === 0) continue;
		if (rect.bottom < 0 || rect.top > vh || rect.right < 0 || rect.left > vw) continue;

		const box = document.createElement('div');
		box.style.cssText = `position:absolute;box-sizing:border-box;left:${rect.left}px;top:${rect.top}px;width:${rect.width}px;height:${rect.height}px;border:0.5px solid ${GREY};`;

		const badge = document.createElement('span');
		badge.textContent = describe(el);
		badge.style.cssText = `position:absolute;top:0;right:0;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding:0 3px;font:9px/13px ui-monospace,'SF Mono','Cascadia Code',Menlo,Consolas,monospace;color:#fff;background:${GREY};`;
		box.append(badge);
		fragment.append(box);
	}
	overlay.replaceChildren(fragment);
};

const schedule = () => {
	if (!frame) frame = requestAnimationFrame(draw);
};

export function setGuides(on: boolean) {
	if (on === !!overlay) return;
	if (on) {
		overlay = document.createElement('div');
		overlay.id = OVERLAY_ID;
		overlay.setAttribute('aria-hidden', 'true');
		overlay.style.cssText = 'position:fixed;inset:0;z-index:2147483647;pointer-events:none;overflow:hidden;';
		document.body.append(overlay);
		observers = {
			// Ignore the overlay's own changes, or drawing would trigger another draw
			mutation: new MutationObserver((records) => {
				if (records.some((r) => !overlay?.contains(r.target))) schedule();
			}),
			resize: new ResizeObserver(schedule),
		};
		observers.mutation.observe(document.body, { childList: true, subtree: true, attributes: true });
		observers.resize.observe(document.body);
		window.addEventListener('scroll', schedule, { passive: true, capture: true });
		window.addEventListener('resize', schedule);
		draw();
	} else {
		observers?.mutation.disconnect();
		observers?.resize.disconnect();
		observers = null;
		window.removeEventListener('scroll', schedule, { capture: true });
		window.removeEventListener('resize', schedule);
		cancelAnimationFrame(frame);
		frame = 0;
		overlay?.remove();
		overlay = null;
	}
}
