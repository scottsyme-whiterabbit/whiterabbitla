import { useEffect, useState } from "react";

// A slim concierge bar that fades in once the guest has scrolled past the
// opening hero, with four quiet stops through the proposal.
const STOPS = [
  { label: "Evening", target: "evening" },
  { label: "Options", target: "options" },
  { label: "Reviews", target: "reviews" },
  { label: "Reserve", target: "reserve" },
] as const;

const ConciergeJumpBar = () => {
  const [visible, setVisible] = useState(false);
  const [active, setActive] = useState<string | null>(null);
  const [present, setPresent] = useState<string[]>([]);

  useEffect(() => {
    const stops = STOPS.filter((s) => document.querySelector(`[data-jump="${s.target}"]`));
    setPresent(stops.map((s) => s.target));
    let frame = 0;
    const update = () => {
      frame = 0;
      const hero = document.querySelector("[data-proposal-hero]");
      const heroBottom = hero ? hero.getBoundingClientRect().bottom : 0;
      setVisible(heroBottom <= 8);
      const line = 72;
      let current: string | null = null;
      for (const s of stops) {
        const el = document.querySelector(`[data-jump="${s.target}"]`);
        if (el && el.getBoundingClientRect().top <= line) current = s.target;
      }
      setActive(current);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  const go = (target: string) => {
    const el = document.querySelector(`[data-jump="${target}"]`);
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const top = el.getBoundingClientRect().top + window.scrollY - 44;
    window.scrollTo({ top: Math.max(0, top), behavior: reduce ? "auto" : "smooth" });
  };

  const stops = STOPS.filter((s) => present.includes(s.target));
  if (stops.length === 0) return null;

  return (
    <nav
      aria-label="Proposal sections"
      data-jump-bar
      aria-hidden={!visible}
      className={`fixed inset-x-0 top-0 z-40 bg-forest-dark/95 backdrop-blur-sm border-b border-gold/45 transition-opacity duration-500 ${visible ? "opacity-100" : "opacity-0 pointer-events-none"}`}
    >
      <ul className="mx-auto flex max-w-xl items-center justify-center gap-1 px-3 h-10 md:h-11">
        {stops.map((s, i) => (
          <li key={s.target} className="flex items-center">
            {i > 0 && <span aria-hidden="true" className="mx-1.5 md:mx-3 text-gold/40 text-[9px]">&#183;</span>}
            <button
              type="button"
              tabIndex={visible ? 0 : -1}
              onClick={() => go(s.target)}
              aria-current={active === s.target ? "true" : undefined}
              className={`relative px-1.5 py-2 font-sans text-[10px] md:text-[11px] tracking-[0.3em] uppercase transition-colors ${active === s.target ? "text-gold" : "text-gold/55 hover:text-gold/85"}`}
            >
              {s.label}
              <span
                aria-hidden="true"
                className={`absolute left-1.5 right-1.5 -bottom-0.5 h-px bg-gold/80 transition-opacity ${active === s.target ? "opacity-100" : "opacity-0"}`}
              />
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
};

export default ConciergeJumpBar;
