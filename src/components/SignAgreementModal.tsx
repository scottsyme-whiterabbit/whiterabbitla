import { useCallback, useMemo, useState } from "react";
import { X, Loader2, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { getStripeEnvironment } from "@/lib/stripe";
import { applyAgreementTerms } from "../../supabase/functions/_shared/agreement-terms";
import { START_TIME_RE, formatStartTime12h } from "../../supabase/functions/_shared/package-timing";
import { parsePriceToCents } from "../../supabase/functions/_shared/price-cents";
import {
  type PaymentChoice,
  DEFAULT_PAYMENT_CHOICE,
  amountDueCents,
  paymentChoiceLabel,
  paymentChoicesOffered,
} from "../../supabase/functions/_shared/payment-choice";
import { isShortNoticeEvent } from "../../supabase/functions/_shared/event-date";
import { DAY_OF_LIMITS, DAY_OF_SIGN_NOTE } from "../../supabase/functions/_shared/day-of-logistics";

import type { Tier, ProposalData } from "@/pages/ProposalTemplate";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;

type PayInfo = {
  pay_token: string | null;
  total_cents: number | null;
  deposit_cents: number | null;
  pay_url: string | null;
  payment_choice: PaymentChoice | null;
};

const money = (cents: number) =>
  `$${(cents / 100).toLocaleString("en-US", { maximumFractionDigits: 2 })}`;

interface Props {
  open: boolean;
  onClose: () => void;
  tier: Tier | null;
  proposal: ProposalData & { id?: string; slug?: string };
  onSigned?: (info: { tierName: string; startTime: string; paymentChoice?: PaymentChoice }) => void;
}

const detectDefaultArrival = (tier: Tier): string => {
  const hay = `${tier.name} ${tier.items.join(" ")}`.toLowerCase();
  const isShow = /(parlor|parlour|stage|show|theater|theatre|seated|illusion)/.test(hay);
  const isWalkAround = /(walk-?around|strolling|close-?up|cocktail|roving|mingle)/.test(hay);
  if (isShow && !isWalkAround) return "45 minutes before show time";
  return "30 minutes before show time";
};

export const buildAgreement = (opts: {
  clientName: string;
  clientEmail: string;
  tier: Tier;
  proposal: ProposalData;
  signedDate: string;
  arrivalTime: string;
  performanceTime: string;
  eventLocation: string;
}) => {
  const { clientName, clientEmail, tier, proposal, signedDate, arrivalTime, performanceTime, eventLocation } = opts;
  const eventDate = proposal.event_date || "TBA";
  const eventType = proposal.event_type || "Event";
  const services = tier.items.map((i) => `- ${i}`).join("\n");

  return `WHITE RABBIT LA PERFORMANCE AGREEMENT

This agreement is between White Rabbit Entertainment Productions LLC, d/b/a White Rabbit LA ("White Rabbit LA"), and the client named below.

Client Name: ${clientName}${clientEmail ? ` <${clientEmail}>` : ""}
Event Name: ${eventType}
Event Date: ${eventDate}
Event Location: ${eventLocation || "TBA"}
Performance Time: Start time ${performanceTime || "TBA"}
Arrival Time: ${arrivalTime}

Package Selected: ${tier.name}, ${tier.price}

Services Provided:
White Rabbit LA agrees to provide professional entertainment for the above-referenced event. The services include:
${services}
- Pre-event consultation with the client and/or planner to confirm flow of the evening and any special moments.

Performance Requirements:
- Client agrees to provide parking or give parking instructions close to the venue entrance for ease of access.
- A secure area or small designated space will be made available for the performer and equipment setup.
- Magician Scott Syme will be dressed in professional attire suitable for the event's ambiance.
- Performance start time is fixed. Delays caused by the client or venue do not extend the agreed end time.
- Additional performance time beyond the contracted end time is subject to availability and an agreed-upon rate determined the night of the event.

Payment & Booking Confirmation:
- A paid invoice or deposit is required to secure the performance date. Until payment is received, the booking is not confirmed, and availability cannot be guaranteed.
- A 50% deposit is due upon receipt to lock the date. The remaining 50% is due before the performance, unless otherwise agreed upon in writing.
- If the final balance is not paid within 7 days of the agreed balance-due date, a late fee of $200 will be added to the total amount owed.

Cancellation & Rescheduling:
- If the client needs to cancel or reschedule, a written notice must be provided at least 7 days before the event. Deposits are non-refundable but may be applied toward a rescheduled event at White Rabbit LA's discretion.
- In the unlikely event that White Rabbit LA is unable to perform due to unforeseen circumstances (e.g., illness, emergency), reasonable efforts will be made to provide a suitable replacement or issue a full refund.

Liability & Conduct:
- White Rabbit LA carries the insurance described below and is responsible for loss or injury caused by its own negligence, up to the limits of that coverage.
- Client is responsible for loss or injury arising from the venue itself, the client's own acts, or the acts of guests and other vendors.
- Except for a party's own negligence or willful misconduct, neither party's liability under this agreement exceeds the total fee paid, and neither party is liable for indirect or consequential damages.
- Performers will conduct themselves professionally and in accordance with the event's guidelines. If guest behavior compromises safety or disrupts the performance, White Rabbit LA may conclude the performance early without refund.

Force Majeure:
Neither party is liable for failure to perform due to fire, flood, earthquake, severe weather, power failure, venue closure, evacuation, public health order, or government restriction. We will work toward a rescheduled date within 12 months and apply the deposit to it. If no date can be agreed, the deposit is refunded less documented costs already incurred.

Insurance:
Commercial general liability of $1,000,000 per occurrence and $2,000,000 general aggregate, with $300,000 damage to rented premises, written by Evanston Insurance Company (Markel) and placed through Specialty Insurance Agency. A blanket additional insured endorsement is in force: your venue or organization can be named on request, with a certificate issued within two business days.

Photography and Video:
White Rabbit LA may photograph or film the performance and audience reactions for portfolio and promotional use. Opt out in writing before the event. Venue and host restrictions are honored, and guests who ask not to be filmed will not be.


Contact Information:
For any questions, modifications, or special requests, please contact White Rabbit LA at:
Email: scott.syme@whiterabbitla.com
Office: (424) 394-1850
Cell: (650) 678-9428

By paying the deposit invoice, the client acknowledges and agrees to the terms outlined in this agreement.

Thank you for choosing White Rabbit LA!

CLIENT SIGNATURE: ${clientName}
DATE: ${signedDate}
`;
};

const SignAgreementModal = ({ open, onClose, tier, proposal, onSigned }: Props) => {
  const [clientName, setClientName] = useState(
    `${proposal.first_name || ""} ${proposal.last_name || ""}`.trim()
  );
  const [clientEmail, setClientEmail] = useState(proposal.recipient_email || "");
  // Host mailing address, so White Rabbit can send a letter. Required to sign.
  const [mailingStreet, setMailingStreet] = useState("");
  const [mailingApt, setMailingApt] = useState("");
  const [mailingCity, setMailingCity] = useState("");
  const [mailingState, setMailingState] = useState("");
  const [mailingZip, setMailingZip] = useState("");
  const [addressAttempted, setAddressAttempted] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [payInfo, setPayInfo] = useState<PayInfo | null>(null);
  const [payOption, setPayOption] = useState<"deposit" | "full" | null>(null);
  const [redirecting, setRedirecting] = useState(false);

  const [arrivalTime, setArrivalTime] = useState(() =>
    tier ? detectDefaultArrival(tier) : "30 minutes before show time"
  );
  const [startTime, setStartTime] = useState("");
  const [signedInfo, setSignedInfo] = useState<{ tierName: string; startTime: string; paymentChoice?: PaymentChoice } | null>(null);
  // Template v2 only: pay in full or the 50% deposit, chosen before signing.
  const [chosenPayment, setPaymentChoice] = useState<PaymentChoice>(DEFAULT_PAYMENT_CHOICE);
  const tierCents = tier ? parsePriceToCents(tier.price) : null;
  const isV2 = proposal.template_v2 === true;
  const offersPaymentChoice = proposal.template_v2 === true && !!tierCents;
  // Template v2 short notice: the event is seven days away or less, so pay in
  // full is the only option. An unreadable date keeps both options.
  const shortNotice = isV2 && isShortNoticeEvent(proposal.event_date);
  const paymentChoice: PaymentChoice = shortNotice ? "full" : chosenPayment;
  // Template v2 only: optional day-of details.
  const [dayOfArrival, setDayOfArrival] = useState("");
  const [dayOfContactName, setDayOfContactName] = useState("");
  const [dayOfContactPhone, setDayOfContactPhone] = useState("");
  const [dayOfParking, setDayOfParking] = useState("");
  const startTime12 = formatStartTime12h(startTime) || "";
  const [eventLocation, setEventLocation] = useState(proposal.venue || "");

  const addressComplete =
    mailingStreet.trim() !== "" &&
    mailingCity.trim() !== "" &&
    mailingState.trim() !== "" &&
    mailingZip.trim() !== "";

  const signedDate = useMemo(
    () =>
      new Date().toLocaleDateString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
      }),
    [open]
  );

  const startCheckout = useCallback(async (option: "deposit" | "full") => {
    setPayOption(option);
    setRedirecting(true);
    try {
      const res = await fetch(`${SUPABASE_URL}/functions/v1/invoice-api?action=checkout`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token: payInfo?.pay_token,
          option,
          environment: getStripeEnvironment(),
          origin: window.location.origin,
        }),
      });
      const data = await res.json();
      if (!data.url) throw new Error(data.error || "Could not start checkout.");
      window.location.href = data.url as string;
    } catch (e) {
      toast.error((e as Error).message);
      setRedirecting(false);
      setPayOption(null);
    }
  }, [payInfo]);


  if (!open || !tier) return null;

  // After a signing, closing the modal lets the page show its reserved state.
  const handleClose = () => {
    if (done && signedInfo) onSigned?.(signedInfo);
    onClose();
  };

  const agreementText = applyAgreementTerms(buildAgreement({
    clientName: clientName || "____________________",
    clientEmail,
    tier,
    proposal,
    signedDate,
    arrivalTime: arrivalTime.trim() || detectDefaultArrival(tier),
    performanceTime: startTime12,
    eventLocation: eventLocation.trim(),
  }), {
    omit_photography: proposal.omit_photography === true,
    special_terms: proposal.special_terms ?? null,
    template_v2: proposal.template_v2 === true,
    short_notice: shortNotice,
  });

  const submit = async () => {
    if (!clientName.trim()) return toast.error("Please type your full name.");
    if (!startTime || !START_TIME_RE.test(startTime)) return toast.error("Please choose a start time.");
    if (!agreed) return toast.error("Please check the box to agree to the terms.");
    if (!addressComplete) {
      setAddressAttempted(true);
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch(`${SUPABASE_URL}/functions/v1/proposals-api?action=sign`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          proposal_id: proposal.id || null,
          proposal_slug: proposal.slug || null,
          tier_name: tier.name,
          tier_price: tier.price,
          client_name: clientName.trim(),
          client_email: clientEmail.trim() || null,
          event_type: proposal.event_type,
          event_date: proposal.event_date,
          venue: proposal.venue,
          agreement_text: agreementText,
          performance_time: startTime12 || null,
          event_start_time: startTime,
          arrival_time: arrivalTime.trim() || detectDefaultArrival(tier),
          mailing_street: mailingStreet.trim(),
          mailing_apt: mailingApt.trim() || null,
          mailing_city: mailingCity.trim(),
          mailing_state: mailingState.trim(),
          mailing_zip: mailingZip.trim(),
          ...(offersPaymentChoice ? { payment_choice: paymentChoice } : {}),
          ...(isV2 ? {
            day_of: {
              arrival_time: dayOfArrival,
              contact_name: dayOfContactName.trim(),
              contact_phone: dayOfContactPhone.trim(),
              parking_notes: dayOfParking.trim(),
            },
          } : {}),
        }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || "Sign failed");
      setPayInfo({
        pay_token: j.pay_token ?? null,
        total_cents: j.total_cents ?? null,
        deposit_cents: j.deposit_cents ?? null,
        pay_url: j.pay_url ?? null,
        payment_choice: offersPaymentChoice && (j.payment_choice === "full" || j.payment_choice === "deposit")
          ? j.payment_choice
          : null,
      });
      setSignedInfo(offersPaymentChoice
        ? { tierName: tier.name, startTime, paymentChoice: j.payment_choice === "full" || j.payment_choice === "deposit" ? j.payment_choice : paymentChoice }
        : { tierName: tier.name, startTime });
      setDone(true);
      toast.success("Agreement signed, check your email for a copy.");
    } catch (e) {
      toast.error((e as Error).message);
    }
    setSubmitting(false);
  };

  return (
    <div className="fixed inset-0 z-[100] bg-forest-dark/80 backdrop-blur-sm flex items-start md:items-center justify-center p-4 overflow-y-auto">
      <div className="bg-cream text-forest-dark w-full max-w-2xl my-8 relative">
        <button
          onClick={handleClose}
          className="absolute top-4 right-4 text-forest-dark/60 hover:text-forest-dark"
          aria-label="Close"
        >
          <X className="w-5 h-5" />
        </button>

        {done && payInfo?.pay_token && !payOption ? (
          <div className="p-10 text-center">
            <CheckCircle2 className="w-14 h-14 text-gold mx-auto mb-5" />
            <p className="text-[11px] tracking-[0.4em] uppercase text-gold mb-3">Agreement Signed</p>
            <h2 className="font-serif font-light text-3xl mb-3">Now, let's hold your date.</h2>
            <p className="text-sm text-forest-dark/70 mb-7 max-w-md mx-auto">
              A copy of your agreement is on its way to your inbox. Securing your date takes about
              a minute, by bank transfer or card, whichever you prefer. The moment it lands, the
              evening is yours.
            </p>
            {payInfo.payment_choice ? (
              <div className="space-y-3 max-w-sm mx-auto">
                <button
                  onClick={() => startCheckout(payInfo.payment_choice as PaymentChoice)}
                  className="w-full bg-gold text-forest-dark py-4 text-xs tracking-[0.2em] uppercase hover:opacity-90"
                >
                  {payInfo.payment_choice === "full"
                    ? `Pay in full, ${money(payInfo.total_cents ?? 0)}`
                    : `Pay the 50% deposit, ${money(payInfo.deposit_cents ?? 0)}`}
                </button>
              </div>
            ) : (
            <div className="space-y-3 max-w-sm mx-auto">
              <button
                onClick={() => startCheckout("deposit")}
                className="w-full bg-gold text-forest-dark py-3.5 text-xs tracking-[0.2em] uppercase hover:opacity-90"
              >
                Reserve with 50% deposit, {money(payInfo.deposit_cents ?? 0)}
              </button>
              <button
                onClick={() => startCheckout("full")}
                className="w-full border border-forest-dark/30 py-3.5 text-xs tracking-[0.2em] uppercase hover:bg-white"
              >
                Pay in full, {money(payInfo.total_cents ?? 0)}
              </button>
            </div>
            )}
            <p className="mt-5 text-[11px] text-forest-dark/50">
              Prefer to pay later? The same link is waiting in your email.
            </p>
          </div>
        ) : done && payInfo?.pay_token && payOption ? (
          <div className="p-10 text-center">
            <Loader2 className="w-8 h-8 text-gold mx-auto mb-4 animate-spin" />
            <p className="text-sm text-forest-dark/70">Redirecting to secure checkout…</p>
          </div>

        ) : done ? (
          <div className="p-10 text-center">
            <CheckCircle2 className="w-14 h-14 text-gold mx-auto mb-5" />
            <p className="text-[11px] tracking-[0.4em] uppercase text-gold mb-3">Agreement Signed</p>
            <h2 className="font-serif font-light text-3xl mb-3">Signed.</h2>
            <p className="text-sm text-forest-dark/70 mb-6 max-w-md mx-auto">
              A copy of your agreement is in your inbox. I'll follow up shortly with your invoice
              to lock the date., Scott
            </p>
            <button
              onClick={handleClose}
              className="bg-forest-dark text-cream px-6 py-3 text-xs tracking-[0.2em] uppercase hover:opacity-90"
            >
              Close
            </button>
          </div>

        ) : (
          <div className="p-6 md:p-8">
            <p className="text-[11px] tracking-[0.4em] uppercase text-gold mb-3">Agreement</p>
            <h2 className="font-serif font-light text-2xl md:text-3xl mb-1">
              {tier.name}
            </h2>
            <p className="text-sm text-forest-dark/70 mb-5">
              {tier.price} · {proposal.event_type}
              {proposal.event_date ? ` on ${proposal.event_date}` : ""}
            </p>

            <div className="grid md:grid-cols-2 gap-3 mb-4">
              <label className="block">
                <span className="text-xs uppercase tracking-wider text-forest-dark/60">
                  Full legal name
                </span>
                <input
                  type="text"
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  className="mt-1 w-full border border-forest-dark/20 bg-white px-3 py-2.5 text-sm"
                  placeholder="Type your full name"
                  maxLength={200}
                />
              </label>
              <label className="block">
                <span className="text-xs uppercase tracking-wider text-forest-dark/60">
                  Email
                </span>
                <input
                  type="email"
                  value={clientEmail}
                  onChange={(e) => setClientEmail(e.target.value)}
                  className="mt-1 w-full border border-forest-dark/20 bg-white px-3 py-2.5 text-sm"
                  placeholder="you@example.com"
                  maxLength={200}
                />
              </label>
            </div>

            <div className="mb-4">
              <p className="text-xs uppercase tracking-wider text-forest-dark/60 mb-1">
                Your Mailing Address
              </p>
              <p className="text-[11px] text-forest-dark/50 mb-3">
                Your personal mailing address (not the event venue), so White Rabbit can send you a letter.
              </p>
              <div className="grid md:grid-cols-2 gap-3">
                <label className="block md:col-span-2">
                  <span className="text-xs uppercase tracking-wider text-forest-dark/60">
                    Street address
                  </span>
                  <input
                    type="text"
                    value={mailingStreet}
                    onChange={(e) => setMailingStreet(e.target.value)}
                    autoComplete="address-line1"
                    required
                    aria-required="true"
                    className="mt-1 w-full border border-forest-dark/20 bg-white px-3 py-2.5 text-sm"
                    placeholder="Street address"
                    maxLength={200}
                  />
                </label>
                <label className="block md:col-span-2">
                  <span className="text-xs uppercase tracking-wider text-forest-dark/60">
                    Apt / Suite
                  </span>
                  <input
                    type="text"
                    value={mailingApt}
                    onChange={(e) => setMailingApt(e.target.value)}
                    autoComplete="address-line2"
                    className="mt-1 w-full border border-forest-dark/20 bg-white px-3 py-2.5 text-sm"
                    placeholder="Optional"
                    maxLength={100}
                  />
                </label>
                <label className="block">
                  <span className="text-xs uppercase tracking-wider text-forest-dark/60">
                    City
                  </span>
                  <input
                    type="text"
                    value={mailingCity}
                    onChange={(e) => setMailingCity(e.target.value)}
                    autoComplete="address-level2"
                    required
                    aria-required="true"
                    className="mt-1 w-full border border-forest-dark/20 bg-white px-3 py-2.5 text-sm"
                    maxLength={100}
                  />
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <label className="block">
                    <span className="text-xs uppercase tracking-wider text-forest-dark/60">
                      State
                    </span>
                    <input
                      type="text"
                      value={mailingState}
                      onChange={(e) => setMailingState(e.target.value)}
                      autoComplete="address-level1"
                      required
                      aria-required="true"
                      className="mt-1 w-full border border-forest-dark/20 bg-white px-3 py-2.5 text-sm"
                      maxLength={100}
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs uppercase tracking-wider text-forest-dark/60">
                      ZIP
                    </span>
                    <input
                      type="text"
                      value={mailingZip}
                      onChange={(e) => setMailingZip(e.target.value)}
                      autoComplete="postal-code"
                      inputMode="numeric"
                      required
                      aria-required="true"
                      className="mt-1 w-full border border-forest-dark/20 bg-white px-3 py-2.5 text-sm"
                      maxLength={20}
                    />
                  </label>
                </div>
              </div>
              {addressAttempted && !addressComplete && (
                <p role="alert" className="mt-2 text-[11px] text-red-700">
                  Please add your mailing address (street, city, state, and ZIP) to sign.
                </p>
              )}
            </div>

            <div className="grid md:grid-cols-2 gap-3 mb-4">
              <label className="block">
                <span className="text-xs uppercase tracking-wider text-forest-dark/60">
                  Event Location
                </span>
                <input
                  type="text"
                  value={eventLocation}
                  onChange={(e) => setEventLocation(e.target.value)}
                  className="mt-1 w-full border border-forest-dark/20 bg-white px-3 py-2.5 text-sm"
                  placeholder="Venue name / address or TBA"
                  maxLength={200}
                />
              </label>
              <label className="block">
                <span className="text-xs uppercase tracking-wider text-forest-dark/60">
                  Start time
                </span>
                <input
                  type="time"
                  required
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="mt-1 w-full border border-forest-dark/20 bg-white px-3 py-2.5 text-sm"
                />
                <span className="mt-1 block text-[11px] text-forest-dark/50">
                  An approximate time is perfect. We can confirm closer to the date.
                </span>
              </label>
            </div>

            <label className="block mb-4">
              <span className="text-xs uppercase tracking-wider text-forest-dark/60">
                Arrival Time
              </span>
              <input
                type="text"
                value={arrivalTime}
                onChange={(e) => setArrivalTime(e.target.value)}
                className="mt-1 w-full border border-forest-dark/20 bg-white px-3 py-2.5 text-sm"
                placeholder="30 minutes before show time"
                maxLength={120}
              />
              <span className="mt-1 block text-[11px] text-forest-dark/50">
                Default: 30 min for walk-around close-up · 45 min for a seated show. Edit if agreed otherwise.
              </span>
            </label>


            {offersPaymentChoice && tierCents && (
              <fieldset className="mb-4">
                <legend className="text-xs uppercase tracking-wider text-forest-dark/60 mb-2">
                  How would you like to pay?
                </legend>
                <div className="space-y-2">
                  {paymentChoicesOffered(shortNotice).map((choice) => {
                    const selected = paymentChoice === choice;
                    return (
                      <label
                        key={choice}
                        className={`flex items-center gap-3 min-h-[56px] px-4 py-3 border cursor-pointer bg-white ${selected ? "border-forest-dark" : "border-forest-dark/20"}`}
                      >
                        <input
                          type="radio"
                          name="payment_choice"
                          value={choice}
                          checked={selected}
                          onChange={() => setPaymentChoice(choice)}
                          className="w-5 h-5 shrink-0 accent-forest-dark"
                        />
                        <span className="text-sm leading-snug text-forest-dark/90">
                          {paymentChoiceLabel(tierCents, choice)}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            )}

            {isV2 && (
              <fieldset className="mb-4">
                <legend className="text-xs uppercase tracking-wider text-forest-dark/60 mb-2">
                  Day-of details (optional)
                </legend>
                <div className="grid md:grid-cols-2 gap-3">
                  <label className="block md:col-span-2">
                    <span className="text-xs text-forest-dark/60">Venue access or load-in time, if there is one</span>
                    <input
                      type="time"
                      value={dayOfArrival}
                      onChange={(e) => setDayOfArrival(e.target.value)}
                      className="mt-1 w-full md:w-1/2 border border-forest-dark/20 bg-white px-3 py-2.5 text-sm"
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs text-forest-dark/60">On-site contact name</span>
                    <input
                      type="text"
                      value={dayOfContactName}
                      onChange={(e) => setDayOfContactName(e.target.value)}
                      className="mt-1 w-full border border-forest-dark/20 bg-white px-3 py-2.5 text-sm"
                      maxLength={DAY_OF_LIMITS.contact_name}
                      autoComplete="off"
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs text-forest-dark/60">On-site contact phone</span>
                    <input
                      type="tel"
                      value={dayOfContactPhone}
                      onChange={(e) => setDayOfContactPhone(e.target.value)}
                      className="mt-1 w-full border border-forest-dark/20 bg-white px-3 py-2.5 text-sm"
                      maxLength={DAY_OF_LIMITS.contact_phone}
                      autoComplete="off"
                    />
                  </label>
                  <label className="block md:col-span-2">
                    <span className="text-xs text-forest-dark/60">Parking or load-in notes</span>
                    <textarea
                      value={dayOfParking}
                      onChange={(e) => setDayOfParking(e.target.value)}
                      rows={2}
                      className="mt-1 w-full border border-forest-dark/20 bg-white px-3 py-2.5 text-sm"
                      maxLength={DAY_OF_LIMITS.parking_notes}
                    />
                  </label>
                </div>
                <p className="mt-2 text-[11px] text-forest-dark/50">{DAY_OF_SIGN_NOTE}</p>
              </fieldset>
            )}

            <div className="border border-forest-dark/15 bg-white/60 p-4 max-h-72 overflow-y-auto mb-4">
              <pre className="font-sans text-[13px] leading-[1.7] whitespace-pre-wrap text-forest-dark/90">
                {agreementText}
              </pre>
            </div>

            <label className="flex items-start gap-3 mb-5 cursor-pointer">
              <input
                type="checkbox"
                checked={agreed}
                onChange={(e) => setAgreed(e.target.checked)}
                className="mt-1 w-4 h-4 accent-forest-dark"
              />
              <span className="text-sm text-forest-dark/80">
                I have read and agree to the terms above. Typing my name serves as my
                electronic signature.
              </span>
            </label>

            <div className="flex flex-col sm:flex-row gap-3">
              <button
                onClick={submit}
                disabled={submitting}
                className="flex-1 bg-forest-dark text-cream py-3.5 text-xs tracking-[0.2em] uppercase hover:opacity-90 disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                Sign & Reserve · {tier.price}
              </button>
              <button
                onClick={onClose}
                className="px-6 py-3.5 text-xs tracking-[0.2em] uppercase border border-forest-dark/25 hover:bg-white"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default SignAgreementModal;
