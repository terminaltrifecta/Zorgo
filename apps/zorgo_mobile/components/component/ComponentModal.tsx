import { useEffect, useMemo } from "react";
import { Text, TextInput, View } from "react-native";
import { formFieldFullWidthClassName } from "../ui/inputStyles";
import type { Component } from "@zorgo/universal/interfaces";
import ComponentIngredientStore from "@zorgo/universal/store/ComponentIngredientStore";
import { useModalStore } from "@zorgo/universal/store/ModalStore";
import ModalBase from "../menu/ModalBase";
import { ModalSectionHeader } from "../menu/modalLayout";
import type { OptionPickerOption } from "../promotions/OptionPicker";
import { Dropdown } from "@/components/ui/Dropdown";

interface ComponentModalProps {
    component?: Component;
}

function createDefaultComponent(): Component {
    return {
        id: 0,
        name: "",
        component_type_id: 0,
    };
}

export function ComponentModal({ component }: ComponentModalProps) {
    const goBack = useModalStore((state) => state.goBack);
    const setWorkingData = useModalStore((state) => state.setWorkingData);
    const addComponent = ComponentIngredientStore((state) => state.addComponent);
    const updateComponent = ComponentIngredientStore(
        (state) => state.updateComponent,
    );
    const deleteComponent = ComponentIngredientStore(
        (state) => state.deleteComponent,
    );
    const componentTypes = ComponentIngredientStore(
        (state) => state.componentTypes,
    );

    const workingComponent = useModalStore(
        (state) => state.stack[state.stack.length - 1]?.workingData,
    ) as Component | undefined;

    const isNew = !component;

    useEffect(() => {
        if (!workingComponent) {
            const fresh = component ?? createDefaultComponent();
            setWorkingData(fresh);
        }
    }, [component, setWorkingData, workingComponent]);

    const typeOptions = useMemo(
        () =>
            componentTypes.map((type) => ({
                value: type.id,
                label: type.type_name,
            })),
        [componentTypes],
    );

    const isModified = useMemo(() => {
        if (!workingComponent) return false;
        if (isNew) return workingComponent.name.trim().length > 0;
        return JSON.stringify(workingComponent) !== JSON.stringify(component);
    }, [workingComponent, component, isNew]);

    const isValid = useMemo(() => {
        if (!workingComponent) return false;
        return (
            workingComponent.name.trim().length > 0 &&
            workingComponent.component_type_id > 0
        );
    }, [workingComponent]);

    if (!workingComponent) return null;

    const handleSave = () => {
        if (!isValid) return;
        if (component) {
            updateComponent(workingComponent);
        } else {
            addComponent(workingComponent);
        }
        goBack();
    };

    const handleDelete = component
        ? () => {
              deleteComponent(workingComponent.id);
              goBack();
          }
        : undefined;

    return (
        <ModalBase
            title={isNew ? "New Component" : "Edit Component"}
            description="Configure the component details."
            isModified={isModified}
            onSave={handleSave}
            saveDisabled={!isValid}
            onDelete={handleDelete}
            deleteLabel="Delete Component"
        >
            <View className="gap-4">
                <ModalSectionHeader title="Basic Info" />

                <View className="gap-2">
                    <Text className="text-white/60">Name</Text>
                    <TextInput
                        className={formFieldFullWidthClassName}
                        placeholder="e.g. Chicken"
                        placeholderTextColor="rgba(255,255,255,0.4)"
                        value={workingComponent.name}
                        onChangeText={(name) =>
                            setWorkingData({ ...workingComponent, name })
                        }
                    />
                </View>

                <View className="gap-2">
                    <Text className="text-white/60">Component Type</Text>
                    <Dropdown<OptionPickerOption<number>>
                        selected={typeOptions.find(
                            (option) =>
                                option.value ===
                                workingComponent.component_type_id,
                        )}
                        setSelected={(option) =>
                            setWorkingData({
                                ...workingComponent,
                                component_type_id: option.value,
                            })
                        }
                        isSelected={(option) =>
                            option.value ===
                            workingComponent.component_type_id
                        }
                        getLabel={(option) => option.label}
                        options={typeOptions}
                    />
                </View>
            </View>
        </ModalBase>
    );
}
