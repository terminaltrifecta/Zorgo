import { MenuItem } from '@zorgo';

export const mockMenu: MenuItem[] = [
  {
    base_item_id: 1,
    category_id: 1,
    franchise_id: 1,
    name: 'Chicken Tamales',
    per_person: false,
    variants: [
      {
        item_id: 1,
        name: 'Regular',
        price: 895, // $8.95 in cents
      },
      {
        item_id: 2,
        name: 'Large',
        price: 1195, // $11.95 in cents
      },
    ],
    rules: [],
  },
  {
    base_item_id: 2,
    category_id: 1,
    franchise_id: 1,
    name: 'Beef Tacos',
    per_person: false,
    variants: [
      {
        item_id: 3,
        name: 'Single',
        price: 495, // $4.95 in cents
      },
      {
        item_id: 4,
        name: 'Three Pack',
        price: 1295, // $12.95 in cents
      },
    ],
    rules: [],
  },
  {
    base_item_id: 3,
    category_id: 1,
    franchise_id: 1,
    name: 'Carne Asada Burrito',
    per_person: false,
    variants: [
      {
        item_id: 5,
        name: 'Regular',
        price: 1295, // $12.95 in cents
      },
    ],
    rules: [],
  },
  {
    base_item_id: 4,
    category_id: 2,
    franchise_id: 1,
    name: 'Rice & Beans',
    per_person: false,
    variants: [
      {
        item_id: 6,
        name: 'Regular',
        price: 395, // $3.95 in cents
      },
    ],
    rules: [],
  },
  {
    base_item_id: 5,
    category_id: 3,
    franchise_id: 1,
    name: 'Churros',
    per_person: false,
    variants: [
      {
        item_id: 7,
        name: 'Single',
        price: 295, // $2.95 in cents
      },
      {
        item_id: 8,
        name: 'Six Pack',
        price: 1495, // $14.95 in cents
      },
    ],
    rules: [],
  },
  {
    base_item_id: 6,
    category_id: 1,
    franchise_id: 1,
    name: 'Chicken Enchiladas',
    per_person: false,
    variants: [
      {
        item_id: 9,
        name: 'Regular',
        price: 1095, // $10.95 in cents
      },
    ],
    rules: [],
  },
  {
    base_item_id: 7,
    category_id: 1,
    franchise_id: 1,
    name: 'Tamale Plate',
    per_person: false,
    variants: [
      {
        item_id: 10,
        name: 'Regular',
        price: 1295, // $12.95 in cents
      },
    ],
    rules: [],
  },
  {
    base_item_id: 8,
    category_id: 1,
    franchise_id: 1,
    name: 'Enchiladas Verdes',
    per_person: false,
    variants: [
      {
        item_id: 11,
        name: 'Regular',
        price: 1095, // $10.95 in cents
      },
    ],
    rules: [],
  },
  {
    base_item_id: 9,
    category_id: 1,
    franchise_id: 1,
    name: 'Quesadilla',
    per_person: false,
    variants: [
      {
        item_id: 12,
        name: 'Regular',
        price: 895, // $8.95 in cents
      },
      {
        item_id: 13,
        name: 'Large',
        price: 1195, // $11.95 in cents
      },
    ],
    rules: [],
  },
];
