import FirstNameField from "../fields/FirstNameField"
import LastNameField from "../fields/LastNameField"

export default function NameFields({ outerClassname, inputClassname }: { outerClassname?: string, inputClassname?: string }) {

    return (
        <fieldset className={outerClassname}>
            <FirstNameField className={inputClassname} />
            <LastNameField className={inputClassname} />
        </fieldset>
    )
}