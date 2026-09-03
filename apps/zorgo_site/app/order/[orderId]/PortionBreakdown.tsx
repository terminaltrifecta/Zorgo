import { getComponentDisplayQuantity, getOrderComponentBreakdown } from "@zorgo/universal";
import type { Order } from "@zorgo/universal";

/** The kitchen's per-component breakdown, read-only. Local to this page — it has exactly
 *  one consumer, so it does not belong in universal/components until a second one exists. */
export function PortionBreakdown({ order }: { order: Order }) {
  const components = getOrderComponentBreakdown(order);
  if (!components.length) return null;

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <h2 className="text-xs font-semibold uppercase tracking-widest text-white/40">Portion breakdown</h2>
      {/* min-w-0 on the column above stops this table's natural width from stretching the
       *  grid track it sits in; overflow-x-auto is the fallback if a name is long even so. */}
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <tbody>
            {components.map((c, i) => (
              <tr key={`${c.id}:${c.rule_id ?? ""}:${i}`} className="border-b border-white/10 last:border-0">
                <td className="py-2 pr-3 text-white">{c.name}</td>
                <td className="py-2 text-right text-white/70 whitespace-nowrap">{getComponentDisplayQuantity(c)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
