import { pricingTiersForEventType } from "@/data/pricingTierSets";
import { v2DefaultFaqs, V2_SHORT_NOTICE_PAGE_PAYMENT } from "../../supabase/functions/_shared/agreement-terms";
import { isShortNoticeEvent } from "../../supabase/functions/_shared/event-date";
import { useEffect, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { Plus, Instagram, Linkedin } from "lucide-react";
import OrnamentalDivider from "@/components/OrnamentalDivider";
import SignAgreementModal from "@/components/SignAgreementModal";
import ProposalPhotoStrip from "@/components/proposal/ProposalPhotoStrip";
import ProposalSetupSection from "@/components/proposal/ProposalSetupSection";
import PaperCard from "@/components/proposal/PaperCard";
import PalmArt from "@/components/proposal/PalmArt";
import LedgerOrnament from "@/components/proposal/LedgerOrnament";
import GreenBackdropArt from "@/components/proposal/GreenBackdropArt";
import LowerBackdropArt from "@/components/proposal/LowerBackdropArt";
import CenturyFrieze from "@/components/proposal/CenturyFrieze";
import HotelScrollBridge from "@/components/proposal/HotelScrollBridge";
import HotelKeyMotif from "@/components/proposal/HotelKeyMotif";
import waxSealGreen from "@/assets/proposal-ledger/wr-wax-seal-forest-green.png";
import FiligreeFrame from "@/components/proposal/FiligreeFrame";
import { ItineraryTimeline, StepProgression } from "@/components/proposal/ProposalTimelines";
import scottSymeSignature from "@/assets/proposal-ledger/scott-syme-signature.webp";
import SealedProposalIntro, { hasOpenedProposal, markProposalOpened, prefersReducedMotion } from "@/components/proposal/SealedProposalIntro";
import { setupPiecesForTier, findSignedTier, resolveSetup, ALL_SETUP_PIECES } from "@/lib/proposalSetup";
import setupTable from "@/assets/proposal-setup/setup-table.webp";
import setupStage from "@/assets/proposal-setup/setup-stage.webp";
import threeStars from "@/assets/three-stars-gold.png";
import { formatHoldMonthDay, v2TierDisplays, v2TierItemDisplay, V2_INSURANCE_LINE } from "@/lib/proposalV2";
import wrScriptLogo from "@/assets/proposal-ledger/wr-wordmark-cutout.png";
import { DEFAULT_GALLERY_KEYS, V2_DEFAULT_GALLERY_KEYS, photoKeyToSrc, reviewsForEventType, reviewsForProposal, type ProposalReview } from "@/data/proposalAssets";
import { adminViewHeaders } from "@/lib/adminAuth";
import { normalizeTiers } from "@/lib/proposalTiers";
import { formatStartTime12h } from "../../supabase/functions/_shared/package-timing";
import { reservationPaymentDisplay } from "../../supabase/functions/_shared/payment-choice";
import { parsePriceToCents } from "../../supabase/functions/_shared/price-cents";

import disneyLogo from "@/assets/logos/normalized/disney.png";
import rollsroyceLogo from "@/assets/logos/normalized/rollsroyce.png";
import lionsgateLogo from "@/assets/logos/normalized/lionsgate.png";
import createAndCultivateLogo from "@/assets/logos/normalized/createandcultivate.png";
import netflixLogo from "@/assets/logos/normalized/netflix.png";
import magicCastleLogo from "@/assets/logos/normalized/magiccastle.png";
import morganstanleyLogo from "@/assets/logos/normalized/morganstanley.png";
import beverlyHiltonLogo from "@/assets/logos/normalized/beverlyhilton.png";
import rivianLogo from "@/assets/logos/normalized/rivian.png";
import oliviarodrigoLogo from "@/assets/logos/normalized/oliviarodrigo.png";
import sohohouseLogo from "@/assets/logos/normalized/sohohouse.png";
import agtLogo from "@/assets/logos/normalized/agt.png";

import heroMain from "@/assets/hero-magic-cinematic.jpg";
import proposalCardsBw from "@/assets/proposal-cards-bw.jpg";
import proposalCenterCards from "@/assets/proposal-center-cards.jpg";

const galleryPhotos: { src: string; mirror?: boolean }[] = [
  { src: proposalCardsBw },
  { src: proposalCenterCards },
  { src: proposalCardsBw, mirror: true },
];

// Same treatment as the homepage logo wall: normalized (trimmed) logos,
// per-logo render height in px for optical balance, forest-green tint.
const logos = [
  { name: "Disney", src: disneyLogo, h: 20 },
  { name: "Rolls Royce", src: rollsroyceLogo, h: 34 },
  { name: "Lionsgate", src: lionsgateLogo, h: 20 },
  { name: "Create & Cultivate", src: createAndCultivateLogo, h: 36 },
  { name: "Netflix", src: netflixLogo, h: 20 },
  { name: "The Magic Castle", src: magicCastleLogo, h: 46 },
  { name: "Morgan Stanley", src: morganstanleyLogo, h: 20 },
  { name: "The Beverly Hilton", src: beverlyHiltonLogo, h: 26 },
  { name: "Rivian", src: rivianLogo, h: 40 },
  { name: "Olivia Rodrigo", src: oliviarodrigoLogo, h: 26 },
  { name: "Soho House", src: sohohouseLogo, h: 40 },
  { name: "America's Got Talent", src: agtLogo, h: 26 },
];

export interface Tier {
  name: string;
  tagline: string;
  items: string[];
  price: string;
  href: string;
  cta: string;
  recommended?: boolean;
}
export interface TimelineItem { time: string; desc: string; }
export interface FaqItem { q: string; a: string; }

export interface ProposalData {
  first_name: string;
  last_name: string;
  recipient_email?: string | null;
  event_type: string;
  event_date: string;
  venue?: string | null;
  intro_paragraph: string;
  letter_intro?: string;
  hero_image: string;
  timeline: TimelineItem[];
  tiers: Tier[];
  faqs: FaqItem[];
  closing_quote?: string | null;
  closing_attribution?: string | null;
  reviews?: ProposalReview[] | null;
  special_terms?: string | null;
  omit_photography?: boolean | null;
  gallery_photos?: string[]; // optional: brand-photo keys to override default gallery grid
  square_invoice_url?: string | null; // single Square invoice URL, fills every Reserve button if set
  sent_at?: string | null;
  created_at?: string | null;
  // Template v2 only. Absent or false on every older proposal.
  template_v2?: boolean | null;
  castle_invitation?: boolean | null;
  // Your Setup photo switches. null or absent follows the package.
  show_curtain?: boolean | null;
  show_table?: boolean | null;
  hold_until?: string | null;
  hold_display?: "standard" | "competing" | null;
  hold_mode?: "auto" | "standard" | "competing" | "off" | null; // editor only, never in the public payload
}

interface Props {
  data?: ProposalData;
  preview?: boolean;
}

// Signed state returned next to a saved proposal. Not part of ProposalData.
export interface ProposalReservation {
  tier_name: string;
  start_time: string | null;
  deposit_paid: boolean;
  // Template v2 only.
  payment_choice?: "deposit" | "full" | null;
  paid_in_full?: boolean | null;
}

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

export const DEFAULT_PROPOSAL: ProposalData = {
  first_name: "Friend",
  last_name: "",
  event_type: "Wedding",
  event_date: "",
  venue: "",
  letter_intro: "",
  intro_paragraph:
    "When the lights dim and there is a feeling of anticipation in the air, that is when the magic happens. Your guests will be delighted by magic that happens so close to them that they will remember the excitement long after your event is over. My goal is to represent you well to your guests and to be a warm host who keeps them enchanted throughout the evening.",
  hero_image: "wedding",
  timeline: [
    { time: "6:30 PM", desc: "I arrive, set quietly, full environment built before guests arrive." },
    { time: "7:30 PM", desc: "Greeting every guest as they arrive." },
    { time: "8:45 PM", desc: "40-minute parlor experience after dinner." },
    { time: "9:30 PM", desc: "I stay through dessert, walk out last." },
  ],
  tiers: pricingTiersForEventType("Wedding"),
  faqs: [
    { q: "What do you need from the venue?", a: "For close-up walk-around, nothing. I move through the room the way a host does, and only need a small spot for my bag. For the parlor experience, an 8 by 10 foot area is plenty for the emerald lobby curtains and lighting. For events with more than 50 guests, please provide an over-ear microphone, speakers, and the connections for playlists and sound." },
    { q: "What if a guest doesn't want to participate?", a: "No one is ever pulled in who doesn't want to be. The night is built around making your guests feel hosted, not put on the spot." },
    { q: "What's your weather contingency for outdoor events?", a: "We move indoors. I'll work with your planner on the indoor backup so it's ready before it's needed." },
    { q: "How early do you arrive?", a: "For close-up walk-around, 15 to 30 minutes before showtime is plenty. For the parlor experience, I arrive about 40 minutes early to prep the space and set the lighting." },
    { q: "Do you travel?", a: "Yes. Standard pricing covers Los Angeles County. For events outside LA County, travel is included in your quote, so there are no surprise line items." },
    { q: "What happens after I reserve the date?", a: "A 50% deposit holds your date. The remaining 50% is due before the performance. Two weeks before, we hop on a final call to walk through the night together." },
  ],
  closing_quote: "In those moments, nothing feels impossible. And maybe, for the guests who were there, nothing quite does afterward either.",
  closing_attribution: "",
};

// Template v2 only: the FAQs a NEW v2 proposal starts with. The payment answer
// comes from the shared wording the v2 agreement also uses; everything else is
// the standard default above, which stays as it is for the original template.
export const V2_DEFAULT_PROPOSAL_FAQS: FaqItem[] = v2DefaultFaqs(DEFAULT_PROPOSAL.faqs);

export const ProposalView = ({ data: input, reservation: loadedReservation }: { data: ProposalData; reservation?: ProposalReservation | null }) => {
  const data = { ...input, tiers: normalizeTiers(input.tiers) };
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [signTier, setSignTier] = useState<Tier | null>(null);
  const [justSigned, setJustSigned] = useState<ProposalReservation | null>(null);
  const reservation = justSigned ?? loadedReservation ?? null;
  const reservedStart = reservation ? formatStartTime12h(reservation.start_time) : null;
  // The signed package's full details live on the proposal's stored tiers;
  // match by trimmed, case-insensitive name so the reserved card can show them.
  const signedTier = reservation
    ? data.tiers.find((t) => t.name.trim().toLowerCase() === reservation.tier_name.trim().toLowerCase()) ?? null
    : null;
  // Setup pieces: signed proposals show only what the signed package includes.
  // Unsigned proposals have no package selection on the page, so they show all three.
  // The editor's switches (show_table, show_curtain) then replace a piece when set.
  const { pieces: setupPieces, show: showSetup } = resolveSetup({
    tierCount: data.tiers.length,
    signed: !!reservation,
    basePieces: reservation
      ? setupPiecesForTier(signedTier ?? findSignedTier(data.tiers, reservation.tier_name))
      : ALL_SETUP_PIECES,
    overrides: data,
  });
  const fullName = `${data.first_name} ${data.last_name}`.trim();
  const reserveLabel = "Sign & Reserve";

  // The date is held for 7 days from the day the proposal went out.
  const holdUntil = (() => {
    const base = data.sent_at || data.created_at;
    if (!base) return null;
    const d = new Date(base);
    if (isNaN(d.getTime())) return null;
    d.setDate(d.getDate() + 7);
    return d.toLocaleDateString("en-US", { month: "long", day: "numeric" });
  })();


  // Template v2 only. Everything below is skipped unless the proposal opted in.
  const isV2 = data.template_v2 === true;
  const shortNotice = isV2 && isShortNoticeEvent(data.event_date);
  // The saved page gets hold_display from the server. The editor preview has
  // no server answer, so it reads the editor's own setting (Auto shows standard).
  const v2HoldDisplay = !isV2 ? null
    : data.hold_display !== undefined ? data.hold_display
    : data.hold_mode === "off" ? null
    : data.hold_mode === "competing" ? "competing" : "standard";
  const v2HoldDate = isV2 ? formatHoldMonthDay(data.hold_until) : null;
  const v2Tiers = isV2 ? v2TierDisplays(data.tiers) : null;
  // Which payment option was chosen at signing, and where it stands.
  const v2Payment = isV2 && reservation
    ? reservationPaymentDisplay(reservation, signedTier ? parsePriceToCents(signedTier.price) : null)
    : null;
  const V2Corners = () => (
    <>
      <span className="absolute top-0 left-0 w-4 h-px bg-gold/70" />
      <span className="absolute top-0 left-0 w-px h-4 bg-gold/70" />
      <span className="absolute top-0 right-0 w-4 h-px bg-gold/70" />
      <span className="absolute top-0 right-0 w-px h-4 bg-gold/70" />
      <span className="absolute bottom-0 left-0 w-4 h-px bg-gold/70" />
      <span className="absolute bottom-0 left-0 w-px h-4 bg-gold/70" />
      <span className="absolute bottom-0 right-0 w-4 h-px bg-gold/70" />
      <span className="absolute bottom-0 right-0 w-px h-4 bg-gold/70" />
    </>
  );

  // Corner flourishes — currently disabled
  const Flourishes = (_: { tone?: "gold" | "cream"; size?: "sm" | "md" | "lg" }) => null;

  return (
    <div className="bg-cream text-forest-dark font-sans">
      {/* HERO */}
      <section className="relative bg-forest-dark text-cream overflow-hidden">
        <div className="absolute inset-0">
          <img src={heroMain} alt="" fetchPriority="high" decoding="async" className="w-full h-full object-cover opacity-90" />
          <div className="absolute inset-0 bg-gradient-to-b from-forest-dark/70 via-forest-dark/55 to-forest-dark/90" />
          <div className="absolute inset-x-0 bottom-0 h-28 md:h-40 bg-gradient-to-b from-transparent to-forest-dark" />
        </div>
        <Flourishes size="lg" />
        <div className="relative max-w-4xl mx-auto px-6 py-28 md:py-40 text-center flex flex-col items-center opacity-100">
          <img src={threeStars} alt="" className="w-12 md:w-14 mb-8 opacity-90" />
          <p className="text-[11px] md:text-xs tracking-[0.4em] uppercase text-gold mb-8">A Proposal Prepared For</p>
          <h1 className="font-serif font-light text-5xl md:text-7xl leading-tight tracking-tight">{fullName}</h1>
          <div className="flex items-center gap-3 mt-8">
            <span className="w-10 h-px bg-gold/60" />
            <span className="text-gold text-xs">✦</span>
            <span className="w-10 h-px bg-gold/60" />
          </div>
          <p className="font-sans text-sm md:text-base tracking-[0.2em] uppercase text-cream/80 mt-8">
            {data.event_type}{data.event_date ? ` · ${data.event_date}` : ""}
          </p>
          {data.venue && (
            <p className="font-sans text-sm text-cream/60 mt-2">{data.venue}</p>
          )}
          <p className="mt-12 text-[11px] tracking-[0.4em] uppercase text-cream/50">White Rabbit LA</p>
        </div>
      </section>

      {/* I. THE GROUNDS: arriving on the estate, before the hold, the bonus and the note */}
      <HotelScrollBridge
        stage="grounds"
        into={isV2 && ((v2HoldDisplay && v2HoldDate && !reservation) || data.castle_invitation === true) ? "cream" : "green"}
      />

      {/* TEMPLATE V2: hold and bonus, right under the hero */}
      {isV2 && ((v2HoldDisplay && v2HoldDate && !reservation) || data.castle_invitation === true) && (
        <section className="relative bg-cream pt-12 pb-16 md:pt-16 md:pb-24 px-6">
          <div className="max-w-2xl mx-auto space-y-6 text-center">
            {v2HoldDisplay && v2HoldDate && !reservation && (
              <div className="relative border border-forest-dark/10 px-6 py-8 md:px-10">
                <V2Corners />
                <p className="font-sans text-base leading-relaxed text-forest-dark/85">
                  This date is held for you until <span className="text-forest-dark font-medium">{v2HoldDate}</span>. Need a little more time? Call or email me and I'm happy to extend it. Until a date is reserved, it remains open to other clients.
                </p>
                {v2HoldDisplay === "competing" && (
                  <p className="font-sans text-base leading-relaxed text-forest-dark font-medium mt-4">
                    FYI, another party currently holds this date. It's first come, first served from here.
                  </p>
                )}
              </div>
            )}

            {data.castle_invitation === true && (
              <FiligreeFrame className="bg-forest-dark text-cream px-8 py-14 md:px-14 md:py-16">
                <img src={threeStars} alt="" className="w-10 mx-auto mb-5 opacity-90" />
                <p className="text-[11px] tracking-[0.4em] uppercase text-gold mb-3">A Bonus for You</p>
                <h2 className="font-serif font-light text-2xl md:text-3xl leading-snug mb-4">Your invitation to the Magic Castle.</h2>
                <p className="font-sans text-sm md:text-base leading-relaxed text-cream/80 max-w-md mx-auto">
                  This booking includes a guest invitation to the Magic Castle in Hollywood, by ticket or on my personal guest list.
                </p>
              </FiligreeFrame>
            )}
          </div>
        </section>
      )}

      {/* LETTER */}
      <section className="relative bg-forest-dark py-20 md:py-32 px-6 overflow-hidden">
        <GreenBackdropArt room="letter" />
        <Flourishes size="sm" />
        <PaperCard cornerMarks className="relative z-10 max-w-2xl mx-auto px-8 py-14 md:px-16 md:py-24">
          <div className="relative">
          <div className="text-center mb-8 md:mb-10">
            <LedgerOrnament variant="urn" className="w-44 md:w-56 opacity-90 mb-5" />
            <p className="font-sans text-[10px] md:text-[11px] tracking-[0.42em] uppercase text-gold">No. I<span className="mx-2 text-gold/60">&#183;</span>A Note from Scott</p>
            <div className="flex items-center justify-center gap-3 mt-4">
              <span className="w-10 h-px bg-gold/50" />
              <span className="w-1 h-1 rotate-45 border border-gold/70" />
              <span className="w-10 h-px bg-gold/50" />
            </div>
          </div>
          <div className="font-sans text-base md:text-lg leading-relaxed text-forest-dark space-y-5 mt-8">
            <p className="font-serif text-xl md:text-2xl text-forest">{data.first_name},</p>
            {data.letter_intro && <p className="whitespace-pre-wrap">{data.letter_intro}</p>}
            <p className="font-serif text-2xl pl-2 mb-0 text-forest">Scott</p>
          </div>
          </div>
        </PaperCard>
      </section>

      {/* PHOTO BREAK 1 */}
      <section className="relative bg-forest-dark py-12 md:py-16 px-4">
        <div className="text-center mb-8">
          <span className="text-gold text-lg">✦</span>
        </div>

        {/* Gallery grid */}
        <ProposalPhotoStrip photos={galleryPhotos} />
      </section>

      {/* II. THE LOBBY */}
      <HotelScrollBridge stage="lobby" />

      {/* YOUR RESERVATION */}
      <section className="relative bg-forest-dark py-20 md:py-32 px-6 overflow-hidden">
        <GreenBackdropArt room="evening" />
        <PaperCard cornerMarks className="relative z-10 max-w-2xl mx-auto text-center px-8 py-14 md:px-16 md:py-24">
          <div className="relative">
          <LedgerOrnament variant="acanthus" className="w-44 md:w-56 opacity-90 mb-5" />
          <p className="font-sans text-[10px] md:text-[11px] tracking-[0.42em] uppercase text-gold mb-4">No. II<span className="mx-2 text-gold/60">&#183;</span>Your Reservation</p>
          <h2 className="font-serif font-light text-4xl md:text-5xl text-forest-dark mb-6">An Evening, Composed</h2>
          <div className="flex items-center justify-center gap-3 mb-8">
            <span className="w-10 h-px bg-gold/50" />
            <span className="w-1 h-1 rotate-45 border border-gold/70" />
            <span className="w-10 h-px bg-gold/50" />
          </div>
          <p className="font-sans text-base md:text-lg leading-relaxed text-forest-dark/85 whitespace-pre-wrap text-left">{data.intro_paragraph}</p>
          </div>
        </PaperCard>
      </section>

      {/* TIMELINE */}
      {data.timeline.length > 0 && (
        <section className="relative bg-forest-dark pb-20 md:pb-32 px-4 sm:px-6 overflow-hidden">
          <GreenBackdropArt room="itinerary" />
          <PaperCard className="relative z-10 max-w-3xl mx-auto px-6 py-14 sm:px-8 md:px-16 md:py-24">
            <div className="relative">
            <div className="text-center mb-10">
              <LedgerOrnament variant="acanthus" className="w-44 md:w-56 opacity-90 mb-5" />
              <p className="font-sans text-[10px] md:text-[11px] tracking-[0.42em] uppercase text-gold mb-3">No. III<span className="mx-2 text-gold/60">&#183;</span>The Itinerary</p>
              <h2 className="font-serif font-light text-3xl md:text-4xl text-forest-dark">Your Event, Hour by Hour</h2>
              <div className="flex items-center justify-center gap-3 mt-5">
                <span className="w-10 h-px bg-gold/50" />
                <span className="w-1 h-1 rotate-45 border border-gold/70" />
                <span className="w-10 h-px bg-gold/50" />
              </div>
            </div>
            <ItineraryTimeline items={data.timeline} />
            <p className="font-sans text-center text-forest-dark/55 mt-12 md:mt-16 text-xs tracking-[0.2em] uppercase">Times shift to fit your night</p>
            </div>
          </PaperCard>
        </section>
      )}

      {/* PHOTO BREAK 2, gallery (overridable per-proposal) */}
      {(() => {
        const keys = (data.gallery_photos && data.gallery_photos.length > 0)
          ? data.gallery_photos
          : isV2 ? V2_DEFAULT_GALLERY_KEYS : DEFAULT_GALLERY_KEYS;
        const items = keys
          .map((k) => photoKeyToSrc(k))
          .filter((s): s is string => !!s);
        if (items.length === 0) return null;
        return (
          <section className="bg-forest-dark py-6 md:py-10 px-4">
            <div className="max-w-6xl mx-auto grid grid-cols-3 md:grid-cols-5 gap-1">
              {items.map((src, i) => (
                <div key={i} className="aspect-square overflow-hidden group">
                  <img src={src} alt="" loading="lazy" decoding="async" className="w-full h-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-110" />
                </div>
              ))}
            </div>
          </section>
        );
      })()}

      {/* RESERVED: replaces packages and next steps once signed */}
      {reservation && (
        <section className="relative bg-cream py-20 md:py-28 px-6">
          <div className="max-w-2xl mx-auto text-center">
            <p className="text-[11px] tracking-[0.4em] uppercase text-gold mb-4">Your Reservation</p>
            <OrnamentalDivider />
            <h2 className="font-serif font-light text-4xl md:text-5xl text-forest-dark mt-6 mb-10">Your date is reserved</h2>
            <div className="relative border border-forest-dark/10 bg-cream p-6 md:p-8 max-w-md mx-auto text-left">
              <span className="absolute top-0 left-0 w-4 h-px bg-gold/70" />
              <span className="absolute top-0 left-0 w-px h-4 bg-gold/70" />
              <span className="absolute bottom-0 right-0 w-4 h-px bg-gold/70" />
              <span className="absolute bottom-0 right-0 w-px h-4 bg-gold/70" />
              <dl className="space-y-4">
                {data.event_date && (
                  <div>
                    <dt className="text-[10px] tracking-[0.35em] uppercase text-gold mb-1">Date</dt>
                    <dd className="font-serif text-xl md:text-2xl text-forest-dark">{data.event_date}</dd>
                  </div>
                )}
                {reservedStart && (
                  <div>
                    <dt className="text-[10px] tracking-[0.35em] uppercase text-gold mb-1">Start time</dt>
                    <dd className="font-serif text-xl md:text-2xl text-forest-dark">{reservedStart}</dd>
                  </div>
                )}
                {reservation.tier_name && (
                  <div>
                    <dt className="text-[10px] tracking-[0.35em] uppercase text-gold mb-1">Package</dt>
                    <dd className="font-serif text-xl md:text-2xl text-forest-dark">{reservation.tier_name}</dd>
                    {signedTier && (
                      <div className="mt-3">
                        {signedTier.tagline && <p className="font-sans text-sm text-forest-dark/65 mb-3">{signedTier.tagline}</p>}
                        <div className="w-10 h-px bg-gold/60 mb-3" />
                        <ul className="space-y-2.5 text-sm text-forest-dark/85 leading-relaxed">
                          {signedTier.items.map((it, j) => (
                            <li key={j} className="flex gap-2.5"><span className="text-gold mt-1 text-[10px]">✦</span><span>{isV2 ? v2TierItemDisplay(it) : it}</span></li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
                {v2Payment && (
                  <div>
                    <dt className="text-[10px] tracking-[0.35em] uppercase text-gold mb-1">Payment</dt>
                    <dd className="font-serif text-xl md:text-2xl text-forest-dark">{v2Payment.label}</dd>
                  </div>
                )}
              </dl>
            </div>
            {reservedStart && (
              <p className="font-sans text-sm text-forest-dark/70 mt-8">We will confirm the time closer to the date.</p>
            )}
            {!v2Payment && !reservation.deposit_paid && (
              <p className={`font-sans text-sm text-forest-dark/70 ${reservedStart ? "mt-2" : "mt-8"}`}>Your deposit is still due. The payment link is in your confirmation email.</p>
            )}
            {v2Payment && (
              <p className={`font-sans text-sm text-forest-dark/70 ${reservedStart ? "mt-2" : "mt-8"}`}>{v2Payment.note}</p>
            )}
          </div>
        </section>
      )}

      {/* TIERS */}
      {!reservation && data.tiers.length > 0 && <section data-offering className="relative bg-forest-dark text-cream pt-20 pb-52 md:pt-32 md:pb-60 px-6 overflow-hidden">
        <Flourishes tone="cream" size="md" />
        {/* A lush Beverly Hills conservatory canopy: layered Century Library copperplate palms and foliage in burnished gold and warm sage-gold, cropped at the section edges behind and around the menu cards. */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 proposal-backdrop-fade">
          {/* Back layer in warm sage-gold, set deeper in the room */}
          <PalmArt variant="date" tone="sage" className="absolute -left-[30%] md:-left-[6%] lg:-left-[2%] -top-[6%] h-[26rem] md:h-[36rem] w-auto opacity-[0.12] rotate-[18deg]" />
          <PalmArt variant="feathery" tone="sage" mirrored className="absolute -right-[30%] md:-right-[6%] lg:-right-[2%] -top-[7%] h-[27rem] md:h-[38rem] w-auto opacity-[0.12] -rotate-[16deg]" />
          <PalmArt variant="feathery" tone="sage" className="absolute left-[22%] -bottom-[10%] h-[24rem] md:h-[30rem] w-auto opacity-[0.10]" />
          <PalmArt variant="date" tone="sage" mirrored className="absolute right-[20%] -bottom-[12%] h-[24rem] md:h-[30rem] w-auto opacity-[0.10]" />
          {/* Front layer in burnished gold, framing the sides and lower edges */}
          <PalmArt variant="cascading" tone="gold" className="absolute -left-[46%] md:-left-[16%] lg:-left-[10%] -top-[4%] h-[30rem] md:h-[40rem] w-auto opacity-[0.16] rotate-[6deg]" />
          <PalmArt variant="cascading" tone="gold" mirrored className="absolute -right-[46%] md:-right-[16%] lg:-right-[10%] -top-[5%] h-[30rem] md:h-[40rem] w-auto opacity-[0.16] -rotate-[6deg]" />
          <PalmArt variant="tropical" tone="gold" className="absolute -left-[40%] md:-left-[12%] lg:-left-[6%] bottom-[-6%] h-[34rem] md:h-[46rem] w-auto opacity-[0.19]" />
          <PalmArt variant="cascading" tone="gold" mirrored className="absolute -right-[40%] md:-right-[12%] lg:-right-[6%] bottom-[-6%] h-[34rem] md:h-[46rem] w-auto opacity-[0.19]" />
          <PalmArt variant="feathery" tone="gold" mirrored className="absolute -left-[18%] md:-left-[2%] bottom-[-14%] h-[20rem] md:h-[26rem] w-auto opacity-[0.15] rotate-[24deg]" />
          <PalmArt variant="date" tone="gold" className="absolute -right-[18%] md:-right-[2%] bottom-[-14%] h-[20rem] md:h-[26rem] w-auto opacity-[0.15] -rotate-[24deg]" />
          {/* Desktop only: a few more palms peppered softly into the open upper-middle and lower-middle, matching the phone version's balance. Hidden below md so the mobile layout stays exactly as before. */}
          <PalmArt variant="feathery" tone="sage" mirrored className="hidden md:inline-block absolute -left-[4%] lg:left-[1%] -top-[14%] h-[26rem] lg:h-[30rem] w-auto opacity-[0.11] rotate-[10deg]" />
          <PalmArt variant="date" tone="sage" className="hidden md:inline-block absolute -right-[4%] lg:right-[1%] -top-[15%] h-[26rem] lg:h-[30rem] w-auto opacity-[0.11] -rotate-[10deg]" />
          <PalmArt variant="cascading" tone="sage" className="hidden md:inline-block absolute left-[14%] lg:left-[17%] -top-[10%] h-[22rem] lg:h-[25rem] w-auto opacity-[0.09] rotate-[14deg]" />
          <PalmArt variant="cascading" tone="sage" mirrored className="hidden md:inline-block absolute right-[14%] lg:right-[17%] -top-[11%] h-[22rem] lg:h-[25rem] w-auto opacity-[0.09] -rotate-[14deg]" />
          <PalmArt variant="tropical" tone="sage" className="hidden md:inline-block absolute left-[27%] -bottom-[20%] h-[30rem] lg:h-[34rem] w-auto opacity-[0.11]" />
          <PalmArt variant="feathery" tone="gold" mirrored className="hidden md:inline-block absolute left-[44%] -bottom-[24%] h-[26rem] lg:h-[30rem] w-auto opacity-[0.10] rotate-[8deg]" />
          <PalmArt variant="date" tone="gold" className="hidden md:inline-block absolute right-[27%] -bottom-[20%] h-[30rem] lg:h-[34rem] w-auto opacity-[0.11] -rotate-[6deg]" />
          {/* Desktop/tablet only: upper-middle canopy of lush fronds. Large upright palms whose crowns arch across the top; a soft vertical mask fades the layer out into the dark green above the menu cards, so only leafy fronds show and no bare trunk is ever visible. Hidden below md so mobile stays exactly as before. */}
          <div
            className="hidden md:block absolute inset-0"
            style={{
              WebkitMaskImage: "linear-gradient(to bottom, black 0px, black 230px, transparent 336px)",
              maskImage: "linear-gradient(to bottom, black 0px, black 230px, transparent 336px)",
            }}
          >
            <PalmArt variant="cascading" tone="gold" className="absolute left-[15%] lg:left-[17%] -top-[4%] h-[38rem] lg:h-[44rem] w-auto opacity-[0.10] rotate-[6deg]" />
            <PalmArt variant="tropical" tone="gold" mirrored className="absolute left-[35%] lg:left-[37%] -top-[6%] h-[40rem] lg:h-[46rem] w-auto opacity-[0.09] -rotate-[4deg]" />
            <PalmArt variant="cascading" tone="gold" mirrored className="absolute left-[48%] lg:left-[50%] -top-[5%] h-[38rem] lg:h-[44rem] w-auto opacity-[0.09] rotate-[5deg]" />
            <PalmArt variant="tropical" tone="gold" className="absolute left-[60%] lg:left-[62%] -top-[3%] h-[38rem] lg:h-[44rem] w-auto opacity-[0.10] -rotate-[7deg]" />
            {/* One more soft upright frond-heavy palm filling the small open pocket above "Your", between the upper-left cluster and the gold crest. */}
            <PalmArt variant="cascading" tone="gold" mirrored className="absolute left-[27%] lg:left-[29%] -top-[4%] h-[38rem] lg:h-[44rem] w-auto opacity-[0.10] -rotate-[6deg]" />
            {/* Desktop/tablet only: one more soft upright frond-heavy palm bridging the upper-left cluster into the center canopy, mirroring how the right-hand fronds sweep inward. */}
            <PalmArt variant="cascading" tone="gold" mirrored className="absolute left-[12%] lg:left-[13%] -top-[9%] h-[38rem] lg:h-[44rem] w-auto opacity-[0.10] -rotate-[8deg]" />
          </div>
        </div>
        {/* Subtle stationery framing: fine filigree corners around the offering. */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-3 md:inset-6 z-[1] text-gold/60">
          <svg viewBox="0 0 72 72" className="absolute top-0 left-0 w-12 md:w-[4.5rem] h-auto" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round"><path d="M3.5 72V20C3.5 10.9 10.9 3.5 20 3.5H72" opacity="0.8"/><path d="M9.5 36c0-10 5-15.5 11-15.5 4.6 0 7.6 3.3 7.6 7 0 3.3-2.4 5.5-5.1 5.5-2.3 0-3.8-1.5-3.8-3.4" opacity="0.85"/><path d="M36 9.5c-10 0-15.5 5-15.5 11 0 4.6 3.3 7.6 7 7.6 3.3 0 5.5-2.4 5.5-5.1 0-2.3-1.5-3.8-3.4-3.8" opacity="0.85"/></svg>
          <svg viewBox="0 0 72 72" className="absolute top-0 right-0 w-12 md:w-[4.5rem] h-auto" style={{transform:"scaleX(-1)"}} fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round"><path d="M3.5 72V20C3.5 10.9 10.9 3.5 20 3.5H72" opacity="0.8"/><path d="M9.5 36c0-10 5-15.5 11-15.5 4.6 0 7.6 3.3 7.6 7 0 3.3-2.4 5.5-5.1 5.5-2.3 0-3.8-1.5-3.8-3.4" opacity="0.85"/><path d="M36 9.5c-10 0-15.5 5-15.5 11 0 4.6 3.3 7.6 7 7.6 3.3 0 5.5-2.4 5.5-5.1 0-2.3-1.5-3.8-3.4-3.8" opacity="0.85"/></svg>
          <svg viewBox="0 0 72 72" className="absolute bottom-0 left-0 w-12 md:w-[4.5rem] h-auto" style={{transform:"scaleY(-1)"}} fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round"><path d="M3.5 72V20C3.5 10.9 10.9 3.5 20 3.5H72" opacity="0.8"/><path d="M9.5 36c0-10 5-15.5 11-15.5 4.6 0 7.6 3.3 7.6 7 0 3.3-2.4 5.5-5.1 5.5-2.3 0-3.8-1.5-3.8-3.4" opacity="0.85"/><path d="M36 9.5c-10 0-15.5 5-15.5 11 0 4.6 3.3 7.6 7 7.6 3.3 0 5.5-2.4 5.5-5.1 0-2.3-1.5-3.8-3.4-3.8" opacity="0.85"/></svg>
          <svg viewBox="0 0 72 72" className="absolute bottom-0 right-0 w-12 md:w-[4.5rem] h-auto" style={{transform:"scale(-1,-1)"}} fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round"><path d="M3.5 72V20C3.5 10.9 10.9 3.5 20 3.5H72" opacity="0.8"/><path d="M9.5 36c0-10 5-15.5 11-15.5 4.6 0 7.6 3.3 7.6 7 0 3.3-2.4 5.5-5.1 5.5-2.3 0-3.8-1.5-3.8-3.4" opacity="0.85"/><path d="M36 9.5c-10 0-15.5 5-15.5 11 0 4.6 3.3 7.6 7 7.6 3.3 0 5.5-2.4 5.5-5.1 0-2.3-1.5-3.8-3.4-3.8" opacity="0.85"/></svg>
        </div>
        <div className="max-w-6xl mx-auto relative">
          <div className="text-center mb-12">
            <LedgerOrnament variant="swans" className="w-48 md:w-60 opacity-80 mb-6" />
            <p className="font-sans text-[10px] md:text-[11px] tracking-[0.42em] uppercase text-gold mb-4">No. IV<span className="mx-2 text-gold/60">&#183;</span>{data.tiers.length === 1 ? "Your Option" : data.tiers.length === 2 ? "Two Options" : "Three Options"}</p>
            <h2 className="font-serif font-light text-4xl md:text-5xl text-cream mb-3">Your Accommodations</h2>
            <div className="flex items-center justify-center gap-3 mt-4">
              <span className="w-8 h-px bg-gold/50" />
              <span className="w-1 h-1 rotate-45 border border-gold/70" />
              <span className="w-8 h-px bg-gold/50" />
            </div>
          </div>
          <div className={`grid gap-5 md:gap-6 items-stretch justify-center mx-auto ${data.tiers.length === 1 ? "max-w-md" : data.tiers.length === 2 ? "md:grid-cols-2 max-w-3xl" : "md:grid-cols-3"}`}>
            {data.tiers.map((tier, i) => {
              const rec = tier.recommended;
              return (
                <PaperCard key={i} emphasis={!!rec} className={`flex flex-col text-center px-8 pt-9 pb-10 md:px-9 md:pt-10 md:pb-11 transition-all ${rec ? "md:-translate-y-3" : ""}`}>
                  <div className="relative flex flex-col flex-1">
                  <LedgerOrnament variant="urn" className="w-24 md:w-28 opacity-80 mb-4" />
                  <p className="font-sans text-[10px] tracking-[0.4em] uppercase text-gold mb-3">
                    {["I", "II", "III", "IV"][i] ?? String(i + 1)}{rec ? <><span className="mx-2 text-gold/60">&#183;</span>Recommended</> : null}
                  </p>
                  <h3 className="font-serif font-light text-2xl md:text-3xl leading-tight mb-2">{tier.name}</h3>
                  <p className="font-sans text-forest-dark/65 mb-5 text-sm">{tier.tagline}</p>
                  <div className="flex items-center justify-center gap-3 mb-5">
                    <span className="w-8 h-px bg-gold/50" />
                    <span className="w-1 h-1 rotate-45 border border-gold/70" />
                    <span className="w-8 h-px bg-gold/50" />
                  </div>
                  {v2Tiers?.[i]?.lead && <p className="font-sans text-sm text-forest-dark mb-3">{v2Tiers[i].lead}</p>}
                  <ul className="flex-1 mb-6 text-sm text-forest-dark/85 leading-relaxed text-left">
                    {(v2Tiers ? v2Tiers[i].items : tier.items).map((it, j) => (
                      <li key={j} className="flex gap-2.5 py-2.5 border-b border-dotted border-gold/40 last:border-b-0"><span className="text-gold mt-1 text-[9px]">&#10022;</span><span>{it}</span></li>
                    ))}
                  </ul>
                  <div className="w-12 h-px bg-gold/50 mx-auto mb-4" />
                  <div className="font-serif text-4xl md:text-5xl font-light mb-5">{tier.price}</div>
                  <button
                    type="button"
                    onClick={() => setSignTier(tier)}
                    className={`block w-full text-center py-3.5 px-6 text-xs tracking-[0.2em] uppercase font-medium transition-all hover:opacity-85 ${rec ? "relative bg-gold text-forest-dark" : "relative border border-forest-dark/70 text-forest-dark hover:bg-forest-dark hover:text-paper"}`}
                  >
                    {reserveLabel}
                  </button>
                  </div>
                </PaperCard>
              );
            })}
          </div>
        </div>
      </section>

      }
      {showSetup && (
        <ProposalSetupSection
          table={{ src: setupTable, width: 590, height: 1000 }}
          stage={{ src: setupStage, width: 1400, height: 1026 }}
          pieces={setupPieces}
        />
      )}
      {/* III. THE LOUNGE */}
      <HotelScrollBridge stage="lounge" />

      {/* WHAT HAPPENS NEXT */}
      {!reservation && <section className="relative overflow-hidden bg-forest-dark py-20 md:py-32 px-4 sm:px-6">
        <LowerBackdropArt room="next" />
        <div className="relative z-10 max-w-4xl mx-auto text-center">
          <p className="text-[11px] tracking-[0.4em] uppercase text-gold mb-4">What Happens Next</p>
          <OrnamentalDivider />
          <div className="mt-14 md:mt-20">
            <StepProgression steps={[
              { n: "One", t: "Choose your accommodations", d: "One click opens the agreement." },
              { n: "Two", t: "Sign in a minute", d: "Your copy arrives by email." },
              { n: "Three", t: shortNotice ? V2_SHORT_NOTICE_PAGE_PAYMENT.stepTitle : "Deposit holds the date", d: shortNotice ? V2_SHORT_NOTICE_PAGE_PAYMENT.step : isV2 ? "The balance is due the day before the show." : "The balance is due before the performance." },
            ]} />
          </div>
          {holdUntil && !isV2 && (
            <p className="font-sans text-sm text-cream/75 mt-14 md:mt-20 max-w-2xl mx-auto">
              Your date is held through <span className="text-cream font-medium">{holdUntil}</span>. If you need longer, just say so, in writing or on a call, and I will extend the hold.
            </p>
          )}
        </div>
      </section>}

      {/* FOR PLANNERS */}
      <section className="relative overflow-hidden bg-forest-dark text-cream py-20 md:py-32 px-6">
        <LowerBackdropArt room="handled" />
        <div className="relative z-10 max-w-3xl mx-auto text-center">
          <p className="text-[11px] tracking-[0.4em] uppercase text-gold mb-4">For Planners and Producers</p>
          <h2 className="font-serif font-light text-3xl md:text-4xl mb-6">Consider It Handled</h2>
          <div className="flex items-center justify-center gap-3 mb-8">
            <span className="w-10 h-px bg-gold/60" />
            <span className="text-gold text-xs">✦</span>
            <span className="w-10 h-px bg-gold/60" />
          </div>
          <p className="font-sans text-base text-cream/80 leading-relaxed max-w-2xl mx-auto mb-10">
            I book easily and I make the person who booked me look good. Everything below is handled before I walk in.
          </p>
          <FiligreeFrame className="max-w-2xl mx-auto px-9 py-14 md:px-16 md:py-16">
          <div className="grid sm:grid-cols-2 gap-x-8 gap-y-5 text-left">
            {[
              "Fully self-contained, I bring my own lighting, drapes and sound",
              isV2 ? V2_INSURANCE_LINE : "W-9, COI and vendor forms returned same day",
              "One pre-event call so your run of show is exact",
              ...(isV2 ? ["I wrap the moment your planner says, to the minute."] : []),
            ].map((line) => (
              <div key={line} className="flex gap-3 font-sans text-sm text-cream/85 leading-relaxed">
                <span className="text-gold mt-1 text-[10px]">✦</span>
                <span>{line}</span>
              </div>
            ))}
          </div>
          </FiligreeFrame>
        </div>
      </section>


      {/* PROOF */}
      <section className="relative bg-forest-dark py-24 md:py-32 px-4 sm:px-6 overflow-hidden">
        <LowerBackdropArt room="company" />
        <PaperCard cornerMarks className="relative z-10 max-w-5xl mx-auto text-center px-8 py-14 sm:px-10 md:px-16 md:py-24">
        <div className="relative">
          <LedgerOrnament variant="urn" className="w-32 md:w-40 opacity-90 mb-5" />
          <p className="text-[11px] tracking-[0.4em] uppercase text-[#856124] mb-4">In Good Company</p>
          <OrnamentalDivider />
          <p className="font-sans text-sm md:text-base text-forest-dark/65 mt-6 mb-10">A few of the rooms we've worked.</p>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-x-5 gap-y-8 sm:gap-x-8 sm:gap-y-10 md:gap-x-12 md:gap-y-12 items-center justify-items-center">
            {logos.map((logo) => (
              <div key={logo.name} className="flex items-center justify-center h-12 md:h-14 w-full">
                <img
                  src={logo.src}
                  alt={`${logo.name} logo, White Rabbit client`}
                  loading="lazy"
                  decoding="async"
                  style={{
                    height: `${logo.h}px`,
                    width: "auto",
                    maxWidth: "100%",
                    filter: "brightness(0) saturate(100%) invert(24%) sepia(9%) saturate(1200%) hue-rotate(70deg) brightness(95%) contrast(85%)",
                  }}
                  className="object-contain opacity-55 hover:opacity-80 transition-opacity"
                />
              </div>
            ))}
          </div>
        </div>
        </PaperCard>
      </section>

      {/* REVIEWS */}
      <section className="relative bg-forest-dark py-24 md:py-32 px-4 sm:px-6 overflow-hidden">
        <LowerBackdropArt room="guestbook" />
        <div className="relative z-10 max-w-5xl mx-auto">
          <div className="text-center mb-12">
            <p className="text-[11px] tracking-[0.4em] uppercase text-gold mb-4">The Guest Book</p>
            <OrnamentalDivider />
            <h2 className="font-serif font-light text-3xl md:text-4xl text-cream mt-6">A Few Words From the Room</h2>
          </div>
          <div className="grid md:grid-cols-3 gap-5 md:gap-6">
            {reviewsForProposal(data.reviews, data.event_type).map((r, i) => (
              <PaperCard key={i} cornerMarks className="px-7 pt-8 pb-7 md:px-8 md:pt-9 md:pb-8 flex flex-col">
                <div className="relative flex flex-col flex-1">
                <div className="text-gold text-sm tracking-[0.3em] mb-3">★ ★ ★ ★ ★</div>
                <blockquote className="font-serif text-lg md:text-xl leading-relaxed text-forest-dark/90 flex-1">
                  "{r.text}"
                </blockquote>
                <figcaption className="mt-5 pt-4 border-t border-gold/30">
                  <div className="font-sans text-sm font-medium text-forest-dark">{r.name}</div>
                  <div className="font-sans text-xs text-forest-dark/60 tracking-wide">{r.role}</div>
                </figcaption>
                </div>
              </PaperCard>
            ))}
          </div>
          <div className="text-center mt-10">
            <a
              href="https://whiterabbitla.com/reviews"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block py-3.5 px-8 text-xs tracking-[0.2em] uppercase font-medium border border-gold/70 text-cream hover:bg-gold hover:text-forest-dark transition-colors"
            >
              Read All Reviews
            </a>
          </div>
        </div>
      </section>

      {/* ENGRAVED FRIEZE: a wide Century Library Renaissance frieze on the dark green ground */}
      <section aria-hidden="true" className="relative h-56 md:h-80 overflow-hidden bg-forest-dark">
        <CenturyFrieze />
      </section>

      {/* FAQ */}
      {data.faqs.length > 0 && (
        <section className="relative bg-forest-dark py-24 md:py-32 px-4 sm:px-6 overflow-hidden">
          <LowerBackdropArt room="housekeeping" />
          <PaperCard cornerMarks className="relative z-10 max-w-3xl mx-auto px-8 py-14 sm:px-10 md:px-16 md:py-24">
          <div className="relative">
            <div className="text-center mb-10">
              <LedgerOrnament variant="acanthus" className="w-32 md:w-40 opacity-90 mb-5" />
              <p className="text-[11px] tracking-[0.4em] uppercase text-gold mb-3">From the Concierge</p>
              <h2 className="font-serif font-light text-3xl md:text-4xl text-forest-dark">House Notes</h2>
            </div>
            <div className="divide-y divide-gold/40 border-t border-b border-gold/50">
              {data.faqs.map((f, i) => {
                const open = openFaq === i;
                return (
                  <div key={i}>
                    <button onClick={() => setOpenFaq(open ? null : i)} className="w-full flex justify-between items-center text-left py-5 gap-6 group">
                      <span className="font-serif text-lg md:text-xl text-forest-dark group-hover:text-forest transition-colors">{f.q}</span>
                      <Plus className={`w-5 h-5 text-gold flex-shrink-0 transition-transform duration-300 ${open ? "rotate-45" : ""}`} />
                    </button>
                    {open && <div className="text-base text-forest-dark/75 leading-relaxed pb-5 pr-10">{f.a}</div>}
                  </div>
                );
              })}
            </div>
          </div>
          </PaperCard>
        </section>
      )}

      {/* PAST WORK VIDEOS */}
      <section className="relative bg-forest-dark py-24 md:py-32 px-4 sm:px-6 overflow-hidden">
        <LowerBackdropArt room="evenings" />
        <PaperCard cornerMarks className="relative z-10 max-w-3xl mx-auto text-center text-forest-dark px-8 py-14 sm:px-10 md:px-16 md:py-24">
        <div className="relative">
          <LedgerOrnament variant="swans" className="w-32 md:w-40 opacity-90 mb-5" />
          <p className="text-[11px] tracking-[0.4em] uppercase text-gold mb-4">Curious What It Looks Like?</p>
          <h2 className="font-serif font-light text-3xl md:text-4xl mb-4">Past Evenings</h2>
          <div className="flex items-center justify-center gap-3 mb-6">
            <span className="w-10 h-px bg-gold/60" />
            <span className="text-gold text-xs">✦</span>
            <span className="w-10 h-px bg-gold/60" />
          </div>
          <p className="font-sans text-base text-forest-dark/75 max-w-2xl mx-auto mb-8">
            A few short reels from recent events: guest reactions, close-up moments, and the feel of the room.
          </p>
          <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-3 max-w-2xl mx-auto">
            {[
              "https://www.instagram.com/reel/DTisEB5kvV8/?igsh=NTc4MTIwNjQ2YQ==",
              "https://www.instagram.com/reel/DMKHU37utRA/?igsh=NTc4MTIwNjQ2YQ==",
              "https://www.instagram.com/reel/DUzHc5qAS_z/?igsh=NTc4MTIwNjQ2YQ==",
              "https://www.instagram.com/reel/DQsN5KMkvwR/?igsh=NTc4MTIwNjQ2YQ==",
              "https://www.instagram.com/reel/DVG5VkqEi07/?igsh=NTc4MTIwNjQ2YQ==",
              "https://www.instagram.com/reel/DWcLgeMkqzp/?igsh=NTc4MTIwNjQ2YQ==",
            ].map((url, i) => (
              <a
                key={url}
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="group relative inline-flex items-center justify-center gap-2 py-3.5 px-4 text-xs tracking-[0.22em] uppercase border border-gold/60 text-forest-dark bg-gold/[0.04] hover:bg-forest-dark hover:border-forest-dark hover:text-cream transition-colors"
              >
                <span aria-hidden="true" className="pointer-events-none absolute inset-[3px] border border-gold/30 transition-colors group-hover:border-cream/30" />
                <Instagram className="relative w-4 h-4 text-gold transition-colors group-hover:text-cream" />
                <span className="relative">Reel {i + 1}</span>
              </a>
            ))}
          </div>
        </div>
        </PaperCard>
      </section>

      {/* RESERVE */}
      <section data-reserve className="relative bg-forest-dark text-cream py-24 md:py-32 px-6 text-center overflow-hidden">
        <LowerBackdropArt room="reserve" />
        <Flourishes tone="cream" size="md" />
        <div className="max-w-3xl mx-auto relative z-10">
          <HotelKeyMotif className="mx-auto mb-6 w-24 md:w-28 h-auto opacity-80" />
          <p className="text-[11px] tracking-[0.4em] uppercase text-gold mb-4">Reserving the Date</p>
          <h2 className="font-serif font-light text-4xl md:text-5xl mb-3">Confirming Your Reservation</h2>
          <div className="flex items-center justify-center gap-3 mt-4 mb-8">
            <span className="w-10 h-px bg-gold/60" />
            <span className="text-gold text-xs">✦</span>
            <span className="w-10 h-px bg-gold/60" />
          </div>
          <FiligreeFrame className="max-w-2xl mx-auto px-9 py-14 md:px-16 md:py-16">
          <div className="font-sans text-base leading-relaxed text-cream/80 space-y-4">
            {v2Payment && reservation?.payment_choice === "full"
              ? <p>You chose to pay in full, so a single payment locks the booking and nothing further is due.</p>
              : !reservation && shortNotice
              ? <p>{V2_SHORT_NOTICE_PAGE_PAYMENT.confirmation}</p>
              : <p>A 50% deposit holds your date and locks the booking. The remaining 50% is due {isV2 ? "the day before the show" : "before the performance"}.</p>}
            {!reservation && !isV2 && <p>{holdUntil
              ? `This proposal, and your date, is held through ${holdUntil}, seven days from the day I sent it.`
              : "This proposal, and your date, is held for seven days from the day I sent it."} If you need more time, tell me in writing or on a call and I will happily extend the hold.</p>}

          </div>
          </FiligreeFrame>
          {!reservation && <div className="grid md:grid-cols-3 gap-3 mt-10 max-w-4xl mx-auto">
            {data.tiers.map((tier, i) => {
              const rec = tier.recommended;
              return (
                <button
                  key={i}
                  type="button"
                  onClick={() => setSignTier(tier)}
                  className={`block py-4 px-5 text-xs tracking-[0.15em] uppercase font-medium transition-opacity hover:opacity-85 ${rec ? "bg-gold text-forest-dark" : "border border-cream/40 text-cream hover:border-gold hover:text-gold"}`}
                >
                  {tier.cta} · {tier.price}
                </button>
              );
            })}
          </div>}
          <div className="mt-12 text-center text-cream/70">
            <span className="block text-sm">Prefer to talk it through?</span>
            <span className="text-sm">
              <a href="tel:+14243941850" className="text-cream hover:text-gold transition-colors text-sm font-medium whitespace-nowrap">(424) 394-1850</a>
              {" "}or{" "}
              <a href="mailto:scott.syme@whiterabbitla.com" className="text-cream hover:text-gold transition-colors text-sm font-medium whitespace-nowrap">scott.syme@whiterabbitla.com</a>
            </span>
          </div>
        </div>
      </section>

      {/* IV. THE PRIVATE ROOM */}
      <HotelScrollBridge stage="parlor" />

      {/* CLOSING: a welcome card */}
      <section data-welcome-card className="relative bg-forest-dark text-center py-28 md:py-40 px-4 sm:px-6 overflow-hidden">
        <LowerBackdropArt room="closing" />
        <div className="relative z-10 max-w-xl mx-auto">
        <img
          src={waxSealGreen}
          alt=""
          aria-hidden="true"
          loading="lazy"
          decoding="async"
          className="pointer-events-none select-none absolute z-20 left-1/2 top-0 -translate-x-1/2 -translate-y-1/2 w-16 md:w-20 h-auto drop-shadow-[0_6px_10px_rgba(0,0,0,0.35)]"
        />
        <PaperCard cornerMarks className="relative px-8 pt-20 pb-14 sm:px-10 md:px-16 md:pt-24 md:pb-20 shadow-[0_30px_60px_-30px_rgba(0,0,0,0.55)]">
        <div className="relative">
        <Flourishes size="sm" />
        <p className="text-[10px] md:text-[11px] tracking-[0.42em] uppercase text-gold mb-7 md:mb-9">With Compliments</p>
        <p className="font-serif text-2xl md:text-3xl text-forest-dark max-w-2xl mx-auto leading-relaxed">
          {data.closing_quote || "Thank you for trusting me with your evening."}
        </p>
        {/* Scott's own signature, in the same forest-green ink as the card's type. */}
        <p
          className="mt-10 md:mt-12 text-xl md:text-2xl text-forest-dark/80 -rotate-2"
          style={{ fontFamily: "'Homemade Apple', cursive" }}
        >
          Warmly,
        </p>
        <img
          src={scottSymeSignature}
          alt="Scott Syme"
          width={900}
          height={212}
          loading="lazy"
          decoding="async"
          className="block w-52 md:w-64 h-auto mx-auto mt-3 opacity-90"
        />
        <div className="flex items-center justify-center gap-3 mt-8 mb-5">
          <span className="w-10 h-px bg-gold/60" />
          <span className="text-gold">✦</span>
          <span className="w-10 h-px bg-gold/60" />
        </div>
        <p className="font-serif text-2xl text-forest-dark">Scott Syme</p>
        <p className="font-sans text-xs text-forest-dark/60 mt-1 tracking-[0.25em] uppercase">Magician</p>
        <div className="mt-4 space-y-1 text-sm text-forest-dark">
          <p><a href="tel:+14243941850" className="hover:text-forest transition-colors">(424) 394-1850</a></p>
          <p><a href="mailto:scott.syme@whiterabbitla.com" className="hover:text-forest transition-colors">scott.syme@whiterabbitla.com</a></p>
          <p><a href="https://whiterabbitla.com" className="hover:text-forest transition-colors">whiterabbitla.com</a></p>
        </div>
        <div className="mt-4 flex items-center justify-center gap-4">
          <a href="https://www.instagram.com/scottsyme_?igsh=NTc4MTIwNjQ2YQ%3D%3D&utm_source=qr" target="_blank" rel="noopener noreferrer" aria-label="Instagram" className="text-forest-dark/50 hover:text-gold transition-colors">
            <Instagram className="w-5 h-5" />
          </a>
          <a href="https://www.linkedin.com/in/scottsymejr/" target="_blank" rel="noopener noreferrer" aria-label="LinkedIn" className="text-forest-dark/50 hover:text-gold transition-colors">
            <Linkedin className="w-5 h-5" />
          </a>
        </div>

        {/* WR wordmark */}
        <div className="mt-8 flex justify-center">
          <img
            src={wrScriptLogo}
            alt="White Rabbit Los Angeles"
            width={826}
            height={486}
            loading="lazy"
            decoding="async"
            className="w-48 md:w-60 h-auto"
          />
        </div>
        </div>
        </PaperCard>
        </div>
      </section>
      <SignAgreementModal
        open={!!signTier}
        onClose={() => setSignTier(null)}
        tier={signTier}
        proposal={data as ProposalData & { id?: string; slug?: string }}
        onSigned={({ tierName, startTime, paymentChoice }) =>
          setJustSigned({
            tier_name: tierName, start_time: startTime, deposit_paid: false,
            ...(paymentChoice ? { payment_choice: paymentChoice, paid_in_full: false } : {}),
          })
        }
      />
    </div>
  );
};

const ProposalTemplate = ({ data: dataProp, preview }: Props) => {
  const { slug } = useParams<{ slug: string }>();
  const [searchParams] = useSearchParams();
  const [data, setData] = useState<ProposalData | null>(dataProp || (preview ? DEFAULT_PROPOSAL : null));
  const [reservation, setReservation] = useState<ProposalReservation | null>(null);
  const [loading, setLoading] = useState(!dataProp && !preview);
  const [error, setError] = useState<string | null>(null);
  const [sealed, setSealed] = useState(
    () => !dataProp && !prefersReducedMotion() && !(slug && hasOpenedProposal(slug)),
  );

  useEffect(() => {
    if (dataProp || preview) {
      if (dataProp) setData(dataProp);
      return;
    }
    if (!slug) {
      // fallback to default for /proposals/template route
      setData(DEFAULT_PROPOSAL);
      setLoading(false);
      return;
    }
    (async () => {
      try {
        // If Scott is signed in (or holds the admin password in memory) the
        // server recognises him and skips the view row and the alert email.
        const admin = await adminViewHeaders();
        const res = await fetch(`${SUPABASE_URL}/functions/v1/proposals-api?action=get&slug=${encodeURIComponent(slug)}`, {
          headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}`, ...admin },
        });
        const j = await res.json();
        if (!res.ok) throw new Error(j.error || "Failed to load");
        // Signed-in v2 views get the hold line beside the full row, not inside it.
        setData(j.proposal?.template_v2 === true && j.hold_display !== undefined
          ? { ...j.proposal, hold_display: j.hold_display }
          : j.proposal);
        setReservation(j.reservation ?? null);
      } catch (e) {
        setError((e as Error).message);
      } finally {
        setLoading(false);
      }
    })();
  }, [slug, dataProp, preview]);

  useEffect(() => {
    if (data) {
      document.title = `Proposal, ${data.first_name} ${data.last_name}, White Rabbit LA`;
    }
  }, [data]);

  // Sealed envelope opening. Client page: once per browser session per proposal.
  // Sample template page: every load, with a replay button at the very bottom.
  // The proposal editor's inline preview (dataProp) never shows it.
  const isTemplatePage = !dataProp && !slug;
  const finishOpening = () => {
    if (slug) markProposalOpened(slug);
    setSealed(false);
  };
  const withOpening = (view: JSX.Element) => (
    <>
      {view}
      {isTemplatePage && (
        <div className="bg-cream pb-10 text-center">
          <button
            type="button"
            onClick={() => { window.scrollTo(0, 0); setSealed(true); }}
            className="font-sans text-[10px] tracking-[0.3em] uppercase text-forest-dark/40 hover:text-forest-dark transition-colors"
          >
            Replay envelope
          </button>
        </div>
      )}
      {sealed && data && (
        <SealedProposalIntro name={`${data.first_name} ${data.last_name}`.trim()} onDone={finishOpening} />
      )}
    </>
  );

  if (loading) return <div className="min-h-screen bg-cream flex items-center justify-center text-forest-dark/60">Loading proposal…</div>;
  if (error || !data) return <div className="min-h-screen bg-cream flex items-center justify-center text-forest-dark">Proposal not found.</div>;

  // Template route only (no slug): ?reserved=1 previews the reserved state
  // with sample values, and &paid=1 hides the deposit line.
  if (!dataProp && !slug && searchParams.get("reserved") === "1") {
    const sample = { ...data, event_date: "June 12, 2027" };
    const sampleReservation: ProposalReservation = {
      tier_name: normalizeTiers(data.tiers)[0]?.name || "",
      start_time: "19:00",
      deposit_paid: searchParams.get("paid") === "1",
    };
    return withOpening(<ProposalView data={sample} reservation={sampleReservation} />);
  }

  return withOpening(<ProposalView data={data} reservation={reservation} />);
};

export default ProposalTemplate;
