import { useCallback, useEffect, useRef } from "react";
import { trackEvent } from "@/lib/analytics";

type Params = Record<string, string | number>;

// PostHog is intentionally disabled on private proposal pages.
// Use the site's existing GA4 helper, which is also available here.
const pending: { event: string; params: Params }[] = [];
let timer: number | undefined;
let waited = 0;

function declined() {
  try {
    return localStorage.getItem("wr-cookie-consent") === "declined";
  } catch {
    return false;
  }
}

function flush() {
  if (declined()) {
    pending.length = 0;
    return;
  }
  if (typeof window.gtag !== "function") return;
  while (pending.length) {
    const item = pending.shift()!;
    try {
      trackEvent(item.event, item.params);
    } catch {
      // Analytics must never interrupt navigation or proposal actions.
    }
  }
}

function send(event: string, params: Params) {
  if (typeof window === "undefined" || declined()) return;
  if (pending.length >= 100) pending.shift();
  pending.push({ event, params });
  flush();
  if (pending.length && timer === undefined) {
    waited = 0;
    timer = window.setInterval(() => {
      waited += 250;
      flush();
      if (!pending.length || waited >= 15000) {
        window.clearInterval(timer);
        timer = undefined;
        pending.length = 0;
      }
    }, 250);
  }
}

export function useJourneyAnalytics(proposalSlug: string, curtainOpen: boolean) {
  const visited = useRef<{ slug: string; rooms: Set<string> }>({ slug: proposalSlug, rooms: new Set() });

  useEffect(() => {
    if (visited.current.slug !== proposalSlug) {
      visited.current = { slug: proposalSlug, rooms: new Set() };
    }
    if (!curtainOpen || typeof IntersectionObserver === "undefined") return;

    const pageRoot = document.querySelector(".hj-root");
    if (!pageRoot) return;
    const rooms = [...pageRoot.querySelectorAll<HTMLElement>('section[id^="room-"]')];
    const seen = visited.current.rooms;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          // Ignore a room that only barely touches the viewport edge.
          const minVisible = Math.min(120, entry.boundingClientRect.height * 0.5, window.innerHeight * 0.2);
          if (entry.intersectionRect.height < minVisible) continue;
          const id = entry.target.id;
          if (seen.has(id)) continue;
          seen.add(id);
          observer.unobserve(entry.target);
          send("proposal_section_viewed", {
            room_id: id,
            room_order: rooms.findIndex((room) => room.id === id) + 1,
            proposal_slug: proposalSlug,
          });
        }
      },
      { threshold: [0, 0.01, 0.03, 0.05, 0.1, 0.2, 0.35, 0.5, 0.75, 1] }
    );

    for (const room of rooms) {
      if (!seen.has(room.id)) observer.observe(room);
    }
    return () => observer.disconnect();
  }, [proposalSlug, curtainOpen]);

  return useCallback(
    (index: number, url: string) => {
      send("proposal_reel_click", {
        reel_index: index,
        reel_url: url.split("?")[0],
        proposal_slug: proposalSlug,
        transport_type: "beacon",
      });
    },
    [proposalSlug]
  );
}
