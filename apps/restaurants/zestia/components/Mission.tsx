import Image from "next/image"
import Button from "./Button"

type ButtonConfig = {
    text: string
    url: string
    variant?: "ghost" | "default" | "outline" // adjust to match your Button variants
}

type MissionProps = {
    eyebrow: string
    heading: string
    body: string
    imageSrc: string
    imageAlt: string
    backgroundColor?: string
    buttons?: ButtonConfig[]
}

export default function Mission({
    eyebrow,
    heading,
    body,
    imageSrc,
    imageAlt,
    backgroundColor = "bg-zestia-red-500",
    buttons = [],
}: MissionProps) {
    return (
        <div className={`h-full ${backgroundColor} flex flex-col md:m-12 md:rounded-3xl md:overflow-clip md:flex-row-reverse`}>
            <div className="flex-[2] relative">
                <Image src={imageSrc} alt={imageAlt} draggable="false" fill className="object-cover" />
            </div>
            <div className="md:flex-[1]">
                <div className="p-6 space-y-1">
                    <p className="text-white uppercase">{eyebrow}</p>
                    <p className="whitespace-pre-line text-white font-extrabold text-[4vh] leading-tight">{heading}</p>
                    <p className="whitespace-pre-line text-white">{body}</p>
                </div>
                {buttons.length > 0 && (
                    <div className="flex-[1] flex flex-col justify-evenly items-center p-6 space-y-2 md:flex-row md:space-x-2">
                        {buttons.map((btn, i) => (
                            <Button key={i} text={btn.text} url={btn.url} variant={btn.variant} />
                        ))}
                    </div>
                )}
            </div>
        </div>
    )
}