"use client";

import "bootstrap/dist/css/bootstrap.css";
import React from "react";
import Tab from "../components/Tab/Tab";
import ImageOverlay from "../components/ImageOverlay/ImageOverlay";

export default function About() {
  return (
    <div className="d-grid gap-3">
      <ImageOverlay
        text="About"
        img="/static/assets/IMG_6048.jpg"
      />
      <Tab
        text="We treat each and every guest here like family. Pick any item from our large menu and expect the best of the best. Authentic recipes passed down through generations."
        textRight="true"
        img="/static/assets/IMG_6049.jpg"
      />
      <Tab
        text="We take pride in our authenticity. We establish and maintain a clean and welcoming environment. Our objective is to deliver memorable, enjoyable experiences and memories!"
        textRight="false"
        img="/static/assets/IMG_6046.jpg"
      />
      <Tab
        text="You won't believe the food you eat here. When we say authentic, we're not playing around. This is Mexican like you've never had before. But don't take our word for it; come by and taste the flavors for yourself!"
        textRight="true"
        img="/static/assets/IMG_6042.jpg"
      />
    </div>
  );
}
