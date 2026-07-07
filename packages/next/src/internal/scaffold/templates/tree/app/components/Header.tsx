
export default function Header() {
    return (
        <div className="w-full h-20 bg-blue-500 flex flex-row justify-between items-center">
            <Logo />
            <NavButton />
        </div>
    )
}

function Logo() {
    return (
        <button className="aspect-square h-full bg-red-500">

        </button>
    )
}

function NavButton() {
    return (
        <button className="aspect-square h-full bg-green-500">

        </button>
    )
}