import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import React from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";

vi.mock("@/lib/posthog", () => ({
  track: vi.fn(),
  optInPostHog: vi.fn(),
  optOutPostHog: vi.fn(),
}));
vi.mock("framer-motion", () => {
  const strip = ({ initial, animate, exit, transition, ...rest }: Record<string, unknown>) => rest;
  const Div = React.forwardRef<HTMLDivElement, Record<string, unknown>>((props, ref) =>
    React.createElement("div", { ...strip(props), ref }),
  );
  return { motion: { div: Div }, AnimatePresence: ({ children }: { children: React.ReactNode }) => <>{children}</> };
});

import CookieConsent from "@/components/CookieConsent";
import { BookingQuizProvider, useBookingQuiz } from "@/contexts/BookingQuizContext";
import { optInPostHog, optOutPostHog } from "@/lib/posthog";

const Controls = () => {
  const { openQuiz, closeQuiz } = useBookingQuiz();
  return (
    <>
      <button onClick={() => openQuiz()}>Open quiz</button>
      <button onClick={closeQuiz}>Close quiz</button>
      <CookieConsent />
    </>
  );
};

const mount = () => render(<BookingQuizProvider><Controls /></BookingQuizProvider>);
const elapse = () => act(() => { vi.advanceTimersByTime(2000); });
const banner = () => screen.queryByText("Your Privacy");
const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  localStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("cookie banner and booking quiz", () => {
  it.each([
    ["Accept", "accepted"],
    ["Decline", "declined"],
    ["Close cookie banner", "declined"],
  ])("hides during the quiz, returns without saving consent, and remembers %s", (choice, saved) => {
    mount();
    elapse();
    expect(banner()).toBeVisible();

    press("Open quiz");
    expect(banner()).not.toBeVisible();
    expect(localStorage.getItem("wr-cookie-consent")).toBeNull();
    expect(optInPostHog).not.toHaveBeenCalled();
    expect(optOutPostHog).not.toHaveBeenCalled();

    press("Close quiz");
    expect(banner()).toBeVisible();
    expect(localStorage.getItem("wr-cookie-consent")).toBeNull();

    press(choice);
    expect(banner()).toBeNull();
    expect(localStorage.getItem("wr-cookie-consent")).toBe(saved);
    if (saved === "accepted") {
      expect(optInPostHog).toHaveBeenCalledTimes(1);
      expect(optOutPostHog).not.toHaveBeenCalled();
    } else {
      expect(optOutPostHog).toHaveBeenCalledTimes(1);
      expect(optInPostHog).not.toHaveBeenCalled();
    }

    press("Open quiz");
    press("Close quiz");
    expect(banner()).toBeNull();

    cleanup();
    mount();
    elapse();
    expect(banner()).toBeNull();
  });

  it("stays hidden when its initial delay ends while the quiz is open", () => {
    mount();
    press("Open quiz");
    elapse();
    expect(banner()).not.toBeVisible();
    expect(localStorage.getItem("wr-cookie-consent")).toBeNull();
    press("Close quiz");
    expect(banner()).toBeVisible();
  });
});
