import Image from "next/image"

export default function ItemCard({ name, img, ingredients, onClick }) {
    return (
        <div
            onClick={onClick}
            className="h-[90vh] w-[70vw] flex-shrink-0 flex flex-col overflow-clip bg-white border rounded-2xl shadow-xl drop-shadow-lg md:w-[25vw] lg:w-[20vw]
      active:scale-95 active:shadow-md transition-all duration-150 cursor-pointer"
        >
            <div className="bg-green-500 flex-[3] relative">
                <Image src={img} alt={name} fill className="object-cover pointer-events-none" draggable="false" />
            </div>
            <div className="bg-white flex-[2] m-4 space-y-2">
                <div className="font-extrabold text-zestia-red-500 text-[3vh]">{name}</div>
                <div className="text-zestia-gray-500 text-[2.5vh] leading-normal line-clamp-5">{ingredients}</div>
            </div>
        </div>
    )
}