import { ReactNode } from "react";

type Props = {
    title: string;
    description?: ReactNode;
    icon?: ReactNode;
    actions?: ReactNode;
};

export function PageHeader({ title, description, icon, actions }: Props) {
    return (
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="flex flex-col gap-2">
                <h1 className="flex items-center gap-3 text-3xl font-semibold tracking-tight sm:text-4xl">
                    {icon ? (
                        <span className="text-white/80">{icon}</span>
                    ) : null}
                    {title}
                </h1>
                {description ? (
                    <p className="text-sm text-white/60">{description}</p>
                ) : null}
            </div>
            {actions ? (
                <div className="flex items-center gap-2">{actions}</div>
            ) : null}
        </div>
    );
}
