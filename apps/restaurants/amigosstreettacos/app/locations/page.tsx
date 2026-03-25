"use client";
import React from "react";
import PageHeader from "../components/PageHeader";

// for iframe
const locations = [
  {
    name: "17 Mile",
    src: "https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3117.6221535326044!2d-83.05119429999999!3d42.580069099999996!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x8824ddc26671ae59%3A0xbc5062212fd67a8c!2sAmigos%20Street%20Tacos%2017%20Mile!5e1!3m2!1sen!2sus!4v1774221207231!5m2!1sen!2sus",
  },
  {
    name: "St. Clair Shores",
    src: "https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3123.6488969765965!2d-82.9005976!3d42.459396299999995!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x882529a760dc0e69%3A0x46fddf65a442b4b9!2sAmigos%20Street%20Tacos!5e1!3m2!1sen!2sus!4v1774221241458!5m2!1sen!2sus",
  },
  {
    name: "14 Mile",
    src: "https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3119.697117686222!2d-82.9926988!3d42.5385536!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x8824d982ee071965%3A0xce0216c13f172675!2sAmigos%20Street%20Tacos%2014%20mile!5e1!3m2!1sen!2sus!4v1774221259381!5m2!1sen!2sus",
  },
  {
    name: "Southgate",
    src: "https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3136.585956673448!2d-83.196125!3d42.199415599999995!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x883b3764d93f8b2b%3A0x4a922141ed1892b0!2sAmigos%20Street%20Tacos%20%26%20More!5e1!3m2!1sen!2sus!4v1774221280693!5m2!1sen!2sus",
  },
];

// this page should probably pull from our db once we store iframe links

function LocationCard({ name, src }: { name: string; src: string }) {
  return (
    <div className="flex flex-col w-full overflow-hidden rounded-lg shadow-lg md:w-2/3 mx-auto">
      <div className="relative h-16 flex items-center px-4  bg-amigosyellow text-white">
        <h2 className="relative z-10 text-2xl font-bold  tracking-widest uppercase drop-shadow-md">
          {name}
        </h2>
      </div>

      {/* map */}
      <iframe
        src={src}
        width="100%"
        height="400"
        style={{ border: 0, display: "block" }}
        allowFullScreen
        loading="lazy"
        referrerPolicy="no-referrer-when-downgrade"
      />
    </div>
  );
}



export default function Locations() {
  return (
    <div className="d-grid gap-8 bg">

      <PageHeader title="Our Locations" imageSrc="/static/assets/amigosstreettacos.jpg" />

      {locations.map((location) => (
        <LocationCard key={location.name} {...location} />
      ))}
    </div>
  );
}