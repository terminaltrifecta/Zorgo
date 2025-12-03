"use client";

import React, { useEffect, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { gsap } from "gsap";
import { SplitText, ScrollTrigger } from "gsap/all";
gsap.registerPlugin(ScrollTrigger);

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
        <div className="border-[rgba(0,0,0,0.1)] border-[2px] md:flex md:items-center  w-[80%] md:w-fit mx-auto p-7 rounded-[20px] mb-5 shadow-sm">
                <Image alt="device render" src={`/product-renders/${product}-no-bg.png`} width={1000} height={1000} className="w-[400px] mb-10 md:mb-0 md:mr-20"/>
                <div className="md:w-[400px]">
                  <p className="text-[30px] text-[rgb(75,75,100)] font-bold mb-4">{products[product]["title"]}</p>
                  <p className="text-[16px] text-[rgba(75,75,100,.75)] mb-6">{products[product]["desc"]}</p>
                  <Link href={"/" + product}>
                    <div className="transition duration-250 hover:translate-y-[-2px] w-[170px] p-1 pl-3 rounded-[10px] ml-auto bg-[rgb(75,75,100)] shadow-[0_0_50px_rgba(153,67,233,0.5)] hover:bg-[rgb(153,67,233)] flex justify-between items-center">
                      <p className="text-white text-[16px] font-semibold">Learn More</p>
                      <Image alt="right icon" src="right-circle.svg" width={30} height={30} className="w-[30px]"/>
                    </div>
                    
                  </Link>
                </div>
        </div>
    )
}

export default function Page() {

  const animationRefs = useRef<Array<HTMLDivElement | null>>([]);


    useEffect(() => {

      ScrollTrigger.getAll().forEach(trigger => trigger.kill());
    
      animationRefs.current.forEach((el) => {
        if (el) {
          gsap.fromTo(el, 
            { opacity: .0, y: 50},
            {
              opacity: 1,
              y: 0,
              duration: 1,
              scrollTrigger: {
                trigger: el,
                start: "top 85%",
                toggleActions: "play none none none"
              }
            }
          );
        }
      });
    }, []);
  
  return (
    <div>

      <div className="md:h-[200px]"></div>

      <div ref={el => {animationRefs.current[0] = el;}} className="md:flex md:justify-center">

        <Image alt="kiosk device render" src={"/product-renders/kiosk-home.png"} width={1000} height={1000} className="md:hidden w-[400px] mx-auto my-20"/>
        
        <div className="w-[80%] mx-auto md:w-[550px] md:mx-0">
          <p className="text-[40px] md:text-[60px] text-[rgb(75,75,100)] font-semibold md:ml-[-10px]">One Ecosystem</p>
          <p className="text-[20px] text-[rgb(75,75,100)] md:w-[400px] mb-10">to run your entire restaurant. You make the food, we’ll worry about the technology.</p>
          <Link className="ml-auto md:mx-0 block w-fit text-[20px] text-white font-semibold bg-[rgb(153,67,233)] transition duration-250 hover:bg-[rgb(75,75,100)] hover:translate-y-[-2px] p-3 px-12 rounded-[15px] shadow-[0_0_50px_rgba(153,67,233,0.5)]" href={"/contact"}>Get in contact</Link>
        </div>

        <Image alt="kiosk device render" src={"/product-renders/kiosk-home.png"} width={1000} height={1000} className="hidden md:block w-[500px]"/>

      </div>

      <div className="h-[300px]"></div>

      <div ref={el => {animationRefs.current[1] = el;}}>
        <p className="w-[80%] mx-auto text-center text-[30px] md:text-[50px] text-[rgb(75,75,100)] font-semibold">Our Product Line</p>
        <p className="text-center text-[rgba(75,75,100,.75)] text-[20px] w-[80%] mx-auto">From the counter to the kitchen, Zorgo products <br className="hidden md:inline"></br> help every step of the way.</p>
      </div>

      <div className="h-[100px]"></div>
      
      <div ref={el => {animationRefs.current[2] = el;}}>
        <ProductCard product="pos"/>
      </div>

      <div ref={el => {animationRefs.current[3] = el;}}>
        <ProductCard product="kiosk"/>
      </div>

      <div ref={el => {animationRefs.current[4] = el;}}>
        <ProductCard product="kds"/>
      </div>


      <div className="h-[300px]"></div>

      <div ref={el => {animationRefs.current[5] = el;}}>
        <p className="w-[80%] mx-auto text-center text-[30px] md:text-[50px] text-[rgb(75,75,100)] font-semibold">One Dashboard</p>
        <p className="text-center text-[rgba(75,75,100,.75)] text-[20px] w-[80%] mx-auto">Join us and manage your entire restaurant right here, all in one place.</p>
      </div>

      <div className="h-[50px] md:h-[100px]"></div>
      
      <Image ref={el => {animationRefs.current[6] = el;}} alt="zorgo dashboard screenshot" src={"/product-screenshots/ztech.png"} width={1000} height={1000} className="w-[80%] md:w-[1000px] mx-auto shadow-md border-2 border-[rgba(0,0,0,0.1)] rounded-[15px]"/>

      <div className="w-[80%] md:w-[800px] mx-auto">
        <p className="text-[20px] text-[rgb(75,75,100)] my-12" >Edit your menu, create and schedule promotions, customize receipts, and more. Everything automatically syncs with Zorgo products. Get in contact with us and seamlessly integrate Zorgo into your restaurant as soon as possible.</p>
        <Link className="w-fit mx-auto block text-[20px] text-white font-semibold bg-[rgb(153,67,233)] transition duration-250 hover:bg-[rgb(75,75,100)] hover:translate-y-[-2px] p-3 px-12 rounded-[15px] shadow-[0_0_50px_rgba(153,67,233,0.5)]" href={"/contact"}>Get in contact</Link>
      </div>
      

      <div className="h-[100px]"></div>
    </div>
  );
}