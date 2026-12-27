import { DamaskFrame, damaskPanelStyle } from "@/components/proposal/DamaskPanel";

// Quiet passages between the cream stationery sections: a deep forest-green
// damask panel framed by a thin double antique-gold hairline, with nothing
// else in it. No ornaments, no room names.

export type HotelStage = "grounds" | "lobby" | "lounge" | "parlor";

interface HotelScrollBridgeProps {
  stage: HotelStage;
  into?: "green" | "cream";
}

const HotelScrollBridge = ({ stage, into = "green" }: HotelScrollBridgeProps) => {
  return (
    <div
      data-hotel-stage={stage}
      data-damask-panel="break"
      className={
        "relative overflow-hidden " +
        (stage === "grounds" ? "h-[220px] md:h-[320px]" : "h-[200px] md:h-[300px]")
      }
      style={damaskPanelStyle}
    >
      <DamaskFrame />
      {into === "cream" && (
        <span
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-[40%] z-[2]"
          style={{
            background:
              "linear-gradient(to bottom, hsl(var(--cream) / 0) 0%, hsl(var(--cream) / 0.14) 38%, hsl(var(--cream) / 0.55) 72%, hsl(var(--cream)) 100%)",
          }}
        />
      )}
    </div>
  );
};

export default HotelScrollBridge;
