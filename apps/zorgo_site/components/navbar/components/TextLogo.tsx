import Image from "next/image";
export default function TextLogo() {
    return (
        <div className="flex items-center gap-3 w-fit">
            <Image
                src="/branding/zurger-white.png"
                alt="Zorgo"
                width={128}
                height={128}
                className="w-8 h-8"
            />
            <p className="text-white text-2xl font-bold">Zorgo</p>
        </div>
    );
}
