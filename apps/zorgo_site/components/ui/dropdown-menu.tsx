"use client"

import * as React from "react"
import { cn } from "@/lib/utils"

export function DropdownMenu({ children }: { children: React.ReactNode }) {
  return <div className="relative inline-block">{children}</div>
}

export const DropdownMenuTrigger = React.forwardRef<
  HTMLButtonElement,
  React.ButtonHTMLAttributes<HTMLButtonElement> & { asChild?: boolean }
>(({ className, asChild, children, ...props }, ref) => {
  const Component = asChild ? React.Fragment : "button"
  // @ts-ignore
  return <Component ref={ref} className={cn(className)} {...props}>{children}</Component>
})
DropdownMenuTrigger.displayName = "DropdownMenuTrigger"

export function DropdownMenuContent({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("absolute right-0 mt-2 w-48 bg-white shadow-md border border-gray-200 rounded-md z-50", className)}>
      {children}
    </div>
  )
}

export function DropdownMenuItem({ children, onClick }: { children: React.ReactNode; onClick?: (e: React.MouseEvent) => void }) {
  return (
    <div
      onClick={onClick}
      className="px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 cursor-pointer flex items-center"
    >
      {children}
    </div>
  )
} 