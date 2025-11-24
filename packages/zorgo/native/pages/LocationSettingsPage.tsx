import React from "react";
import { View, Text, StyleSheet, FlatList } from "react-native";
import { useGetLocations } from "../../native/store/SessionStore";
import { useSelectedLocation } from "../../native/store/SessionStore";
import { useSetSelectedLocation } from "../../native/store/SessionStore";
import { LocationSelect } from "../../native/components";
import PageTwoColumn from "../../native/components/mobile/SettingsPageComponents/PageTwoCol";

const LocationSettingsPage = () => {
    const locations = useGetLocations();
    const selectedLocation = useSelectedLocation();
    const setSelectedLocation = useSetSelectedLocation();

    const left = (
        <View>
            <Text style={styles.title}>Locations</Text>
            <FlatList
                data={locations}
                keyExtractor={(l) => l.location_id?.toString() || ""}
                renderItem={({ item }) => (
                    <LocationSelect
                        name={item.name}
                        selected={item.location_id === selectedLocation.location_id}
                        onPress={() => setSelectedLocation(item)}
                    />
                )}
            />
        </View>
    );

    return <PageTwoColumn left={left} right={<></>} />;
};

const styles = StyleSheet.create({
    title: {
        fontSize: 24,
        fontWeight: 700,
        color: "rgb(50,50,50)",
        marginBottom: 12,
    },
    subtitle: {
        fontSize: 16,
        color: "rgb(100,100,100)",
    },
});

export default LocationSettingsPage;


