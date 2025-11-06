import { Order } from '@zorgo/shared';

export const mockOrders: Order[] = [
  {
    order_id: 1001,
    customer: {
      first_name: 'Aiden',
      last_name: 'Alazo',
      phone: '555-1234',
    },
    location_id: 1,
    method_id: 1,
    type_id: 2, // Take Out
    time_placed: new Date(Date.now() - 28000), // 28 seconds ago
    items: [
      {
        item_id: 1,
        name: 'Chicken Tamales',
        quantity: 2,
        selections: [
          {
            rule_id: 1,
            selections: [{ type: 'component', id: 5, quantity: 1, upcharge: 0 }],
          },
        ],
        notes: 'Extra salsa',
      },
      {
        item_id: 2,
        name: 'Beef Tacos',
        quantity: 3,
        selections: [
          {
            rule_id: 2,
            selections: [
              { type: 'item', id: 45, quantity: 1, upcharge: 0 },
              { type: 'item', id: 46, quantity: 1, upcharge: 150 },
            ],
          },
        ],
      },
      {
        item_id: 3,
        name: 'Carne Asada Burrito',
        quantity: 1,
        selections: [
          {
            rule_id: 3,
            selections: [{ type: 'component', id: 8, quantity: 1, upcharge: 200 }],
          },
        ],
        notes: 'No onions, add cilantro',
      },
      {
        item_id: 4,
        name: 'Rice & Beans',
        quantity: 2,
      },
      {
        item_id: 5,
        name: 'Churros',
        quantity: 4,
        selections: [
          {
            rule_id: 4,
            selections: [{ type: 'item', id: 50, quantity: 1, upcharge: 75 }],
          },
        ],
      },
    ],
    order_status: 1,
  },
  {
    order_id: 1002,
    customer: {
      first_name: 'Maria',
      last_name: 'Garcia',
      phone: '555-5678',
    },
    location_id: 1,
    method_id: 1,
    type_id: 1, // Dine In
    time_placed: new Date(Date.now() - 120000), // 2 minutes ago
    items: [
      {
        item_id: 6,
        name: 'Chicken Enchiladas',
        quantity: 2,
        selections: [
          {
            rule_id: 1,
            selections: [{ type: 'component', id: 12, quantity: 1, upcharge: 0 }],
          },
        ],
        notes: 'Extra salsa',
      },
      {
        item_id: 7,
        name: 'Tamale Plate',
        quantity: 1,
      },
    ],
    order_status: 1,
  },
  {
    order_id: 1003,
    customer: {
      first_name: 'Christopher',
      last_name: 'Williamson-Anderson-Martinez-Lopez',
      phone: '555-9012',
    },
    location_id: 1,
    method_id: 1,
    type_id: 3, // Delivery
    time_placed: new Date(Date.now() - 45000), // 45 seconds ago
    items: [
      {
        item_id: 8,
        name: 'Enchiladas Verdes',
        quantity: 4,
        selections: [
          {
            rule_id: 2,
            selections: [{ type: 'component', id: 15, quantity: 1, upcharge: 0 }],
          },
        ],
        notes: 'No sour cream',
      },
    ],
    order_status: 1,
  },
  {
    order_id: 1004,
    customer: {
      first_name: 'Roberto',
      last_name: 'Sanchez',
      phone: '555-3456',
    },
    location_id: 1,
    method_id: 1,
    type_id: 2, // Take Out
    time_placed: new Date(Date.now() - 180000), // 3 minutes ago
    items: [
      {
        item_id: 9,
        name: 'Quesadilla',
        quantity: 1,
        selections: [
          {
            rule_id: 1,
            selections: [{ type: 'component', id: 20, quantity: 1, upcharge: 100 }],
          },
          {
            rule_id: 2,
            selections: [
              { type: 'item', id: 55, quantity: 1, upcharge: 0 },
              { type: 'item', id: 56, quantity: 1, upcharge: 50 },
            ],
          },
        ],
      },
    ],
    order_status: 1,
  },
];
