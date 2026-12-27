import urnIvy from "@/assets/proposal-ledger/urn-ivy.png";
import acanthusCornucopia from "@/assets/proposal-ledger/acanthus-cornucopia.png";
import swanScroll from "@/assets/proposal-ledger/swan-scroll.png";

// Two centred vertical timelines for the client proposal: the itinerary on the
// cream paper card, and the three next steps set directly on dark green. Both
// share one layout: a fine gold spine down the exact centre, a small diamond at
// each stop, and entries that alternate left and right of the spine opposite a
// small engraving. They only lay out the wording they are given.

const SPINE = "pointer-events-none absolute left-1/2 top-2 bottom-2 w-px -translate-x-1/2 bg-gradient-to-b from-transparent via-gold/70 to-transparent";

interface ItineraryTimelineProps {
  items: { time: string; desc: string }[];
}

// A small engraved line ornament set between each beat of the evening.
const BeatOrnament = () => (
  <span aria-hidden="true" className="flex items-center justify-center gap-2 text-gold/75">
    <span className="w-7 md:w-9 h-px bg-gradient-to-r from-transparent to-gold/60" />
    <svg viewBox="0 0 14 10" width="14" height="10" fill="none" stroke="currentColor" strokeWidth="0.8" strokeLinecap="round">
      <path d="M7 1.2c-1.6 1.4-3.4 1.6-5.6 1.2 1.2 1.6 1.2 3.4 0 5 2.2-.4 4-.2 5.6 1.2 1.6-1.4 3.4-1.6 5.6-1.2-1.2-1.6-1.2-3.4 0-5-2.2.4-4 .2-5.6-1.2Z" />
    </svg>
    <span className="w-1 h-1 rotate-45 border border-gold/80" />
    <svg viewBox="0 0 14 10" width="14" height="10" fill="none" stroke="currentColor" strokeWidth="0.8" strokeLinecap="round" style={{ transform: "scaleX(-1)" }}>
      <path d="M7 1.2c-1.6 1.4-3.4 1.6-5.6 1.2 1.2 1.6 1.2 3.4 0 5 2.2-.4 4-.2 5.6 1.2 1.6-1.4 3.4-1.6 5.6-1.2-1.2-1.6-1.2-3.4 0-5-2.2.4-4 .2-5.6-1.2Z" />
    </svg>
    <span className="w-7 md:w-9 h-px bg-gradient-to-l from-transparent to-gold/60" />
  </span>
);

// The itinerary as a vintage hotel evening card: one beat at a time, straight
// down the centre, with generous space and a tiny line ornament between beats.
export const ItineraryTimeline = ({ items }: ItineraryTimelineProps) => (
  <ol className="relative mx-auto max-w-md text-center">
    {items.map((t, i) => (
      <li key={i} data-itinerary-beat className="flex flex-col items-center">
        {i > 0 && (
          <span aria-hidden="true" className="block w-px h-8 md:h-12 bg-gradient-to-b from-gold/10 via-gold/45 to-gold/10 my-5 md:my-7" />
        )}
        <div className="font-serif font-light text-[1.65rem] sm:text-3xl md:text-[2.15rem] tracking-[0.04em] text-forest-dark leading-none">{t.time}</div>
        <span className="mt-4 md:mt-5"><BeatOrnament /></span>
        <div className="mt-4 md:mt-5 max-w-[17rem] sm:max-w-xs text-[13px] sm:text-sm md:text-base text-forest-dark/75 leading-relaxed">{t.desc}</div>
      </li>
    ))}
  </ol>
);

// Gold Century Library ornaments set opposite each step.
const STEP_ART = [urnIvy, acanthusCornucopia, swanScroll];

interface StepProgressionProps {
  steps: { n: string; t: string; d: string }[];
}

export const StepProgression = ({ steps }: StepProgressionProps) => (
  <ol className="relative grid grid-cols-[1fr_20px_1fr] items-center gap-x-3 gap-y-14 sm:gap-x-6 md:gap-x-12 md:gap-y-20 max-w-3xl mx-auto">
    <span aria-hidden="true" className={SPINE} />
    {steps.map((s, i) => {
      const textLeft = i % 2 === 0;
      const text = (
        <div className={textLeft ? "text-right" : "text-left"}>
          <p className="text-[10px] tracking-[0.35em] uppercase text-gold mb-3">Step {s.n}</p>
          <h3 className="font-serif font-light text-xl sm:text-2xl md:text-3xl text-cream mb-2 leading-snug">{s.t}</h3>
          <p className="font-sans text-[13px] sm:text-sm md:text-base text-cream/75 leading-relaxed">{s.d}</p>
        </div>
      );
      const picture = (
        <div aria-hidden="true" className={"flex " + (textLeft ? "justify-start" : "justify-end")}>
          <img
            src={STEP_ART[i % STEP_ART.length]}
            alt=""
            loading="lazy"
            decoding="async"
            className="w-28 sm:w-40 md:w-56 h-auto opacity-45 pointer-events-none select-none"
          />
        </div>
      );
      return (
        <li key={s.n} className="contents">
          {textLeft ? text : picture}
          <span aria-hidden="true" className="relative z-10 justify-self-center w-2.5 h-2.5 rotate-45 border border-gold bg-forest-dark ring-[5px] ring-forest-dark" />
          {textLeft ? picture : text}
        </li>
      );
    })}
  </ol>
);
