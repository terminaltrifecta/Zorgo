import Image from "next/image"
import Button from "./Button"

export default function Mission() {
    return (

        <div className="h-full bg-zestia-red-500 flex flex-col md:m-12 md:rounded-3xl md:overflow-clip md:flex-row-reverse">

            <div className="flex-[2] relative">
                <Image src={"/images/mission.png"} alt={"Our Mission"} fill className="object-cover " />

            </div>

            <div className="md:flex-[1]">
                <div className="p-6 space-y-1">
                    <p className="text-white uppercase">
                        {`Our Mission`}
                    </p>

                    <p className="whitespace-pre-line text-white font-extrabold text-[4vh] leading-tight">
                        {`Bringing healthy Greek street food to everyone`}
                    </p>

                    <p className="whitespace-pre-line text-white">

                        <p className="whitespace-pre-line">
                            {`At Zestia, we're on a mission to share the joy of healthy, authentic Greek street food with everyone.\n
  Whether you’re following a keto, vegan, vegetarian, or gluten-free lifestyle, our restaurants serve flavorful options that meet your needs.`}
                        </p>
                    </p>

                </div>

                <div className="flex-[1] flex flex-col justify-evenly items-center p-6 space-y-2 md:flex-row md:space-x-2">
                    <Button
                        text={"Learn More"}
                        url={""}
                        variant={"ghost"}
                    />

                    <Button
                        text={"Find Careers"}
                        url={"/careers"}
                        variant={"ghost"}
                    />

                </div>
            </div>

        </div>

    )
}