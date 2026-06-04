import { useFormStore } from "@zorgo/universal/store/FormStore"

export default function SubmitButton({ children }: { children?: React.ReactNode }) {
    const store = useFormStore()
    const status = store.getState().status

    return (
        <div className="pt-2">
            <button
                type="submit"
                disabled={status === "sending"}
                className="
                    w-full sm:w-auto px-8 py-3 rounded-xl
                    bg-zestia-red-500 text-white font-bold text-base
                    hover:bg-zestia-red-600 active:scale-95
                    disabled:opacity-50 disabled:cursor-not-allowed
                    transition
                "
            >
                {status === "sending" ? "Sending..." : children ?? "Submit"}
            </button>
            {status === "sent" && (
                <p className="text-green-600 font-medium mt-2">
                    Submitted successfully.
                </p>
            )}
            {status === "error" && (
                <p className="text-zestia-red-500 font-medium mt-2">
                    Something went wrong. Please try again.
                </p>
            )}
        </div>
    )
}



