"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(ScrollTrigger, useGSAP);

/**
 * Hero choreography: word-by-word headline entrance, then scroll parallax — the copy sinks
 * and the shader field drifts with it as the page begins. Renders nothing.
 */
export function HeroFx() {
  useGSAP(() => {
    const mm = gsap.matchMedia();

    mm.add("(prefers-reduced-motion: reduce)", () => {
      gsap.set("#hero .hero-word", { autoAlpha: 1, y: 0, rotateX: 0 });
    });

    mm.add("(prefers-reduced-motion: no-preference)", () => {
      /*
       * fromTo, and the from-state is set HERE rather than as an opacity-0 class on the spans.
       *
       * That ordering matters more than it looks: with the class, a browser that never runs
       * this file - JS disabled, a bundle that 404s, an error thrown earlier in the tree -
       * leaves the entire headline permanently invisible, and the headline is the whole
       * message. Setting the from-state from script means the failure mode is "the words do
       * not animate" instead of "there are no words". useGSAP runs in a layout effect, so
       * there is no flash of the un-animated state.
       */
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

      /*
       * Depth on exit. The field moves at roughly a third of the copy's rate and in the same
       * direction — the parallax reads as distance, which is the whole reason the light source
       * is a separate layer rather than painted into the section background.
       *
       * The hologram this used to move is gone; the field took its place as the thing with
       * depth behind the type.
       */
      gsap.to(".lp-veil", {
        y: -60,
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
