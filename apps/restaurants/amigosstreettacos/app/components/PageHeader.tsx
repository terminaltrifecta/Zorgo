import Image from "next/image";

export default function PageHeader({ title, imageSrc }: { title: string, imageSrc: string }) {
    return (
        <div className="bg-black relative overflow-hidden">
            <h1 className="top-0 left-0 right-0 bottom-0 flex items-center justify-center text-6xl font-bold absolute z-10 text-red-500">
                {title}
            </h1>


            <div className="opacity-75">
                <Image
                    src={imageSrc}
                    alt={title}
                    width={1920}
                    height={1080}
                    className="object-cover blur-sm scale-100"
                    draggable={false}
                />
            </div>
        </div>
    )
}