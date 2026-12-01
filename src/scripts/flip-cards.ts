// Flip cards (FlipCard.astro): click, tap, Enter or Space turns the card over.
//
// Import this from the page's own <script>. It can't live in FlipCard.astro: on a page inside PasswordGate the cards are rendered
// into the encrypted content, and Astro doesn't carry a component's script through that, so it would never reach the built page.
//
// The listeners are on the document rather than on each card because the cards don't exist yet when this runs: PasswordGate
// adds them after decrypting.
const toggle = (card: Element) => {
	const flipped = card.classList.toggle('is-flipped');
	card.setAttribute('aria-pressed', String(flipped));
};

document.addEventListener('click', (e) => {
	const card = (e.target as Element).closest?.('.flip');
	if (card) toggle(card);
});

document.addEventListener('keydown', (e) => {
	const card = e.target as Element;
	if (!card.matches?.('.flip') || (e.key !== 'Enter' && e.key !== ' ')) return;
	e.preventDefault();
	// Holding the key down repeats keydown; only the first press should flip the card
	if (!e.repeat) toggle(card);
});
