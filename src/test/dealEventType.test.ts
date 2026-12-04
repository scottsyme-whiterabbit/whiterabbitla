import { describe, expect, it } from "vitest";
import { mapDealEventType } from "../../supabase/functions/_shared/deal-event-type";

describe("mapDealEventType", () => {
  it("maps quiz event ids first", () => {
    expect(mapDealEventType("Wedding", "wedding")).toBe("wedding");
    expect(mapDealEventType("Corporate Event", "corporate")).toBe("corporate");
    expect(mapDealEventType("Private Party", "private")).toBe("private_party");
    expect(mapDealEventType("Private Magic Show", "parlor")).toBe("parlor_show");
    expect(mapDealEventType("Something Else", "other")).toBe("other");
  });

  it("maps clean quiz labels without an id", () => {
    expect(mapDealEventType("Wedding")).toBe("wedding");
    expect(mapDealEventType("Corporate Event")).toBe("corporate");
    expect(mapDealEventType("Private Party")).toBe("private_party");
    expect(mapDealEventType("Private Magic Show")).toBe("parlor_show");
    expect(mapDealEventType("Something Else")).toBe("other");
  });

  it("tolerates the earlier doubled Label (Format) strings", () => {
    expect(mapDealEventType("Wedding (Wedding)")).toBe("wedding");
    expect(mapDealEventType("Corporate Event (Corporate)")).toBe("corporate");
    expect(mapDealEventType("Private Party (Private)")).toBe("private_party");
    expect(mapDealEventType("Private Magic Show (Private Magic Show)")).toBe("parlor_show");
    expect(mapDealEventType("Something Else (Private)")).toBe("other");
  });

  it("still maps Contact page wording, and leaves unknown free text as other", () => {
    expect(mapDealEventType("Wedding")).toBe("wedding");
    expect(mapDealEventType("corporate event")).toBe("corporate");
    expect(mapDealEventType("Corporate")).toBe("corporate");
    expect(mapDealEventType("Private Party")).toBe("private_party");
    expect(mapDealEventType("Parlor Show")).toBe("parlor_show");
    expect(mapDealEventType("Holiday Party")).toBe("other");
    expect(mapDealEventType("Birthday")).toBe("other");
    expect(mapDealEventType("")).toBe("other");
  });

  it("prefers a known id even if the label is unusual", () => {
    expect(mapDealEventType("Holiday Party", "wedding")).toBe("wedding");
  });
});