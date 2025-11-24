import * as React from "react";
import {useState} from "react";
import Image from 'next/image';



interface ProductPageProps {
  page:string;
}

const pageData = {
    "pos":{
        "image":"/product-renders/pos-graphic.png",
        "title":"The Zorgo POS System",
        "desc":"Yap yap yap our stuff is cooler than every one else’s. Yap yap yap our stuff is cooler than every one else’s. Yap yap yap our stuff is cooler than every one else’s. Yap yap yap our stuff is cooler than every one else’s. ",
        "features":[
            ["/lightning.svg", "Cool Feature", "These should be the 3 most important appeals of the product. Hook the reader. Yada yada, more detail."],
            ["/lightning.svg", "Cool Feature", "These should be the 3 most important appeals of the product. Hook the reader. Yada yada, more detail."],
            ["/lightning.svg", "Cool Feature", "These should be the 3 most important appeals of the product. Hook the reader. Yada yada, more detail."],
        ],
        "screenshots":[
            "horizontal",
            "/product-screenshots/pos1.png",
            "/product-screenshots/pos2.png"
        ],
        "bullets":[
            "Bullet points about how to use the product. What exactly do you do on it? What does a successful use of this device look like? Maybe even device specs idk",
            "Bullet points about how to use the product. What exactly do you do on it? What does a successful use of this device look like? Maybe even device specs idk",
            "Bullet points about how to use the product. What exactly do you do on it? What does a successful use of this device look like? Maybe even device specs idk",
            "Bullet points about how to use the product. What exactly do you do on it? What does a successful use of this device look like? Maybe even device specs idk",
        ]
    },

    "kiosk":{
        "image":"/product-renders/kiosk-graphic.png",
        "title":"The Zorgo Kiosk",
        "desc":"Yap yap yap our stuff is cooler than every one else’s. Yap yap yap our stuff is cooler than every one else’s. Yap yap yap our stuff is cooler than every one else’s. Yap yap yap our stuff is cooler than every one else’s. ",
        "features":[
            ["/lightning.svg", "Cool Feature", "These should be the 3 most important appeals of the product. Hook the reader. Yada yada, more detail."],
            ["/lightning.svg", "Cool Feature", "These should be the 3 most important appeals of the product. Hook the reader. Yada yada, more detail."],
            ["/lightning.svg", "Cool Feature", "These should be the 3 most important appeals of the product. Hook the reader. Yada yada, more detail."],
        ],
        "screenshots":[
            "vertical",
            "/product-screenshots/kiosk1.png",
            "/product-screenshots/kiosk2.png"
        ],
        "bullets":[
            "Bullet points about how to use the product. What exactly do you do on it? What does a successful use of this device look like? Maybe even device specs idk",
            "Bullet points about how to use the product. What exactly do you do on it? What does a successful use of this device look like? Maybe even device specs idk",
            "Bullet points about how to use the product. What exactly do you do on it? What does a successful use of this device look like? Maybe even device specs idk",
            "Bullet points about how to use the product. What exactly do you do on it? What does a successful use of this device look like? Maybe even device specs idk",
        ]
    },

    "kds":{
        "image":"/product-renders/kds-graphic.png",
        "title":"The Zorgo Kitchen Display System",
        "desc":"Yap yap yap our stuff is cooler than every one else’s. Yap yap yap our stuff is cooler than every one else’s. Yap yap yap our stuff is cooler than every one else’s. Yap yap yap our stuff is cooler than every one else’s. ",
        "features":[
            ["/lightning.svg", "Cool Feature", "These should be the 3 most important appeals of the product. Hook the reader. Yada yada, more detail."],
            ["/lightning.svg", "Cool Feature", "These should be the 3 most important appeals of the product. Hook the reader. Yada yada, more detail."],
            ["/lightning.svg", "Cool Feature", "These should be the 3 most important appeals of the product. Hook the reader. Yada yada, more detail."],
        ],
        "screenshots":[
            "horizontal",
            "/product-screenshots/pos1.png",
            "/product-screenshots/pos2.png"
        ],
        "bullets":[
            "Bullet points about how to use the product. What exactly do you do on it? What does a successful use of this device look like? Maybe even device specs idk",
            "Bullet points about how to use the product. What exactly do you do on it? What does a successful use of this device look like? Maybe even device specs idk",
            "Bullet points about how to use the product. What exactly do you do on it? What does a successful use of this device look like? Maybe even device specs idk",
            "Bullet points about how to use the product. What exactly do you do on it? What does a successful use of this device look like? Maybe even device specs idk",
        ]
    }
}

function FeatureCard({image, title, desc}: {image:string, title:string, desc:string}) {
    return (
        <div className="mb-10 md:mb-0 md:mx-5 bg-[rgb(153,67,233)] w-[250px] h-[250px] p-[20px] rounded-[20px] shadow-[0_0_50px_rgba(153,67,233,0.5)] justify-center grid">

            <div className="flex justify-center items-center">
                <Image alt="feature icon" src={image} width={30} height={30} className="w-[30px] mr-3"/>
                <p className="font-bold text-[20px] text-white mr-3">{title}</p>
            </div>
            
            <p className="text-[rgba(255,255,255,.75)] text-center">{desc}</p>
        </div>
    )
}

export default function OrderCard({ page }: ProductPageProps) {
    let screenshotWidth = 550;
    if (pageData[page]["screenshots"][0] == "vertical") screenshotWidth = 300;
    return (
        <div>
            <Image alt={`3d render of ${page} device`} src={pageData[page]["image"]} width={2000} height={2000} className="w-[300px] md:w-[600px] mx-auto mb-10 object-cover"/>
            <p className="font-semibold text-[30px] md:text-[50px] text-[rgb(75,75,100)] text-center">{pageData[page]["title"]}</p>
            <p className="text-[rgba(75,75,100,0.75)] text-center w-[75%] md:w-[600px] mx-auto">{pageData[page]["desc"]}</p>

            <div className="h-20"></div>

            <div className="md:flex sm:grid md:justify-center place-items-center">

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

                    <Image className={(pageData[page]["screenshots"][0] == "horizontal"?
                    "w-[80%] mx-auto md:mx-0 md:w-[550px] border-8":
                    "w-[80%] mx-auto md:mx-0 md:w-[300px] border-[5px]")
                    + " border-[rgb(75,75,100)] rounded-[20px] shadow-xl mb-10 mt-20 md:mt-0"} 
                    alt={`Screenshot of ${page} device`} 
                    src={pageData[page]["screenshots"][1]} 
                    width={1000} height={1000}/>


                    <Image className={(pageData[page]["screenshots"][0] == "horizontal"?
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
