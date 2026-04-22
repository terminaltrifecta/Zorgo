import Image from "next/image"

export default function ItemCard({ name, img, ingredients, onClick, className = "" }) {
    return (
        <div
            onClick={onClick}
            className={`
            w-full flex flex-col overflow-clip bg-white border rounded-2xl shadow-xl drop-shadow-lg
            h-[64vw]
            md:w-full md:h-[65vh]
            lg:h-[65vh]
            active:scale-95 active:shadow-md transition-all duration-150 cursor-pointer
            ${className}
          `}
        >
            {/* image */}
            <div className="bg-white flex-[3] relative">
                <Image src={img} alt={name} fill className="object-cover pointer-events-none" draggable="false" />
            </div>

            {/* text */}
            <div className="bg-white flex-[2] md:flex-[1] m-2 md:m-4 space-y-1">
                <div className="font-extrabold text-zestia-red-500 text-[2vh] md:text-[3vh] leading-snug">{name}</div>
                <div className="md:hidden text-zestia-gray-500 text-[1.6vh] md:text-[2.5vh] leading-snug line-clamp-2 md:line-clamp-3 whitespace-pre-line lg:line-clamp-4">{ingredients}</div>
            </div>
        </div>
    )
}