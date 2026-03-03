//page.tsx (currently doesnt render anything)
import PromoCard from "@/components/PromoCard"
import Button from "@/components/Button"
import PromoCarousel from "@/components/PromoCarousel"
import Informational from "@/components/Informational"

const informationalDetails = [
    {
        image: "/images/ketoInformational.png",
        title: "Experience authentic Greek street food",
        description: `Ready to spoil your taste buds?\n\nFrom our world famous gyros and wraps to our classic Greek salads, our restaurants make every meal with the finest ingredients.`,
        buttonText: "View our Menu",
        buttonUrl: "/menu"
    },
    {
        image: "/images/caterInfo.jpg",
        title: "Fast and easy catering services",
        description: `Planning a gathering or office lunch?\n\nWith convenient pick up and customizable options, we make it easy to impress your guests.\n\nPlus, our restaurants cater to various dietary needs, offering keto, vegan, vegetarian, and gluten-free options.`,
        buttonText: "Explore Catering",
        buttonUrl: "/catering"
    }
]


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

            <div className="h-[30vh] w-full flex flex-col p-10 text-center lg:px-24 flex-[3] leading-snug text-zestia-red-500 font-extrabold text-[5vh] lg:text-[8vh]">
                Feeling Hungry?
            </div>

            <div className="h-[60vh] w-full bg-red-500" aria-label="expereience authgentic gsf">
                {informationalDetails.map((item, i) => (
                    <Informational key={i} {...item} align={i % 2 === 0 ? "left" : "right"} />
                ))}
            </div>

            <div className="h-[60vh] w-full bg-green-500" aria-label="fast ez cater">
            </div>
        </>
    )
}