export default function TestCard() {
    return (
        <div className="w-[400px] p-4 m-4 flex flex-col gap-8 rounded-lg border-foreground/[10%] border-[2px] bg-background-elevated shadow-sm">
            <div className="flex flex-col gap-2">
                <h1 className="text-xl font-semibold">
                    This is a test component
                </h1>
                <p className="opacity-75">
                    This component uses generated tailwind colors! Lorem ipsum
                    dolor sit amet consectetur adipisicing elit. Quisquam, quos.
                </p>
            </div>

            <div className="bg-background-recessed rounded-lg p-4">
                <p className="opacity-75">
                    Lorem ipsum dolor sit amet consectetur adipisicing elit.
                    Quisquam, quos.
                </p>
            </div>

            <div className="flex flex-row gap-2 justify-end">
                <button className="bg-foreground text-background rounded-lg p-2 px-4">
                    I'm a button
                </button>
                <button className="bg-primary text-primary-foreground rounded-lg p-2 px-4">
                    So am I
                </button>

                <button className="bg-accent text-accent-foreground rounded-lg p-2 px-4">
                    Me too
                </button>
            </div>
        </div>
    );
}
