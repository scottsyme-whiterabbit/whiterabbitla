import { useState, useEffect, useRef } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { X, ArrowRight, ArrowLeft, Check } from "lucide-react";
import { useBookingQuiz } from "@/contexts/BookingQuizContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { trackQuizComplete, trackFormSubmit } from "@/lib/analytics";
import { track, guestCountRange, quizEventType } from "@/lib/posthog";
import { eventDateIso, todayPacific } from "../../supabase/functions/_shared/event-date";
import { dateLabelFromIso, dateLabelWithWeekday, parseIsoDate } from "../../supabase/functions/_shared/date-availability";
import threeStars from "@/assets/three-stars-gold.png";

// ids are relied on by getRecommendation and quizEventType; keep them stable.
const EVENT_TYPES = [
  { id: "corporate", label: "Corporate Event" },
  { id: "wedding", label: "Wedding" },
  { id: "private", label: "Private Party" },
  { id: "parlor", label: "Private Magic Show" },
  { id: "other", label: "Something Else" },
];

// Original wording and ids from the previous quiz. The id is what send-inquiry
// reads to tag planners, so keep the ids stable.
const CLIENT_TYPES = [
  { id: "corporate", label: "Corporate / Brand", description: "Planning on behalf of a company or brand" },
  { id: "event_planner", label: "Event Planner", description: "Professional planner booking for a client" },
  { id: "wedding_planner", label: "Wedding Planner", description: "Coordinating a wedding celebration" },
  { id: "individual", label: "Individual", description: "Planning my own private event" },
];

const GUEST_COUNTS = [
  { id: "intimate", label: "Under 30" },
  { id: "medium", label: "30 to 75" },
  { id: "large", label: "75 to 150" },
  { id: "xlarge", label: "150+" },
];

type Step = "check_date" | "event_type" | "client_type" | "guest_count" | "location" | "contact_details";

/** Answer from check-date-availability, or "unknown" when it could not be reached. */
export type DateAvailability = "open" | "booked" | "past" | "invalid" | "unknown";

interface QuizData {
  eventType: string;
  eventLabel: string;
  clientType: string;
  clientTypeLabel: string;
  location: string;
  guestCount: string;
  guestLabel: string;
  /** ISO YYYY-MM-DD from the date field, the date the visitor first asked about. */
  date: string;
  /** ISO date the visitor picked from the nearest open dates, or "" to keep `date`. */
  altDate: string;
  dateNotChosen: boolean;
  name: string;
  email: string;
  phone: string;
}

const EMPTY_DATA: QuizData = {
  eventType: "", eventLabel: "", clientType: "", clientTypeLabel: "", location: "", guestCount: "", guestLabel: "",
  date: "", altDate: "", dateNotChosen: false, name: "", email: "", phone: "",
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const getRecommendation = (data: QuizData) => {
  const { eventType, guestCount } = data;

  if (eventType === "parlor" || (guestCount === "intimate" && eventType !== "corporate")) {
    return {
      title: "The White Rabbit Private Magic Show",
      description:
        "An intimate, seated show where Scott transforms your space into something unforgettable, blending interactive magic, mentalism, and audience participation that engages all the senses.",
      format: "Private Magic Show",
    };
  }

  if (eventType === "corporate" || guestCount === "large" || guestCount === "xlarge") {
    return {
      title: "Corporate & Grand Event Experience",
      description:
        "Scott brings world-class mentalism and interactive magic with the warmth of a master host. Perfect for cocktail hours and reception entertainment that makes every guest feel like the most important person in the room, followed by a show-stopping parlor performance.",
      format: "Corporate",
    };
  }

  if (eventType === "wedding") {
    return {
      title: "Wedding & Celebration Magic",
      description:
        "Close-up magic during cocktail hour creates joy and conversation among guests who may be meeting for the first time. Scott weaves through your celebration with warmth, humor, and impossible moments that bring people together.",
      format: "Wedding",
    };
  }

  return {
    title: "Private Event Experience",
    description:
      "Whether it's close-up magic weaving through your guests or a seated parlor show, Scott will craft an experience tailored to your event's energy, space, and guest count. Making everyone feel truly alive.",
    format: "Private",
  };
};

/** Steps in order; PostHog step_number is the 1 based index, step_name the id. */
const STEPS: Step[] = ["check_date", "event_type", "client_type", "guest_count", "location", "contact_details"];

const AUTO_ADVANCE_MS = 200;

/** Nearby open dates as the date check returned them: strict ISO dates only, at most 3. */
const cleanAlternatives = (raw: unknown, requested: string): string[] => {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  for (const v of raw) {
    if (typeof v === "string" && parseIsoDate(v) && v !== requested && !out.includes(v)) out.push(v);
  }
  return out.slice(0, 3);
};

/** The message sent to send-inquiry, one detail per line. */
const buildQuizMessage = (input: {
  availability: DateAvailability | null;
  /** True when the date reads open only because every show that day ends by 5 PM. */
  earlyShow?: boolean;
  /** The date field's value, and the date picked from the nearest open dates ("" when kept). */
  requestedDate: string;
  chosenDate: string;
  dateNotChosen?: boolean;
  clientTypeLabel: string;
  guestLabel: string;
  howFound: string;
  recommendation: string;
  queenCode: string;
}) => {
  const lines: string[] = [];
  if (input.dateNotChosen) {
    lines.push("Date Note: Date not chosen yet");
  } else if (input.availability === "open" && input.earlyShow) {
    lines.push("Date Note: Earlier show that day ends by 5 PM; evening open.");
  }
  if (!input.dateNotChosen && input.availability === "booked") {
    lines.push(input.chosenDate
      ? `Date Note: Date requested ${input.requestedDate} has a reservation. Visitor chose ${input.chosenDate} from the nearest open dates.`
      : `Date Note: Date requested ${input.requestedDate} has a reservation. Visitor kept this date.`);
  }
  lines.push(
    `Client Type: ${input.clientTypeLabel}`,
    `Guest Count: ${input.guestLabel}`,
    "Budget: Not specified",
  );
  if (input.howFound.trim()) lines.push(`How They Found Us: ${input.howFound.trim()}`);
  lines.push(`Recommended: ${input.recommendation}`);
  if (input.queenCode) lines.push(`Find the Queen code: ${input.queenCode}`);
  return `${lines.join("\n")}\n\nNo additional message.`;
};

/** Today and about three years out in Los Angeles, for the date field. */
const dateBounds = () => {
  const t = todayPacific();
  const day = t.month === 2 && t.day === 29 ? 28 : t.day;
  return { min: eventDateIso(t), max: eventDateIso({ year: t.year + 3, month: t.month, day }) };
};

const BookingQuiz = () => {
  const { isOpen, closeQuiz, defaultSource, prefill } = useBookingQuiz();
  const [queenCode, setQueenCode] = useState("");
  const { toast } = useToast();
  const [step, setStep] = useState<Step>("check_date");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [data, setData] = useState<QuizData>(EMPTY_DATA);
  const [availability, setAvailability] = useState<DateAvailability | null>(null);
  const [alternatives, setAlternatives] = useState<string[]>([]);
  const [earlyShow, setEarlyShow] = useState(false);
  const [checking, setChecking] = useState(false);
  const [scarcityMonthName, setScarcityMonthName] = useState<string | null>(null);
  const checkIdRef = useRef(0);
  const advanceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Opened from the Find the Queen pop-up: occasion filled in, code attached.
  // Its timing answer is a season word, so the date is still chosen on step 1.
  useEffect(() => {
    if (!isOpen || !prefill) return;
    setData(prev => ({ ...prev, eventType: prefill.eventType, eventLabel: prefill.eventLabel }));
    setQueenCode(prefill.queenCode);
  }, [isOpen, prefill]);

  useEffect(() => () => { if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current); }, []);

  // Once per open: ask whether a month is nearly full. Only a month name comes
  // back; on null or any failure the line is simply not shown.
  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    setScarcityMonthName(null);
    (async () => {
      try {
        const res = await supabase.functions.invoke("check-date-availability", { body: { action: "scarcity" } });
        const month = (res?.data as { month?: unknown } | null)?.month;
        if (!cancelled && !res?.error && typeof month === "string" && month.trim()) setScarcityMonthName(month.trim());
      } catch {
        // show nothing
      }
    })();
    return () => { cancelled = true; };
  }, [isOpen]);

  const stepIndex = STEPS.indexOf(step);
  const progress = ((stepIndex + 1) / STEPS.length) * 100;

  // PostHog: one quiz_step_viewed per step shown, quiz_abandoned if the visitor
  // closes the quiz or leaves the page before sending it.
  const stepInfo = { step_number: stepIndex + 1, step_name: step };
  const openUnsentRef = useRef<typeof stepInfo | null>(null);
  openUnsentRef.current = isOpen && !submitted ? stepInfo : null;

  useEffect(() => {
    if (isOpen && !submitted) track("quiz_step_viewed", { step_number: stepIndex + 1, step_name: step });
  }, [isOpen, submitted, step, stepIndex]);

  useEffect(() => {
    const onPageHide = () => {
      if (openUnsentRef.current) track("quiz_abandoned", openUnsentRef.current, { beacon: true });
    };
    window.addEventListener("pagehide", onPageHide);
    return () => window.removeEventListener("pagehide", onPageHide);
  }, []);

  const contactValid = !!data.name.trim() && EMAIL_RE.test(data.email.trim()) && !!data.phone.trim();

  const goTo = (s: Step) => {
    if (advanceTimerRef.current) { clearTimeout(advanceTimerRef.current); advanceTimerRef.current = null; }
    setStep(s);
  };
  const next = () => { if (stepIndex < STEPS.length - 1) goTo(STEPS[stepIndex + 1]); };
  const prev = () => { if (stepIndex > 0) goTo(STEPS[stepIndex - 1]); };

  const autoAdvance = (from: Step) => {
    if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current);
    advanceTimerRef.current = setTimeout(() => {
      advanceTimerRef.current = null;
      setStep(current => (current === from ? STEPS[STEPS.indexOf(from) + 1] : current));
    }, AUTO_ADVANCE_MS);
  };

  const changeDate = (value: string) => {
    checkIdRef.current += 1; // any answer still on its way is for the old date
    setChecking(false);
    setAvailability(null);
    setAlternatives([]);
    setEarlyShow(false);
    setData(prev => ({ ...prev, date: value, altDate: "", dateNotChosen: false }));
  };

  const continueWithoutDate = () => {
    changeDate(""); // also discards any availability answer still on its way
    setData(prev => ({ ...prev, date: "", altDate: "", dateNotChosen: true }));
    goTo("event_type");
  };

  const checkDate = async () => {
    if (!data.date || checking) return;
    const id = ++checkIdRef.current;
    setChecking(true);
    let status: DateAvailability = "unknown";
    let nearby: string[] = [];
    let early = false;
    try {
      const { data: res, error } = await supabase.functions.invoke("check-date-availability", { body: { date: data.date } });
      const s = (res as { status?: unknown } | null)?.status;
      if (!error && (s === "open" || s === "booked" || s === "past" || s === "invalid")) status = s;
      if (status === "booked") nearby = cleanAlternatives((res as { alternatives?: unknown } | null)?.alternatives, data.date);
      if (status === "open") early = (res as { earlyShow?: unknown } | null)?.earlyShow === true;
    } catch {
      status = "unknown";
    }
    if (id !== checkIdRef.current) return;
    setAlternatives(nearby);
    setEarlyShow(early);
    setAvailability(status);
    setChecking(false);
  };

  const dateLabel = dateLabelFromIso(data.date);
  // On the later screens: the date picked from the nearest open dates, or the requested one.
  const chosenLabel = dateLabelFromIso(data.altDate);
  const dateLine = data.dateNotChosen
    ? "Date not chosen yet"
    : !dateLabel
    ? ""
    : availability === "booked"
      ? chosenLabel
        ? chosenLabel
        : `${dateLabel}. I'll check the timing and confirm.`
      : dateLabel;

  // From the reserved result: pick a nearby open date ("" keeps the requested one) and go on.
  const chooseAlternate = (iso: string) => {
    setData(prev => ({ ...prev, altDate: iso, dateNotChosen: false }));
    autoAdvance("check_date");
  };

  const handleSubmit = async () => {
    if (!contactValid || isSubmitting) return;
    const quizData = data;
    setIsSubmitting(true);
    const rec = getRecommendation(quizData);
    try {
      // Send email + save inquiry + create deal (all handled by edge function)
      const result = await supabase.functions.invoke("send-inquiry", {
        body: {
          name: quizData.name,
          email: quizData.email,
          phone: quizData.phone,
          eventType: quizData.eventLabel,
          eventTypeId: quizData.eventType,
          date: quizData.dateNotChosen ? null : quizData.altDate && availability === "booked" ? quizData.altDate : quizData.date,
          ...(quizData.dateNotChosen ? { dateNotChosen: true } : {}),
          location: quizData.location,
          message: buildQuizMessage({
            availability,
            earlyShow,
            requestedDate: quizData.date,
            chosenDate: quizData.altDate,
            dateNotChosen: quizData.dateNotChosen,
            clientTypeLabel: quizData.clientTypeLabel,
            guestLabel: quizData.guestLabel,
            howFound: defaultSource,
            recommendation: rec.title,
            queenCode,
          }),
          clientType: quizData.clientType || null,
          guestCount: quizData.guestLabel || null,
          budget: null,
          recommendation: rec.title,
          source: "booking_quiz",
          ...(queenCode ? { queenCode } : {}),
        },
      });
      if (result.error) throw result.error;
      // Meta Pixel: track booking quiz lead
      if (typeof window !== 'undefined' && (window as any).fbq) {
        (window as any).fbq('track', 'Lead', {
          content_name: 'Booking Quiz',
          content_category: quizData.eventLabel || 'Event Inquiry',
        });
      }
      // GA4: track booking quiz completion
      trackQuizComplete("booking", quizData.eventLabel);
      trackFormSubmit("Booking Quiz", quizData.eventLabel);
      // PostHog: fixed buckets only.
      track("inquiry_submitted", { event_type: quizEventType(quizData.eventType), guest_count_range: guestCountRange(quizData.guestCount) });
      setSubmitted(true);
    } catch {
      toast({
        title: "Something went wrong",
        description: "Please try again or email us at events@whiterabbitla.com",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    if (!submitted) track("quiz_abandoned", stepInfo);
    closeQuiz();
    if (advanceTimerRef.current) { clearTimeout(advanceTimerRef.current); advanceTimerRef.current = null; }
    checkIdRef.current += 1;
    setTimeout(() => {
      setStep("check_date");
      setSubmitted(false);
      setData(EMPTY_DATA);
      setAvailability(null);
      setAlternatives([]);
      setChecking(false);
      setQueenCode("");
    }, 300);
  };

  const OptionCard = ({
    selected,
    label,
    description,
    onClick,
  }: {
    selected: boolean;
    label: string;
    description?: string;
    onClick: () => void;
  }) => (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`w-full text-left px-5 py-4 border transition-all duration-200 ${
        selected
          ? "border-accent bg-accent/10 shadow-sm"
          : "border-border hover:border-accent/50 bg-background"
      }`}
    >
      <div className="flex items-center justify-between">
        <div>
          <p className="font-sans text-sm font-medium text-foreground">{label}</p>
          {description && <p className="font-sans text-xs text-muted-foreground mt-1">{description}</p>}
        </div>
        {selected && <Check size={18} className="text-accent flex-shrink-0" />}
      </div>
    </button>
  );

  const stepLabel = (n: number) => (
    <p className="font-sans text-xs tracking-[0.3em] uppercase text-accent mb-2">Step {n} of {STEPS.length}</p>
  );

  const confirmLine = (
    <p className="font-sans text-xs text-muted-foreground mt-2" data-testid="quiz-confirm-line">
      Scott will confirm personally, usually within a few hours.
    </p>
  );

  const fieldLabel = "font-sans text-xs tracking-[0.2em] uppercase text-muted-foreground mb-2 block";
  const bounds = dateBounds();

  // Footer action on step 1 depends on the answer.
  const dateFooter = () => {
    if (data.dateNotChosen) {
      return { label: "Continue", onClick: next, disabled: false };
    }
    if (availability === "open" || availability === "unknown") {
      return { label: "Continue", onClick: next, disabled: false };
    }
    if (availability === "booked") {
      // With nearby dates the visitor picks one of them or keeps the requested date; with none, Continue.
      return alternatives.length > 0 ? null : { label: "Continue", onClick: next, disabled: false };
    }
    return { label: checking ? "Checking..." : "Check availability", onClick: checkDate, disabled: !data.date || checking };
  };

  const footer = (() => {
    switch (step) {
      case "check_date": return dateFooter();
      case "event_type": return data.eventType ? { label: "Continue", onClick: next, disabled: false } : null;
      case "client_type": return data.clientType ? { label: "Continue", onClick: next, disabled: false } : null;
      case "guest_count": return data.guestCount ? { label: "Continue", onClick: next, disabled: false } : null;
      case "location": return { label: "Continue", onClick: next, disabled: !data.location.trim() };
      case "contact_details": return { label: isSubmitting ? "Sending..." : "Send Inquiry", onClick: handleSubmit, disabled: !contactValid || isSubmitting };
    }
  })();

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-forest-dark/90 backdrop-blur-md p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Booking quiz"
          >
          <motion.div
            initial={{ opacity: 0, y: 30, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 30, scale: 0.97 }}
            transition={{ duration: 0.3 }}
            className="relative w-full max-w-lg bg-background border border-border shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
          >
            {/* Close */}
            <button
              onClick={handleClose}
              className="absolute top-4 right-4 z-10 text-muted-foreground hover:text-foreground transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              aria-label="Close booking quiz"
            >
              <X size={20} />
            </button>

            {/* Progress */}
            <div className="h-1 bg-muted">
              <motion.div
                className="h-full bg-accent"
                initial={{ width: 0 }}
                animate={{ width: `${progress}%` }}
                transition={{ duration: 0.3 }}
              />
            </div>

            {/* Content */}
            <div className="p-8 overflow-y-auto flex-1">
              {queenCode && !submitted && (
                <p className="font-sans text-xs text-muted-foreground mb-5 pr-8">
                  Your code <span className="font-medium text-foreground tracking-wider">{queenCode}</span> is attached.
                </p>
              )}
              {!submitted && step !== "check_date" && dateLine && (
                <p className="font-sans text-xs text-muted-foreground mb-4 pr-8" data-testid="quiz-date-line">{dateLine}</p>
              )}
              <AnimatePresence mode="wait">
                <motion.div
                  key={step + (submitted ? "-done" : "")}
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  transition={{ duration: 0.2 }}
                >
                  {submitted ? (
                    <div className="text-center py-8">
                      <img src={threeStars} alt="" role="presentation" aria-hidden="true" width={200} height={80} className="h-12 w-auto opacity-50 mx-auto mb-6" />
                      <h3 className="font-serif text-3xl text-foreground mb-4">Thank you.</h3>
                      <p className="font-sans text-sm text-muted-foreground mb-6 max-w-sm mx-auto">
                        Scott will be in touch within a few hours.
                      </p>
                      <div className="flex flex-col gap-3 items-center">
                        <Button onClick={handleClose} className="font-sans text-sm tracking-[0.2em] uppercase px-8 py-5">
                          Close
                        </Button>
                      </div>
                    </div>
                  ) : step === "check_date" ? (
                    <div>
                      <h3 className="font-serif text-2xl text-foreground mb-6 pr-8">Check your date</h3>
                      <Input
                        type="date"
                        aria-label="Event date"
                        value={data.date}
                        min={bounds.min}
                        max={bounds.max}
                        onChange={(e) => changeDate(e.target.value)}
                        className="bg-background border-border text-base"
                      />
                      <button
                        type="button"
                        onClick={continueWithoutDate}
                        className="mt-3 block py-2 font-sans text-sm text-muted-foreground hover:text-foreground underline underline-offset-4 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                      >
                        I haven't chosen a date yet
                      </button>
                      {scarcityMonthName && (
                        <p className="font-sans text-xs text-muted-foreground mt-3" data-testid="quiz-scarcity-line">
                          Limited dates left in {scarcityMonthName}.
                        </p>
                      )}
                      {availability === "open" && (
                        <div className="mt-5" role="status">
                          <p className="font-sans text-sm text-foreground">
                            {earlyShow
                              ? "There is already a show earlier that day. An evening performance may still work."
                              : `${dateLabel} appears open.`}
                          </p>
                          {confirmLine}
                        </div>
                      )}
                      {availability === "booked" && (
                        <div className="mt-5" role="status">
                          <p className="font-sans text-sm text-foreground">
                            {dateLabel} already has a reservation.
                            {alternatives.length === 0 && " Share a few details and Scott will see whether two shows can work."}
                          </p>
                          <div className={alternatives.length > 0 ? "mb-5" : ""}>{confirmLine}</div>
                          {alternatives.length > 0 && (
                            <div data-testid="quiz-alternates">
                              <p className="font-sans text-sm text-foreground mb-3">These nearby dates appear open.</p>
                              <div className="space-y-2">
                                {alternatives.map((iso) => (
                                  <OptionCard
                                    key={iso}
                                    selected={data.altDate === iso}
                                    label={dateLabelWithWeekday(iso)}
                                    onClick={() => chooseAlternate(iso)}
                                  />
                                ))}
                              </div>
                              <button
                                type="button"
                                onClick={() => chooseAlternate("")}
                                className="mt-4 font-sans text-xs text-muted-foreground hover:text-foreground underline underline-offset-4 transition-colors"
                              >
                                Continue with {dateLabel} anyway
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                      {(availability === "past" || availability === "invalid") && (
                        <p className="font-sans text-sm text-muted-foreground mt-5" role="alert">
                          Please choose a date from today onward.
                        </p>
                      )}
                      {availability === "unknown" && (
                        <p className="font-sans text-sm text-foreground mt-5" role="status">
                          Thank you. Let's start with a few details, and Scott will confirm your date personally.
                        </p>
                      )}
                    </div>
                  ) : step === "event_type" ? (
                    <div>
                      {stepLabel(2)}
                      <h3 className="font-serif text-2xl text-foreground mb-6">What's the occasion?</h3>
                      <div className="space-y-2">
                        {EVENT_TYPES.map((t) => (
                          <OptionCard
                            key={t.id}
                            selected={data.eventType === t.id}
                            label={t.label}
                            onClick={() => { setData(prev => ({ ...prev, eventType: t.id, eventLabel: t.label })); autoAdvance("event_type"); }}
                          />
                        ))}
                      </div>
                    </div>
                  ) : step === "client_type" ? (
                    <div>
                      {stepLabel(3)}
                      <h3 className="font-serif text-2xl text-foreground mb-2">Which best describes you?</h3>
                      <p className="font-sans text-sm text-muted-foreground mb-6">This helps us tailor the experience.</p>
                      <div className="space-y-2">
                        {CLIENT_TYPES.map((c) => (
                          <OptionCard
                            key={c.id}
                            selected={data.clientType === c.id}
                            label={c.label}
                            description={c.description}
                            onClick={() => { setData(prev => ({ ...prev, clientType: c.id, clientTypeLabel: c.label })); autoAdvance("client_type"); }}
                          />
                        ))}
                      </div>
                    </div>
                  ) : step === "guest_count" ? (
                    <div>
                      {stepLabel(4)}
                      <h3 className="font-serif text-2xl text-foreground mb-6">How many guests?</h3>
                      <div className="space-y-2">
                        {GUEST_COUNTS.map((g) => (
                          <OptionCard
                            key={g.id}
                            selected={data.guestCount === g.id}
                            label={g.label}
                            onClick={() => { setData(prev => ({ ...prev, guestCount: g.id, guestLabel: g.label })); autoAdvance("guest_count"); }}
                          />
                        ))}
                      </div>
                    </div>
                  ) : step === "location" ? (
                    <div>
                      {stepLabel(5)}
                      <h3 className="font-serif text-2xl text-foreground mb-2">Where's the Event?</h3>
                      <p className="font-sans text-sm text-muted-foreground mb-6">City or general area. Helps us plan logistics.</p>
                      <Input
                        aria-label="Event location"
                        value={data.location}
                        onChange={(e) => setData(prev => ({ ...prev, location: e.target.value }))}
                        placeholder="e.g. Los Angeles, Miami, New York..."
                        className="bg-background border-border"
                      />
                    </div>
                  ) : step === "contact_details" ? (
                    <div>
                      {stepLabel(6)}
                      <h3 className="font-serif text-2xl text-foreground mb-2">Where should I send your proposal?</h3>
                      <p className="font-sans text-sm text-muted-foreground mb-6">Name, email and phone.</p>
                      <div className="space-y-4">
                        <div>
                          <label htmlFor="quiz-name" className={fieldLabel}>Name</label>
                          <Input
                            id="quiz-name"
                            required
                            autoComplete="name"
                            value={data.name}
                            onChange={(e) => setData(prev => ({ ...prev, name: e.target.value }))}
                            className="bg-background border-border"
                            placeholder="Your full name"
                          />
                        </div>
                        <div>
                          <label htmlFor="quiz-email" className={fieldLabel}>Email</label>
                          <Input
                            id="quiz-email"
                            required
                            type="email"
                            autoComplete="email"
                            value={data.email}
                            onChange={(e) => setData(prev => ({ ...prev, email: e.target.value }))}
                            className="bg-background border-border"
                            placeholder="your@email.com"
                          />
                        </div>
                        <div>
                          <label htmlFor="quiz-phone" className={fieldLabel}>Phone</label>
                          <Input
                            id="quiz-phone"
                            required
                            type="tel"
                            inputMode="tel"
                            autoComplete="tel"
                            value={data.phone}
                            onChange={(e) => setData(prev => ({ ...prev, phone: e.target.value }))}
                            className="bg-background border-border"
                            placeholder="(555) 123-4567"
                          />
                        </div>
                      </div>
                    </div>
                  ) : null}
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Footer */}
            {!submitted && (
              <div className="p-6 border-t border-border flex items-center justify-between">
                {stepIndex > 0 ? (
                  <button
                    onClick={prev}
                    className="flex items-center gap-2 font-sans text-sm text-muted-foreground hover:text-foreground transition-colors"
                  >
                    <ArrowLeft size={16} /> Back
                  </button>
                ) : (
                  <div />
                )}

                {footer && (
                  <Button
                    onClick={footer.onClick}
                    disabled={footer.disabled}
                    className="font-sans text-sm tracking-[0.15em] uppercase px-8 py-5"
                  >
                    {footer.label}
                    {!checking && !isSubmitting && <ArrowRight size={16} className="ml-1" />}
                  </Button>
                )}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default BookingQuiz;
