"use client";

import { useState } from "react";
import Image from "next/image";
import { Menu } from "iconoir-react";
import { useRouter } from "next/navigation";

export default function Navbar() {

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const router = useRouter();

  return (
    <div className="bg-[#1d1d1e] mx-auto">
      <div className=" w-full h-[100px] flex flex-row">

        <div className="flex-1">

          <div className=""
            onClick={() => router.push("/")}>

            <Image
              src="/static/assets/logo.png"
              alt="Frontera Grill"
              height={160}
              width={160}
              className="object-contain h-full w-auto transition-all duration-300
					hover:cursor-pointer hover:scale-110"
            />
          </div>


        </div>

        <div className="flex-1" />


        <div className=" flex-1 content-center justify-center items-center flex flex-row">

          <div className="transition-all duration-300
					hover:cursor-pointer hover:scale-110"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}>
            <Menu
              width={48}
              height={48}
              strokeWidth={3}
              color="#E1515A"
            />

          </div>

        </div>

      </div>

    </div>
  );
}
