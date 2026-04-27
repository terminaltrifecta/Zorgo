export interface FoodTruckInfo {
    meta: {
        serviceFee: number; // percent of subtotal
        salesTax: number; // percent of total
        dateHoldDeposit: number; // cents of refundable deposit
        minimumBookingFee: number; // cents
        defaultServiceHours: number; // hours
        additionalHoursRate: number; // cents per hour
    };
    packages: {
        name: string;
        description: string;
        includes: {
            item: string;
        }[];
        basePricePerPerson: number;
        image: string;
    }[];
    addOns: {
        item: string;
        pricePerPerson: number;
    }[];
}

export interface FoodTruckBase {
    includes: { item: string }[];
    basePricePerPerson: number; // cents
}

/** Starting point for the build-your-own calculator (equivalent to what Package 1 covered). */
export const foodTruckBase: FoodTruckBase = {
    includes: [
        { item: "Choice of Gyro or Bowl (including Greek Salad option)" },
        { item: "Side of Fries" },
    ],
    basePricePerPerson: 1600, // $16/person
}

export type FoodTruckPackageInfo = FoodTruckInfo["packages"][number];

export const foodTruckInfo: FoodTruckInfo = {
    meta: {
        serviceFee: 15, // 15% service fee
        salesTax: 6, // 6% sales tax
        dateHoldDeposit: 35_000,
        minimumBookingFee: 170_000,
        defaultServiceHours: 3, // 3 hours minimum
        additionalHoursRate: 15_000, // $150 per hour after the 3 minimum
    },
    packages: [
        {
            name: "Package 1",
            description: `
            Our basic package for smaller events. Comes with a choice of 
            any one of our Gyro or Bowl options, including our delicious Greek Salad, and a side of fries.
            `,
            includes: [
                {
                    item: "Choice of Gyro or Bowl",
                },
                {
                    item: "Side of Fries",
                },
            ],
            basePricePerPerson: 1599,
            image: "/images/tier1.png",
        },
        {
            name: "Package 2",
            description: `
            A step up from our basic package for larger events. Comes with a
            choice of any one of our Gyro or Bowl options, including our delicious Greek Salad.
            `,
            includes: [
                {
                    item: "Choice of Gyro or Bowl",
                },
                {
                    item: "Side of Greek Fries",
                },
            ],
            basePricePerPerson: 1800,
            image: "/images/tier2.png",
        },
        {
            name: "Package 3",
            description: `
            Our most popular package! Choice of Gyro or Bowl, a side of Greek Fries, and a choice of bottled water or soda.
            `,
            includes: [
                {
                    item: "Any one of our Gyros or Bowl options, including our popular Greek Salad.",
                },
                {
                    item: "A side of Greek Fries, topped with feta cheese, olive oil, and oregano.",
                },
                {
                    item: "A choice of bottled water or soda.",
                },
            ],
            basePricePerPerson: 2050,
            image: "/images/tier3.png",
        },
    ],
    addOns: [
        {
            item: "Greek Fries (feta, olive oil & oregano)",
            pricePerPerson: 200,
        },
        {
            item: "Bottled Water or Soda",
            pricePerPerson: 250,
        },
        {
            item: "Hummus + Side of Pita Chips",
            pricePerPerson: 300,
        },
        {
            item: "Greek Salad",
            pricePerPerson: 300,
        },

    ]
};

export const packages = foodTruckInfo.packages;
