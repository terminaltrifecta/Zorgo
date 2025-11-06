"use client";

import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";

interface SettingsNumberInputProps {
  updateValue: (value: number) => void;
  val: number;
}

export default function SettingsNumberInput(props: SettingsNumberInputProps) {

  return (
  
    <input 
      type="number"
      className="w-[80px] h-[40px] text-center text-[22px] font-semibold text-[rgb(75,75,100)] bg-gray-200 rounded-[10px] pl-[15px]"
      onChange={(e) => props.updateValue(parseInt(e.target.value))}
      value={props.val}
    />
  
  )
  

}
