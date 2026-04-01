export type FoodTruckPackageInfo = {
    name: string;
    availableItems: string;
    dollarsPerPerson: number;
    image: string;
}

export const packages: FoodTruckPackageInfo[] = [
    {
        name: "Tier 1",
        availableItems: "Gyro, French Fries",
        dollarsPerPerson: 16,
        image: "/images/tier1.png"
    },
    {
        name: "Tier 2",
        availableItems: "Gyro, Fries or Greek Fries",
        dollarsPerPerson: 18,
        image: "/images/tier2.png"
    },
    {
        name: "Tier 3",
        availableItems: "Gyro, Choice of Fries or Greek Fries, Side Greek Salad",
        dollarsPerPerson: 21,
        image: "/images/tier3.png"
    },
]


export const foodTruckItems = [
    { name: "Americano", ingredients: "Fresh Pressed Pita, Shaved Lamb, Tomatoes, Onions, Tzatziki Spread, and French Fries.", notes: "", price: 1130, image: "/images/Americano.png" },
    { name: "Betta' With Feta", ingredients: "Choice of Protein, Spicy Feta, Feta Cheese, Romaine Lettuce, Extra Virgin Olive Oil, Oregano, and French Fries", notes: "", price: 1130, image: "/images/BettaWithFeta.png" },
    { name: "The Apolla", ingredients: "Choice of Protein, Garlic Spread, Feta Cheese, Romaine Lettuce, Cabbage, Tomatoes, Greek Dressing, and French Fries.", notes: "", price: 1130, image: "/images/Apolla.png" },
    { name: "The Edgy Veggie", ingredients: "Fresh Pressed Pita, Feta Cheese, Romaine Lettuce, Beets, Cabbage, Tomatoes, Hummus, Greek Dressing, and French Fries.", notes: "", price: 995, image: "/images/EdgyVeggie.png" },
    { name: "French Fries", ingredients: "Classic, crispy, golden and crunchy. The perfect compliment to a gyro. ", notes: "", price: 445, image: "/images/frenchfry.png" },
    { name: "Greek Fries", ingredients: "Greek twist on a classic. Golden french fries covered in feta cheese, extra virgin olive oil, and oregano.", notes: "", price: 610, image: "/images/greekfry.png" },
    { name: "Side Salad", ingredients: "Mini Greek Salad. Romaine Lettuce Base, Cucumbers, Tomatoes, Red Onion, Kalamata Olives, Beets, Pepperoncini, and Feta Cheese. ", notes: "", price: 610, image: "/images/greeksalad.jpg" },
]
