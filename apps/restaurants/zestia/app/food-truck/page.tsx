import Title from "@/components/layout/Title";
import Mission from "@/components/Mission";
import CategoryCarousel from "../menu/components/Carousel";
import { packages } from "../../lib/foodTruck"
import FoodTruckGrid from "./components/FoodTruckGrid"
import Form from "@/components/Form";
import Image from "next/image";
import router from "next/router";
import { menuItemNameToSlug } from "@zorgo";
import PremiumCard from "./components/PremiumCard";



export default function FoodTruck() {

    return (
        <>
            <Title title={"Food Truck"}
                image={"/images/realLifeTruck.png"}
            />
            <div className="w-full h-full space-y-8 p-6">


                <div className="w-[90vw] mx-auto overflow-hidden rounded-lg bg-zestia-red-500 flex flex-col md:flex-row">

                    <div className="relative md:hidden min-h-[220px] w-full flex-1 md:min-h-[280px]">
                        <Image
                            src="/images/realLifeTruck.png"
                            alt="Zestia Food Truck"
                            fill
                            sizes="(min-width: 768px) 45vw, 90vw"
                            className="object-cover"
                            priority
                        />
                    </div>

                    <div className="flex flex-1 flex-col justify-center p-4 md:p-6">

                        <h1 className="text-2xl font-bold text-white">
                            Why was Zestia voted the best food truck in Metro Detroit?
                        </h1>

                        <p className="mt-3 text-lg text-white">
                            {`Offering the same deliciousness you love as our
                            three restaurants, there's no contest when it comes to
                            us versus the other guys. Hand-cut gyro, hand-pressed pitas and
                            house-made Greek sauces on the go? What's not to love?
                            `}
                        </p>
                    </div>


                </div>


                <div className="py-4" />



                <div className="text-zestia-red-500 w-full flex justify-center leading-tight font-extrabold text-[9vw] md:text-[10vh] text-center">
                    Private Rental Packages
                </div>

                <div className="w-[90vw] mx-auto space-y-4">
                    <PremiumCard />
                    <FoodTruckGrid items={packages.slice(0, 2)} />
                </div>


                < Form category="Food Truck" title={"Ready to book our food truck?"} subtitle="Give us some details! We'll get back to you as soon as possible." allowAttachments={false} />


            </div>

        </>
    )
}
