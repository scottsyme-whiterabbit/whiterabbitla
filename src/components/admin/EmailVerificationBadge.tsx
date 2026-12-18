// Small pill showing the MillionVerifier result for an email address.
// Display only: it never changes sending, pausing or any stored value.

const NEUTRAL = { label: "Unverified", title: "Unverified", tone: "bg-muted/20 text-muted-foreground border border-border" };
const GREEN = "bg-emerald-500/10 text-emerald-400/90 border border-emerald-500/20";

const BADGES: Record<string, { label: string; title: string; tone: string }> = {
  ok: { label: "Verified", title: "Verified (Good)", tone: GREEN },
  verified: { label: "Verified", title: "Verified (Apollo)", tone: GREEN },
  catch_all: { label: "Catch-all", title: "Catch-all (Risky)", tone: "bg-amber-500/10 text-amber-400/90 border border-amber-500/20" },
  unknown: { label: "Unknown", title: "Unknown (Risky)", tone: "bg-amber-700/10 text-amber-300/70 border border-amber-600/20" },
  invalid: { label: "Invalid", title: "Invalid (Bad)", tone: "bg-red-500/10 text-red-400/90 border border-red-500/20" },
};

interface EmailVerificationBadgeProps {
  status?: string | null;
  className?: string;
}

const EmailVerificationBadge = ({ status, className = "" }: EmailVerificationBadgeProps) => {
  const key = (status ?? "").trim().toLowerCase();
  const badge = Object.prototype.hasOwnProperty.call(BADGES, key) ? BADGES[key] : NEUTRAL;
  return (
    <span
      title={badge.title}
      aria-label={badge.title}
      className={`inline-flex items-center align-middle shrink-0 whitespace-nowrap px-1.5 py-0.5 text-[9px] font-sans tracking-wider uppercase ${badge.tone} ${className}`}
    >
      {badge.label}
    </span>
  );
};

export default EmailVerificationBadge;
