
import Image from "next/image"

export default function Title({ title, image }) {
    return (
        <div className="w-full flex flex-row h-[20vh] md:h-[50vh]">
            <div className="bg-zestia-red-500 px-16 h-full text-white font-extrabold content-center  text-[6vh] flex-[1] leading-tight">
                {title}
            </div>

            <div className="flex-[1.5] relative  hidden md:flex">
                <Image src={image} alt={title} fill className="object-cover object-top" />
            </div>
        </div>
    )
}