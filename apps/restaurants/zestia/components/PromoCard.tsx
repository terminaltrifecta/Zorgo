import Button from "./Button"
import Image from "next/image"

type PromoCardProps = {
    image: string
    title: string
    description: string
}

export default function PromoCard({ image, title, description }: PromoCardProps) {
    return (
        <div className=" h-full flex flex-col overflow-hidden rounded-md">
            {/* Image container - takes 5 parts */}
            <div className="relative bg-green-500 flex-[4] min-h-0">
                <Image src={image} alt={title} width={400} height={400} objectPosition="center" draggable="false" className="object-cover h-full w-full" />
            </div>

            {/* Text container - takes 3 parts */}
            <div className="bg-zestia-red-500 flex-[3] p-5 flex flex-col min-h-0 overflow-auto space-y-2">
                <div className="flex-[1] min-h-0 text-white  font-extrabold text-[4vh] leading-[4vh] content-center">
                    {title}
                </div>
                <div className="flex-[2] min-h-0  text-white overflow-hidden text-[2vh]">
                    <p>
                        {description}
                    </p>
                </div>
                <div className="flex-[1] min-h-0 w-full flex items-end">
                    <Button text="Order Now" url="https://zestia.craverapp.com/" variant="ghost" />
                </div>
            </div>
        </div>
    )
}