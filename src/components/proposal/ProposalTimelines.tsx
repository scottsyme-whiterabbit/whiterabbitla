import sketchCandelabra from "@/assets/sketches/sketch-candelabra.webp";
import sketchCards from "@/assets/sketches/sketch-cards.webp";
import sketchTopHat from "@/assets/sketches/sketch-top-hat.webp";
import sketchTelephone from "@/assets/sketches/sketch-telephone.webp";
import wineWreath from "@/assets/proposal-ledger/gallery-wine-wreath.webp";
import urnIvy from "@/assets/proposal-ledger/urn-ivy.png";
import acanthusCornucopia from "@/assets/proposal-ledger/acanthus-cornucopia.png";
import swanScroll from "@/assets/proposal-ledger/swan-scroll.png";

// Two centred vertical timelines for the client proposal: the itinerary on the
// cream paper card, and the three next steps set directly on dark green. Both
// share one layout: a fine gold spine down the exact centre, a small diamond at
// each stop, and entries that alternate left and right of the spine opposite a
// small engraving. They only lay out the wording they are given.

const SPINE = "pointer-events-none absolute left-1/2 top-2 bottom-2 w-px -translate-x-1/2 bg-gradient-to-b from-transparent via-gold/70 to-transparent";

// Ink sketches for the itinerary. Multiplied onto the paper, so no white shows.
const ITINERARY_ART = [
  { src: sketchCandelabra, ink: true },
  { src: sketchCards, ink: true },
  { src: sketchTopHat, ink: true },
  { src: sketchTelephone, ink: true },
  { src: wineWreath, ink: false },
  { src: urnIvy, ink: false },
];

// A soft sepia and forest tint for the black ink sketches on cream paper.
const INK_TINT = "invert(18%) sepia(22%) saturate(900%) hue-rotate(95deg) brightness(92%)";

interface ItineraryTimelineProps {
  items: { time: string; desc: string }[];
}

export const ItineraryTimeline = ({ items }: ItineraryTimelineProps) => (
  <ol className="relative grid grid-cols-[1fr_20px_1fr] items-center gap-x-2 gap-y-10 sm:gap-x-5 md:gap-x-10 md:gap-y-14">
    <span aria-hidden="true" className={SPINE} />
    {items.map((t, i) => {
      const textLeft = i % 2 === 0;
      const art = ITINERARY_ART[i % ITINERARY_ART.length];
      const text = (
        <div className={textLeft ? "text-right" : "text-left"}>
          <div className="font-serif text-xl sm:text-2xl md:text-3xl text-forest-dark mb-1.5">{t.time}</div>
          <div className="text-[13px] sm:text-sm md:text-base text-forest-dark/75 leading-relaxed">{t.desc}</div>
        </div>
      );
      const picture = (
        <div aria-hidden="true" className={"flex " + (textLeft ? "justify-start" : "justify-end")}>
          <img
            src={art.src}
            alt=""
            loading="lazy"
            decoding="async"
            className="h-14 sm:h-16 md:h-24 w-auto max-w-full object-contain mix-blend-multiply opacity-75 pointer-events-none select-none"
            style={art.ink ? { filter: INK_TINT } : undefined}
          />
        </div>
      );
      return (
        <li key={i} className="contents">
          {textLeft ? text : picture}
          <span aria-hidden="true" className="relative z-10 justify-self-center w-2.5 h-2.5 rotate-45 bg-gold ring-[5px] ring-paper" />
          {textLeft ? picture : text}
        </li>
      );
    })}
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
