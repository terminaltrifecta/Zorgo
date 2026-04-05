import Title from "@/components/layout/Title";
import Mission from "@/components/Mission";
import CategoryCarousel from "../menu/components/Carousel";
import { packages } from "../../lib/foodTruck"
import FoodTruckGrid from "./components/FoodTruckGrid"
import { foodTruckItems } from "@/lib/foodTruck";
import Form from "@/components/Form";

export default function FoodTruck() {

    return (
        <div className="w-full h-full">
            <Title title={"Food Truck"}
                image={"/images/realLifeTruck.png"}
            />


            <div className="w-full h-[50vh]">

                <Mission
                    eyebrow=""
                    heading="Voted the best food truck in Metro Detroit"
                    body={`Why was Zestia voted the best food truck in Metro Detroit? With the same commitment to quality and freshness as our brick-and-mortar locations, our food truck is your convenient solution for satisfying cravings on the move.`}
                    imageSrc="/images/promoGyro.png"
                    imageAlt="Order healthy catering in Metro Detroit"
                    backgroundColor="bg-zestia-red-500"
                    buttons={[
                    ]}
                />


            </div>

            <div className="text-zestia-red-500  w-full flex justify-center leading-tight font-extrabold text-[4vh] md:text-[10vh] text-center py-24 ">
                <div className="w-[60vw] ">
                    Private party rental packages

                </div>

            </div>



            < FoodTruckGrid
                items={packages}
            />

            <div className=" whitespace-pre-line py-20 pb-48 w-full p-16 text-[2vh] leading-tight md:leading-normal h-[10vh] text-zestia-gray-500 text-center">
                {`Food truck fee: $350 for 3 hours. +$150/hour after 3 hours\nAdd drinks for $2/person\nPlease note: a $1700 minimum booking is required for food truck rental.`}

            </div>

            <div className="w-full">
                <CategoryCarousel
                    category="Available Items"
                    itemList={foodTruckItems}
                    basePath="/menu"
                />
            </div>

            < Form category="Food Truck" title={"Ready to book our food truck?"} subtitle="Give us some details! We'll get back to you as soon as possible." allowAttachments={false} />


        </div>

    )
}
// < Form title="Book our food truck" subtitle={"Send a message about your event and we'll get back to you as soon as possible"} />
