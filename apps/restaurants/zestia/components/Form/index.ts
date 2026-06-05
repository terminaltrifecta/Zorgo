// Form/index.ts — single import surface
export { default as DynamicFormShell } from "./Form"

// components - things the user doesnt input
export { default as FieldError } from "./components/FieldError"
export { default as Header } from "./components/Header"
export { default as SectionLabel } from "./components/SectionLabel"
export { default as FieldLabel } from "./primitives/FieldLabel"

// primitives - for building fields
// they do not register as a form field
export { default as TextInput } from "./primitives/TextInput"
export { default as NativeDateInput } from "./primitives/DateInput"
export { default as NativeTimeInput } from "./primitives/TimeInput"
export { default as NumberInput } from "./primitives/NumberInput"
export { default as RadioInput } from "./primitives/RadioInput"
export type { RadioOption, RadioOptionClassName } from "./primitives/RadioInput"
export { default as ConditionalRenderer } from "./composites/ConditionalRenderer"

// fields - inputs with validation and state management
export { default as FirstNameField } from "./fields/FirstNameField"
export { default as LastNameField } from "./fields/LastNameField"
export { default as PhoneField } from "./fields/PhoneField"
export { default as LocationField } from "./fields/Location"
export { default as RadioField } from "./fields/RadioField"
export type { RadioChoice } from "./fields/RadioField"
export { default as TimeField } from "./fields/TimeField"
export { default as DateField } from "./fields/DateField"

// composites - groups of different fields to form a single field
export { default as NameFields } from "./composites/NameFields"
export { default as DateTime } from "./composites/DateTime"
export type { TimeConstraints } from "./timeConstraints"

// hooks — exported so users can build their own fields
export { default as useRegisterField } from "./hooks/useRegisterField"
export { default as useField } from "./hooks/useField"
export { default as useFormStatus } from "./hooks/useFormStatus"
export { default as useFormValues } from "./hooks/useFormValues"