import { ReactNode, useCallback, useEffect, useRef, useState } from "react";

interface EveningCardsRailProps {
  /** Accessible name for the list. */
  label: string;
  /** One title per card, in order; used for the dot labels. */
  titles: string[];
  /** Classes for the list itself (desktop grid plus the mobile swipe row). */
  className?: string;
  /** The cards, as <li> elements. */
  children: ReactNode;
}

/**
 * A plain list on desktop. Below md it is a native scroll-snap swipe row with
 * dot buttons. No touch handlers: scrolling is left entirely to the browser.
 */
const EveningCardsRail = ({ label, titles, className = "", children }: EveningCardsRailProps) => {
  const listRef = useRef<HTMLUListElement>(null);
  const [active, setActive] = useState(0);

  const cards = () => Array.from(listRef.current?.children ?? []) as HTMLElement[];

  const updateActive = useCallback(() => {
    const list = listRef.current;
    if (!list) return;
    const centre = list.scrollLeft + list.clientWidth / 2;
    let nearest = 0;
    let best = Infinity;
    cards().forEach((card, index) => {
      const distance = Math.abs(card.offsetLeft - list.offsetLeft + card.offsetWidth / 2 - centre);
      if (distance < best) {
        best = distance;
        nearest = index;
      }
    });
    setActive(nearest);
  }, []);

  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(updateActive);
    };
    list.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      list.removeEventListener("scroll", onScroll);
    };
  }, [updateActive]);

  const showCard = (index: number) => {
    const list = listRef.current;
    const card = cards()[index];
    if (!list || !card) return;
    const reduceMotion =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const padding = parseFloat(getComputedStyle(list).scrollPaddingLeft) || 0;
    list.scrollTo({
      left: card.offsetLeft - list.offsetLeft - padding,
      behavior: reduceMotion ? "auto" : "smooth",
    });
    setActive(index);
  };

  return (
    <>
      <ul ref={listRef} role="list" aria-label={label} className={className}>
        {children}
      </ul>
      <div className="md:hidden flex justify-center mt-3">
        {titles.map((title, index) => (
          <button
            key={title}
            type="button"
            onClick={() => showCard(index)}
            aria-label={`Show card ${index + 1} of ${titles.length}: ${title}`}
            aria-current={index === active ? "true" : undefined}
            className="flex h-8 w-8 items-center justify-center"
          >
            <span
              aria-hidden="true"
              className={`block h-2 w-2 rounded-full bg-accent transition-opacity ${
                index === active ? "opacity-100" : "opacity-30"
              }`}
            />
          </button>
        ))}
      </div>
    </>
  );
};

export default EveningCardsRail;
