"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { gsap } from "gsap";
import { SplitText, ScrollTrigger } from "gsap/all";

const products = {
  "pos": {
    "title":"An Efficent POS System",
    "desc":"The Zorgo POS gives restaurants a simple, organized way to view and manage orders across one or multiple locations, with clear displays and easy filtering between active and past tickets. With seamless device management for printers and other hardware, it keeps operations running smoothly from a single interface.",
  },

  "kiosk": {
    "title":"A User-Friendly Kiosk",
    "desc":"The Zorgo Kiosk offers a sleek, intuitive ordering experience that makes it easy for customers to browse, customize, and check out smoothly. With built-in customer recognition, it personalizes each visit and helps restaurants identify and reward their most loyal guests.",
  },

  "kds": {
    "title":"An Organized Kitchen Display",
    "desc":"The Zorgo Kitchen Display System streamlines back-of-house operations by organizing orders clearly and allowing cooks to manage them with quick, intuitive gestures. With customizable layouts and real-time item tracking, it keeps kitchens efficient, focused, and always aware of what needs to be prepared next.",
  }
}

function ProductCard({product}: {product:string}) {
    return (
        <div className="border-[rgba(0,0,0,0.1)] border-[2px] flex items-center w-fit mx-auto p-7 rounded-[20px] mb-5 shadow-sm">
                <Image alt="device render" src={`/product-renders/${product}-no-bg.png`} width={1000} height={1000} className="w-[400px] mr-20"/>
                <div className="w-[400px]">
                  <p className="text-[30px] text-[rgb(75,75,100)] font-bold mb-4">{products[product]["title"]}</p>
                  <p className="text-[16px] text-[rgba(75,75,100,.75)] mb-6">{products[product]["desc"]}</p>
                  <Link href={"/" + product}>
                    <div className="w-[170px] p-1 pl-3 rounded-[10px] ml-auto bg-[rgb(75,75,100)] shadow-[0_0_50px_rgba(153,67,233,0.5)] flex justify-between items-center">
                      <p className="text-white text-[16px] font-semibold">Learn More</p>
                      <Image alt="right icon" src="right-circle.svg" width={30} height={30} className="w-[30px]"/>
                    </div>
                    
                  </Link>
                </div>
        </div>
    )
}

export default function Page() {
  
  return (
    <div>

      <div className="h-[200px]"></div>

      <div className="flex justify-center">

        <div className="w-[550px]">
          <p className="text-[60px] text-[rgb(75,75,100)] font-semibold ml-[-10px]">One Ecosystem</p>
          <p className="text-[20px] text-[rgb(75,75,100)] w-[400px] mb-12">to run your entire restaurant. You make the food, we’ll worry about the technology.</p>
          <Link className="text-[20px] text-white font-semibold bg-[rgb(153,67,233)] p-3 px-12 rounded-[15px] shadow-[0_0_50px_rgba(153,67,233,0.5)]" href={"/contact"}>Get in contact</Link>
        </div>

        <Image alt="kiosk device render" src={"/product-renders/kiosk-home.png"} width={1000} height={1000} className="w-[500px]"/>

      </div>

      <div className="h-[300px]"></div>

      <p className="text-center text-[50px] text-[rgb(75,75,100)] font-semibold">Our Product Line</p>
      <p className="text-center text-[rgba(75,75,100,.75)] text-[20px]">From the counter to the kitchen, Zorgo products <br/> help every step of the way.</p>
      
      <div className="h-[100px]"></div>
      
      <ProductCard product="pos"/>
      <ProductCard product="kiosk"/>
      <ProductCard product="kds"/>

      <div className="h-[300px]"></div>

      <p className="text-center text-[50px] text-[rgb(75,75,100)] font-semibold">One Dashboard</p>
      <p className="text-center text-[rgba(75,75,100,.75)] text-[20px]">Sign in and manage your entire restaurant right here, all in one place.</p>
      
    
      <div className="h-[300px]"></div>
    </div>
  );
}