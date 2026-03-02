//page.tsx (currently doesnt render anything)
import PromoCard from "@/components/PromoCard"
import Button from "@/components/Button"
import PromoCarousel from "@/components/PromoCarousel"

export default function Page() {
    return (
        <>
            <div className="h-[70vh] w-full relative overflow-hidden" aria-label="zestia video">
                <video
                    autoPlay
                    muted
                    loop
                    playsInline
                    poster="/hero-poster.jpg"
                    className="absolute inset-0 h-full w-full object-cover"
                >
                    <source src="/videos/hero.webm" type="video/webm" />
                </video>
            </div>

            <div className="h-[60vh] w-full flex flex-col p-10 space-y-6 my-6 lg:px-24 ">
                <div className=" flex-[1] flex items-end text-zestia-red-500 uppercase font-extrabold text-[2vh]">
                    How do you Zestia?
                </div>
                <div className="flex-[3]  leading-snug text-zestia-red-500 font-extrabold text-[5vh] lg:text-[8vh]">
                    Authentic & healthy Greek street food served fresh daily.
                </div>

                <div className="flex-[1] lg:max-w-[30vw]">
                    <Button text="Order online" url={"https://zestia.craverapp.com/"} />

                </div>

            </div>


            <div className="h-[90vh] w-full bg-white p-10" aria-label="carousel">
                <PromoCarousel />

            </div>

            <div className="h-[30vh] w-full bg-blue-500" aria-label="feeling a lil hungy?">
            </div>

            <div className="h-[60vh] w-full bg-red-500" aria-label="expereience authgentic gsf">
            </div>

            <div className="h-[60vh] w-full bg-green-500" aria-label="fast ez cater">
            </div>
        </>
    )
}