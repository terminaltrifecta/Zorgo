import Image from "next/image"
import Button from "./Button"

type PromoCardProps = {
    image: string
    title: string
    description: string
    buttonText: string
    buttonUrl: string
    align?: "left" | "right"
}

export default function Informational({ image, title, description, buttonText, buttonUrl, align = "left" }: PromoCardProps) {
    return (
        <div className="relative h-[60vh] w-full">
            <Image src={image} alt={title} fill className="object-cover" />
            <div className={`absolute inset-0 flex items-center p-6 ${align === "right" ? "justify-end" : "justify-start"}`}>
                <div className="z-10 bg-white w-full lg:w-1/2 rounded-2xl flex flex-col p-6 space-y-4">
                    <div className="text-zestia-red-500 text-[3.8vh] leading-snug font-extrabold">
                        {title}
                    </div>
                    <div className="text-zestia-gray-500 whitespace-pre-line">
                        {description}
                    </div>
                    <div className="content-center">
                        <Button text={buttonText} url={buttonUrl} />
                    </div>
                </div>
            </div>
        </div>
    )
}