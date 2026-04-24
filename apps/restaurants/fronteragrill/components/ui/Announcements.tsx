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
            <div className="flex flex-row space-x-4">
                <div className="flex flex-2 md:flex-1">
                    <h2 className="text-base leading-loose !text-white">
                        {announcement.title}
                    </h2>
                </div>

                <div className="flex flex-1 justify-end">
                    <p className="text-sm !text-white">
                        {announcement.timePosted.toLocaleDateString()}
                    </p>
                </div>
            </div>

            <div
                className="whitespace-pre-line !text-white [&_*]:!text-white [&_a]:!text-fronteraGreen-400 [&_a:hover]:!text-fronteraGreen-300 [&_a]:underline"
                dangerouslySetInnerHTML={{ __html: announcement.description }}
            />
        </>
    );

    const className = [
        "block space-y-6 border-b-2 border-dashed border-fronteraWhite p-4 font-inherit tracking-normal !text-white transition-colors",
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
