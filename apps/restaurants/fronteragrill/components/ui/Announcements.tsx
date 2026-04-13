import Link from "next/link";

interface Announcement {
    title: string;
    description: string; // markdown
    timePosted: Date;
    link?: string;
}


function AnnouncementCard({ announcement }: { announcement: Announcement }) {
    const isClickable = Boolean(announcement.link);
    const cardContent = (
        <>
            <div className="flex flex-row space-x-4 ">
                <div className="flex flex-2 md:flex-1 ">
                    <h2 className="text-md leading-loose">
                        {announcement.title}
                    </h2>
                </div>

                <div className="flex flex-1 justify-end ">
                    <p className="text-sm text-white ">
                        {announcement.timePosted.toLocaleDateString()}
                    </p>
                </div>
            </div>

            <div className="whitespace-pre-line" dangerouslySetInnerHTML={{ __html: announcement.description }} />
        </>
    );

    const className = [
        "border-fronteraWhite border-b-2 border-dashed p-4 space-y-6 block font-inherit tracking-normal text-inherit transition-colors",
        isClickable ? "cursor-pointer transform transition-transform duration-200 hover:scale-105 hover:bg-white/5" : "",
    ].join(" ").trim();

    if (isClickable) {
        return (
            <Link href={announcement.link!} className={className}>
                {cardContent}
            </Link>
        );
    }

    return <div className={className}>{cardContent}</div>;
}

export default function AnnouncementSection({ announcements }: { announcements: Announcement[] }) {
    return (
        <>
            {announcements
                .slice()
                .sort((a, b) => b.timePosted.getTime() - a.timePosted.getTime())
                .map((announcement) => (
                    <AnnouncementCard key={announcement.title} announcement={announcement} />
                ))
            }
        </>


    )
}
