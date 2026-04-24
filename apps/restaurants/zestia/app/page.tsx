//page.tsx (currently doesnt render anything)
import PromoCard from "@/components/PromoCard"
import Button from "@/components/Button"
import PromoCarousel from "@/components/PromoCarousel"
import Informational from "@/components/Informational"
import LocationCard from "@/components/Location"
import Mission from "@/components/Mission"
import FAQAccordion from "@/components/FAQAccordion"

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

const locationDetails = [
    {
        image: "/images/locationWarren.png",
        locationName: "Warren, MI",
        address: `5753 Twelve Mile Rd\n Warren, MI 48092`,
        url: "https://www.google.com/maps/place/Zestia+Greek+Street+Food/@42.5067452,-83.0513832,17z/data=!3m1!4b1!4m6!3m5!1s0x8824db96556ef49d:0xd337157c4ffc2599!8m2!3d42.5067452!4d-83.0488029!16s%2Fg%2F11fd4lwysp?entry=tts"
    },
    {
        image: "/images/locationGP.png",
        locationName: "Grosse Pointe, MI",
        address: `20871 Mack Ave\nGrosse Pointe Woods, MI 48236`,
        url: "https://www.google.com/maps/place/Zestia+Greek+Street+Food/@42.4466629,-82.9093033,17z/data=!3m1!4b1!4m6!3m5!1s0x8825297b0db1fca9:0x3a00e7392e9557c3!8m2!3d42.4466629!4d-82.906723!16s%2Fg%2F11pf7s36rw?entry=tts"
    },
    {
        image: "/images/locationCT.png",
        locationName: "Clinton Township, MI",
        address: `16656 19 Mile Rd\nClinton Township, 48038`,
        url: "https://www.google.com/maps/place/Zestia+Greek+Street+Food/@42.6124488,-82.9569346,17z/data=!3m1!4b1!4m6!3m5!1s0x8824dfe3c09c8559:0x818da88d9c3a74e5!8m2!3d42.6124488!4d-82.9543597!16s%2Fg%2F11y410p3pv?entry=tts&g_ep=EgoyMDI0MDUxMi4wKgBIAVAD"
    },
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
                    poster="/images/photowarren.png"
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

            <div className="h-[20vh] w-full flex flex-col p-10 text-center lg:px-24 flex-[3] leading-snug text-zestia-red-500 font-extrabold text-[5vh] lg:text-[8vh]">
                Feeling Hungry?
            </div>

            <div className="w-full" aria-label="expereience authgentic gsf">
                {informationalDetails.map((item, i) => (
                    <Informational key={i} {...item} align={i % 2 === 0 ? "left" : "right"} />
                ))}
            </div>

            <div className=" w-full flex flex-col py-8 text-center lg:px-24 flex-[3] leading-snug text-zestia-red-500 font-extrabold text-[5vh] md:py-8 lg:text-[8vh]">
                Locations
            </div>

            <div className="w-full md:flex flex-row place-content-around py-8 ">
                {locationDetails.map((item, i) => (
                    <LocationCard key={i} {...item} />
                ))}
            </div>

            <div className="w-full h-[80vh]">
                <Mission
                    eyebrow="Our Mission"
                    heading="Bringing healthy Greek street food to everyone"
                    body={`At Zestia, we're on a mission to share the joy of healthy, authentic Greek street food with everyone.\n\nWhether you're following a keto, vegan, vegetarian, or gluten-free lifestyle, our restaurants serve flavorful options that meet your needs.`}
                    imageSrc="/images/mission.png"
                    imageAlt="Our Mission"
                    backgroundColor="bg-zestia-red-500"
                    buttons={[
                        { text: "Learn More", url: "/menu", variant: "ghost" },
                        // { text: "Find Careers", url: "", variant: "ghost" },
                    ]}
                />
            </div>

            <FAQAccordion />

        </>
    )
}