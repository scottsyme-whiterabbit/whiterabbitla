import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { ChevronLeft, ChevronRight, Instagram, Linkedin, Plus, Minus } from "lucide-react";
import "@/components/proposal-journey/hotel-journey.css";
import { EmeraldSideCurtains, ValetCurtain } from "@/components/proposal-journey/ValetCurtain";
import {
  BallroomChandelier,
  BallroomTableVignette,
  BarVignette,
  BackOfHouseKeyRackVignette,
  ConciergeBlotterVignette,
  GalleryGreeneryVignette,
  GameRoomCasinoVignette,
  HousekeepingTurndownVignette,
  LobbyDeskVignette,
  LoungeChairVignette,
  SuitesTrolleyVignette,
  TimelineIcon,
  ValetLaurelTrees,
} from "@/components/proposal-journey/HotelVignettes";
import SignAgreementModal from "@/components/SignAgreementModal";
import SignatureReveal from "@/components/proposal/SignatureReveal";
import {
  DEFAULT_PROPOSAL,
  type ProposalData,
  type ProposalReservation,
  type Tier,
} from "@/pages/ProposalTemplate";
import { hasOpenedProposal, markProposalOpened, prefersReducedMotion } from "@/components/proposal/SealedProposalIntro";
import { DEFAULT_GALLERY_KEYS, V2_DEFAULT_GALLERY_KEYS, photoKeyToSrc, reviewsForProposal } from "@/data/proposalAssets";
import { normalizeTiers } from "@/lib/proposalTiers";
import { findSignedTier, resolveSetup, setupPiecesForTier } from "@/lib/proposalSetup";
import { v2TierItemDisplay } from "@/lib/proposalV2";
import { adminViewHeaders } from "@/lib/adminAuth";
import { formatStartTime12h } from "../../supabase/functions/_shared/package-timing";
import { reservationPaymentDisplay } from "../../supabase/functions/_shared/payment-choice";
import { isShortNoticeEvent } from "../../supabase/functions/_shared/event-date";
import { V2_SHORT_NOTICE_PAGE_PAYMENT } from "../../supabase/functions/_shared/agreement-terms";

import scottSymeSignature from "@/assets/proposal-ledger/scott-syme-signature.webp";
import wrScriptLogo from "@/assets/proposal-ledger/wr-wordmark-cutout.png";
import setupTable from "@/assets/proposal-setup/setup-table.webp";
import setupStage from "@/assets/proposal-setup/setup-stage.webp";

// Exact 12 approved real logos per SPEC Section 7 (Room 06: The Ballroom).
// sohohouse-new.png is the genuine Soho House mark (normalized/sohohouse.png is a Rivian duplicate).
import disneyLogo from "@/assets/logos/normalized/disney.png";
import rollsroyceLogo from "@/assets/logos/normalized/rollsroyce.png";
import taittingerLogo from "@/assets/logos/normalized/taittinger.png";
import createAndCultivateLogo from "@/assets/logos/normalized/createandcultivate.png";
import netflixLogo from "@/assets/logos/normalized/netflix.png";
import microsoftLogo from "@/assets/logos/normalized/microsoft.png";
import magicCastleLogo from "@/assets/logos/normalized/magiccastle.png";
import morganstanleyLogo from "@/assets/logos/normalized/morganstanley.png";
import beverlyHiltonLogo from "@/assets/logos/normalized/beverlyhilton.png";
import hyattLogo from "@/assets/logos/normalized/hyatt.png";
import rivianLogo from "@/assets/logos/normalized/rivian.png";
import sohohouseLogo from "@/assets/logos/sohohouse-new.png";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

const APPROVED_LOGOS = [
  { name: "Disney", src: disneyLogo, h: 28 },
  { name: "Rolls-Royce", src: rollsroyceLogo, h: 46 },
  { name: "Taittinger", src: taittingerLogo, h: 22 },
  { name: "Create & Cultivate", src: createAndCultivateLogo, h: 44 },
  { name: "Netflix", src: netflixLogo, h: 28 },
  { name: "Microsoft", src: microsoftLogo, h: 26 },
  { name: "The Magic Castle", src: magicCastleLogo, h: 52 },
  { name: "Morgan Stanley", src: morganstanleyLogo, h: 24 },
  { name: "The Beverly Hilton", src: beverlyHiltonLogo, h: 34 },
  { name: "Hyatt", src: hyattLogo, h: 32 },
  { name: "Rivian", src: rivianLogo, h: 46 },
  { name: "Soho House", src: sohohouseLogo, h: 44 },
];

const INSTAGRAM_REELS = [
  "https://www.instagram.com/reel/DTisEB5kvV8/?igsh=NTc4MTIwNjQ2YQ==",
  "https://www.instagram.com/reel/DMKHU37utRA/?igsh=NTc4MTIwNjQ2YQ==",
  "https://www.instagram.com/reel/DUzHc5qAS_z/?igsh=NTc4MTIwNjQ2YQ==",
  "https://www.instagram.com/reel/DQsN5KMkvwR/?igsh=NTc4MTIwNjQ2YQ==",
  "https://www.instagram.com/reel/DVG5VkqEi07/?igsh=NTc4MTIwNjQ2YQ==",
  "https://www.instagram.com/reel/DWcLgeMkqzp/?igsh=NTc4MTIwNjQ2YQ==",
];

const HOTEL_TIER_DISPLAY_NAMES = ["The Salon", "The Grand Suite", "The Penthouse"];

const TIMELINE_TITLES = [
  "Arrival and Setting",
  "The Welcome",
  "The Parlor",
  "The Farewell",
  "The Encore",
];

const ELEVATOR_FLOORS = [
  { id: "room-arch", label: "Valet", code: "V" },
  { id: "room-lobby", label: "The Lobby", code: "L" },
  { id: "room-bar", label: "The Bar", code: "B" },
  { id: "room-gallery", label: "The Gallery", code: "G" },
  { id: "room-suites", label: "The Suites", code: "S" },
  { id: "room-concierge", label: "Concierge", code: "C" },
  { id: "room-back-of-house", label: "Planners", code: "P" },
  { id: "room-ballroom", label: "Ballroom", code: "R" },
  { id: "room-lounge", label: "The Lounge", code: "Q" },
  { id: "room-housekeeping", label: "FAQ", code: "H" },
  { id: "room-game-room", label: "Reserve", code: "D" },
];

/** Derives morning / afternoon / evening heading from the first timeline item. */
function timeOfDayLabel(timeline: ProposalData["timeline"]): "Morning" | "Afternoon" | "Evening" {
  const first = timeline?.[0]?.time?.trim() ?? "";
  const m = first.match(/(d{1,2})(?::(d{2}))?s*(AM|PM)/i);
  if (!m) return "Evening";
  let hour = Number(m[1]) % 12;
  if (m[3].toUpperCase() === "PM") hour += 12;
  if (hour < 12) return "Morning";
  if (hour < 17) return "Afternoon";
  return "Evening";
}

/** Room wrapper that tracks IntersectionObserver visibility for entrances and animation pausing. */
const HotelRoom = ({
  id,
  wallClass,
  wide = false,
  onEnterView,
  children,
}: {
  id: string;
  wallClass: string;
  wide?: boolean;
  onEnterView?: (id: string) => void;
  children: (state: { inView: boolean; seen: boolean }) => React.ReactNode;
}) => {
  const ref = useRef<HTMLElement>(null);
  const [inView, setInView] = useState(true);
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setSeen(true);
      setInView(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          setInView(entry.isIntersecting);
          if (entry.isIntersecting) {
            setSeen(true);
            onEnterView?.(id);
          }
        }
      },
      { threshold: 0.14, rootMargin: "40px 0px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [id, onEnterView]);

  return (
    <section
      id={id}
      ref={ref}
      data-inview={inView ? "true" : "false"}
      className={`hj-room ${wallClass}`}
    >
      <div className="hj-room-corridor" aria-hidden="true" />
      <div className={`hj-room-inner ${wide ? "hj-room-inner--wide" : ""}`}>
        {children({ inView, seen })}
      </div>
    </section>
  );
};

export const ProposalHotelJourneyView = ({
  data: input,
  reservation: loadedReservation,
  slug,
  isSampleRoute,
}: {
  data: ProposalData;
  reservation?: ProposalReservation | null;
  slug?: string;
  isSampleRoute?: boolean;
}) => {
  const data = useMemo(() => ({ ...input, tiers: normalizeTiers(input.tiers) }), [input]);
  const [searchParams] = useSearchParams();
  const skipCurtainParam = searchParams.get("open") === "1";

  const [curtainOpen, setCurtainOpen] = useState<boolean>(
    () => skipCurtainParam || prefersReducedMotion() || Boolean(slug && hasOpenedProposal(slug))
  );
  const [forceOpenCurtain, setForceOpenCurtain] = useState(false);
  const [pendingScrollToSuites, setPendingScrollToSuites] = useState(false);

  // Recommended default tier index
  const recommendedIdx = useMemo(() => {
    const idx = data.tiers.findIndex((t) => t.recommended);
    return idx >= 0 ? idx : Math.min(1, Math.max(0, data.tiers.length - 1));
  }, [data.tiers]);

  const [selectedTierIdx, setSelectedTierIdx] = useState<number>(recommendedIdx);
  useEffect(() => {
    setSelectedTierIdx(recommendedIdx);
  }, [recommendedIdx]);

  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [reviewIdx, setReviewIdx] = useState(0);
  const [signTier, setSignTier] = useState<Tier | null>(null);
  const [justSigned, setJustSigned] = useState<ProposalReservation | null>(null);
  const [activeFloorId, setActiveFloorId] = useState("room-arch");
  const [suitesCtaVisible, setSuitesCtaVisible] = useState(false);
  const [tabHidden, setTabHidden] = useState(false);
  const [sendoffProgress, setSendoffProgress] = useState(0);

  const archFocusRef = useRef<HTMLDivElement>(null);
  const suitesCtaRef = useRef<HTMLButtonElement>(null);
  const sendoffRef = useRef<HTMLElement>(null);
  const reviewTouchStartX = useRef<number | null>(null);

  const reservation = justSigned ?? loadedReservation ?? null;
  const reservedStart = reservation ? formatStartTime12h(reservation.start_time) : null;
  const signedTier = reservation ? findSignedTier(data.tiers, reservation.tier_name) : null;

  const activeTier = data.tiers[selectedTierIdx] ?? data.tiers[0] ?? null;
  const reviews = useMemo(() => reviewsForProposal(data.reviews, data.event_type), [data.reviews, data.event_type]);
  const dayPeriod = useMemo(() => timeOfDayLabel(data.timeline), [data.timeline]);

  const galleryKeys = useMemo(() => {
    if (data.gallery_photos && data.gallery_photos.length > 0) return data.gallery_photos;
    return data.template_v2 ? V2_DEFAULT_GALLERY_KEYS : DEFAULT_GALLERY_KEYS;
  }, [data.gallery_photos, data.template_v2]);

  const gallerySrcs = useMemo(
    () => galleryKeys.map((k) => photoKeyToSrc(k)).filter(Boolean) as string[],
    [galleryKeys]
  );

  // Your Setup: reflects selected tier (or signed tier) + admin overrides; NO lighting card!
  const setupResolution = useMemo(() => {
    const tierForSetup = reservation ? signedTier : activeTier;
    const basePieces = tierForSetup
      ? setupPiecesForTier(tierForSetup)
      : { table: true, stage: false, lights: false };
    return resolveSetup({
      tierCount: data.tiers.length,
      signed: Boolean(reservation),
      basePieces,
      overrides: { show_table: data.show_table, show_curtain: data.show_curtain },
    });
  }, [activeTier, data.show_curtain, data.show_table, data.tiers.length, reservation, signedTier]);

  const showStageAndTable = setupResolution.pieces.stage;
  const showTablePiece = setupResolution.pieces.table || !setupResolution.pieces.stage;

  // Pause animations when browser tab is hidden
  useEffect(() => {
    const onVis = () => setTabHidden(document.hidden);
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  // Hide sticky Reserve button while Suites CTA is visible
  useEffect(() => {
    const el = suitesCtaRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => setSuitesCtaVisible(entries[0]?.isIntersecting ?? false),
      { threshold: 0.2 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [reservation]);

  // Subtle curtain draw-in on Send-off as guest reaches the end of the page
  useEffect(() => {
    const el = sendoffRef.current;
    if (!el || prefersReducedMotion() || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) setSendoffProgress(1);
      },
      { threshold: 0.35 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const scrollToSuites = useCallback(() => {
    const target = document.getElementById("room-suites");
    if (target) {
      target.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "start" });
    }
  }, []);

  const handleCurtainOpened = useCallback(() => {
    if (slug) markProposalOpened(slug);
    setCurtainOpen(true);
    if (pendingScrollToSuites) {
      setPendingScrollToSuites(false);
      window.setTimeout(scrollToSuites, 80);
    } else {
      window.setTimeout(() => archFocusRef.current?.focus(), 60);
    }
  }, [pendingScrollToSuites, scrollToSuites, slug]);

  const handleStickyReserve = () => {
    if (!curtainOpen) {
      setPendingScrollToSuites(true);
      setForceOpenCurtain(true);
      return;
    }
    scrollToSuites();
  };

  // Tier display items: for 2nd/3rd tiers, lead with "Everything in The Salon, plus..." without duplication
  const activeTierDisplay = useMemo(() => {
    if (!activeTier) return { lead: null as string | null, items: [] as string[] };
    const firstItemsNorm = new Set((data.tiers[0]?.items ?? []).map((s) => s.trim().toLowerCase()));
    const alreadyHasLead = activeTier.items.some((it) => /^everything in /i.test(it.trim()));
    if (selectedTierIdx === 0 || data.tiers.length <= 1) {
      return {
        lead: null,
        items: activeTier.items.map(v2TierItemDisplay),
      };
    }
    const filtered = activeTier.items.filter(
      (it) => !firstItemsNorm.has(it.trim().toLowerCase()) && !/^everything in /i.test(it.trim())
    );
    return {
      lead: alreadyHasLead ? activeTier.items.find((it) => /^everything in /i.test(it.trim())) ?? "Everything in The Salon, plus..." : "Everything in The Salon, plus...",
      items: (filtered.length > 0 ? filtered : activeTier.items).map(v2TierItemDisplay),
    };
  }, [activeTier, data.tiers, selectedTierIdx]);

  const displayTierTabName = (tier: Tier, idx: number) => {
    if (data.tiers.length === 3 && HOTEL_TIER_DISPLAY_NAMES[idx]) {
      return HOTEL_TIER_DISPLAY_NAMES[idx];
    }
    return tier.name;
  };

  const clientFullName = `${data.first_name ?? ""} ${data.last_name ?? ""}`.trim();
  const isShortNotice = isShortNoticeEvent(data.event_date);
  const v2Payment = reservation
    ? reservationPaymentDisplay({
        payment_choice: reservation.payment_choice,
        deposit_paid: reservation.deposit_paid,
        paid_in_full: reservation.paid_in_full,
        event_date: data.event_date,
      })
    : null;

  const prevReview = () => setReviewIdx((i) => (i - 1 + reviews.length) % reviews.length);
  const nextReview = () => setReviewIdx((i) => (i + 1) % reviews.length);

  return (
    <div className={`hj-root ${tabHidden ? "hj-tab-hidden" : ""}`}>
      {/* Continuous gold corridor thread */}
      <div className="hj-corridor-line" aria-hidden="true" />

      {/* 01. VALET CURTAIN (bell-pull tassel interaction) */}
      {!curtainOpen && (
        <ValetCurtain forceOpen={forceOpenCurtain} onOpened={handleCurtainOpened} />
      )}

      {/* Discreet Sticky Reserve Control (works from closed curtain too!) */}
      {!reservation && (
        <button
          type="button"
          onClick={handleStickyReserve}
          className={`hj-sticky-reserve ${(suitesCtaVisible || !!signTier) ? "hj-sticky-reserve--hidden" : ""}`}
          aria-label="Jump to packages and reserve your date"
        >
          <span>Reserve</span>
        </button>
      )}

      {/* Desktop Fixed Elevator Dial Rail */}
      <nav className="hj-elevator-rail" aria-label="Hotel floors">
        {ELEVATOR_FLOORS.map((floor) => (
          <button
            key={floor.id}
            type="button"
            title={floor.label}
            aria-label={`Jump to ${floor.label}`}
            aria-current={activeFloorId === floor.id ? "true" : undefined}
            className="hj-elevator-dot"
            onClick={() => {
              document.getElementById(floor.id)?.scrollIntoView({
                behavior: prefersReducedMotion() ? "auto" : "smooth",
              });
            }}
          >
            {floor.code}
          </button>
        ))}
      </nav>

      {/* ====================================================================
          02. VALET ARCH — Personalized Hero
          ==================================================================== */}
      <section
        id="room-arch"
        data-inview="true"
        className="relative min-h-[86vh] flex items-center justify-center py-24 sm:py-32 px-5 overflow-hidden"
        style={{
          background:
            "radial-gradient(ellipse 68% 60% at 50% 42%, #e6d5b6 0%, #c8ae82 46%, #13281c 92%)",
        }}
      >
        <EmeraldSideCurtains narrowAmount={0} showGlow />
        <ValetLaurelTrees />

        {/* Warm limestone archway card (no key on the arch per SPEC) */}
        <div
          ref={archFocusRef}
          tabIndex={-1}
          className="relative z-20 w-full max-w-[440px] sm:max-w-[540px] mx-auto px-7 sm:px-12 pt-16 sm:pt-20 pb-14 sm:pb-16 text-center focus:outline-none"
          style={{
            background:
              "radial-gradient(ellipse at 50% 25%, #f9f2e4 0%, #efe2c9 72%, #e4d2b2 100%)",
            borderRadius: "240px 240px 14px 14px / 150px 150px 14px 14px",
            border: "2px solid #c6a15b",
            boxShadow:
              "0 28px 70px rgba(0,0,0,0.52), inset 0 0 0 7px #efe2c9, inset 0 0 0 8px rgba(198,161,91,0.72)",
          }}
        >
          <p className="hj-eyebrow">White Rabbit LA</p>
          <div className="hj-rule">
            <span className="hj-rule-diamond" />
          </div>
          <p className="font-serif italic text-base sm:text-lg text-[#594737] mt-3">
            An {dayPeriod} Prepared For
          </p>
          <h1 className="hj-heading mt-3 break-words">
            {clientFullName || "Our Distinguished Host"}
          </h1>

          {data.event_type && (
            <p className="mt-4 font-sans text-xs sm:text-[13px] tracking-[0.24em] uppercase text-[#594737]">
              {data.event_type}
            </p>
          )}
          {data.venue && (
            <p className="mt-2 font-serif text-lg sm:text-xl text-[#2b1f16] break-words">
              {data.venue}
            </p>
          )}
          {data.event_date && (
            <p className="mt-2 font-sans text-xs tracking-[0.22em] uppercase text-[#78634d]">
              {data.event_date}
            </p>
          )}

          <p className="mt-8 font-serif italic text-lg sm:text-xl text-[#3b2c1e]">
            Suspend Everything
          </p>
        </div>
      </section>

      {/* ====================================================================
          03. THE LOBBY — A Note from Scott
          ==================================================================== */}
      <HotelRoom id="room-lobby" wallClass="hj-wall-damask-green" onEnterView={setActiveFloorId}>
        {({ seen }) => (
          <div className="hj-card hj-card--arched hj-reveal" data-ready="true" data-seen={seen ? "true" : "false"}>
            <p className="hj-eyebrow">The Lobby</p>
            <div className="hj-rule"><span className="hj-rule-diamond" /></div>

            {/* Scott's REAL untouched black-and-white portrait in oval brass frame */}
            <div className="mx-auto mt-5 mb-7 w-[200px] sm:w-[235px] aspect-[3/4] rounded-[50%] overflow-hidden border-2 border-[#c6a15b] shadow-md bg-[#181818]">
              <img
                src="/images/proposal-journey/host-scott-bw.webp"
                alt="Scott Syme, Magician and Founder of White Rabbit LA"
                width={470}
                height={626}
                loading="lazy"
                decoding="async"
                className="w-full h-full object-cover object-top"
              />
            </div>

            <h2 className="hj-heading italic">A Note from Scott</h2>

            <div className="mt-5 max-w-[500px] mx-auto text-center space-y-4">
              {data.letter_intro && (
                <p className="hj-body">{data.letter_intro}</p>
              )}
              <p className="hj-body">
                {data.intro_paragraph || DEFAULT_PROPOSAL.intro_paragraph}
              </p>
            </div>

            <div className="mt-6 flex justify-center">
              <SignatureReveal
                src={scottSymeSignature}
                alt="Scott Syme signature"
                width={900}
                height={212}
                loading="lazy"
                decoding="async"
                className="w-44 sm:w-52 h-auto opacity-90"
              />
            </div>

            {/* Concierge desk vignette: bell, book, antique key with swaying tassel */}
            <div className="mt-6 max-w-[420px] mx-auto">
              <LobbyDeskVignette />
            </div>
          </div>
        )}
      </HotelRoom>

      {/* ====================================================================
          04. THE BAR — How the Morning / Afternoon / Evening Unfolds
          ==================================================================== */}
      {data.timeline && data.timeline.length > 0 && (
        <HotelRoom id="room-bar" wallClass="hj-wall-deco-espresso" onEnterView={setActiveFloorId}>
          {({ seen }) => (
            <div className="hj-card hj-card--arched hj-reveal" data-ready="true" data-seen={seen ? "true" : "false"}>
              <p className="hj-eyebrow">The Bar</p>
              <div className="hj-rule"><span className="hj-rule-diamond" /></div>
              <h2 className="hj-heading">How the {dayPeriod} Unfolds</h2>

              {/* Alternating editorial timeline */}
              <div className="relative mt-9 mb-8">
                <div
                  aria-hidden="true"
                  className="absolute left-1/2 top-2 bottom-2 w-px -translate-x-1/2 bg-[#c6a15b]/55"
                />
                <div className="space-y-8">
                  {data.timeline.map((item, idx) => {
                    const iconLeft = idx % 2 === 0;
                    return (
                      <div
                        key={`${item.time}-${idx}`}
                        className="relative grid grid-cols-2 gap-6 sm:gap-10 items-center"
                      >
                        <span
                          aria-hidden="true"
                          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full bg-[#9a7432] ring-4 ring-[#f4ead7]"
                        />
                        {iconLeft ? (
                          <>
                            <div className="flex justify-center pr-2">
                              <TimelineIcon index={idx} />
                            </div>
                            <div className="pl-2 text-left">
                              <p className="font-sans text-[11px] font-semibold tracking-[0.22em] uppercase text-[#8c682c]">
                                {item.time}
                              </p>
                              <p className="font-sans text-[11px] font-semibold tracking-[0.18em] uppercase text-[#2b1f16] mt-1">
                                {TIMELINE_TITLES[idx] ?? `Moment ${idx + 1}`}
                              </p>
                              <p className="mt-1.5 text-sm leading-relaxed text-[#594737]">
                                {item.desc}
                              </p>
                            </div>
                          </>
                        ) : (
                          <>
                            <div className="pr-2 text-right">
                              <p className="font-sans text-[11px] font-semibold tracking-[0.22em] uppercase text-[#8c682c]">
                                {item.time}
                              </p>
                              <p className="font-sans text-[11px] font-semibold tracking-[0.18em] uppercase text-[#2b1f16] mt-1">
                                {TIMELINE_TITLES[idx] ?? `Moment ${idx + 1}`}
                              </p>
                              <p className="mt-1.5 text-sm leading-relaxed text-[#594737]">
                                {item.desc}
                              </p>
                            </div>
                            <div className="flex justify-center pl-2">
                              <TimelineIcon index={idx} />
                            </div>
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="max-w-[420px] mx-auto">
                <BarVignette />
              </div>
            </div>
          )}
        </HotelRoom>
      )}

      {/* ====================================================================
          05. THE GALLERY — Past Evenings (Real Photos Only)
          ==================================================================== */}
      {!data.omit_photography && gallerySrcs.length > 0 && (
        <HotelRoom id="room-gallery" wallClass="hj-wall-damask-slate" wide onEnterView={setActiveFloorId}>
          {({ seen }) => (
            <div className="hj-card hj-card--concave hj-reveal" data-ready="true" data-seen={seen ? "true" : "false"}>
              <p className="hj-eyebrow">The Gallery</p>
              <div className="hj-rule"><span className="hj-rule-diamond" /></div>
              <h2 className="hj-heading italic">Past Evenings</h2>

              <div className="mt-7 grid grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-5">
                {gallerySrcs.slice(0, 6).map((src, i) => (
                  <div
                    key={`gal-${i}`}
                    className="aspect-[4/3] overflow-hidden border-2 border-[#a8823c] bg-[#1a1815] shadow-sm"
                  >
                    <img
                      src={src}
                      alt={`White Rabbit LA performance moment ${i + 1}`}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover"
                    />
                  </div>
                ))}
              </div>

              <div className="mt-7 text-center">
                <a href="/experience/gallery" className="hj-btn-outline">
                  View Full Gallery
                </a>
              </div>

              <div className="mt-6 max-w-[440px] mx-auto">
                <GalleryGreeneryVignette />
              </div>
            </div>
          )}
        </HotelRoom>
      )}

      {/* ====================================================================
          08. THE SUITES — Packages (Highest Priority) + 09. YOUR SETUP
          ==================================================================== */}
      <HotelRoom id="room-suites" wallClass="hj-wall-deco-espresso" wide onEnterView={setActiveFloorId}>
        {({ seen }) => (
          <div className="space-y-10">
            {reservation ? (
              /* Signed / Reserved state preserved cleanly */
              <div className="hj-card hj-card--chamfered hj-reveal text-center" data-ready="true" data-seen={seen ? "true" : "false"}>
                <p className="hj-eyebrow">The Suites · Confirmed</p>
                <div className="hj-rule"><span className="hj-rule-diamond" /></div>
                <h2 className="hj-heading">Your Date Is Reserved</h2>
                <p className="mt-4 font-serif text-2xl text-[#2b1f16]">
                  {signedTier?.name ?? reservation.tier_name}
                  {signedTier?.price ? ` · ${signedTier.price}` : ""}
                </p>
                {reservedStart && (
                  <p className="mt-2 font-sans text-xs tracking-[0.22em] uppercase text-[#78634d]">
                    Start Time: {reservedStart}
                  </p>
                )}
                <p className="mt-4 hj-body max-w-[460px] mx-auto">
                  {v2Payment?.note ??
                    (reservation.deposit_paid
                      ? "Your deposit has been received and your date is locked."
                      : "Your deposit is still due. The payment link is in your confirmation email.")}
                </p>
              </div>
            ) : (
              data.tiers.length > 0 && activeTier && (
                <div className="hj-card hj-card--chamfered hj-reveal" data-ready="true" data-seen={seen ? "true" : "false"}>
                  <div className="hj-split-desktop">
                    <div>
                      <p className="hj-eyebrow">The Suites</p>
                      <div className="hj-rule"><span className="hj-rule-diamond" /></div>
                      <h2 className="hj-heading">Your Accommodations</h2>

                      {/* Tier Tabs (360px safe, full keyboard/ARIA support) */}
                      <div className="hj-tabs" role="tablist" aria-label="Package options">
                        {data.tiers.map((tier, idx) => {
                          const selected = idx === selectedTierIdx;
                          return (
                            <button
                              key={`${tier.name}-${idx}`}
                              type="button"
                              role="tab"
                              aria-selected={selected}
                              aria-controls="hj-suite-panel"
                              id={`hj-suite-tab-${idx}`}
                              className="hj-tab"
                              onClick={() => setSelectedTierIdx(idx)}
                            >
                              {tier.recommended && (
                                <span className="hj-tab-badge">Recommended</span>
                              )}
                              <span>{displayTierTabName(tier, idx)}</span>
                            </button>
                          );
                        })}
                      </div>

                      {/* Selected Tier Panel */}
                      <div
                        id="hj-suite-panel"
                        role="tabpanel"
                        aria-labelledby={`hj-suite-tab-${selectedTierIdx}`}
                        className="text-center"
                      >
                        <h3 className="font-serif text-xl sm:text-2xl text-[#2b1f16]">
                          {activeTier.tagline || activeTier.name}
                        </h3>

                        {activeTierDisplay.lead && (
                          <p className="mt-2 font-serif italic text-base text-[#78634d]">
                            {activeTierDisplay.lead}
                          </p>
                        )}

                        <ul className="mt-4 max-w-[460px] mx-auto text-left space-y-2.5 text-sm sm:text-[15px] leading-relaxed text-[#3f3125]">
                          {activeTierDisplay.items.map((item, i) => (
                            <li key={i} className="flex items-start gap-2.5">
                              <span aria-hidden="true" className="text-[#9a7432] mt-0.5">◆</span>
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>

                        <div className="my-6 h-px bg-[#c6a15b]/45 max-w-[260px] mx-auto" />

                        <p className="font-serif text-4xl sm:text-5xl text-[#2b1f16]">
                          {activeTier.price}
                        </p>

                        <div className="mt-5 max-w-[340px] mx-auto">
                          <button
                            ref={suitesCtaRef}
                            type="button"
                            onClick={() => setSignTier(activeTier)}
                            className="hj-btn-brass"
                          >
                            Sign &amp; Reserve
                          </button>
                          <p className="mt-2.5 font-sans text-[10px] tracking-[0.22em] uppercase text-[#78634d]">
                            Sign performance agreement · Pay deposit
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Bellhop Trolley Vignette (beside tiers on desktop, scaled cleanly below on mobile) */}
                    <div className="max-w-[290px] lg:max-w-[360px] mx-auto w-full">
                      <SuitesTrolleyVignette />
                    </div>
                  </div>
                </div>
              )
            )}

            {/* 09. YOUR SETUP (inside The Suites, sharing the exact same espresso wallpaper; NO lighting card!) */}
            {setupResolution.show && (
              <div className="hj-card hj-card--chamfered hj-reveal" data-ready="true" data-seen={seen ? "true" : "false"}>
                <p className="hj-eyebrow">The Suites · Your Setup</p>
                <div className="hj-rule"><span className="hj-rule-diamond" /></div>
                <h2 className="hj-heading">
                  {showStageAndTable ? "The Stage & Table" : "The Table"}
                </h2>

                <div className={`mt-8 grid gap-8 items-start ${showStageAndTable && showTablePiece ? "grid-cols-1 md:grid-cols-2" : "grid-cols-1 max-w-[400px] mx-auto"}`}>
                  {showStageAndTable && (
                    <div className="text-center">
                      <div className="overflow-hidden border-2 border-[#a8823c] bg-[#0e2218] aspect-[4/3]">
                        <img
                          src={setupStage}
                          alt="Emerald velvet stage curtains on a black frame"
                          loading="lazy"
                          decoding="async"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <p className="mt-4 font-sans text-[11px] font-semibold tracking-[0.24em] uppercase text-[#8c682c]">
                        The Stage
                      </p>
                      <p className="mt-1.5 font-serif text-lg text-[#2b1f16]">
                        Emerald velvet curtains on a black frame.
                      </p>
                    </div>
                  )}

                  {showTablePiece && (
                    <div className="text-center">
                      <div className="overflow-hidden rounded-t-[180px] border-2 border-[#a8823c] bg-[#0e2218] aspect-[4/5] max-w-[320px] mx-auto">
                        <img
                          src={setupTable}
                          alt="Cocktail table dressed in emerald velvet and gold fringe"
                          loading="lazy"
                          decoding="async"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <p className="mt-4 font-sans text-[11px] font-semibold tracking-[0.24em] uppercase text-[#8c682c]">
                        The Table
                      </p>
                      <p className="mt-1.5 font-serif text-lg text-[#2b1f16]">
                        The cocktail table, dressed in velvet and gold fringe.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </HotelRoom>

      {/* ====================================================================
          10. THE CONCIERGE — What Happens Next
          ==================================================================== */}
      {!reservation && (
        <HotelRoom id="room-concierge" wallClass="hj-wall-damask-green" onEnterView={setActiveFloorId}>
          {({ seen }) => (
            <div className="hj-card hj-card--stationery hj-reveal text-center" data-ready="true" data-seen={seen ? "true" : "false"}>
              <p className="hj-eyebrow">The Concierge</p>
              <div className="hj-rule"><span className="hj-rule-diamond" /></div>
              <h2 className="hj-heading italic">What Happens Next</h2>

              <div className="mt-8 max-w-[440px] mx-auto divide-y divide-[#c6a15b]/45">
                <div className="py-5">
                  <p className="font-sans text-[10px] font-semibold tracking-[0.28em] uppercase text-[#8c682c]">Step One</p>
                  <h3 className="mt-1 font-serif text-2xl text-[#2b1f16]">Choose your accommodations</h3>
                  <p className="mt-1.5 hj-body">One click opens the agreement.</p>
                </div>
                <div className="py-5">
                  <p className="font-sans text-[10px] font-semibold tracking-[0.28em] uppercase text-[#8c682c]">Step Two</p>
                  <h3 className="mt-1 font-serif text-2xl text-[#2b1f16]">Sign in a minute</h3>
                  <p className="mt-1.5 hj-body">Your copy arrives by email.</p>
                </div>
                <div className="py-5">
                  <p className="font-sans text-[10px] font-semibold tracking-[0.28em] uppercase text-[#8c682c]">Step Three</p>
                  <h3 className="mt-1 font-serif text-2xl text-[#2b1f16]">Deposit holds the date</h3>
                  <p className="mt-1.5 hj-body">
                    The balance is due the day before the show. A reminder arrives the week of your event.
                  </p>
                </div>
              </div>

              <div className="mt-5 max-w-[360px] mx-auto">
                <ConciergeBlotterVignette />
              </div>
            </div>
          )}
        </HotelRoom>
      )}

      {/* ====================================================================
          11. BACK OF HOUSE — Consider It Handled (For Planners & Producers)
          ==================================================================== */}
      <HotelRoom id="room-back-of-house" wallClass="hj-wall-damask-navy" onEnterView={setActiveFloorId}>
        {({ seen }) => (
          <div className="hj-card hj-card--arched hj-reveal" data-ready="true" data-seen={seen ? "true" : "false"}>
            <p className="hj-eyebrow">Back of House</p>
            <p className="hj-sub-eyebrow">For Planners and Producers</p>
            <div className="hj-rule"><span className="hj-rule-diamond" /></div>
            <h2 className="hj-heading italic">Consider It Handled</h2>

            <p className="mt-5 max-w-[440px] mx-auto text-center font-serif text-xl sm:text-2xl text-[#2b1f16] leading-snug">
              I book easily and I make the person who booked me look good.
            </p>

            <ul className="mt-7 max-w-[460px] mx-auto divide-y divide-[#c6a15b]/40 text-sm sm:text-[15px] text-[#3f3125]">
              {[
                "Fully self-contained, I bring my own lighting, drapes and sound",
                "Fully insured: $1M per occurrence, $2M aggregate. A certificate of insurance for your venue, on request.",
                "One pre-event call so your run of show is exact",
                "I wrap the moment your planner says, to the minute.",
              ].map((bullet, idx) => (
                <li key={idx} className="py-3.5 flex items-start gap-3">
                  <span aria-hidden="true" className="text-[#9a7432] mt-0.5">◆</span>
                  <span>{bullet}</span>
                </li>
              ))}
            </ul>

            <div className="mt-6 text-center">
              <a
                href="mailto:scott.syme@whiterabbitla.com?subject=W-9%20%2F%20COI%20Request"
                className="hj-btn-outline"
              >
                Request W-9 or COI
              </a>
            </div>

            {/* Key board + swaying "SUSPEND EVERYTHING" door hanger (tassel strictly inside border) */}
            <div className="mt-7 max-w-[380px] mx-auto">
              <BackOfHouseKeyRackVignette />
            </div>
          </div>
        )}
      </HotelRoom>

      {/* ====================================================================
          06. THE BALLROOM — In Good Company (12 Approved Real Logos)
          ==================================================================== */}
      <HotelRoom id="room-ballroom" wallClass="hj-wall-walnut-deco" wide onEnterView={setActiveFloorId}>
        {({ seen }) => (
          <div className="hj-reveal" data-ready="true" data-seen={seen ? "true" : "false"}>
            {/* Black wrought-iron crown chandelier positioned high above the mirror card */}
            <div className="-mb-7 relative z-20">
              <BallroomChandelier />
            </div>

            <div className="hj-card hj-card--arched">
              <p className="hj-eyebrow">The Ballroom</p>
              <p className="hj-sub-eyebrow">In Good Company</p>
              <div className="hj-rule"><span className="hj-rule-diamond" /></div>
              <h2 className="hj-heading">A Few of the Rooms We&apos;ve Worked</h2>

              {/* Exact 12 approved real logos, large & prominent (2 cols mobile, 3-4 cols desktop) */}
              <div className="hj-logo-grid">
                {APPROVED_LOGOS.map((logo) => (
                  <div key={logo.name} className="hj-logo-box">
                    <img
                      src={logo.src}
                      alt={logo.name}
                      loading="lazy"
                      decoding="async"
                      className="hj-logo-img"
                      style={{ height: `${logo.h}px` }}
                    />
                  </div>
                ))}
              </div>

              {/* Bottom vignette: red lamp, cigar w/ smoke kept below logos, silver champagne urn */}
              <div className="mt-4 max-w-[420px] mx-auto">
                <BallroomTableVignette />
              </div>
            </div>
          </div>
        )}
      </HotelRoom>

      {/* ====================================================================
          07. THE LOUNGE — Reviews Carousel
          ==================================================================== */}
      {reviews.length > 0 && (
        <HotelRoom id="room-lounge" wallClass="hj-wall-burgundy-silk" wide onEnterView={setActiveFloorId}>
          {({ seen }) => {
            const currentReview = reviews[reviewIdx % reviews.length];
            return (
              <div className="hj-card hj-card--letterhead hj-reveal" data-ready="true" data-seen={seen ? "true" : "false"}>
                <div className="hj-split-desktop">
                  <div
                    className="text-center"
                    style={{ touchAction: "pan-y" }}
                    onTouchStart={(e) => {
                      reviewTouchStartX.current = e.touches[0]?.clientX ?? null;
                    }}
                    onTouchEnd={(e) => {
                      if (reviewTouchStartX.current === null) return;
                      const dx = (e.changedTouches[0]?.clientX ?? 0) - reviewTouchStartX.current;
                      reviewTouchStartX.current = null;
                      if (Math.abs(dx) > 40) {
                        if (dx < 0) nextReview();
                        else prevReview();
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "ArrowLeft") prevReview();
                      if (e.key === "ArrowRight") nextReview();
                    }}
                  >
                    {/* WR hotel letterhead monogram */}
                    <p className="font-serif text-3xl tracking-[0.06em] text-[#8c682c]">WR</p>
                    <p className="hj-eyebrow mt-2">The Lounge</p>
                    <p className="hj-sub-eyebrow">A Few Words from the Room</p>
                    <div className="hj-rule"><span className="hj-rule-diamond" /></div>

                    <div aria-hidden="true" className="text-[#a8823c] tracking-[0.3em] text-sm">
                      ★★★★★
                    </div>

                    <blockquote className="mt-5 font-serif italic text-xl sm:text-2xl leading-relaxed text-[#2b1f16] max-w-[480px] mx-auto">
                      &ldquo;{currentReview.quote}&rdquo;
                    </blockquote>

                    <div className="my-5 h-px w-16 mx-auto bg-[#c6a15b]/60" />

                    <p className="font-sans text-xs font-semibold tracking-[0.22em] uppercase text-[#594737]">
                      {currentReview.name}
                    </p>
                    {currentReview.role && (
                      <p className="mt-1 font-serif text-lg text-[#2b1f16]">
                        {currentReview.role}
                      </p>
                    )}

                    {/* Carousel controls */}
                    {reviews.length > 1 && (
                      <div className="mt-6 flex items-center justify-center gap-4">
                        <button
                          type="button"
                          onClick={prevReview}
                          aria-label="Previous review"
                          className="w-11 h-11 rounded-full border border-[#c6a15b]/60 flex items-center justify-center text-[#594737] hover:bg-[#c6a15b]/15 transition-colors"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>
                        <div className="flex items-center gap-2" role="tablist" aria-label="Review slides">
                          {reviews.map((_, idx) => (
                            <button
                              key={idx}
                              type="button"
                              role="tab"
                              aria-selected={idx === reviewIdx}
                              aria-label={`Review ${idx + 1} of ${reviews.length}`}
                              onClick={() => setReviewIdx(idx)}
                              className={`w-2.5 h-2.5 rounded-full transition-colors ${
                                idx === reviewIdx ? "bg-[#8c682c]" : "border border-[#8c682c] bg-transparent"
                              }`}
                            />
                          ))}
                        </div>
                        <button
                          type="button"
                          onClick={nextReview}
                          aria-label="Next review"
                          className="w-11 h-11 rounded-full border border-[#c6a15b]/60 flex items-center justify-center text-[#594737] hover:bg-[#c6a15b]/15 transition-colors"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>
                    )}

                    <div className="mt-6">
                      <a
                        href="https://whiterabbitla.com/reviews"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hj-btn-outline"
                      >
                        Read All Reviews
                      </a>
                    </div>
                  </div>

                  {/* Emerald velvet club chair, glowing fringed lamp & whiskey vignette */}
                  <div className="max-w-[340px] lg:max-w-[380px] mx-auto w-full">
                    <LoungeChairVignette />
                  </div>
                </div>
              </div>
            );
          }}
        </HotelRoom>
      )}

      {/* ====================================================================
          12. HOUSEKEEPING — FAQ Accordion (Backend Questions & Answers)
          ==================================================================== */}
      {data.faqs && data.faqs.length > 0 && (
        <HotelRoom id="room-housekeeping" wallClass="hj-wall-damask-espresso" onEnterView={setActiveFloorId}>
          {({ seen }) => (
            <div className="hj-card hj-card--linen-tag hj-reveal" data-ready="true" data-seen={seen ? "true" : "false"}>
              {/* Brass linen-tag eyelet at top */}
              <div
                aria-hidden="true"
                className="w-5 h-5 rounded-full mx-auto -mt-8 mb-5 border-[3px] border-[#9c7632] bg-[#1c130d] shadow-inner"
              />
              <p className="hj-eyebrow">Housekeeping</p>
              <p className="hj-sub-eyebrow">Before You Decide</p>
              <div className="hj-rule"><span className="hj-rule-diamond" /></div>
              <h2 className="hj-heading italic">A Few Things of Housekeeping</h2>

              <div className="mt-7 divide-y divide-[#c6a15b]/40">
                {data.faqs.map((faq, idx) => {
                  const isOpen = openFaq === idx;
                  const panelId = `hj-faq-panel-${idx}`;
                  return (
                    <div key={idx}>
                      <button
                        type="button"
                        onClick={() => setOpenFaq(isOpen ? null : idx)}
                        aria-expanded={isOpen}
                        aria-controls={panelId}
                        className="w-full min-h-[52px] py-4 flex items-center justify-between gap-4 text-left group"
                      >
                        <span className="font-serif text-lg sm:text-xl text-[#2b1f16] group-hover:text-[#7a5620] transition-colors">
                          {faq.q}
                        </span>
                        <span className="text-[#9a7432] flex-shrink-0" aria-hidden="true">
                          {isOpen ? <Minus className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                        </span>
                      </button>
                      <div id={panelId} className="hj-faq-drawer" data-open={isOpen ? "true" : "false"}>
                        <div className="hj-faq-drawer-inner">
                          <p className="pb-4 hj-body">{faq.a}</p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-7 max-w-[360px] mx-auto">
                <HousekeepingTurndownVignette />
              </div>
            </div>
          )}
        </HotelRoom>
      )}

      {/* ====================================================================
          IN MOTION — Existing Instagram Reels Section (Restyled in Shared System)
          ==================================================================== */}
      <HotelRoom id="room-reels" wallClass="hj-wall-damask-slate" onEnterView={setActiveFloorId}>
        {({ seen }) => (
          <div className="hj-card hj-card--stationery hj-reveal text-center" data-ready="true" data-seen={seen ? "true" : "false"}>
            <p className="hj-eyebrow">The Screening Room</p>
            <div className="hj-rule"><span className="hj-rule-diamond" /></div>
            <h2 className="hj-heading italic">In Motion</h2>
            <p className="mt-3 hj-body max-w-[420px] mx-auto">
              A few short reels from recent events: guest reactions, close-up moments, and the feel of the room.
            </p>
            <div className="mt-6 grid grid-cols-2 sm:grid-cols-3 gap-3">
              {INSTAGRAM_REELS.map((href, idx) => (
                <a
                  key={href}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hj-btn-outline w-full"
                >
                  <Instagram className="w-4 h-4 text-[#9a7432]" aria-hidden="true" />
                  <span>Reel {idx + 1}</span>
                </a>
              ))}
            </div>
          </div>
        )}
      </HotelRoom>

      {/* ====================================================================
          13. THE GAME ROOM — Confirming Your Reservation
          ==================================================================== */}
      {!reservation && (
        <HotelRoom id="room-game-room" wallClass="hj-wall-lacquer-sunburst" wide onEnterView={setActiveFloorId}>
          {({ seen }) => (
            <div className="hj-card hj-card--ziggurat hj-reveal" data-ready="true" data-seen={seen ? "true" : "false"}>
              <div className="hj-split-desktop">
                <div className="text-center">
                  <p className="hj-eyebrow">The Game Room</p>
                  <p className="hj-sub-eyebrow">Reserving the Date</p>
                  <div className="hj-rule"><span className="hj-rule-diamond" /></div>
                  <h2 className="hj-heading italic">Confirming Your Reservation</h2>

                  <p className="mt-5 hj-body max-w-[440px] mx-auto">
                    {isShortNotice
                      ? V2_SHORT_NOTICE_PAGE_PAYMENT
                      : "A 50% deposit holds your date and locks the booking. The remaining 50% is due the day before the show."}
                  </p>

                  {activeTier && (
                    <div className="mt-6 max-w-[380px] mx-auto">
                      <button
                        type="button"
                        onClick={() => setSignTier(activeTier)}
                        className="hj-btn-brass"
                      >
                        Reserve {displayTierTabName(activeTier, selectedTierIdx)} · {activeTier.price}
                      </button>
                    </div>
                  )}

                  <div className="mt-6 text-sm text-[#594737]">
                    <p>Prefer to talk it through?</p>
                    <p className="mt-1.5">
                      <a href="tel:+14243941850" className="underline underline-offset-4 hover:text-[#2b1f16]">
                        (424) 394-1850
                      </a>{" "}
                      or{" "}
                      <a href="mailto:scott.syme@whiterabbitla.com" className="underline underline-offset-4 hover:text-[#2b1f16]">
                        scott.syme@whiterabbitla.com
                      </a>
                    </p>
                  </div>
                </div>

                {/* Emerald felt casino table with rotating perspective roulette wheel + tumble-once dice */}
                <div className="w-full">
                  <GameRoomCasinoVignette tumbled={seen} />
                </div>
              </div>
            </div>
          )}
        </HotelRoom>
      )}

      {/* ====================================================================
          14. SEND-OFF — Closing Card Framed by Matching Emerald Velvet Curtains
          ==================================================================== */}
      <section
        id="room-sendoff"
        ref={sendoffRef}
        className="relative py-24 sm:py-32 px-5 overflow-hidden"
        style={{ backgroundColor: "#071810" }}
      >
        {/* Exact same emerald velvet curtains as Room 01, gently narrowing on scroll */}
        <EmeraldSideCurtains narrowAmount={sendoffProgress} showGlow />

        <div className="relative z-20 w-full max-w-[420px] sm:max-w-[500px] mx-auto">
          <div className="hj-card hj-card--stationery text-center">
            <p aria-hidden="true" className="text-[#a8823c] tracking-[0.28em] text-sm mb-4">✦ ✦ ✦</p>

            <blockquote className="font-serif text-xl sm:text-2xl leading-relaxed text-[#2b1f16]">
              {data.closing_quote ||
                "In those moments, nothing feels impossible. And maybe, for the guests who were there, nothing quite does afterward either."}
            </blockquote>

            <div className="mt-7 flex justify-center">
              <SignatureReveal
                src={scottSymeSignature}
                alt="Scott Syme"
                width={900}
                height={212}
                loading="lazy"
                decoding="async"
                className="w-44 sm:w-52 h-auto opacity-90"
              />
            </div>

            <div className="hj-rule mt-6"><span className="hj-rule-diamond" /></div>

            <p className="font-serif text-2xl text-[#2b1f16]">Scott Syme</p>
            <p className="mt-1 font-sans text-[11px] tracking-[0.26em] uppercase text-[#78634d]">
              Magician
            </p>

            <div className="mt-4 space-y-1 text-sm text-[#3f3125]">
              <p>
                <a href="tel:+14243941850" className="hover:text-[#8c682c] transition-colors">
                  (424) 394-1850
                </a>
              </p>
              <p>
                <a href="mailto:scott.syme@whiterabbitla.com" className="hover:text-[#8c682c] transition-colors">
                  scott.syme@whiterabbitla.com
                </a>
              </p>
              <p>
                <a href="https://whiterabbitla.com" className="hover:text-[#8c682c] transition-colors">
                  whiterabbitla.com
                </a>
              </p>
            </div>

            <div className="mt-4 flex items-center justify-center gap-4">
              <a
                href="https://www.instagram.com/scottsyme_?igsh=NTc4MTIwNjQ2YQ%3D%3D&utm_source=qr"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Instagram"
                className="w-11 h-11 flex items-center justify-center text-[#594737] hover:text-[#8c682c] transition-colors"
              >
                <Instagram className="w-5 h-5" />
              </a>
              <a
                href="https://www.linkedin.com/in/scottsymejr/"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="LinkedIn"
                className="w-11 h-11 flex items-center justify-center text-[#594737] hover:text-[#8c682c] transition-colors"
              >
                <Linkedin className="w-5 h-5" />
              </a>
            </div>

            <div className="mt-6 flex justify-center">
              <img
                src={wrScriptLogo}
                alt="White Rabbit Los Angeles"
                width={826}
                height={486}
                loading="lazy"
                decoding="async"
                className="w-44 sm:w-52 h-auto"
              />
            </div>

            {isSampleRoute && (
              <div className="mt-6">
                <button
                  type="button"
                  onClick={() => {
                    window.scrollTo({ top: 0, behavior: "smooth" });
                    setForceOpenCurtain(false);
                    setCurtainOpen(false);
                  }}
                  className="font-sans text-[10px] tracking-[0.26em] uppercase text-[#78634d] hover:text-[#2b1f16]"
                >
                  Replay Valet Curtain
                </button>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Existing Agreement & Deposit Modal — completely untouched backend flow */}
      <SignAgreementModal
        open={!!signTier}
        onClose={() => setSignTier(null)}
        tier={signTier}
        proposal={data as ProposalData & { id?: string; slug?: string }}
        onSigned={({ tierName, startTime, paymentChoice }) =>
          setJustSigned({
            tier_name: tierName,
            start_time: startTime,
            deposit_paid: false,
            ...(paymentChoice ? { payment_choice: paymentChoice, paid_in_full: false } : {}),
          })
        }
      />
    </div>
  );
};

const SAMPLE_JOURNEY_PROPOSAL: ProposalData = {
  ...DEFAULT_PROPOSAL,
  first_name: "Beverly Hills",
  last_name: "Private Reception",
  event_type: "Saturday Evening Celebration",
  event_date: "Saturday, June 12, 2027",
  venue: "Private Estate, Beverly Hills",
  template_v2: true,
};

const ProposalHotelJourney = () => {
  const { slug } = useParams<{ slug: string }>();
  const [searchParams] = useSearchParams();
  const [data, setData] = useState<ProposalData | null>(slug ? null : SAMPLE_JOURNEY_PROPOSAL);
  const [reservation, setReservation] = useState<ProposalReservation | null>(null);
  const [loading, setLoading] = useState(Boolean(slug));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!slug) {
      setData(SAMPLE_JOURNEY_PROPOSAL);
      setLoading(false);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const admin = await adminViewHeaders();
        const res = await fetch(
          `${SUPABASE_URL}/functions/v1/proposals-api?action=get&slug=${encodeURIComponent(slug)}`,
          {
            headers: {
              apikey: SUPABASE_KEY,
              Authorization: `Bearer ${SUPABASE_KEY}`,
              ...admin,
            },
          }
        );
        const j = await res.json();
        if (!res.ok) throw new Error(j.error || "Failed to load proposal");
        if (!cancelled) {
          setData(
            j.proposal?.template_v2 === true && j.hold_display !== undefined
              ? { ...j.proposal, hold_display: j.hold_display }
              : j.proposal
          );
          setReservation(j.reservation ?? null);
        }
      } catch (e) {
        if (!cancelled) setError((e as Error).message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [slug]);

  useEffect(() => {
    if (data) {
      document.title = `Proposal, ${data.first_name} ${data.last_name}, White Rabbit LA`;
    }
  }, [data]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0e2419] text-[#f4ead7]/80 flex items-center justify-center font-serif text-xl">
        Preparing your evening...
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-[#0e2419] text-[#f4ead7] flex items-center justify-center font-serif text-xl">
        Proposal not found.
      </div>
    );
  }

  // Sample route supports ?reserved=1 (&paid=1) just like ProposalTemplate
  if (!slug && searchParams.get("reserved") === "1") {
    const sampleReservation: ProposalReservation = {
      tier_name: normalizeTiers(data.tiers)[0]?.name || "",
      start_time: "19:00",
      deposit_paid: searchParams.get("paid") === "1",
    };
    return (
      <ProposalHotelJourneyView
        data={data}
        reservation={sampleReservation}
        isSampleRoute
      />
    );
  }

  return (
    <ProposalHotelJourneyView
      data={data}
      reservation={reservation}
      slug={slug}
      isSampleRoute={!slug}
    />
  );
};

export default ProposalHotelJourney;
