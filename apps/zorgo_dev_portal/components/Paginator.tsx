import { useState, useEffect } from "react";
import { StepForward, StepBack, SkipBack, SkipForward } from "lucide-react";

export function usePagination<T>(data: T[], pageSize: number) {
    const [page, setPage] = useState(1);
    const pages = Math.max(1, Math.ceil(data.length / pageSize));
    const visible = data.slice((page - 1) * pageSize, page * pageSize);
    useEffect(() => { setPage(1); }, [data.length]);
    return { page, setPage, pages, visible };
}

// highest level that takes in a component and data to map over
export default function Paginator<T>({
    IteratableComponent,
    data,
    pageSize
}: {
    IteratableComponent: React.ComponentType<{ item: T }>;
    data: T[];
    pageSize: number;
}) {
    const { page, setPage, pages, visible } = usePagination(data, pageSize);

    return (
        <div className="flex flex-col gap-2 w-full">
            <ControlBar setPageFunction={setPage} pages={pages} page={page} />
            <div className="flex flex-col gap-2 px-4 py-2">
                {visible.map((item, idx) => (
                    <div key={idx}>
                        <IteratableComponent item={item} />
                    </div>
                ))}
            </div>
            <ControlBar setPageFunction={setPage} pages={pages} page={page} />
        </div>
    );
}

// data controls
function ControlBar({
    setPageFunction,
    pages,
    page,
}: {
    setPageFunction: React.Dispatch<React.SetStateAction<number>>;
    pages: number;
    page: number;
}) {
    return (
        <div className="h-[80px] flex flex-row items-center justify-between px-4 border-b border-white/20 last:border-b-0 last:border-t last:border-white/20">
            <span className="text-white/60 text-sm">Page {page} of {pages}</span>
            <div className="flex flex-row gap-2 h-full items-center">
                <PageinateButton setPageFunction={setPageFunction} pages={pages} functionType="start" />
                <PageinateButton setPageFunction={setPageFunction} pages={pages} functionType="previous" />
                <PageInput page={page} pages={pages} setPageFunction={setPageFunction} />
                <PageinateButton setPageFunction={setPageFunction} pages={pages} functionType="next" />
                <PageinateButton setPageFunction={setPageFunction} pages={pages} functionType="end" />
            </div>
        </div>
    );
}

// forward, backward, start, end
function PageinateButton({
    setPageFunction,
    pages,
    functionType
}: {
    setPageFunction: React.Dispatch<React.SetStateAction<number>>;
    pages: number;
    functionType: "next" | "previous" | "start" | "end";
}) {
    function onPress() {
        switch (functionType) {
            case "next":
                setPageFunction((p: number) => Math.min(p + 1, pages));
                break;
            case "previous":
                setPageFunction((p) => Math.max(p - 1, 1));
                break;
            case "start":
                setPageFunction(1);
                break;
            case "end":
                setPageFunction(pages);
                break;
        }
    }

    function Icon() {
        switch (functionType) {
            case "next":
                return <StepForward className="w-6 h-6" />;
            case "previous":
                return <StepBack className="w-6 h-6" />;
            case "start":
                return <SkipBack className="w-6 h-6" />;
            case "end":
                return <SkipForward className="w-6 h-6" />;
        }
    }

    return (
        <div
            className="h-[60%] aspect-square flex items-center justify-center cursor-pointer text-white/40 hover:text-white transition-colors"
            onClick={onPress}
        >
            <Icon />
        </div>
    );
}

// jump to page number
function PageInput({ page, pages, setPageFunction }: { page: number; pages: number; setPageFunction: React.Dispatch<React.SetStateAction<number>> }) {
    const [draft, setDraft] = useState(String(page));

    useEffect(() => { setDraft(String(page)); }, [page]);

    function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
        const val = e.target.value;
        if (/^\d*$/.test(val)) setDraft(val);
    }

    function handleBlur() {
        const parsed = parseInt(draft, 10);
        if (!isNaN(parsed) && parsed >= 1 && parsed <= pages) {
            setPageFunction(parsed);
        } else {
            setDraft(String(page));
        }
    }

    function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
        if (e.key === "Enter") e.currentTarget.blur();
    }

    return (
        <input
            type="text"
            inputMode="numeric"
            className="h-[60%] w-10 bg-transparent border border-white/20 rounded text-center text-sm text-white focus:outline-none focus:border-white/60 transition-colors"
            value={draft}
            onChange={handleChange}
            onBlur={handleBlur}
            onKeyDown={handleKeyDown}
        />
    );
}
