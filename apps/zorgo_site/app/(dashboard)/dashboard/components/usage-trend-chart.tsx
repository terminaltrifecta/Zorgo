import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { UsageTrend } from "@/stores/inventory-store";

interface UsageTrendChartProps {
  data: UsageTrend[];
}

export function UsageTrendChart({ data }: UsageTrendChartProps) {
  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <div className="text-sm text-muted-foreground">
          Daily usage trends over last 7 days
        </div>
      </div>
      
      <div className="h-64 flex items-end space-x-2">
        {data.map((trend, index) => (
          <div key={index} className="flex-1 flex flex-col items-center">
            <div 
              className="w-full bg-blue-500 rounded-t"
              style={{ 
                height: `${Math.max(trend.usage / Math.max(...data.map(d => d.usage)), 0.1) * 100}%`,
                minHeight: '4px'
              }}
            />
            <div className="text-xs text-muted-foreground mt-1 text-center">
              {trend.date}
            </div>
            <div className="text-xs font-medium text-center">
              {trend.usage}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
} 