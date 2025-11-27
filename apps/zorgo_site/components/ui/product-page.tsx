"use client"
import * as React from "react";
import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Image from 'next/image';

gsap.registerPlugin(ScrollTrigger);



interface ProductPageProps {
  page:string;
}

const pageData = {
    "pos":{
        "image":"/product-renders/pos-graphic.png",
        "title":"The Zorgo POS System",
        "desc":"The Zorgo POS gives restaurants a simple, organized way to view and manage orders across one or multiple locations, with clear displays and easy filtering between active and past tickets. With seamless device management for printers and other hardware, it keeps operations running smoothly from a single interface.",
        "features":[
            ["/list.svg", "View Orders", "Easily view orders in an organized, easy-to-read fashion."],
            ["/location.svg", "Handle Locations", "Track the orders of multiple locations on one device."],
            ["/printer.svg", "Manage Devices", "Seamlessly connect to printers and other devices."],
        ],
        "screenshots":[
            "horizontal",
            "/product-screenshots/pos1.png",
            "/product-screenshots/pos2.png"
        ],
        "bullets":[
            "The Zorgo POS is the one-stop-shop for tracking customer orders.",
            "Orders are neatly displayed in columns, displaying important information like the customer's name, their order number, items, and custom order instructions.",
            "Easily switch and track orders across multiple restaurant locations.",
            "View active or past orders with simple date filtering.",
        ]
    },

    "kiosk":{
        "image":"/product-renders/kiosk-graphic.png",
        "title":"The Zorgo Kiosk",
        "desc":"The Zorgo Kiosk offers a sleek, intuitive ordering experience that makes it easy for customers to browse, customize, and check out smoothly. With built-in customer recognition, it personalizes each visit and helps restaurants identify and reward their most loyal guests.",
        "features":[
            ["/food.svg", "Beautiful Menu", "Every item is organized and presented in a modern, sleek UI."],
            ["/salt.svg", "Customize Easily", "An intuitive interface for customizing items."],
            ["/face.svg", "Customer Friendly", "A unique, tailored experience for every customer."],
        ],
        "screenshots":[
            "vertical",
            "/product-screenshots/kiosk1.png",
            "/product-screenshots/kiosk2.png"
        ],
        "bullets":[
            "Customers first select and customize items, then add them to their cart, and finally complete the transaction to place an order.",
            "We remember every customer's name and phone number for you, so we can personalize their experience and you can track your most loyal guests.",
            "Item customization is simple and intuitive, giving customers perfect control over what goes on their food.",
            "Designed for quick service, the kiosk minimizes wait times and keeps lines moving, making ordering fast and frustration-free for everyone.",
        ]
    },

    "kds":{
        "image":"/product-renders/kds-graphic.png",
        "title":"The Zorgo Kitchen Display System",
        "desc":"The Zorgo Kitchen Display System streamlines back-of-house operations by organizing orders clearly and allowing cooks to manage them with quick, intuitive gestures. With customizable layouts and real-time item tracking, it keeps kitchens efficient, focused, and always aware of what needs to be prepared next.",
        "features":[
            ["/time.svg", "Maximize Efficiency", "Track the age of every order and stay aware of overdue ones."],
            ["/tap.svg", "Quick Gestures", "Cross out items with a single tap. Remove entire orders with a double tap on the header."],
            ["/settings.svg", "Customizable View", "Easily switch interfaces between a one-row and two-row view."],
        ],
        "screenshots":[
            "horizontal",
            "/product-screenshots/kds1.png",
            "/product-screenshots/kds2.png"
        ],
        "bullets":[
            "Every active order from the customers is displayed in from left to right, from the oldest to the youngest.",
            "Each order card displays the customer's information, how long the order's been active, and the details of each item.",
            "With a single tap, you can cross out or bring back items. With a double tap on the header of an order card, you can remove an entire order from the screen.",
            "Every needed item is counted and tracked on the right, synced with the content of the order cards.",
        ]
    }
}

function FeatureCard({image, title, desc}: {image:string, title:string, desc:string}) {
    return (
        <div className="mb-10 md:mb-0 md:mx-5 bg-[rgb(153,67,233)] w-[250px] h-[250px] p-[20px] rounded-[20px] shadow-[0_0_50px_rgba(153,67,233,0.5)] justify-center grid">

            <div className="flex w-fit items-center mx-auto">
                <Image alt="feature icon" src={image} width={30} height={30} className="w-[30px] mx-3"/>
                <p className="font-bold text-[20px] text-white text-center">{title}</p>
                <Image alt="feature icon" src={image} width={30} height={30} className="w-[30px] opacity-0"/>
            </div>
            
            <p className="text-[rgba(255,255,255,.75)] text-center">{desc}</p>
        </div>
    )
}

export default function ProductPage({ page }: ProductPageProps) {
    
    const animationRefs = useRef<Array<HTMLDivElement | null>>([]);


    useEffect(() => {

        ScrollTrigger.getAll().forEach(trigger => trigger.kill());
    
        animationRefs.current.forEach((el) => {
            if (el) {
                gsap.fromTo(el, 
                    { opacity: .0, y: 50},
                    {
                        opacity: 1,
                        y: 0,
                        duration: 1,
                        scrollTrigger: {
                            trigger: el,
                            start: "top 85%",
                            toggleActions: "play none none none"
                        }
                    }
                );
            }
        });

    }, [page]);

    return (
        <div>
            <Image  alt={`3d render of ${page} device`} src={pageData[page]["image"]} width={2000} height={2000} className="w-[300px] md:w-[600px] mx-auto mb-10 object-cover"/>
            
            <div ref={el => {animationRefs.current[0] = el;}}>
                <p className="font-semibold text-[30px] md:text-[50px] text-[rgb(75,75,100)] text-center">{pageData[page]["title"]}</p>
                <p className="text-[rgba(75,75,100,0.75)] text-center w-[75%] md:w-[600px] mx-auto">{pageData[page]["desc"]}</p>
            </div>
            <div className="h-20"></div>

            <div ref={el => {animationRefs.current[1] = el;}} className="md:flex sm:grid md:justify-center place-items-center">

                <FeatureCard
                    image={pageData[page]["features"][0][0]}
                    title={pageData[page]["features"][0][1]}
                    desc={pageData[page]["features"][0][2]}
                />

                <FeatureCard
                    image={pageData[page]["features"][1][0]}
                    title={pageData[page]["features"][1][1]}
                    desc={pageData[page]["features"][1][2]}
                />

                <FeatureCard
                    image={pageData[page]["features"][2][0]}
                    title={pageData[page]["features"][2][1]}
                    desc={pageData[page]["features"][2][2]}
                />
            
            </div>

            <div className="h-20 md:h-60"></div>

            <div className="md:flex md:justify-center">
                <div className="w-[75%] mx-auto md:mx-0 md:w-[400px] xl:w-[600px] md:mb-0 md:mr-10 md:grid md:place-items-center">
                    <div>
                    {pageData[page]["bullets"].map((bullet,index) => 
                        <li key={index} className="text-[16px] lg:text-[20px] mb-10 text-[rgb(75,75,100)]">{bullet}</li>
                    )}
                    </div>
                </div>
                
                <div>

                    <Image
                    ref={el => {animationRefs.current[2] = el;}}  
                    className={(pageData[page]["screenshots"][0] == "horizontal"?
                    "w-[80%] mx-auto md:mx-0 md:w-[550px] border-8":
                    "w-[80%] mx-auto md:mx-0 md:w-[300px] border-[5px]")
                    + " border-[rgb(75,75,100)] rounded-[20px] shadow-xl mb-10 mt-20 md:mt-0"} 
                    alt={`Screenshot of ${page} device`} 
                    src={pageData[page]["screenshots"][1]} 
                    width={1000} height={1000}/>


                    <Image 
                    ref={el => {animationRefs.current[3] = el;}} 
                    className={(pageData[page]["screenshots"][0] == "horizontal"?
                    "w-[80%] mx-auto md:mx-0 md:w-[550px] border-8":
                    "w-[80%] mx-auto md:mx-0 md:w-[300px] border-[5px]")
                    + " border-[rgb(75,75,100)] rounded-[20px] shadow-xl md:ml-10"}
                    alt={`Screenshot of ${page} device`}
                    src={pageData[page]["screenshots"][2]}
                    width={1000} height={1000}/>


                </div>
            </div>


            <div className="h-20"></div>
        </div>
    )
}
