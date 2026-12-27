// A vintage hotel key on a tasselled fob, drawn in fine gold line.
// Sits quietly above the reservation stationery, like a key left at the desk.
// Decorative only.

const HotelKeyMotif = ({ className = "" }: { className?: string }) => (
  <svg
    viewBox="0 0 120 150"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.1"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className={"text-gold " + className}
  >
    {/* Tassel */}
    <path d="M60 4v10" opacity="0.8" />
    <path d="M54 14h12l3 7H51l3-7Z" opacity="0.85" />
    <path d="M52 21c-1 8-2 15-3 22M56 21c-.5 8-.8 15-1 22M60 21v22M64 21c.5 8 .8 15 1 22M68 21c1 8 2 15 3 22" opacity="0.7" />
    <path d="M49 43h22" opacity="0.8" />
    {/* Cord from tassel to fob ring */}
    <path d="M60 43c0 6-4 8-4 13" opacity="0.7" />
    {/* Fob ring */}
    <circle cx="56" cy="64" r="8" opacity="0.9" />
    <circle cx="56" cy="64" r="4.5" opacity="0.45" />
    {/* Key, hanging at a slight angle */}
    <g transform="rotate(18 56 72)">
      <circle cx="56" cy="84" r="11" opacity="0.95" />
      <circle cx="56" cy="84" r="5" opacity="0.6" />
      <path d="M56 95v40" opacity="0.95" />
      <path d="M56 124h9M56 131h6" opacity="0.95" />
      <path d="M53 98v32" opacity="0.35" />
    </g>
  </svg>
);

export default HotelKeyMotif;
