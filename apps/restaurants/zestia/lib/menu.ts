export interface HardcodedMenuItem {
    name: string;
    ingredients: string;
    notes: string;
    price: number;
    image: string;
}

export const items: Record<string, HardcodedMenuItem[]> = {
    "Gyros and Wraps": [
        { name: "Americano", ingredients: "Fresh Pressed Pita, Shaved Lamb, Tomatoes, Onions, Tzatziki Spread, and French Fries.", notes: "", price: 1130, image: "/images/Americano.png" },
        { name: "Kota", ingredients: "Fresh Pressed Pita, Grilled Chicken, Tomatoes, Onions, Tzatziki Spread, and French Fries.", notes: "", price: 1130, image: "/images/Kota.png" },
        { name: "The Real Greek", ingredients: "Fresh Pressed Pita, Fire Roasted Pork Belly, Tomatoes, Onions, Tzatziki Spread, and French Fries.", notes: "", price: 1130, image: "/images/RealGreek.png" },
        { name: "Betta' With Feta", ingredients: "Choice of Protein, Spicy Feta, Feta Cheese, Romaine Lettuce, Extra Virgin Olive Oil, Oregano, and French Fries", notes: "", price: 1130, image: "/images/BettaWithFeta.png" },
        { name: "The Apolla", ingredients: "Choice of Protein, Garlic Spread, Feta Cheese, Romaine Lettuce, Cabbage, Tomatoes, Greek Dressing, and French Fries.", notes: "", price: 1130, image: "/images/Apolla.png" },
        { name: "The Edgy Veggie", ingredients: "Fresh Pressed Pita, Feta Cheese, Romaine Lettuce, Beets, Cabbage, Tomatoes, Hummus, Greek Dressing, and French Fries.", notes: "", price: 995, image: "/images/EdgyVeggie.png" },
        { name: "Build Your Own Gyro", ingredients: "Fresh Pressed Pita, Items and Toppings of your choice!", notes: "", price: 995, image: "/images/byogyro.png" },
    ],
    "Bowls and Salads": [
        { name: "The Greek Salad", ingredients: "Romaine Lettuce Base, Cucumbers, Tomatoes, Red Onion, Kalamata Olives, Beets, Pepperoncini, Feta Cheese, and Choice of Protein.", notes: "", price: 995, image: "/images/greeksalad.jpg" },
        { name: "Pork Belly Bowl", ingredients: "Rice Pilaf Base, Pork Belly, Garlic Tomato Peas, Grilled Onions, Greeko de Gallo (Tomato Cucumber Salad), Florina, and Tzatziki Spread.", notes: "", price: 1460, image: "/images/porkbelly.jpg" },
        { name: "Loaded Fry Bowl", ingredients: "French Fry Base, Choice of Toppings and Protein.", notes: "", price: 995, image: "/images/loadedfry.png" },
        { name: "Greek Nachos", ingredients: "Pita Chip Base, Grilled Onions, Feta Cheese, Grilled Jalapeños, Greeko de Gallo (Tomato Cucumber Salad), and Freaky Greeky (Spicy Mayo) sauce.", notes: "", price: 1460, image: "/images/greeknachos.png" },
        { name: "Freaky Greeky Bowl", ingredients: "Rice Pilaf Base, Gyro, Grilled Onions, Cabbage, Grilled Jalapeños, Greeko de Gallo (Tomato Cucumber Salad), Feta Cheese, Garlic, Freaky Greeky (Spicy Mayo) sauce.", notes: "", price: 1460, image: "/images/freakygreekybowl.jpg" },
        { name: "Cabbage Patch Bowl", ingredients: "Power Grain Base (Brown Rice, Lentils, Quinoa), Chicken, Beets, Cabbage, Greek Dressing, Red Onions, Feta, Tomato, and Hummus.", notes: "", price: 1460, image: "/images/cabbagepatchbowl.jpg" },
        { name: "Greek Ranch Chicken Bowl", ingredients: "Rice Pilaf Base, Romaine Lettuce Base, Chicken, Greeko de Gallo (Tomato Cucumber Salad), Tzatziki Spread, Chickpeas, Greek Yogurt Ranch, and Feta Cheese.", notes: "", price: 1460, image: "/images/grcbowl.jpg" },
        { name: "Build Your Own Bowl", ingredients: "Rice Pilaf or Power Grain Base (Brown Rice, Lentils, Quinoa), Choice of Toppings and Protein.", notes: "", price: 995, image: "/images/byobowl.jpg" },
        { name: "Build Your Own Salad", ingredients: "Romaine Lettuce Base, Choice of Toppings, Protein, and Dressing.", notes: "", price: 995, image: "/images/byobowl.jpg" },
    ],
    "Sides and Sharables": [
        { name: "Chicken Lemon Rice Soup", ingredients: "Delicious and creamy house-made Chicken Lemon Rice soup.", notes: "", price: 425, image: "/images/soup.jpg" },
        { name: "Side Pita", ingredients: "Fresh-pressed pita, always made in-house. Gluten-free and keto options available.", notes: "", price: 125, image: "/images/whitepita.png" },
        { name: "Side of Protein", ingredients: "Quarter-pound choice of Grilled Chicken Breast, Dark Meat Chicken, Shaved Gyro, Flame Grilled Pork or Falafel.", notes: "", price: 460, image: "/images/protein.png" },
        { name: "French Fries", ingredients: "Classic, crispy, golden and crunchy. The perfect compliment to a gyro. ", notes: "", price: 445, image: "/images/frenchfry.png" },
        { name: "Greek Fries", ingredients: "Greek twist on a classic. Golden french fries covered in feta cheese, extra virgin olive oil, and oregano.", notes: "", price: 610, image: "/images/greekfry.png" },
        { name: "Side of Rice", ingredients: "Freshly cooked choice of Golden Rice Pilaf or Hearty Power Grain (Brown rice, lentils, quinoa with mixed in spices).", notes: "", price: 425, image: "/images/siderice.png" },
        { name: "Pita Chips", ingredients: "Delicious twist on our pita bread. Fried pita cut into eights. Perfect for dipping in one of our spreads.", notes: "", price: 415, image: "/images/pitachips.png" },
        { name: "Pita Chips with Spread", ingredients: "Perfect for those who love dipping. Our classic golden pita chips with a spread of your choice. Option of hummus, garlic, tzatziki, or spicy feta.", notes: "", price: 695, image: "/images/pitachipspread.png" },
        { name: "Greek Pita Chips", ingredients: "If Greek Fries and Pita Chips had a baby. Golden Pita Chips covered in imported feta cheese, topped with extra virgin olive oil and oregano.", notes: "", price: 820, image: "/images/greekpitachips.png" },
        { name: "Greek Pita Chips with Spread", ingredients: "Can you handle our ultimate snack? Golden Pita Chips covered in feta cheese, olive oil, oregano, all with a chocie of two spreads. Option of hummus, garlic, spicy feta, and tzatziki available.", notes: "", price: 995, image: "/images/greekpitachips.png" },
        { name: "Side Salad", ingredients: "Mini Greek Salad. Romaine Lettuce Base, Cucumbers, Tomatoes, Red Onion, Kalamata Olives, Beets, Pepperoncini, and Feta Cheese. ", notes: "", price: 610, image: "/images/greeksalad.jpg" },
        { name: "Tomato Garlic Peas", ingredients: "Greek-style sweet peas stewed in a tomato-garlic bath. Only for those who can handle the zest.", notes: "", price: 995, image: "/images/tgp.png" },
        { name: "2oz Spread or Dressing", ingredients: "Curious to try our sauces? Choice of hummus, garlic, tzatziki, spicy feta, Greek Ranch, Freaky Greeky, Greek Hot Honey, Greek dressing, or Florina.", notes: "", price: 130, image: "/images/spread.png" },
        { name: "4oz Spread or Dressing", ingredients: "For flavor enthusiasts. Choice of hummus, garlic, tzatziki, spicy feta, Greek Ranch, Freaky Greeky, Greek Hot Honey, Greek dressing, or Florina.", notes: "", price: 150, image: "/images/spread.png" },
    ],
    "Sweets, Treats, Refreshments": [
        { name: "Homemade Chocolate Chip Cookie", ingredients: "Extra large chocolate chip cookie. How delicious!", notes: "", price: 300, image: "/images/cookie.png" },
        { name: "Cinnamon Sugar Pita Chips", ingredients: "Golden pita chips covered in house-made cinnamon blend. Tastes just like an elephant ear from the local carnival.", notes: "", price: 415, image: "/images/cpc.png" },
    ],
};
