import { useEffect, useState } from "react";

// Sleek hotel elevator floor buttons for the accommodations, in the spirit of
// the brushed-brass lift panels at Sunset Tower or The Carlyle. Each offering
// carries a small round button: an ultra-thin antique-brass bezel around a
// recessed, matte dark-forest face with a fine serif floor number (I, II, III).
// As the guest scrolls, the whole recessed center of the button for the
// offering in focus softly illuminates with a warm backlit amber-gold glow,
// like a pressed vintage hotel elevator button; the others rest dark. Hovering or focusing a card lights its
// own button. Decorative only: nothing is covered and the descriptions stay
// fully readable.

const ROMAN = ["I", "II", "III", "IV", "V"];

export const ElevatorFloorButton = ({ index, lit }: { index: number; lit: boolean }) => (
  <span aria-hidden="true" data-floor-button={ROMAN[index] ?? String(index + 1)} data-lit={lit ? "true" : "false"} className={"wr-floor-btn" + (lit ? " is-lit" : "")}>
    <span className="wr-floor-btn-ring">
      <span className="wr-floor-btn-halo" />
      <span className="wr-floor-btn-face">{ROMAN[index] ?? String(index + 1)}</span>
    </span>
  </span>
);

/**
 * Tracks which offering card is in focus.
 * - Side by side (desktop): the section's scroll progress steps from the first
 *   floor to the last, in step with the brass dial above.
 * - Stacked (phone): the card crossing the middle of the screen is in focus.
 * A hovered or keyboard-focused card takes over while it is hovered or focused.
 */
export const useOfferingFloorFocus = (count: number) => {
  const [scrollIdx, setScrollIdx] = useState(0);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  useEffect(() => {
    const grid = document.querySelector<HTMLElement>("[data-offering-grid]");
    const section = grid?.closest<HTMLElement>("[data-offering]");
    if (!grid || !section || count < 1) return;
    let raf: number | null = null;
    const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

    const compute = () => {
      raf = null;
      const cards = Array.from(grid.children) as HTMLElement[];
      if (!cards.length) return;
      const vh = window.innerHeight;
      const rects = cards.map((c) => c.getBoundingClientRect());
      const sideBySide = cards.length > 1 && Math.abs(rects[0].top - rects[cards.length - 1].top) < 60 && Math.abs(rects[0].left - rects[cards.length - 1].left) > 20;
      let idx = 0;
      if (sideBySide || cards.length === 1) {
        const gridTop = grid.getBoundingClientRect().top + window.scrollY;
        const gridBottom = Math.max(...rects.map((r) => r.bottom)) + window.scrollY;
        // First floor as the cards rise into the lower part of the screen,
        // last floor as they settle toward the upper part.
        const start = gridTop - vh * 0.78;
        const end = gridBottom - vh * 0.42;
        const t = clamp((window.scrollY - start) / Math.max(1, end - start), 0, 1);
        idx = Math.round(t * (cards.length - 1));
      } else {
        const mid = vh * 0.5;
        let best = Infinity;
        rects.forEach((r, k) => {
          const d = r.top <= mid && r.bottom >= mid ? 0 : Math.min(Math.abs(r.top - mid), Math.abs(r.bottom - mid));
          if (d < best) { best = d; idx = k; }
        });
      }
      setScrollIdx((prev) => (prev === idx ? prev : idx));
    };
    const onScroll = () => { if (raf === null) raf = requestAnimationFrame(compute); };
    compute();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (raf !== null) cancelAnimationFrame(raf);
    };
  }, [count]);

  const active = hoverIdx ?? scrollIdx;
  const bind = (i: number) => ({
    onMouseEnter: () => setHoverIdx(i),
    onMouseLeave: () => setHoverIdx(null),
    onFocusCapture: () => setHoverIdx(i),
    onBlurCapture: () => setHoverIdx(null),
  });
  return { active, bind };
};
