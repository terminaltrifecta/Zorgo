
export default function Title({ titleText, img }: { titleText: string, img: string }) {
    return (
        <div>
            <div className="bg-red-500 w-full h-[20vh] ">
                <h1>{titleText}</h1>
            </div>

            <div className="bg-green-600 w-full h-[50vh]">
                <img src={img} height="h-full" />
            </div>
        </div>
    )
}