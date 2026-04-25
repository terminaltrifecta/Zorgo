import Title from "@/components/layout/Title"

export default function About() {
    return (
        <div className="w-full h-full">
            <Title title={"About"} image={"/images/paulandgeorge.png"} />
            <div className="p-8 space-y-12">

                <div>
                    <h1 className="text-[4vh]">Who we are</h1>
                    <p className="text-zestia-gray-500 text-[2vh] md:text-[2.5vh] leading-normal">
                        {`Zestia was founded by cousins George and Paul, who grew up eating authentic Greek food at their family dinner tables. Their vision was simple: bring those same beloved recipes, sauces, seasonings, and the marinades out of the home and into the streets of Metro Detroit.\n\n"We use the same ingredients we grew up eating at our dinner table," George has said. "All the sauces, all the seasonings, all the meats, all the marinades, they are very familiar to us and very common in our homes."\n\nWhat started as a single location in Warren in 2015 has grown into a beloved Metro Detroit restaurant, with three restaurants and a food truck that stays booked weeks in advance.`}
                    </p>
                </div>

                <div>
                    <h1 className="text-[4vh]">Our mission</h1>
                    <p className="text-zestia-gray-500 text-[2vh] md:text-[2.5vh] leading-normal whitespace-pre-line">
                        {`We're on a mission to spread healthy, Greek cuisine to everyone. Our food is known for being delicious, easy, and packed with ingredients you're familiar with. Fresh made pita, hand-crafted gyros, vibrant Greek salads, and hearty protein bowls, all made with the same care you'd find at home. Whether you're keto, vegan, vegetarian, or gluten-free, there's something on our menu made for you.`}
                    </p>
                </div>

                <div>
                    <h1 className="text-[4vh]">Voted Metro Detroit's best food truck</h1>
                    <p className="text-zestia-gray-500 text-[2vh] md:text-[2.5vh] leading-normal">
                        {`Our food truck has been recognized as the best in Metro Detroit — and it's no surprise why. Bringing the same freshness and quality as our restaurants directly to your event, the truck serves fast, customizable Greek favorites on the go. It's been a fixture at breweries, corporate campuses, and private events across the area, often booked out weeks in advance.\n\nZestia has also been recognized as a finalist for Best Greek Restaurant by Hour Detroit Magazine, putting us in the company of some of the most storied Greek restaurants in the region.`}
                    </p>
                </div>


            </div>
        </div>
    )
}