import Title from "@/components/layout/Title";
import Image from "next/image";
import FoodTruckQuoteForm from "./components/FoodTruckQuoteForm";
import GoogleMapsScript from "./components/GoogleMapsScript";

export default function FoodTruck() {

    return (
        <>
            <Title title={"Food Truck"}
                image={"/images/realLifeTruck.png"}
            />
            <GoogleMapsScript />
            <div className="w-full h-full space-y-8 p-6">

                <div className="w-[90vw] mx-auto overflow-hidden rounded-lg bg-zestia-red-500 flex flex-col md:flex-row">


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

                <div className="w-[90vw] mx-auto space-y-4">
                    <p className="text-xs font-semibold uppercase tracking-widest text-stone-400">
                        By default, our truck includes
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div className="rounded-xl border border-stone-200 bg-white p-5 space-y-1.5">
                            <p className="font-bold text-stone-800">Gyros</p>
                            <p className="text-sm text-stone-500 leading-relaxed">
                                Hand-cut meat wrapped in hand-pressed golden pita, topped with vegetables and house-made Greek sauces.
                            </p>
                        </div>
                        <div className="rounded-xl border border-stone-200 bg-white p-5 space-y-1.5">
                            <p className="font-bold text-stone-800">Bowls</p>
                            <p className="text-sm text-stone-500 leading-relaxed">
                                Served on a golden bed of seasoned rice pilaf. Same great flavors without the mess.
                            </p>
                        </div>
                        <div className="rounded-xl border border-stone-200 bg-white p-5 space-y-1.5">
                            <p className="font-bold text-stone-800">YCG Sauce</p>
                            <p className="text-sm text-stone-500 leading-relaxed">
                                Our house-made signature sauce. Creamy and tangy, a gyro is never complete without it.
                            </p>
                        </div>
                    </div>
                </div>

                <FoodTruckQuoteForm />

            </div>

        </>
    )
}
