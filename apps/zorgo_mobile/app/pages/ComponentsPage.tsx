import {
    View,
    Text,
    TextInput,
    ScrollView,
    ActivityIndicator,
    Pressable,
} from "react-native";
import { useEffect, useMemo, useState } from "react";
import { Search, Plus } from "lucide-react-native";
import LocationStore from "@zorgo/universal/store/LocationStore";
import ComponentIngredientStore from "@zorgo/universal/store/ComponentIngredientStore";
import type { Component } from "@zorgo/universal/interfaces";
import { theme } from "../../constants/theme";
import { openComponentModal } from "@/components/menu/MenuModalMounter";

export default function ComponentsPage() {
    const [searchQuery, setSearchQuery] = useState("");
    const [componentsLoading, setComponentsLoading] = useState(false);

    const franchiseId = LocationStore((state) => state.franchiseId);
    const components = ComponentIngredientStore((state) => state.components);
    const componentTypes = ComponentIngredientStore(
        (state) => state.componentTypes,
    );

    useEffect(() => {
        if (!franchiseId) return;

        let cancelled = false;

        const loadComponents = async () => {
            setComponentsLoading(true);
            await ComponentIngredientStore.getState().start();
            if (!cancelled) setComponentsLoading(false);
        };

        void loadComponents();

        return () => {
            cancelled = true;
        };
    }, [franchiseId]);

    const groupedComponents = useMemo(() => {
        const query = searchQuery.trim().toLowerCase();
        const groups = componentTypes.map((componentType) => ({
            componentType,
            components: components.filter(
                (component) =>
                    component.component_type_id === componentType.id &&
                    component.name.toLowerCase().includes(query),
            ),
        }));

        if (query) {
            return groups.filter((group) => group.components.length > 0);
        }

        return groups;
    }, [components, componentTypes, searchQuery]);

    return (
        <View className="flex-1 gap-4">
            {componentsLoading ? (
                <View className="flex-1 items-center justify-center">
                    <ActivityIndicator color={theme.white} size="large" />
                </View>
            ) : (
                <ScrollView
                    className="flex-1"
                    contentContainerClassName="gap-8 pb-4"
                    showsVerticalScrollIndicator={false}
                >
                    <View className="gap-2">
                        <Text className="text-white text-4xl font-bold">
                            Components
                        </Text>
                        <Text className="text-white text-lg opacity-75">
                            Manage the components used across your menu.
                        </Text>
                    </View>

                    <View className="gap-4">
                        <View className="border-faintWhite border-2 rounded-full flex-row items-center gap-2 px-4">
                            <Search
                                color="rgba(255,255,255,0.5)"
                                strokeWidth={2}
                                width={25}
                                height={25}
                            />
                            <TextInput
                                placeholder="Search components..."
                                placeholderTextColor={"rgba(255,255,255,0.4)"}
                                value={searchQuery}
                                onChangeText={setSearchQuery}
                                className="flex-1 text-xl text-white py-3"
                            />
                        </View>

                        {!franchiseId ? (
                            <Text className="text-white/60 text-lg">
                                Select a franchise on the Account tab to view
                                components.
                            </Text>
                        ) : null}

                        <Pressable
                            className="self-start flex-row items-center gap-2 bg-white rounded-full p-3 px-4 pr-6 border-faintWhite"
                            onPress={() => openComponentModal()}
                        >
                            <Plus
                                color="black"
                                strokeWidth={2}
                                width={25}
                                height={25}
                            />
                            <Text className="text-primaryBg text-xl font-semibold">
                                New Component
                            </Text>
                        </Pressable>
                    </View>

                    {groupedComponents.map((group) => (
                        <View
                            key={group.componentType.id}
                            className="gap-4 mt-8"
                        >
                            <Text className="text-white text-2xl opacity-75">
                                {group.componentType.type_name}
                            </Text>
                            <View className="h-[1px] bg-white/10 w-full" />

                            {group.components.length === 0 ? (
                                <View className="rounded-xl border border-faintWhite bg-darkerBg/60 p-5">
                                    <Text className="text-white/60">
                                        No components in this type.
                                    </Text>
                                </View>
                            ) : (
                                <View className="gap-4">
                                    {group.components.map((component) => {
                                        const subtitle =
                                            renderComponentSubtitle(component);

                                        return (
                                            <Pressable
                                                key={component.id}
                                                className="gap-1 py-2"
                                                onPress={() =>
                                                    openComponentModal(
                                                        component,
                                                    )
                                                }
                                            >
                                                <Text className="text-white text-xl font-medium capitalize">
                                                    {component.name}
                                                </Text>
                                                {subtitle ? (
                                                    <Text className="text-white text-lg opacity-50">
                                                        {subtitle}
                                                    </Text>
                                                ) : null}
                                            </Pressable>
                                        );
                                    })}
                                </View>
                            )}
                        </View>
                    ))}
                </ScrollView>
            )}
        </View>
    );
}

function renderComponentSubtitle(component: Component): string | null {
    if (component.is_base) return "Base component";

    if (component.servings_per_item != null) {
        return `${component.servings_per_item} serving${
            component.servings_per_item === 1 ? "" : "s"
        } per item`;
    }

    return null;
}
