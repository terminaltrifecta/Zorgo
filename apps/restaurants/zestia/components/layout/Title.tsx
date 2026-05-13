
import Image from "next/image"

export default function Title({ title, image }) {
    return (
        <div className="w-full flex flex-row h-[15vh] relative">
            <Image
                src={image}
                alt={title}
                fill
                className="object-cover object-center" />
            <div className="bg-black/50 absolute inset-0" />

            <div className="z-10 px-16 h-full text-white font-extrabold content-center text-[6vh] flex-[1] leading-tight">
                {title}
            </div>


        </div>
    )
}