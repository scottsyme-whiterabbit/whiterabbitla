import type { ReactNode } from "react";
import type { SetupPieces } from "@/lib/proposalSetup";

interface SetupImage {
  src: string;
  width: number;
  height: number;
}

interface ProposalSetupSectionProps {
  table: SetupImage;
  stage: SetupImage;
  lights: SetupImage;
  /** Which pieces to show. Defaults to all three. */
  pieces?: SetupPieces;
}

interface SetupItemProps {
  image: SetupImage;
  alt: string;
  label: string;
  caption: string;
  imageAreaClassName: string;
}

type PieceKey = keyof SetupPieces;

const floorShadow = { filter: "drop-shadow(0 14px 18px rgba(0,0,0,0.35))" };

function SetupItem({ image, alt, label, caption, imageAreaClassName }: SetupItemProps) {
  return (
    <div className="text-center">
      <div className={`flex items-end justify-center ${imageAreaClassName}`}>
        <img
          src={image.src}
          alt={alt}
          width={image.width}
          height={image.height}
          loading="lazy"
          decoding="async"
          className="max-h-full max-w-full w-auto h-auto object-contain"
          style={floorShadow}
        />
      </div>
      <p className="text-[11px] tracking-[0.35em] uppercase text-gold mt-4">{label}</p>
      <p className="font-serif text-cream text-lg md:text-xl leading-snug mt-2 mx-auto max-w-xs md:max-w-sm">{caption}</p>
    </div>
  );
}

export default function ProposalSetupSection({ table, stage, lights, pieces }: ProposalSetupSectionProps) {
  const show = pieces ?? { table: true, stage: true, lights: true };
  // Desktop order is table, stage, lights.
  const shown = (["table", "stage", "lights"] as PieceKey[]).filter((k) => show[k]);
  const count = shown.length;
  if (count === 0) return null;

  const items: Record<PieceKey, Omit<SetupItemProps, "imageAreaClassName">> = {
    table: {
      image: table,
      alt: "Cocktail table dressed in velvet with gold fringe",
      label: "THE TABLE",
      caption: "The cocktail table, dressed in velvet and gold fringe.",
    },
    stage: {
      image: stage,
      alt: "Emerald velvet curtains on a black frame",
      label: "THE STAGE",
      caption: "Emerald velvet curtains on a black frame.",
    },
    lights: {
      image: lights,
      alt: "Two stage lights on stands and six uplights",
      label: "THE LIGHT",
      caption: "Two stage lights and six uplights.",
    },
  };

  // Mobile: the curtains span the full width on top when shown; the others
  // share the row below, or sit centred when only one of them is shown.
  const below = shown.filter((k) => k !== "stage");
  const area = (k: PieceKey, full: boolean) =>
    k === "stage" && full ? "h-[168px] md:h-64 lg:h-72" : "h-44 md:h-64 lg:h-72";

  let grid: ReactNode;
  if (count === 3) {
    grid = (
      <div className="grid grid-cols-2 gap-x-4 gap-y-6 md:grid-cols-3 md:gap-x-8 md:items-start">
        <div className="col-span-2 md:col-span-1 md:order-2">
          <SetupItem {...items.stage} imageAreaClassName={area("stage", true)} />
        </div>
        <div className="md:order-1">
          <SetupItem {...items.table} imageAreaClassName={area("table", false)} />
        </div>
        <div className="md:order-3">
          <SetupItem {...items.lights} imageAreaClassName={area("lights", false)} />
        </div>
      </div>
    );
  } else if (count === 2) {
    const stageOnTop = show.stage;
    grid = (
      <div
        className={`grid gap-x-4 gap-y-6 md:gap-x-8 md:items-start mx-auto ${
          stageOnTop ? "grid-cols-1 max-w-md md:max-w-3xl md:grid-cols-2" : "grid-cols-2 max-w-2xl"
        }`}
      >
        {stageOnTop && (
          <div className="md:order-2">
            <SetupItem {...items.stage} imageAreaClassName={area("stage", true)} />
          </div>
        )}
        {below.map((k) => (
          <div key={k} className={k === "table" ? "md:order-1" : "md:order-3"}>
            <SetupItem {...items[k]} imageAreaClassName={area(k, false)} />
          </div>
        ))}
      </div>
    );
  } else {
    const k = shown[0];
    grid = (
      <div className="mx-auto max-w-[17rem] md:max-w-sm">
        <SetupItem {...items[k]} imageAreaClassName={area(k, false)} />
      </div>
    );
  }

  return (
    <section aria-label="Your setup" data-setup-count={count} className="bg-forest-dark text-cream py-10 md:py-16 px-6">
      <div className="max-w-6xl mx-auto">
        <p className="text-[11px] tracking-[0.4em] uppercase text-gold text-center mb-6 md:mb-10">Your Setup</p>
        {grid}
      </div>
    </section>
  );
}
