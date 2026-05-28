import Image from "next/image"

export default function ItemCard({ name, img, ingredients, onClick, className = "" }) {
    return (
        <div
            onClick={onClick}
            className={`
            w-full h-full flex flex-col overflow-clip bg-white border rounded-2xl shadow-xl drop-shadow-lg
            active:scale-95 active:shadow-md transition-all duration-150 cursor-pointer
            ${className}
          `}
        >
            {/* image */}
            <div className="bg-white relative basis-2/3 shrink-0 grow-0 min-h-0">
                <Image src={img} alt={name} fill className="object-cover pointer-events-none" draggable="false" />
            </div>

            {/* text */}
            <div className="bg-white basis-1/3 shrink-0 grow-0 min-h-0">
                <div className="h-full p-2 md:p-4 space-y-1 overflow-hidden">
                    <div className="font-extrabold text-zestia-red-500 text-[2.5vh] md:text-[3vh] leading-snug line-clamp-2">{name}</div>
                </div>
            </div>
        </div>
    )
}