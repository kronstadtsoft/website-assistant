// The keyboard of a phone covers the lower part of a page, and the browser pushes the rest up. Without this, the top of
// the window would leave the screen, and the website would show below it.

/** Tells `loader.css` what the visitor still sees: where it begins, how high it is, and what is covered below it. */
export function followVisiblePart(element: HTMLElement): void {
  const { visualViewport } = globalThis;

  function measure({ offsetTop, height, scale }: VisualViewport): void {
    // Who makes everything larger with two fingers wants to look around in the window.
    const isEnlarged = scale > 1;
    // Which of the two is as high as the screen depends on how old the page is.
    const { body, documentElement, compatMode } = document;
    const { clientHeight } = compatMode === 'BackCompat' ? body : documentElement;
    const covered = clientHeight - offsetTop - height;
    const sizes = { top: offsetTop, seen: height, covered: Math.max(0, covered) };
    for (const [name, size] of Object.entries(sizes)) {
      element.style.setProperty(`--sa-${name}`, isEnlarged ? null : `${size}px`);
    }
  }

  for (const change of ['resize', 'scroll']) {
    visualViewport?.addEventListener(change, () => measure(visualViewport));
  }
}
