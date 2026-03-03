import Image from "next/image"

export default function LocationCard({ image, locationName, address, url }) {
    return (
        <a className="bg-white flex flex-col overflow-hidden rounded-xl shadow-xl m-12 md:m-2"
            href={url}
            target={'_blank'}
            rel="noopener noreferrer"

        >

            <div className="relative m-4 aspect-square rounded-xl overflow-clip md:h-[20vw]">
                <Image
                    src={image}
                    alt={locationName}
                    fill
                    className="object-cover"
                />
            </div>

            <div className="p-4 space-y-2">
                <div className="text-zestia-red-500 font-extrabold text-[2.5vh] text-center">
                    {locationName}
                </div>

                <div className="text-zestia-gray-500 text-[2vh] text-center whitespace-pre-line">
                    {address}
                </div>
            </div>

        </a>
    )
}