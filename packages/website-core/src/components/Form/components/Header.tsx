/**
 * @name Header
 * @description Goes at the top of the form for main content
 * @param title - title of the header
 * @param subtitle - subtitle of the header
 * @param className - class name for the outer div
 * @param titleClassName - class name for the title
 * @param subtitleClassName - class name for the subtitle
 */
export default function Header({
    className,
    title,
    titleClassName,
    subtitle,
    subtitleClassName,
}: {
    className?: string;
    title: string;
    titleClassName?: string;
    subtitle?: string;
    subtitleClassName?: string;
}) {
    return (
        <div className={className}>
            <h1 className={titleClassName}>
                {title}
            </h1>
            <p className={subtitleClassName}>
                {subtitle}
            </p>
        </div>
    )
}