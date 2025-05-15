import React from "react";
import Hero from "../Hero";

export default function page() {
  return (
    <div>
      <Hero
        primary="Wanna talk?"
        secondary="Reach us at any time by contacting clawsorgo@gmail.com"
      />
      <div className="pattern bg-repeat h-40"></div>
      <div className="border-t-8 border-purple-500"></div>

    </div>
  );
}