import { Order } from '@zorgo';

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
        base_item_id: 1,
        name: 'Chicken Tamales',
        price: 999,
        category_id: 1,
        quantity: 2,
        selections: [
          {
            rule_id: 1,
            selections: [{ type: 'component', id: 5, quantity: 1, upcharge: 0, name: 'Salsa' }],
          },
        ],
        notes: 'Extra salsa',
      },
      {
        item_id: 2,
        base_item_id: 2,
        name: 'Beef Tacos',
        price: 849,
        category_id: 1,
        quantity: 3,
        selections: [
          {
            rule_id: 2,
            selections: [
              { type: 'item', id: 45, quantity: 1, upcharge: 0, name: 'Corn Tortilla' },
              { type: 'item', id: 46, quantity: 1, upcharge: 150, name: 'Flour Tortilla' },
            ],
          },
        ],
      },
      {
        item_id: 3,
        base_item_id: 3,
        name: 'Carne Asada Burrito',
        price: 1299,
        category_id: 1,
        quantity: 1,
        selections: [
          {
            rule_id: 3,
            selections: [{ type: 'component', id: 8, quantity: 1, upcharge: 200, name: 'Guacamole' }],
          },
        ],
        notes: 'No onions, add cilantro',
      },
      {
        item_id: 4,
        base_item_id: 4,
        name: 'Rice & Beans',
        price: 399,
        category_id: 2,
        quantity: 2,
      },
      {
        item_id: 5,
        base_item_id: 5,
        name: 'Churros',
        price: 499,
        category_id: 3,
        quantity: 4,
        selections: [
          {
            rule_id: 4,
            selections: [{ type: 'item', id: 50, quantity: 1, upcharge: 75, name: 'Chocolate Sauce' }],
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
        base_item_id: 6,
        name: 'Chicken Enchiladas',
        price: 1199,
        category_id: 1,
        quantity: 2,
        selections: [
          {
            rule_id: 1,
            selections: [{ type: 'component', id: 12, quantity: 1, upcharge: 0, name: 'Red Sauce' }],
          },
        ],
        notes: 'Extra salsa',
      },
      {
        item_id: 7,
        base_item_id: 7,
        name: 'Tamale Plate',
        price: 1099,
        category_id: 1,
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
        base_item_id: 8,
        name: 'Enchiladas Verdes',
        price: 1199,
        category_id: 1,
        quantity: 4,
        selections: [
          {
            rule_id: 2,
            selections: [{ type: 'component', id: 15, quantity: 1, upcharge: 0, name: 'Green Sauce' }],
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
        base_item_id: 9,
        name: 'Quesadilla',
        price: 999,
        category_id: 1,
        quantity: 1,
        selections: [
          {
            rule_id: 1,
            selections: [{ type: 'component', id: 20, quantity: 1, upcharge: 100, name: 'Mushrooms' }],
          },
          {
            rule_id: 2,
            selections: [
              { type: 'item', id: 55, quantity: 1, upcharge: 0, name: 'Pico de Gallo' },
              { type: 'item', id: 56, quantity: 1, upcharge: 50, name: 'Sour Cream' },
            ],
          },
        ],
      },
    ],
    order_status: 1,
  },
];
