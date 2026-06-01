import Title from "@/components/layout/Title"

import Mission from "@/components/Mission"

import Image from "next/image"

import InquiryForm from "@/components/InquiryForm"

export default function Careers() {
    return (
        <div className="py-12 space-y-24">
            <Title title={"Careers"}
                image={"/images/careers.jpg"}
            />

            <div className="pt-12 md:hidden">

            </div>
            <Mission
                eyebrow=""
                heading="Bringing healthy Greek street food to everyone"
                body={`We believe that great food should be accessible to all, which is why we're committed to using fresh, high-quality ingredients in every recipe.\nJoin us in spreading the love for Greek cuisine, one delicious bite at a time.`}
                imageSrc="/images/mission.png"
                imageAlt="Our Mission"
                backgroundColor="bg-zestia-red-500"
                buttons={[
                ]}
            />


            <div className="flex flex-col md:flex-row w-full h-[90vh] md:shadow-lg ">

                <div className="flex-[1] bg-green-500 relative">
                    <Image src={"/images/bryant.jpg"} alt={"Bryant"} fill className="object-cover pointer-events-none" draggable="false" />
                </div>

                <div className="flex-[1] bg-white mx-12 flex flex-col justify-center space-y-8">


                    <h1 className="text-[3.5vh] md:text-[5vh] leading-normal">
                        We're always seeking enthusiastic people to join our team
                    </h1>

                    <p className="whitespace-pre-line text-zestia-gray-500">
                        {`      Your role will involve creating outstanding experiences for our guests, from warmly welcoming them to guiding them through our menu and crafting personalized meals.\n\nJoin us in our fast-casual kitchen, where you'll prepare top-quality food while spreading good vibes to everyone who walks through our doors.`}
                    </p>

                </div>


            </div>

            <InquiryForm category="Job Applicant" title={"Interested in working with us?"} subtitle="Submit your application here! We'll get back to you as soon as possible." allowAttachments={true} />

        </div>
    )

}