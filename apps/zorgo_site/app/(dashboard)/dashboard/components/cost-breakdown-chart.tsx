import { CostBreakdown } from "@/stores/inventory-store";

interface CostBreakdownChartProps {
  data: CostBreakdown[];
}

export function CostBreakdownChart({ data }: CostBreakdownChartProps) {
  return (
    <div className="space-y-4">
      <div className="text-sm text-muted-foreground">
        Top 5 ingredients by cost
      </div>
      
      <div className="space-y-3">
        {data.map((item, index) => (
          <div key={index} className="flex items-center justify-between">
            <div className="flex-1">
              <div className="flex items-center space-x-3">
                <div className="text-sm font-medium">{item.ingredient}</div>
                <div className="text-sm text-muted-foreground">
                  {item.percentage}%
                </div>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2 mt-1">
                <div 
                  className="bg-blue-600 h-2 rounded-full"
                  style={{ width: `${item.percentage}%` }}
                />
              </div>
            </div>
            <div className="text-right ml-4">
              <div className="text-sm font-medium">${item.cost.toFixed(2)}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
} 