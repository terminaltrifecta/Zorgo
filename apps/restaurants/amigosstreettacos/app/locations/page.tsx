"use client";

import React from "react";
import IframeTab from "../components/IframeTab/IframeTab";
import ImageOverlay from "../components/ImageOverlay/ImageOverlay";

export default function Locations() {
  return (
    <div className="d-grid gap-3 bg">
      <ImageOverlay
        text="locations"
        img="/static/assets/amigosstreettacos.jpg"
      />
      <IframeTab
        iframeLink="https://storage.googleapis.com/maps-solutions-11tkqrymig/locator-plus/xhug/locator-plus.html"
        iframeWidth="1000"
        iframeHeight="1000"
        loading="lazy"
        text="Come and visit any of our four locations. We're waiting."
      />
    </div>
  );
}
