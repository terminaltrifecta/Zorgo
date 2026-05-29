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

        return groups.filter((group) => group.components.length > 0);
    }, [components, componentTypes, searchQuery]);

    return (
        <View className="flex-1 gap-4">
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
                    Select a franchise on the Account tab to view components.
                </Text>
            ) : null}

            {componentsLoading ? (
                <View className="flex-1 items-center justify-center">
                    <ActivityIndicator color={theme.white} size="large" />
                </View>
            ) : (
                <ScrollView
                    className="flex-1"
                    contentContainerClassName="gap-16 pb-4"
                    showsVerticalScrollIndicator={false}
                >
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
                            Add Component
                        </Text>
                    </Pressable>

                    {groupedComponents.length === 0 ? (
                        <View className="rounded-xl border border-faintWhite bg-darkerBg/60 p-5">
                            <Text className="text-white/60">
                                {searchQuery.trim()
                                    ? "No components match your search."
                                    : "No components found yet. Create your first component to get started."}
                            </Text>
                        </View>
                    ) : (
                        groupedComponents.map((group) => (
                            <View
                                key={group.componentType.id}
                                className="gap-4"
                            >
                                <Text className="text-white text-2xl font-semibold">
                                    {group.componentType.type_name}
                                </Text>

                                <View className="gap-4">
                                    {group.components.map((component) => (
                                        <Pressable
                                            key={component.id}
                                            className="bg-lighterBg rounded-2xl p-4 px-6 gap-1"
                                            onPress={() =>
                                                openComponentModal(component)
                                            }
                                        >
                                            <Text className="text-white text-xl font-medium capitalize">
                                                {component.name}
                                            </Text>
                                            <Text className="text-white text-lg opacity-50">
                                                Tap to edit
                                            </Text>
                                        </Pressable>
                                    ))}
                                </View>
                            </View>
                        ))
                    )}
                </ScrollView>
            )}
        </View>
    );
}
