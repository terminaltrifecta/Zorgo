"use client";

import React from "react";
import AnimatedLink from "./animatedLink";
import { Button } from "@/components/ui/button";

export default function Navbar() {
  return (
    <div className="navbar bg-base-100 sticky top-0 z-50">
      <div className="navbar-start">
        <div className="dropdown">
          <div tabIndex={0} role="button" className="btn btn-ghost lg:hidden">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-5 w-5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                d="M4 6h16M4 12h8m-8 6h16"
              />
            </svg>
          </div>
          <ul
            tabIndex={0}
            className="menu menu-sm dropdown-content mt-3 z-[1] p-2 shadow bg-base-100 rounded-box w-52"
          >
            <li>
              <AnimatedLink href="/contact" label="Contact" />
            </li>
            <li>
              <AnimatedLink href="/about" label="About Us" />
            </li>
            <li>
              <AnimatedLink href="/about" label="Sign In" />
            </li>
          </ul>
        </div>
        <div className="btn btn-ghost text-xl">
          <AnimatedLink href="/" label="Zorgo" />
        </div>
      </div>
      <div className="navbar-end">
        <ul className="menu menu-horizontal px-1 hidden gap-1 lg:flex">
          <li>
            <AnimatedLink href="/contact" label="Contact" />
          </li>
          <li>
            <AnimatedLink href="/about" label="About Us" />
          </li>
          <li>
            <Button variant="secondary">Sign In</Button>
          </li>
        </ul>
      </div>
    </div>
  );
}
