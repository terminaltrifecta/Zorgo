import React from "react";
import { View, StyleSheet, FlatList } from "react-native";
import SettingsItem from "./SettingsItem";

type Item = {
    id: string;
    label: string;
    icon: any;
};

type SettingsListProps = {
    items: Item[];
    selectedId: string;
    onSelect: (id: string) => void;
};

const ITEM_MAX_WIDTH = 260;

const SettingsList = ({ items, selectedId, onSelect }: SettingsListProps) => {
    return (
        <View style={styles.container}>
            <FlatList
                data={items}
                keyExtractor={(item) => item.id}
                contentContainerStyle={styles.content}
                renderItem={({ item }) => (
                    <View style={styles.itemWrapper}>
                        <SettingsItem
                            id={item.id}
                            label={item.label}
                            icon={item.icon}
                            selected={item.id === selectedId}
                            onPress={() => onSelect(item.id)}
                        />
                    </View>
                )}
            />
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        width: "25%",
        overflow: "visible",
        height: "100%",
    },
    content: {
        paddingTop: 15,
        paddingRight: 15,
        paddingLeft: 15,
        paddingBottom: 15,
    },
    itemWrapper: {
        maxWidth: ITEM_MAX_WIDTH,
        width: "100%",
    },
});

export default SettingsList;


