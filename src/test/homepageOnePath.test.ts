import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const read = (path: string) => readFileSync(resolve(process.cwd(), path), "utf8");
const homepage = read("src/pages/Index.tsx");
const mid = homepage.split("{/* Mid-page booking CTA */}")[1]?.split("{/* Photo Gallery */}")[0] ?? "";
const closing = homepage.split("{/* Final CTA */}")[1] ?? "";
const hero = homepage.split("{/* Hero */}")[1]?.split("{/* Rolling reviews, mobile placement")[0] ?? "";

const expectBookingControl = (section: string, label: string, location?: string) => {
  const control = section.match(/<(?:Button|button)\b[\s\S]*?<\/(?:Button|button)>/)?.[0] ?? "";
  expect(control).toMatch(/>\s*Check your date\s*<\//);
  expect(control).toContain(`track("hero_cta_clicked", { label: "${label}" });`);
  expect(control).toContain("openQuiz();");
  expect(control).toMatch(/onClick=\{\(\) => \{/);
  if (location) {
    expect(control).toContain(`trackCTAClick("Check your date", "${location}");`);
    expect(control.indexOf("trackCTAClick(")).toBeLessThan(control.indexOf("openQuiz();"));
  }
  expect(control.indexOf('track("hero_cta_clicked"')).toBeLessThan(control.indexOf("openQuiz();"));
  expect(control).not.toContain('to="/contact"');
};

describe("homepage booking CTA one path", () => {
  it("removes both shared persona quiz asks from the homepage", () => {
    expect(homepage).not.toMatch(/\b(?:QuizNudge|QuizCTA)\b/);
    for (const copy of ["Wondering If Magic Is Right for Your Event?", "Take the 35-second quiz", "Magic Guest Persona", "Start Quiz"]) {
      expect(homepage).not.toContain(copy);
    }
  });

  it("uses the approved mid-page ask and the hero booking quiz", () => {
    expect(mid).toContain("See whether your date is open.");
    expect(mid).toContain("Scott will confirm personally, usually within a few hours.");
    expectBookingControl(mid, "Check your date mid", "homepage_mid");
    expect(mid).not.toContain('to="/quiz"');
  });

  it("keeps the closing heading and replaces its contact link with the booking quiz", () => {
    expect(closing).toContain("An evening like this begins with a conversation.");
    expectBookingControl(closing, "Check your date footer", "homepage_footer");
    expect(closing).not.toMatch(/<Link\b/);
    expect(closing).not.toContain("Inquire");
  });

  it("preserves the hero tracking and booking quiz behavior", () => {
    expect(homepage).toContain("const { openQuiz } = useBookingQuiz();");
    expectBookingControl(hero, "Check your date");
  });

  it("keeps the shared persona quiz controls available for other pages", () => {
    const quizCTA = read("src/components/QuizCTA.tsx");
    const quizNudge = read("src/components/QuizNudge.tsx");
    expect(quizCTA).toContain('to="/quiz"');
    expect(quizCTA).toContain("Magic Guest Persona");
    expect(quizNudge).toContain("Take the 35-second quiz");
    expect(quizNudge).toContain('to="/quiz"');
  });

  it("preserves the Contact inquiry form and Planners quiz/contact behavior", () => {
    const contact = read("src/pages/Contact.tsx");
    const planners = read("src/pages/Planners.tsx");
    expect(contact).toContain('<form onSubmit={handleSubmit}');
    expect(contact).toContain('supabase.functions.invoke("send-inquiry"');
    expect(contact).toContain("<QuizCTA />");
    expect(planners).toContain('import QuizNudge from "@/components/QuizNudge";');
    expect(planners).toContain("<QuizNudge />");
    expect(planners).toContain('to="/contact"');
    expect(planners).toContain("onClick={openQuiz}");
  });

  it("adds no aggregate rating or dollar prices", () => {
    expect(homepage).not.toContain("aggregateRating");
    // The existing insurance coverage amounts are not package prices.
    expect(homepage.match(/\$\d[\d,.]*/g)).toEqual(["$1,000,000", "$2,000,000"]);
    expect(mid).not.toMatch(/\$\d/);
    expect(closing).not.toMatch(/\$\d/);
  });
});