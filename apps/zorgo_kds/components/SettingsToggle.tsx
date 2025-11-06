"use client";

import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";

interface SettingsToggleProps {
  toggleValue: (value: boolean) => void;
  val: boolean;
}

export default function SettingsToggle(props: SettingsToggleProps) {

  return (
  
    <button 
      className={"w-[70px] h-[40px] flex  rounded-[100px] p-[5px] " + 
      (props.val
        ? "bg-[rgb(153,67,233)] justify-end"
        : "bg-[rgb(222,222,222)] justify-start")
      }
      onClick={() => {props.toggleValue(!props.val)}}>

      <motion.div 
        className="bg-[white] rounded-[30px] w-[30px] h-[30px] shadow-lg"
        layout
        transition={{ type: "spring", stiffness: 500, damping: 30 }}></motion.div>

    </button>
  
  )
  

}
