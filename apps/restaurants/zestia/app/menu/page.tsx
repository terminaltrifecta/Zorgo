import Title from "../../components/layout/Title"

function HappyHourCTA() {
    const superHeader = "HAPPY HOUR | 2-5PM"
    const title = "Escape the grind with Happy Hour"
    const desc = "Indulge in deliciousness with any of the best gyros in Metro Detroit, pita chips, and your favorite spread for just $9.95."

    return (


        <div className="bg-blue-500 w-full h-[35vh]">
            <p>
                {superHeader}

            </p>

            <h1>
                {title}

            </h1>

            <p>
                {desc}

            </p>

            <div>
                Order now (use button component)
            </div>
        </div>
    )

}

function GyroCarousel() {
    const menuItems = [
        {
            name: "Americano",
            path: "path/to/img",
            description: "the og"
        }, {
            name: "Kota",
            path: "path/to/img",
            description: "like the american but with chicken!"
        }, {
            name: "Real Greek",
            path: "path/to/img",
            description: "pork delishness"
        },
    ]

    return (
        <div className=" w-full h-[70vh] flex flex-col">

            <div className="flex-[1] bg-red-500">

            </div>

            <div className="flex-[4] bg-green-500">

                <div className="flex flex-row gap-4 h-full p-4">
                    {menuItems.map((item) => (
                        <MenuItem key={item.name} name={item.name} path={item.path} description={item.description} />
                    ))}
                </div>

            </div>
        </div>
    )
}

function MenuItem({ name, path, description }: { name: string, path: string, description: string }) {
    return (
        <div className="bg-purple-500 w-[20vh] h-full">
            <h1>{name}</h1>
            <p>{description}</p>
            <img src={path} height="h-full" />
        </div>
    )
}

export default function MenuPage() {
    return (
        <div>
            <Title titleText="Our Menu" img="null" />

            <HappyHourCTA />
            <GyroCarousel />
        </div>
    )
}