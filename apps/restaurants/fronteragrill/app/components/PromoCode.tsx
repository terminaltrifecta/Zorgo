import React, { useState, useEffect } from "react";
import Button from "./Button";
import type { Promotion } from "@zorgo/universal/interfaces";

interface PromoCodeProps {
  onApply: (code: string) => void;
  onRemove: () => void;
  appliedPromo: Promotion | null;
  discountAmount: number;
  error: string | null;
  loading: boolean;
  currentCode?: string;
}

export default function PromoCode({
	onApply,
  onRemove,
  appliedPromo,
  discountAmount,
  error,
  loading,
  currentCode
}: PromoCodeProps) {
  const [inputCode, setInputCode] = useState(currentCode || "");

  useEffect(() => {
      if (currentCode) setInputCode(currentCode);
  }, [currentCode]);

  const handleApply = () => {
      onApply(inputCode);
  };

	return (
    <div className="max-w-md w-full">
			<div className="text-sm text-slate-500 mb-1">Have a promo code?</div>
      
      {appliedPromo ? (
          <div className="flex items-center justify-between bg-green-50 border border-green-200 rounded-xl p-3 h-16">
              <div className="flex flex-col">
                  <span className="font-semibold text-green-700">{appliedPromo.name}</span>
                  <span className="text-xs text-green-600">Applied: -${(discountAmount/100).toFixed(2)}</span>
              </div>
              <Button 
                variant="white"
                className="h-8 px-3 text-xs text-red-500 border-red-200 hover:bg-red-50"
                onClick={() => {
                    onRemove();
                    setInputCode("");
                }}
              >
                  Remove
              </Button>
          </div>
      ) : (
			<div className="flex gap-2 h-16">
				<input
                value={inputCode}
					placeholder="ENTER PROMO CODE"
					className="normal-case flex-grow p-1 px-3 bg-white rounded-xl border border-slate-300 outline-none text-sm"
                onChange={(e) => setInputCode(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') handleApply() }}
				/>
				<Button
					variant="black"
					uppercase
					className="h-16 px-4 py-0"
                onClick={handleApply}
                disabled={loading || !inputCode}
				>
                {loading ? "..." : "Apply"}
				</Button>
			</div>
      )}
      {error && <div className="text-red-500 text-xs mt-1 ml-1">{error}</div>}
		</div>
	);
}
