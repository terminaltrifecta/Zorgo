'use client';

import { Order } from '@zorgo/shared';

interface ItemsSidebarProps {
  orders: Order[];
  completed: {
    [key: number]: boolean[];
  };
}

export default function ItemsSidebar({ orders, completed }: ItemsSidebarProps) {
  // count up all the items from every order
  const itemCounts = new Map<string, number>();

  
  orders.forEach((order) => {
    let itemInd = 0;
    order.items.forEach((item) => {
      if(!completed[order.order_id][itemInd]){
        const name = item.name || 'Unknown Item';
        itemCounts.set(name, (itemCounts.get(name) || 0) + item.quantity);
      }
      itemInd++;
    });

  });

  const aggregatedItems = Array.from(itemCounts.entries()).map(([name, quantity]) => ({
    name,
    quantity,
  }));

  return (
    <div className="w-80 bg-gray-300 p-6 flex flex-col h-screen">
      <h2 className="text-xl font-semibold text-gray-700 mb-6 flex items-center">
        Items Needed
        <span className="ml-2 text-gray-600">&gt;</span>
      </h2>
      <div className="space-y-2 flex-1 overflow-y-auto">
        {aggregatedItems.map((item, idx) => (
          <div key={idx} className="flex justify-between items-center bg-white px-5 py-3 rounded-lg shadow-sm">
            <span className="text-gray-800 font-medium">{item.name}</span>
            <span className="text-gray-600 font-semibold">x{item.quantity}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
