"use client"

import { useState } from "react"
import { ChevronDown } from "lucide-react"

const faqs = [
    {
        id: 1,
        question: "What kind of Greek food does Zestia serve?",
        answer: "Zestia is Metro Detroit's fast-casual Greek street food restaurant built around handcrafted gyros, fresh grain bowls, and classic Greek salads made daily with real ingredients. Every gyro starts with pita pressed fresh in-house, loaded with your choice of shaved lamb, grilled chicken, fire-roasted pork belly, or falafel, then finished with house-made spreads: tzatziki, spicy feta, garlic sauce, or our signature Freaky Greeky spicy mayo. Our bowls come on golden rice pilaf or a hearty power grain base of brown rice, lentils, and quinoa. If you're looking for Greek food or Mediterranean food near you in Metro Detroit, Zestia is the real thing.",
    },
    {
        id: 2,
        question: "Where is Zestia? Is there a location near me?",
        answer: "Zestia has three locations across Metro Detroit, so there's a good chance we're close. Find us in Warren at 5753 12 Mile Rd, in Grosse Pointe Woods at 20871 Mack Ave, and in Clinton Township at 16656 19 Mile Rd. We're open late at all locations  visit our locations page for current hours at each spot. Order ahead online through our app and walk in to a fresh meal that's ready when you are.",
    },
    {
        id: 3,
        question: "Does Zestia have healthy options? Keto, gluten-free, vegan, halal?",
        answer: "Healthy eating is built into the Zestia menu. Our power grain bowls made with brown rice, lentils, and quinoa are high in protein and fiber. Dishes like the Cabbage Patch Bowl and Greek Ranch Chicken Bowl are genuinely health-conscious meals. We offer gluten-free and keto-friendly pita options, a vegetarian and vegan lineup including the Edgy Veggie gyro and falafel protein. If you're searching for healthy wraps near you in Metro Detroit, this is it. Quick and easy, full Greek street food, all built around fresh, wholesome ingredients.",
    },
    {
        id: 4,
        question: "What are Zestia's most popular dishes?",
        answer: "If you're looking for gyros near you in Metro Detroit, the Americano is where most people start: shaved lamb, tomatoes, onions, and house-made tzatziki (YCG) on fresh-pressed pita. The Betta' With Feta and the Freaky Greeky Bowl both have their own loyal followings. Craving a Greek salad? Ours stacks romaine, cucumbers, tomatoes, kalamata olives, beets, pepperoncini, and imported feta. Add a protein to make it a full meal. And if you want tzatziki (YCG) with fresh pita near you, every gyro has the option to come with it, or order a side of pita chips with tzatziki spread on its own!",
    },
    {
        id: 5,
        question: "Do you serve spanakopita?",
        answer: "For our catering packages, you can choose a package that includes Spinach Triangles!",
    },
    {
        id: 6,
        question: "Does Zestia cater in Metro Detroit?",
        answer: "Yes, Zestia catering is available across Metro Detroit for office lunches, birthday parties, graduations, and events of all sizes. Packages start with your choice of proteins and sauces, fresh pita, rice pilaf, and Greek salad, and scale up to include hummus, pita chips, and handcrafted spinach pies. Everything is available for convenient pick-up, and we accommodate keto, vegan, vegetarian, and gluten-free requirements. For larger events, we also have a food truck available for private rental. Visit our catering page to see all options.",
    },
    {
        id: 7,
        question: "Can I order Zestia for carry-out or late-night food near me?",
        answer: "Zestia is built for carry-out. Order ahead online at https://zestia.craverapp.com/, pick your location, come pick up a fresh meal with zero wait. We're open late at all Metro Detroit locations  whether you need a quick lunch in Grosse Pointe, dinner after work in Warren, or a late-night gyro in Clinton Township, we've got you. The fast-casual setup means quick service without the sit-down restaurant wait, but the food is made fresh to order. If you're searching for food near you that's open late in Metro Detroit, there's a Zestia close by.",
    },
    {
        id: 8,
        question: "Does Zestia have a food truck?",
        answer: "The Zestia food truck is available for private event rentals across Metro Detroit. Three packages are available starting at $16 per person  from a classic gyro-and-fries setup to a full spread that includes Greek salad  with an optional drinks add-on for $2 per person. The truck rental is $350 for the first three hours and $150 per additional hour, with a minimum of 10 guests. It's a strong pick for corporate lunches, weddings, graduation parties, and backyard events where you want to feed a crowd something significantly better than standard catering. Visit our food truck page for packages and booking.",
    },
]

const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((faq) => ({
        "@type": "Question",
        name: faq.question,
        acceptedAnswer: {
            "@type": "Answer",
            text: faq.answer,
        },
    })),
}

export default function FAQAccordion() {
    const [open, setOpen] = useState<number | null>(null)

    return (
        <section className="w-full px-10 lg:px-24 py-16">
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
            />

            <div className="max-w-3xl mx-auto space-y-6">
                <div className="space-y-2 mb-10">
                    <p className="text-zestia-red-500 uppercase font-extrabold text-[2vh]">
                        Got questions?
                    </p>
                    <h2 className="text-zestia-red-500 font-extrabold text-[5vh] lg:text-[6vh] leading-snug">
                        Frequently asked questions
                    </h2>
                </div>

                {faqs.map((faq) => {
                    const isOpen = open === faq.id
                    return (
                        <div
                            key={faq.id}
                            onClick={() => setOpen(isOpen ? null : faq.id)}
                            className="border-b border-zestia-red-200 pb-6 cursor-pointer select-none"
                        >
                            <div className="flex items-center justify-between gap-4">
                                <h3 className="text-zestia-red-500 font-extrabold text-[2.2vh] leading-snug">
                                    {faq.question}
                                </h3>
                                <ChevronDown
                                    size={22}
                                    className={`text-zestia-red-500 shrink-0 transition-transform duration-300 ${isOpen ? "rotate-180" : ""}`}
                                />
                            </div>
                            <p
                                className={`text-zestia-gray-500 text-[1.8vh] leading-relaxed overflow-hidden transition-all duration-300 ease-in-out ${isOpen ? "max-h-96 opacity-100 mt-4" : "max-h-0 opacity-0"
                                    }`}
                            >
                                {faq.answer}
                            </p>
                        </div>
                    )
                })}
            </div>
        </section>
    )
}
