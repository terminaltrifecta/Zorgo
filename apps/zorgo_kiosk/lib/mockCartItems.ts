import { OrderItem } from '@zorgo';

export const mockCartItems: OrderItem[] = [
  {
    item_id: 1,
    name: 'Chicken Tamales',
    quantity: 2,
    price: 895, // $8.95 in cents
    components: [
      {
        id: 5,
        name: 'Corn',
        quantity_servings: 1,
        servings_per_item: 1,
        component_type_id: 1,
        upcharge: 0,
      },
    ],
    selections: [
      {
        rule_id: 1,
        group_name: 'Choose your flavor',
        selections: [
          {
            type: 'component',
            id: 5,
            quantity: 1,
            upcharge: 0,
            name: 'Corn',
          },
        ],
      },
    ],
    comments: 'Extra salsa',
  },
  {
    item_id: 3,
    name: 'Beef Tacos',
    quantity: 3,
    price: 495, // $4.95 in cents
    selections: [
      {
        rule_id: 2,
        group_name: 'Select Two Sides',
        selections: [
          {
            type: 'item',
            id: 45,
            quantity: 1,
            upcharge: 0,
            name: 'Cilantro',
          },
          {
            type: 'item',
            id: 46,
            quantity: 1,
            upcharge: 150,
            name: 'Cheese',
          },
        ],
      },
    ],
  },
  {
    item_id: 5,
    name: 'Carne Asada Burrito',
    quantity: 1,
    price: 1295, // $12.95 in cents
    components: [
      {
        id: 8,
        name: 'Premium Meat',
        quantity_servings: 1,
        servings_per_item: 1,
        component_type_id: 1,
        upcharge: 200,
      },
    ],
    selections: [
      {
        rule_id: 3,
        group_name: 'Add Toppings',
        selections: [
          {
            type: 'component',
            id: 8,
            quantity: 1,
            upcharge: 200,
            name: 'Premium Meat',
          },
        ],
      },
    ],
    comments: 'No onions, add cilantro',
  },
  {
    item_id: 6,
    name: 'Rice & Beans',
    quantity: 2,
    price: 395, // $3.95 in cents
  },
  {
    item_id: 7,
    name: 'Churros',
    quantity: 4,
    price: 295, // $2.95 in cents
    selections: [
      {
        rule_id: 4,
        group_name: 'Sauce',
        selections: [
          {
            type: 'item',
            id: 50,
            quantity: 1,
            upcharge: 75,
            name: 'Chocolate Sauce',
          },
        ],
      },
    ],
  },
];
