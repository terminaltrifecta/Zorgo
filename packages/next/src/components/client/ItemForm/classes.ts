export function cn(...parts: Array<string | undefined | false>) {
    return parts.filter(Boolean).join(" ");
}

export function money(cents: number) {
    return `$${(cents / 100).toFixed(2)}`;
}

/** Per-slot Tailwind classes for the item customization form. */
export type ClientItemFormItemClasses = Partial<{
    baseContainer: string;
    title: string;
    description: string;
    section: string;
    sectionTitle: string;
    optionsRow: string;
    optionButton: string;
    optionButtonSelected: string;
    optionButtonUnselected: string;
    optionButtonLabel: string;
    optionButtonUpcharge: string;
    servingsRow: string;
    servingsLabel: string;
    servingsControls: string;
    incrementButton: string;
    servingsValue: string;
    ruleError: string;
    portionHint: string;
    commentsTextarea: string;
    quantityRow: string;
    submitButton: string;
    notFound: string;
}>;

/**
 * Structural / theme defaults. Merged with `itemClasses` via
 * {@link mergeClientItemFormItemClasses}.
 */
export const CLIENT_ITEM_FORM_DEFAULT_ITEM_CLASSES: Required<ClientItemFormItemClasses> =
    {
        baseContainer: "flex flex-col gap-8",
        title: "text-4xl font-extrabold text-primary",
        description: "opacity-70 text-xl",
        section:
            "flex flex-col gap-2 shadow-sm rounded-xl p-4 bg-background-elevated border-3 border-foreground/[15%]",
        sectionTitle: "font-bold text-2xl py-4",
        optionsRow: "flex flex-row flex-wrap gap-2",
        optionButton:
            "flex flex-col items-start gap-0.5 p-3 px-4 rounded-xl border-3 text-lg hover:translate-y-[-2px] transition-all duration-300",
        optionButtonSelected: "bg-background-recessed border-transparent",
        optionButtonUnselected:
            "bg-background-elevated border-foreground/[15%]",
        optionButtonLabel: "font-semibold leading-tight",
        optionButtonUpcharge: "opacity-60",
        servingsRow: "flex flex-row items-center justify-between gap-4 text-xl",
        servingsLabel: "opacity-75",
        servingsControls: "flex flex-row items-center gap-2",
        incrementButton:
            "bg-background text-foreground w-10 h-10 rounded-xl flex items-center justify-center hover:bg-foreground hover:text-background transition-all duration-300",
        servingsValue: "w-8 md:w-12 font-semibold opacity-75 text-center",
        ruleError: "text-sm text-red-500",
        portionHint: "text-base font-normal opacity-60",
        commentsTextarea:
            "p-4 rounded-xl border-3 border-foreground/[15%] outline-none resize-none",
        quantityRow: "flex flex-row items-center gap-4 text-xl",
        submitButton:
            "bg-primary text-primary-foreground p-4 rounded-xl text-lg font-semibold hover:bg-primary/80 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-300",
        notFound: "",
    };

export function mergeClientItemFormItemClasses(
    overrides?: ClientItemFormItemClasses,
) {
    const d = CLIENT_ITEM_FORM_DEFAULT_ITEM_CLASSES;
    return {
        baseContainer: cn(d.baseContainer, overrides?.baseContainer),
        title: cn(d.title, overrides?.title),
        description: cn(d.description, overrides?.description),
        section: cn(d.section, overrides?.section),
        sectionTitle: cn(d.sectionTitle, overrides?.sectionTitle),
        optionsRow: cn(d.optionsRow, overrides?.optionsRow),
        optionButton: cn(d.optionButton, overrides?.optionButton),
        optionButtonSelected: cn(
            d.optionButtonSelected,
            overrides?.optionButtonSelected,
        ),
        optionButtonUnselected: cn(
            d.optionButtonUnselected,
            overrides?.optionButtonUnselected,
        ),
        optionButtonLabel: cn(
            d.optionButtonLabel,
            overrides?.optionButtonLabel,
        ),
        optionButtonUpcharge: cn(
            d.optionButtonUpcharge,
            overrides?.optionButtonUpcharge,
        ),
        servingsRow: cn(d.servingsRow, overrides?.servingsRow),
        servingsLabel: cn(d.servingsLabel, overrides?.servingsLabel),
        servingsControls: cn(d.servingsControls, overrides?.servingsControls),
        incrementButton: cn(d.incrementButton, overrides?.incrementButton),
        servingsValue: cn(d.servingsValue, overrides?.servingsValue),
        ruleError: cn(d.ruleError, overrides?.ruleError),
        portionHint: cn(d.portionHint, overrides?.portionHint),
        commentsTextarea: cn(d.commentsTextarea, overrides?.commentsTextarea),
        quantityRow: cn(d.quantityRow, overrides?.quantityRow),
        submitButton: cn(d.submitButton, overrides?.submitButton),
        notFound: cn(d.notFound, overrides?.notFound),
    };
}

/**
 * Fully-resolved classes. Every section takes this (not the partial overrides)
 * so a subcomponent used on its own and one composed into ClientItemForm merge
 * the defaults exactly once.
 */
export type ClientItemFormSlots = ReturnType<
    typeof mergeClientItemFormItemClasses
>;

export const CLIENT_ITEM_FORM_SLOTS: ClientItemFormSlots =
    mergeClientItemFormItemClasses();
