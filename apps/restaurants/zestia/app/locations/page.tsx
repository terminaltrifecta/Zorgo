import Title from "@/components/layout/Title"
import Image from "next/image"
import Button from "@/components/Button"

function LocationCard({ name, address, phone, iframe, alignment, image }) {
    return (
        <div className={`w-full flex h-[80vh] flex-col ${alignment === "left" ? "md:flex-row-reverse" : "md:flex-row"}`}>

            {/* Image */}
            <div className="hidden md:flex relative h-64 md:h-auto md:w-[40vw] flex-shrink-0">
                <Image src={image} alt={name} fill className="object-cover" />
            </div>

            {/* Right column: info + map */}
            <div className="flex flex-col flex-1">

                {/* Info */}
                <div className="bg-white space-y-4 p-6">
                    <div className="text-zestia-red-500 font-extrabold text-[4vh]">{name}</div>
                    <div className="text-zestia-gray-500 whitespace-pre-line">{address}</div>
                    <a href={`tel:${phone}`} className="text-zestia-red-500 hover:underline">
                        {phone}
                    </a>
                </div>

                {/* Map */}
                <div className="flex-1 min-h-64">
                    <iframe
                        src={iframe}
                        className="w-full h-full min-h-64"
                        style={{ border: 0 }}
                        allowFullScreen
                        loading="lazy"
                        referrerPolicy="no-referrer-when-downgrade"
                    />
                </div>

            </div>
        </div>
    )
}
const locations = [
    {
        name: "Warren",
        address: `5753 12 Mile Rd\nWarren, MI 48092`,
        phone: 5862484999,
        iframe: "https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d6097.039272109237!2d-83.04880290000001!3d42.506745200000005!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x8824db96556ef49d%3A0xd337157c4ffc2599!2sZestia%20Greek%20Street%20Food!5e1!3m2!1sen!2sus!4v1772673100967!5m2!1sen!2sus",
        alignment: "right",
        image: "/images/locationWarren.png"
    },
    {
        name: "Grosse Pointe",
        address: `20871 Mack Ave\nGrosse Pointe Woods, MI 48236`,
        phone: 3139982100,
        iframe: "https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3051.4479634944178!2d-82.90929792376653!3d42.44666287118495!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x8825297b0db1fca9%3A0x3a00e7392e9557c3!2sZestia%20Greek%20Street%20Food!5e1!3m2!1sen!2sus!4v1772673229301!5m2!1sen!2sus",
        alignment: "left",
        image: "/images/locationGP.png"
    },
    {
        name: "Clinton Township",
        address: `16656 19 Mile Rd\nClinton Township, MI 48038`,
        phone: 5863153090,
        iframe: "https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3043.3596592372555!2d-82.95693462375827!3d42.6124487711705!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x8824dfe3c09c8559%3A0x818da88d9c3a74e5!2sZestia%20Greek%20Street%20Food!5e1!3m2!1sen!2sus!4v1772673165963!5m2!1sen!2sus",
        alignment: "right",
        image: "/images/locationCT.png"
    },
]

export default function LocationPage() {
    return (
        <>
            <div className="space-y-12">
                <Title title="Locations" image={"/images/locationpin.png"} />
                <div className="space-y-64 md:space-y-12">
                    {locations
                        .filter(location => location.name)  // filters out the empty {} objects
                        .map((location) => (
                            <LocationCard
                                key={location.name}
                                {...location}
                            />
                        ))
                    }
                </div>

                <div className="font-extrabold text-zestia-red-500 text-[5vh] text-center leading-tight">
                    Questions about our Warren, Grosse Pointe, and Clinton Township, MI locations?
                </div>

                <div className="w-[60vw] flex content-center justify-center items-center mx-auto m:w-fit">
                    <Button text="Get in touch" url="/contact" />
                </div>

            </div>

        </>
    )
}