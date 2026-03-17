import React from "react";
import Hero from "../Hero";

export default function page() {
  return (
    <div>
      <Hero
        primary="Who are we?"
        secondary="At Zorgo, we create websites for 
      restaurants and integrate our own online ordering system within the website."
      />
      {/* very intriguing intro paragraph about the company and the services we offer */}
      <div className="p-12 space-y-4">
          <div className="font-bold text-2xl">
            How does it work?
          </div>

          <div className="space-y-1">
            For no charge, we will create a website for your restaurant and provide you with a complimentary tablet to handle orders. We are able to maintain this service by taking a 2% fee from each order we handle.
          </div>
      </div>

      <div className="pattern bg-repeat h-40"></div>
      <div className="border-t-8 border-purple-500"></div>
      
      <div className="p-12 space-y-4">
          <div className="font-bold text-2xl">
            Who runs the show?
          </div>

          <div className="space-y-1">
            We are a team of three guys who develop and maintain the Zorgo online ordering system and creating/maintaing beautiful websites for your restaurant!
          </div>
      </div>

    </div>
  );
}
