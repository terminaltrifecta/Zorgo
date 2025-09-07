import type { MenuItem } from "./types"

export const menuData: MenuItem[] = [
  // Breakfast
  {
    id: "1",
    name: "Breakfast Burrito #1",
    price: 7.0,
    category: "Breakfast",
    image: "https://via.placeholder.com/300x200/A855F7/FFFFFF?text=Breakfast+Burrito",
  },
  {
    id: "2",
    name: "Breakfast Burrito #2",
    price: 7.0,
    category: "Breakfast",
    image: "https://via.placeholder.com/300x200/A855F7/FFFFFF?text=Breakfast+Burrito",
  },
  {
    id: "3",
    name: "Morning Wrap",
    price: 6.5,
    category: "Breakfast",
    image: "https://via.placeholder.com/300x200/A855F7/FFFFFF?text=Morning+Wrap",
  },

  // Burritos
  {
    id: "4",
    name: "California Burrito",
    price: 7.0,
    category: "Burritos",
    image: "https://via.placeholder.com/300x200/A855F7/FFFFFF?text=California+Burrito",
  },
  {
    id: "5",
    name: "Grilled Chicken Burrito",
    price: 7.0,
    category: "Burritos",
    image: "https://via.placeholder.com/300x200/A855F7/FFFFFF?text=Grilled+Chicken",
  },
  {
    id: "6",
    name: "Carnitas Burrito",
    price: 8.0,
    category: "Burritos",
    image: "https://via.placeholder.com/300x200/A855F7/FFFFFF?text=Carnitas+Burrito",
  },

  // Quesadillas
  {
    id: "7",
    name: "Cheese Quesadilla",
    price: 5.5,
    category: "Quesadillas",
    image: "https://via.placeholder.com/300x200/A855F7/FFFFFF?text=Cheese+Quesadilla",
  },
  {
    id: "8",
    name: "Chicken Quesadilla",
    price: 6.5,
    category: "Quesadillas",
    image: "https://via.placeholder.com/300x200/A855F7/FFFFFF?text=Chicken+Quesadilla",
  },

  // Bowls
  {
    id: "9",
    name: "Burrito Bowl",
    price: 8.5,
    category: "Bowls",
    image: "https://via.placeholder.com/300x200/A855F7/FFFFFF?text=Burrito+Bowl",
  },
  {
    id: "10",
    name: "Power Bowl",
    price: 9.0,
    category: "Bowls",
    image: "https://via.placeholder.com/300x200/A855F7/FFFFFF?text=Power+Bowl",
  },

  // Gourmet Tacos
  {
    id: "11",
    name: "Fish Taco",
    price: 4.5,
    category: "Gourmet Tacos",
    image: "https://via.placeholder.com/300x200/A855F7/FFFFFF?text=Fish+Taco",
  },
  {
    id: "12",
    name: "Shrimp Taco",
    price: 5.0,
    category: "Gourmet Tacos",
    image: "https://via.placeholder.com/300x200/A855F7/FFFFFF?text=Shrimp+Taco",
  },

  // Tacos
  {
    id: "13",
    name: "Carne Asada Taco",
    price: 3.5,
    category: "Tacos",
    image: "https://via.placeholder.com/300x200/A855F7/FFFFFF?text=Carne+Asada",
  },
  {
    id: "14",
    name: "Chicken Taco",
    price: 3.0,
    category: "Tacos",
    image: "https://via.placeholder.com/300x200/A855F7/FFFFFF?text=Chicken+Taco",
  },

  // Specials
  {
    id: "15",
    name: "Daily Special",
    price: 9.99,
    category: "Specials",
    image: "https://via.placeholder.com/300x200/A855F7/FFFFFF?text=Daily+Special",
  },

  // Sides
  {
    id: "16",
    name: "Chips & Guac",
    price: 4.0,
    category: "Sides",
    image: "https://via.placeholder.com/300x200/A855F7/FFFFFF?text=Chips+%26+Guac",
  },
  {
    id: "17",
    name: "Rice & Beans",
    price: 3.5,
    category: "Sides",
    image: "https://via.placeholder.com/300x200/A855F7/FFFFFF?text=Rice+%26+Beans",
  },

  // Desserts & Drink
  {
    id: "18",
    name: "Churros",
    price: 3.5,
    category: "Desserts & Drink",
    image: "https://via.placeholder.com/300x200/A855F7/FFFFFF?text=Churros",
  },
  {
    id: "19",
    name: "Horchata",
    price: 2.5,
    category: "Desserts & Drink",
    image: "https://via.placeholder.com/300x200/A855F7/FFFFFF?text=Horchata",
  },
]

export const categories = [
  "Breakfast",
  "Burritos",
  "Quesadillas",
  "Bowls",
  "Gourmet Tacos",
  "Tacos",
  "Specials",
  "Sides",
  "Desserts & Drink",
]

export const commonModifications = [
  "Extra Cheese",
  "No Onions",
  "Extra Spicy",
  "On the Side",
  "Extra Sauce",
  "No Cilantro",
]
