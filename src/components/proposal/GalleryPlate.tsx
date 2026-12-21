import galleryVilla from "@/assets/proposal-ledger/gallery-villa.webp";
import galleryChandelier from "@/assets/proposal-ledger/gallery-chandelier.webp";
import galleryWineWreath from "@/assets/proposal-ledger/gallery-wine-wreath.webp";
import galleryFountain from "@/assets/proposal-ledger/gallery-fountain.webp";

// Curated Century Library copperplate engravings, resized and tinted in antique
// forest green (#223830) to sit softly behind the proposal copy like museum
// plates on warm cotton paper. Decorative only.

const PLATES = {
  /** Classic Beverly Hills / Old Hollywood Italianate estate villa. */
  villa: { src: galleryVilla, w: 620, h: 477 },
  /** Grand hotel ballroom chandelier with scrollwork arms. */
  chandelier: { src: galleryChandelier, w: 640, h: 611 },
  /** Champagne and wine bottles framed in a grapevine wreath vignette. */
  wine: { src: galleryWineWreath, w: 579, h: 640 },
  /** Ornate estate courtyard wall fountain with fruit urn. */
  fountain: { src: galleryFountain, w: 360, h: 740 },
} as const;

export type GalleryPlateVariant = keyof typeof PLATES;

interface GalleryPlateProps {
  variant: GalleryPlateVariant;
  className?: string;
}

const GalleryPlate = ({ variant, className = "" }: GalleryPlateProps) => {
  const art = PLATES[variant];
  return (
    <img
      src={art.src}
      width={art.w}
      height={art.h}
      alt=""
      aria-hidden="true"
      loading="lazy"
      decoding="async"
      className={"pointer-events-none select-none max-w-none " + className}
    />
  );
};

export default GalleryPlate;
