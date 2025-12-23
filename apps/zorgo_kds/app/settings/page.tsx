'use client';

import { useRouter } from 'next/navigation';
import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import SettingsToggle from '@/components/SettingsToggle';
import SettingsNumberInput from '@/components/SettingsNumberInput';
import Clock from '@/components/Clock';

import { AuthStore } from "@zorgo/universal/store/AuthStore";

export default function Settings() {
  const router = useRouter();

  const signInWithGoogle = AuthStore((state) => state.signInWithGoogle);
  const signOut = AuthStore((state) => state.signOut);
  const user = AuthStore((state) => state.user);
  const franchiseId = AuthStore((state) => state.franchiseId);

  const [autoPrint, setAutoPrint] = useState(true);
  const [printSize, setPrintSize] = useState(12);

  const [orderChime, setOrderChime] = useState(true);
  const [changeMadeChime, setChangeMadeChime] = useState(true);

  const [twoRowLayout, setTwoRowLayout] = useState(false);

  const printers = ["Printer 1", "Printer 2", "Printer 3"];
  const [printerIndex, setPrinterIndex] = useState(0);

  // Load and save two-row layout setting
  useEffect(() => {
    const saved = localStorage.getItem('twoRowLayout');
    if (saved !== null) {
      setTwoRowLayout(saved === 'true');
    }
  }, []);

  useEffect(() => {
    localStorage.setItem('twoRowLayout', String(twoRowLayout));
  }, [twoRowLayout]);

  return (
    <>

    <div className="h-screen flex bg-gray-200">
      <div className="flex-1 overflow-y-auto pb-20">

        <div className="flex justify-between items-center p-6 pb-4">
            <Clock />
            <motion.button

              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              transition={{ type: 'spring', stiffness: 400, damping: 25 }}
              onClick={() => router.back()}
              className="w-14 h-14 bg-white rounded-2xl shadow-md flex items-center justify-center"
             >
              <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><path fill="none" stroke="rgb(75,75,100)" strokeLinecap="round" strokeWidth="3" d="M20 20L4 4m16 0L4 20"/></svg>
             </motion.button>
                 
                  
              </div>

        <AnimatePresence mode="popLayout">
          {/* Account */}
          <div className='w-[80%] max-w-[800px] m-auto mt-10'>
            <p className="text-[22px] font-semibold text-[rgba(75,75,100,.75)] mb-3">Account</p>
          </div>
          

          <motion.div

            layout
            initial={{ opacity: 0, scale: 0.9, x: -20 }}
            animate={{ opacity: 1, scale: 1, x: 0 }}
            exit={{ opacity: 0, scale: 0.9, x: -20 }}
            transition={{
              duration: 0.15,
              ease: [0.16, 1, 0.3, 1],
              layout: { duration: 0.2, ease: [0.16, 1, 0.3, 1] }
            }} className="bg-white w-[80%] max-w-[800px] m-auto p-[12px] pl-[20px] rounded-[20px] shadow-md">

            <div className="flex justify-between items-center">
              <p className="text-[22px] font-semibold text-[rgb(75,75,100)]">{franchiseId == null?"bro":"no"}</p>
              <button onClick={() => signInWithGoogle("")} className="bg-[rgb(157,67,255)] text-white text-[18px] font-semibold p-2 px-3 rounded-xl">Sign in with Google</button>
            </div>


          </motion.div>


          {/* Printing Configuration */}
          <div className='w-[80%] max-w-[800px] m-auto mt-[40px]'>
            <p className="text-[22px] font-semibold text-[rgba(75,75,100,.75)] mb-[12px]">Printing Configuration</p>
          </div>
          

          <motion.div

            layout
            initial={{ opacity: 0, scale: 0.9, x: -20 }}
            animate={{ opacity: 1, scale: 1, x: 0 }}
            exit={{ opacity: 0, scale: 0.9, x: -20 }}
            transition={{
              duration: 0.15,
              ease: [0.16, 1, 0.3, 1],
              layout: { duration: 0.2, ease: [0.16, 1, 0.3, 1] }
            }} className="bg-white w-[80%] max-w-[800px] m-auto p-[12px] pl-[20px] rounded-[20px] shadow-md">

            <div className="flex justify-between items-center">
              <p className="text-[22px] font-semibold text-[rgb(75,75,100)]">Auto Print</p>
              <SettingsToggle val={autoPrint} toggleValue={setAutoPrint}/>
            </div>

            <div className="w-[100%] h-[2px] bg-[rgba(0,0,0,0.1)] mt-[12px] mb-[12px]"></div>

            <div className="flex justify-between items-center">
              <p className="text-[22px] font-semibold text-[rgb(75,75,100)]">Print Size</p>
              <SettingsNumberInput val={printSize} updateValue={setPrintSize}/>
            </div>

          </motion.div>

          {/* Select Printer */}

          <div className='w-[80%] max-w-[800px] m-auto mt-[40px]'>
            <p className="text-[22px] font-semibold text-[rgba(75,75,100,.75)] mb-[12px]">Select Printer</p>
          </div>
          

          <motion.div 
            layout
            initial={{ opacity: 0, scale: 0.9, x: -20 }}
            animate={{ opacity: 1, scale: 1, x: 0 }}
            exit={{ opacity: 0, scale: 0.9, x: -20 }}
            transition={{
              duration: 0.15,
              ease: [0.16, 1, 0.3, 1],
              layout: { duration: 0.2, ease: [0.16, 1, 0.3, 1] }
            }} className="bg-white w-[80%] max-w-[800px] m-auto p-[12px] pl-[20px] rounded-[20px] shadow-md">

            {printers.map((printer,index) => (
              <div>
                <div className="flex justify-between items-center">
                  <p className="text-[22px] font-semibold text-[rgb(75,75,100)]">{printer}</p>
                  <p className="text-[22px] font-semibold text-[rgba(75,75,100,.5)]">{index == printerIndex?"Connected":"Not Connected"}</p>
                </div>

                {index != printers.length-1
                ?<div className="w-[100%] h-[2px] bg-[rgba(0,0,0,0.1)] mt-[12px] mb-[12px]"></div>
                :<></>}
                
              </div>
            ))}

          </motion.div>


          {/* Sounds */}
          <div className='w-[80%] max-w-[800px] m-auto mt-[40px]'>
            <p className="text-[22px] font-semibold text-[rgba(75,75,100,.75)] mb-[12px]">Sounds</p>
          </div>
          

          <motion.div 
            layout
            initial={{ opacity: 0, scale: 0.9, x: -20 }}
            animate={{ opacity: 1, scale: 1, x: 0 }}
            exit={{ opacity: 0, scale: 0.9, x: -20 }}
            transition={{
              duration: 0.15,
              ease: [0.16, 1, 0.3, 1],
              layout: { duration: 0.2, ease: [0.16, 1, 0.3, 1] }
            }} className="bg-white w-[80%] max-w-[800px] m-auto p-[12px] pl-[20px] rounded-[20px] shadow-md">

            <div className="flex justify-between items-center">
              <p className="text-[22px] font-semibold text-[rgb(75,75,100)]">Order Chime</p>
              <SettingsToggle val={orderChime} toggleValue={setOrderChime}/>
            </div>

            <div className="w-[100%] h-[2px] bg-[rgba(0,0,0,0.1)] mt-[12px] mb-[12px]"></div>

            <div className="flex justify-between items-center">
              <p className="text-[22px] font-semibold text-[rgb(75,75,100)]">Change Made Chime</p>
              <SettingsToggle val={changeMadeChime} toggleValue={setChangeMadeChime}/>
            </div>

          </motion.div>

          {/* Display */}
          <div className='w-[80%] max-w-[800px] m-auto mt-[40px]'>
            <p className="text-[22px] font-semibold text-[rgba(75,75,100,.75)] mb-[12px]">Display</p>
          </div>


          <motion.div
            layout
            initial={{ opacity: 0, scale: 0.9, x: -20 }}
            animate={{ opacity: 1, scale: 1, x: 0 }}
            exit={{ opacity: 0, scale: 0.9, x: -20 }}
            transition={{
              duration: 0.15,
              ease: [0.16, 1, 0.3, 1],
              layout: { duration: 0.2, ease: [0.16, 1, 0.3, 1] }
            }}  className="bg-white w-[80%] max-w-[800px] m-auto p-[12px] pl-[20px] rounded-[20px] shadow-md">

            <div className="flex justify-between items-center">
              <p className="text-[22px] font-semibold text-[rgb(75,75,100)]">{twoRowLayout ? 'Two Row' : 'One Row'}</p>
              <SettingsToggle val={twoRowLayout} toggleValue={setTwoRowLayout}/>
            </div>

          </motion.div>
        </AnimatePresence>

      </div>
    </div>
    </>
  );
}
