interface TextInputProps {
    onChange: (value: string) => void;
    value: string;
    name?: string;
    placeholder?: string;
    multi?: boolean;
    type?: "text" | "tel" | "email";
}

export default function TextInput(props: TextInputProps) {
    const placeholder = props.placeholder ? props.placeholder : "";

    const handleInputChange = (
        event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
    ) => {
        props.onChange(event.target.value);
    };

    return (
        <div className="w-full">
            {props.name && (
                <p className="mb-2 text-sm font-medium text-white/60">
                    {props.name}
                </p>
            )}
            {props.multi ? (
                <textarea
                    className="w-full resize-none rounded-xl bg-lighterBg border-2 border-transparent p-4 text-white placeholder:text-white/40 outline-none focus:border-faintWhite transition-colors"
                    value={props.value}
                    onChange={handleInputChange}
                    placeholder={placeholder}
                    rows={3}
                />
            ) : (
                <input
                    className="w-full rounded-xl bg-lighterBg border-2 border-transparent p-4 text-white placeholder:text-white/40 outline-none focus:border-faintWhite transition-colors"
                    type={props.type ?? "text"}
                    value={props.value}
                    onChange={handleInputChange}
                    placeholder={placeholder}
                />
            )}
        </div>
    );
}