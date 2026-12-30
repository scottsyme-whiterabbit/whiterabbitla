import { useEffect } from "react";

/**
 * Homepage restyle v2: hotel-style scroll reveals.
 * Marks each .wr-rs-room as it enters the viewport, once. Rooms already on
 * screen at load are shown straight away. Does nothing under reduced motion,
 * so content is never hidden. Renders no markup.
 */
const HomeRestyleReveal = () => {
  useEffect(() => {
    const main = document.querySelector<HTMLElement>("main.wr-restyle");
    if (!main) return;
    if (typeof IntersectionObserver === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const rooms = Array.from(main.querySelectorAll<HTMLElement>(".wr-rs-room"));
    const vh = window.innerHeight;
    rooms.forEach((room) => {
      const rect = room.getBoundingClientRect();
      const onScreen = rect.top < vh * 0.92 && rect.bottom > 0;
      room.setAttribute("data-rs-seen", onScreen ? "true" : "false");
    });
    main.classList.add("wr-rs-motion");

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          (entry.target as HTMLElement).setAttribute("data-rs-seen", "true");
          io.unobserve(entry.target);
        });
      },
      { threshold: 0.08, rootMargin: "0px 0px -10% 0px" },
    );
    rooms.forEach((room) => {
      if (room.getAttribute("data-rs-seen") !== "true") io.observe(room);
    });
    return () => {
      io.disconnect();
      main.classList.remove("wr-rs-motion");
    };
  }, []);
  return null;
};

export default HomeRestyleReveal;
