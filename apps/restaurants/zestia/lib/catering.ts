export type CateringInfo = {
    name: string;
    pricePerPersonExt: number;
    pricePerPersonNative: number;
    description: string;
    imageUrl: string;
    bannerColor: number;
    isPackage: boolean
}

export const cateringInfo: CateringInfo[] = [
    {
        name: "The Classic Gyro Bar",
        pricePerPersonExt: 1745,
        pricePerPersonNative: 1495,
        description: "Includes your choices of two proteins & two sauces, fresh tomatoes, red onions, house-made pita, rice pilaf, and Greek salad.",
        imageUrl: "/images/package1.png",
        bannerColor: 1,
        isPackage: true
    },
    {
        name: "The Gyro Bar Plus",
        pricePerPersonExt: 1945,
        pricePerPersonNative: 1695,
        description: "Includes your choices of two proteins & two sauces, tomatoes, red onions, house-made pita, rice pilaf, Greek salad, hummus, and crispy pita chips.",
        imageUrl: "/images/package2.png",
        bannerColor: 1,
        isPackage: true
    },
    {
        name: "The Signature Spread",
        pricePerPersonExt: 2095,
        pricePerPersonNative: 1795,
        description: "Includes your choices of two proteins & two sauces, tomatoes, red onions, house-made pita, rice pilaf, Greek salad, and our handcrafted spinach pies.",
        imageUrl: "/images/package3.png",
        bannerColor: 1,
        isPackage: true
    },
    {
        name: "The Grand Feast",
        pricePerPersonExt: 2345,
        pricePerPersonNative: 1995,
        description: "Includes your choices of two proteins & two sauces, tomatoes, red onions, house-made pita, rice pilaf, Greek salad, hummus, pita chips, and spinach pies.",
        imageUrl: "/images/package4.png",
        bannerColor: 1,
        isPackage: true
    },
    {
        name: "Greek Salad",
        pricePerPersonExt: 0,
        pricePerPersonNative: 3799,
        description: "Very large salad for very large events. Lettuce, Cucumbers, Tomatoes, Red Onion, Kalamata Olives, Beets, Banana Peppers, Feta Cheese, Greek dressing on the side.",
        imageUrl: "/images/caterGreekSalad.png",
        bannerColor: 1,
        isPackage: false
    },
    {
        name: "Side of Meat",
        pricePerPersonExt: 0,
        pricePerPersonNative: 4999,
        description: "Don't forget to pick your protein! Choice of Chicken breast, gyro, or pork. Serves 15.",
        imageUrl: "/images/caterGyro.png",
        bannerColor: 1,
        isPackage: false
    },
    {
        name: "Dipping Platter",
        pricePerPersonExt: 0,
        pricePerPersonNative: 1995,
        description: "Golden, crispy, and convenient to share at a get-together. Comes with choice of hummus, garlic sauce, tzatziki, or spicy feta.",
        imageUrl: "/images/caterPC.png",
        bannerColor: 1,
        isPackage: false
    },
]