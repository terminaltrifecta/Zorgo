import Image from "next/image";
import React from "react";

function Hero(props:any) {
  return (
    <div className="flex flex-col _hero lg:flex-row outline outline-8 outline-purple-500 -outline-offset-8">
      <div className="h-2/5 lg:w-2/5 px-16 pt-16 space-y-6">
        <div className="font-semibold text-6xl tracking-wider w-fit typed-out">
          {props.primary}
        </div>
        <div className="font-light tracking-wide text-2xl">
          {props.secondary}
        </div>
      </div>
      <div className="h-3/5 lg:h-full lg:w-3/5 pattern bg-repeat"/>
    </div>
  );
}

export default Hero;
