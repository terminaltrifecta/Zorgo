"use client";

import Image from "next/image";
import styles from "./page.module.css";
import HeroCarousel from "./components/HeroCarousel/HeroCarousel";
import Tab from "./components/Tab/Tab";
import CardTab from "./components/CardTab/CardTab";
import { useEffect } from "react";
import { initializeMenu } from "./utils/menuUtils";
import { useAppSelector, useAppDispatch } from "@/lib/hooks";
import { RootState } from "@/lib/store";

export default function Home() {
  const menu = useAppSelector((state: RootState) => state.menu);
  const dispatch = useAppDispatch();

  useEffect(() => {

      initializeMenu(dispatch);
    
  }, []);

  return (
    <>
      <div className="d-grid gap-3">
      {/* <HeroCarousel /> */}
      <div className="h-screen flex items-center justify-center py-20 px-4 bg-gray-100">
        <p className="text-2xl md:text-3xl text-center font-semibold text-gray-800">
          This website will be under maintainence on 10/8/2025. Sorry for any inconvinience 🙁
        </p>
      </div>
        <Tab
          text="Carne Asada Fries. They're absolutely delicious."
          textRight="true"
          img="/static/assets/home/fries.jpg"
        />
        <Tab
          text="Enjoy real Mexican from the comfort of your home with online delivery services. You can find us anywhere!"
          textRight="false"
          img="/static/assets/home/delivery.jpg"
        />
        <CardTab
          img1="/static/assets/slideshow/img1.png"
          hdr1="Chicken Tacos"
          img2="/static/assets/home/carnetacos.jpg"
          hdr2="Carne Asada Tacos"
          img3="/static/assets/home/barriatacos.jpg"
          hdr3="Birria Tacos"
        />
        <Tab
          text="Love what you see? Take everything home with our quick carry-out."
          textRight="false"
          img="/static/assets/home/carryout.jpg"
        />
        <Tab
          text="We have amazing deals as well! $10 for 5 of the same taco on Sunday, and a special $2 per street taco on Taco Tuesdays!"
          textRight="true"
          img="/static/assets/home/tacosdeal.jpeg"
        />
        <Tab
          text="Like what you see? Come and try our birria tacos today!"
          textRight="false"
          img="/static/assets/home/amigosTacos.jpg"
        />
        <Tab
          text="Be sure to try our lunch combo! It comes 2 tacos, rice and beans, a can of pop, and chips and salsa! All for $12!"
          textRight="true"
          img="/static/assets/home/riceandbeans.jpg"
        />
      </div>
    </>
  );
}
