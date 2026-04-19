"use client";
import { ChevronUp, ChevronDown } from "lucide-react";
import { useState } from "react";


export default function FAQAccordion() {

    const [openQuestion, setOpenQuestion] = useState<number | null>(null);
    const toggleQuestion = (id: number) => {
        if (openQuestion === id) {
            setOpenQuestion(null);
        } else {
            setOpenQuestion(id);
        }
    }
    const faqs = [
        {
            id: 1,
            question: "Do you have food near me?",
            answer: "Yes, we hope so! We have one location serving Mexican and Brunch in Grosse Point Park, near the outskirts of Detroit. "
        },
        {
            id: 2,
            question: "Do you cater?",
            answer: "Yes, we do! We offer Metro Detroit catering for events and parties. We can cater to your needs and make your event a success. Give us a call to inquire in more detail"
        },
        {
            id: 3,
            question: "What kind of Mexican food do you have?",
            answer: "We offer a wide variety of Mexican food, including tacos, burritos, quesadillas, and more. We have a variety of meats and toppings to choose from, and we can make your order exactly how you want it. We also include vegetarian and halal options upon request."
        },
        {
            id: 4,
            question: "Where is Frontera Grill located?",
            answer: "We have one location in Grosse Point Park, near the outskirts of Detroit. Order ahead with our online menu!"
        },
        {
            id: 5,
            question: "Do you serve alcohol?",
            answer: "We sure do. Stop by for some signature Mexican Margaritas!"
        }

    ]
    return (
        <div className="md:w-full mx-auto content-center items-center justify-center flex flex-col space-y-4">
            {faqs.map((faq, index) => (
                <div
                    key={faq.id}
                    onClick={() => toggleQuestion(faq.id)}
                    className={"space-y-4 select-none w-full p-2 rounded-xl"}
                >

                    <h3 className="text-lg text-fronteraWhite leading-loose hover:cursor-pointer flex items-center justify-between">
                        {faq.question}
                        {openQuestion === faq.id ? <ChevronUp size={24} /> : <ChevronDown size={24} />}
                    </h3>
                    <p
                        className={`text-lg leading-loose text-fronteraWhite h-full overflow-hidden transition-all duration-300 ease-in-out ${openQuestion === faq.id ? "max-h-96 opacity-100" : "max-h-0 opacity-0"
                            }`}
                    >
                        {faq.answer}
                    </p>
                </div>
            ))
            }
        </div >
    )
}