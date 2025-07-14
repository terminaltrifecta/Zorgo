"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { gsap } from "gsap";
import { SplitText, ScrollTrigger } from "gsap/all";

export default function Page() {
  gsap.registerPlugin(ScrollTrigger, SplitText);

  useEffect(() => {
    let mm = gsap.matchMedia();

    const splitText = new SplitText(".zorgo", { type: "chars" });
    const chars = splitText.chars;

    mm.add("(min-width: 1024px)", () => {
      gsap
        .timeline()
        .set(chars, {
          y: "60dvh",
        })
        .to(chars, {
          y: 0,
          delay: 1,
          stagger: 0.05,
          duration: 0.4,
          ease: "power2.inOut",
        })
        .to(chars, {
          fontSize: "16rem",
          stagger: 0.05,
          duration: 0.4,
          ease: "power2.inOut",
          fontWeight: 900,
          color: "#6636BF",
        });
    });

    mm.add("(max-width: 1023px)", () => {
      gsap
        .timeline()
        .set(chars, {
          y: "60dvh",
        })
        .to(chars, {
          y: 0,
          delay: 1,
          stagger: 0.05,
          duration: 0.4,
          ease: "power2.inOut",
        })
        .to(chars, {
          fontSize: "8rem",
          stagger: 0.05,
          duration: 0.4,
          ease: "power2.inOut",
          fontWeight: 900,
          color: "#6636BF",
        });
    });

    // Using gsap.set to explicitly hide the element initially
    gsap.set(".typed-out", { opacity: 0, y: 50 });

    // Using gsap.to to animate from the initial state to the visible state
    gsap.to(".typed-out", {
      opacity: 1,
      y: 0,
      duration: 0.6,
      ease: "power2.out",
      scrollTrigger: {
        trigger: ".typed-out",
        start: "top 80%",
        end: "bottom 20%",
        toggleActions: "play none none none",
        // markers: true,
      },
    });
  }, []);

  return (
    <div>
      <div className="zorgo -z-10 h-[90dvh] min-h-48 w-full flex justify-center items-center text-2xl lg:text-9xl font-extrabold tracking-wide text-zirple-100">
        ZORGO
      </div>
      <div className="mainhero flex flex-col _hero lg:flex-row">
        <div className="h-2/5 lg:w-2/5 px-16 pt-16 space-y-6">
          <div className="font-semibold text-6xl tracking-wider w-fit typed-out">
            All in one.
          </div>
          <div className="typed-out font-light tracking-wide text-2xl">
            No problem! Build your next site with Zorgo and get an online
            ordering system out the box!
          </div>
          <div className="btn btn-primary btn-wide">
            <Link href="/contact">Contact us</Link>
          </div>
        </div>
        <div className="h-3/5 lg:h-full lg:w-3/5 pattern bg-repeat" />
      </div>
    </div>
  );
}
