import { SupplierBreakdown } from "@/stores/inventory-store";

interface SupplierBreakdownChartProps {
  data: SupplierBreakdown[];
}

export function SupplierBreakdownChart({ data }: SupplierBreakdownChartProps) {
  return (
    <div className="space-y-4">
      <div className="text-sm text-muted-foreground">
        Cost breakdown by supplier
      </div>
      
      <div className="space-y-3">
        {data.map((supplier, index) => (
          <div key={index} className="flex items-center justify-between">
            <div className="flex-1">
              <div className="flex items-center space-x-3">
                <div className="text-sm font-medium">{supplier.supplier}</div>
                <div className="text-sm text-muted-foreground">
                  {supplier.percentage}%
                </div>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2 mt-1">
                <div 
                  className="bg-green-600 h-2 rounded-full"
                  style={{ width: `${supplier.percentage}%` }}
                />
              </div>
            </div>
            <div className="text-right ml-4">
              <div className="text-sm font-medium">${supplier.cost.toFixed(2)}</div>
            </div>
          </div>
        ))}
      </div>
      
      {data.length === 0 && (
        <div className="text-center py-8 text-gray-500">
          No supplier data available
        </div>
      )}
    </div>
  );
} 