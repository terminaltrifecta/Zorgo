
export default function FieldLabel({ children, required }: { children: React.ReactNode; required?: boolean }) {
    return (
        <label className="text-sm font-semibold text-stone-500 uppercase tracking-widest">
            {children}
            {required && <span className="text-zestia-red-500 ml-1">*</span>}
        </label>
    )
}

