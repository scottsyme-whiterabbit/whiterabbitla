interface SetupImage {
  src: string;
  width: number;
  height: number;
}

interface ProposalSetupSectionProps {
  table: SetupImage;
  stage: SetupImage;
  lights: SetupImage;
}

interface SetupItemProps {
  image: SetupImage;
  alt: string;
  label: string;
  caption: string;
  imageAreaClassName: string;
}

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
      <p className="font-serif text-cream text-lg md:text-xl leading-snug mt-2">{caption}</p>
    </div>
  );
}

export default function ProposalSetupSection({ table, stage, lights }: ProposalSetupSectionProps) {
  return (
    <section aria-label="Your setup" className="bg-forest-dark text-cream py-10 md:py-16 px-6">
      <div className="max-w-6xl mx-auto">
        <p className="text-[11px] tracking-[0.4em] uppercase text-gold text-center mb-6 md:mb-10">Your Setup</p>
        <div className="grid grid-cols-2 gap-x-4 gap-y-6 md:grid-cols-3 md:gap-x-8 md:items-start">
          <div className="col-span-2 md:col-span-1 md:order-2">
            <SetupItem
              image={stage}
              alt="Emerald velvet curtains on a black frame"
              label="THE STAGE"
              caption="Emerald velvet curtains on a black frame."
              imageAreaClassName="h-[168px] md:h-64 lg:h-72"
            />
          </div>
          <div className="md:order-1">
            <SetupItem
              image={table}
              alt="Cocktail table dressed in velvet with gold fringe"
              label="THE TABLE"
              caption="The cocktail table, dressed in velvet and gold fringe."
              imageAreaClassName="h-44 md:h-64 lg:h-72"
            />
          </div>
          <div className="md:order-3">
            <SetupItem
              image={lights}
              alt="Two stage lights on stands and six uplights"
              label="THE LIGHT"
              caption="Two stage lights and six uplights."
              imageAreaClassName="h-44 md:h-64 lg:h-72"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
