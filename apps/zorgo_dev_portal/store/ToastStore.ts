import { create } from "zustand";

export type Toast = {
    id: string;
    title: string;
    body: string;
    href?: string;
};

let _id = 0;

const ToastStore = create<{
    toasts: Toast[];
    add: (title: string, body?: string, href?: string) => void;
    remove: (id: string) => void;
}>()((set) => ({
    toasts: [],
    add: (title, body = "", href) => {
        const id = String(++_id);
        set((s) => ({ toasts: [...s.toasts, { id, title, body, href }] }));
        setTimeout(() => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })), 5000);
    },
    remove: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));

export default ToastStore;
