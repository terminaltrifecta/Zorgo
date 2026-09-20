import { describe, expect, it } from "vitest"
import createForm from "./FormStore"

describe("FormStore", () => {
    it("drops a field's value when it unmounts, so it can't leak into submission or a later remount", () => {
        const store = createForm({ onSubmit: () => {} })
        const config = { required: false, validate: () => null }

        const unregister = store.getState().registerField("address", config)
        store.getState().setValue("address", "123 Main St")
        expect(store.getState().values.address).toBe("123 Main St")

        unregister()
        expect(store.getState().values.address).toBeUndefined()

        store.getState().registerField("address", { ...config, defaultValue: "" })
        expect(store.getState().values.address).toBe("")
    })
})
