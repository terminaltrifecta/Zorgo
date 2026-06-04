// Form/index.ts — single import surface
export { default as DynamicFormShell } from "./Form"
export { default as ConditionalRenderer } from "./composites/ConditionalRenderer"
export { default as FieldError } from "./components/FieldError"
// primitives
export { default as TextInput } from "./primitives/TextInput"
export { default as NumberInput } from "./primitives/NumberInput"
export { default as RadioInput } from "./primitives/RadioInput"

// fields
export { default as FirstNameField } from "./fields/FirstNameField"
export { default as LastNameField } from "./fields/LastNameField"
export { default as PhoneField } from "./fields/PhoneField"

// composites
export { default as NameFields } from "./composites/NameFields"

// hooks — exported so users can build their own fields
export { default as useRegisterField } from "./hooks/useRegisterField"
export { default as useField } from "./hooks/useField"
export { default as useFormStatus } from "./hooks/useFormStatus"
export { default as useFormValues } from "./hooks/useFormValues"