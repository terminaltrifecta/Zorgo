"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);
export default function Page() {
  useEffect(() => {
    gsap
      .timeline()
      .set(".zorgo", {
        y: "60dvh",
      })
      .to(".zorgo", {
        y: 0,
        delay: 1,
        stagger: 0.05,
        duration: 0.4,
        ease: "power2.inOut",
      })
      .to(".zorgo", {
        fontSize: "16rem",
        stagger: 0.05,
        duration: 0.4,
        ease: "power2.inOut",
        fontWeight: 900,
        color: "#6636BF",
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
        markers: true,
      },
    });
  }, []);

  return (
    <div>
      <div className="-z-10 h-[90dvh] min-h-48 w-full flex justify-center items-center text-9xl font-extrabold tracking-wide text-zirple-100">
        <div className="zorgo">Z</div>
        <div className="zorgo">O</div>
        <div className="zorgo">R</div>
        <div className="zorgo">G</div>
        <div className="zorgo">O</div>
      </div>
      <div className="mainhero flex flex-col _hero lg:flex-row">
        <div className="h-2/5 lg:w-2/5 px-16 pt-16 space-y-6">
          <div className="font-semibold text-6xl tracking-wider w-fit typed-out">
            All in one.
          </div>
          <div className="font-light tracking-wide text-2xl">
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
