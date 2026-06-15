// Form/index.ts — single import surface
export { default as DynamicFormShell } from "./Form"
export { default as SubmitButton } from "./components/SubmitButton"

// components - things the user doesnt input
export { default as FieldError } from "./components/FieldError"
export { default as Header } from "./components/Header"
export { default as SectionLabel } from "./components/SectionLabel"
export { default as PricePreview } from "./components/PricePreview"
// primitives - for building fields
// they do not register as a form field
export { default as ConditionalRenderer } from "./composites/ConditionalRenderer"

// fields - inputs with validation and state management
export { default as TextField } from "./fields/TextField"
export { default as PhoneField } from "./fields/PhoneField"
export { default as EmailField } from "./fields/EmailField"
export { default as LocationField } from "./fields/Location"
export { default as ClickableField } from "./fields/ClickableField"
export { default as TimeField } from "./fields/TimeField"
export { default as DateField } from "./fields/DateField"

export { default as DiscreteNumberField } from "./fields/DiscreteNumberField"
// composites - groups of different fields to form a single field
export { default as NameFields } from "./composites/NameFields"
export { default as DateTime } from "./composites/DateTime"
export type { TimeConstraints } from "./timeConstraints"

// hooks — exported so users can build their own fields
export { default as useRegisterField } from "./hooks/useRegisterField"
export { default as useField } from "./hooks/useField"
export { default as useFormStatus } from "./hooks/useFormStatus"
export { default as useFormValues } from "./hooks/useFormValues"
export { default as useFormValidity } from "./hooks/useFormValidity"