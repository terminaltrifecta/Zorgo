import { InventoryItem } from "@/stores/inventory-store";

interface InventoryTableProps {
  data: InventoryItem[];
  onItemClick?: (item: InventoryItem) => void;
}

export function InventoryTable({ data, onItemClick }: InventoryTableProps) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse border border-gray-200">
        <thead>
          <tr className="bg-gray-50">
            <th className="border border-gray-200 px-4 py-2 text-left">Ingredient</th>
            <th className="border border-gray-200 px-4 py-2 text-left">Remaining</th>
            <th className="border border-gray-200 px-4 py-2 text-left">Threshold</th>
            <th className="border border-gray-200 px-4 py-2 text-left">Usage (7d)</th>
            <th className="border border-gray-200 px-4 py-2 text-left">Cost</th>
            <th className="border border-gray-200 px-4 py-2 text-left">Supplier</th>
            <th className="border border-gray-200 px-4 py-2 text-left">Status</th>
          </tr>
        </thead>
        <tbody>
          {data.map((item) => (
            <tr 
              key={item.id}
              className={`hover:bg-gray-50 cursor-pointer ${
                item.isLowStock ? 'bg-red-50 border-red-200' : ''
              }`}
              onClick={() => onItemClick?.(item)}
            >
              <td className="border border-gray-200 px-4 py-2 font-medium">
                {item.ingredient}
              </td>
              <td className="border border-gray-200 px-4 py-2">
                {item.remaining} {item.unit}
              </td>
              <td className="border border-gray-200 px-4 py-2">
                {item.threshold} {item.unit}
              </td>
              <td className="border border-gray-200 px-4 py-2">
                {item.totalUsed}
              </td>
              <td className="border border-gray-200 px-4 py-2">
                ${item.totalCost.toFixed(2)}
              </td>
              <td className="border border-gray-200 px-4 py-2">
                {item.supplier}
              </td>
              <td className="border border-gray-200 px-4 py-2">
                <span className={`px-2 py-1 rounded text-xs ${
                  item.isLowStock 
                    ? 'bg-red-100 text-red-800' 
                    : 'bg-green-100 text-green-800'
                }`}>
                  {item.isLowStock ? 'Low Stock' : 'In Stock'}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      
      {data.length === 0 && (
        <div className="text-center py-8 text-gray-500">
          No inventory items found
        </div>
      )}
    </div>
  );
} 