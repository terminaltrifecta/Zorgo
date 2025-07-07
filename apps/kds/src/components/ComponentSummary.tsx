import React from "react";
import { useKdsStore } from "../store/kdsStore";

function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`rounded-md border bg-white ${className}`}>{children}</div>;
}

export default function ComponentSummary() {
  const summary = useKdsStore((s) => s.componentsSummary);

  if (summary.length === 0) return null;

  return (
    <Card className="p-4 mt-4 sticky bottom-0 bg-white/90 backdrop-blur shadow-inner overflow-x-auto">
      <h3 className="text-md font-semibold mb-2">Prep Summary</h3>
      <table className="min-w-full text-sm">
        <thead>
          <tr className="text-left border-b">
            <th className="py-1 pr-4">Component</th>
            <th className="py-1 pr-4">Needed</th>
          </tr>
        </thead>
        <tbody>
          {summary.map((row) => (
            <tr key={row.component_id} className="border-b last:border-b-0">
              <td className="py-1 pr-4">{row.component_name}</td>
              <td className="py-1 pr-4 font-medium">{row.total_needed}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
} 