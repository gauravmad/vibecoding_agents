"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(ScrollTrigger, useGSAP);

/**
 * Hero choreography: word-by-word headline entrance, then scroll parallax —
 * the hologram drifts and the copy sinks as the story begins. Renders nothing.
 */
export function HeroFx() {
  useGSAP(() => {
    const mm = gsap.matchMedia();

    mm.add("(prefers-reduced-motion: reduce)", () => {
      gsap.set("#hero .hero-word", { autoAlpha: 1, y: 0, rotateX: 0 });
    });

    mm.add("(prefers-reduced-motion: no-preference)", () => {
      gsap.fromTo(
        "#hero .hero-word",
        { autoAlpha: 0, y: 48, rotateX: -50 },
        {
          autoAlpha: 1,
          y: 0,
          rotateX: 0,
          duration: 0.9,
          ease: "power3.out",
          stagger: 0.065,
          delay: 0.12,
        }
      );

      // depth on exit: scene floats slower than the page, copy sinks away
      gsap.to("#hero-scene", {
        y: -110,
        rotate: -2,
        ease: "none",
        scrollTrigger: { trigger: "#hero", start: "top top", end: "bottom top", scrub: 0.6 },
      });
      gsap.to("#hero-copy", {
        y: 70,
        autoAlpha: 0.15,
        ease: "none",
        scrollTrigger: { trigger: "#hero", start: "30% top", end: "bottom top", scrub: 0.6 },
      });
      gsap.to("#hero .vc-grid-bg", {
        backgroundPosition: "0px 260px",
        ease: "none",
        scrollTrigger: { trigger: "#hero", start: "top top", end: "bottom top", scrub: true },
      });
    });
  });

  return null;
}
