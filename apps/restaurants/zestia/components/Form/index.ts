import DynamicFormShell from "./Form"
import * as FormFields from "./_components"

export type {
    DynamicFormValues,
    DynamicFormSubmitValues,
    DynamicFormFieldName,
    DynamicFormFieldConfig,
    DynamicFormContextValue,
} from "./Form"

export {
    useDynamicForm,
    DynamicFormContext,
    defaultDynamicFormValues,
} from "./Form"

type FormComponent = typeof DynamicFormShell & typeof FormFields

const Form = Object.assign(DynamicFormShell, FormFields) as FormComponent

export default Form
