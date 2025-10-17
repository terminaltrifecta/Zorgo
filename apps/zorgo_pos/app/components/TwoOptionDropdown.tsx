import React from "react"
import { Modal, TouchableOpacity, View } from "react-native"
import { StyleSheet } from "react-native";
import { Text } from "react-native";

interface TwoOptionDropdownProps {
    dropdownOpen: boolean;
    setDropdownOpen: (value: boolean) => void;
    selectedItem?: boolean;
    setSelectedItem: (value: boolean) => void;
    option1: string;
    option2: string;
}

export default function TwoOptionDropdown({ dropdownOpen, setDropdownOpen, selectedItem: selectedItem, setSelectedItem: setSelectedItem, option1, option2 }: TwoOptionDropdownProps) {

    return (
        <Modal
            visible={dropdownOpen}
            transparent={true}
            animationType="none"
            onRequestClose={() => setDropdownOpen(false)}
        >
            <TouchableOpacity
                style={styles.dropdownOverlay}
                activeOpacity={1}
                onPress={() => setDropdownOpen(false)}
            >
                <View style={styles.dropdownMenu}>
                    <TouchableOpacity
                        style={selectedItem === true ? styles.selectedDropdownItem : styles.dropdownItem}
                        onPress={() => { setSelectedItem(true); setDropdownOpen(false) }}
                    >
                        <Text style={selectedItem === true ? styles.selectedDropdownItemText : styles.dropdownItemText}>
                            {option1}
                        </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                        style={selectedItem === false ? styles.selectedDropdownItem : styles.dropdownItem}
                        onPress={() => { setSelectedItem(false); setDropdownOpen(false) }}
                    >
                        <Text style={selectedItem === false ? styles.selectedDropdownItemText : styles.dropdownItemText}>
                            {option2}
                        </Text>
                    </TouchableOpacity>
                </View>
            </TouchableOpacity>
        </Modal>
    )
}


const styles = StyleSheet.create({
    dropdownOverlay: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
        backgroundColor: "rgba(0,0,0,0.3)",
    },
    dropdownMenu: {
        backgroundColor: "white",
        borderRadius: 10,
        padding: 10,
        minWidth: 150,
        elevation: 20,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.25,
        shadowRadius: 3.84,
    },
    dropdownItem: {
        padding: 15,
        borderBottomColor: "rgba(0,0,0,0.1)",
    },
    dropdownItemText: {
        fontSize: 18,
        fontWeight: "500",
    },
    selectedDropdownItem: {
        padding: 15,
        backgroundColor: "rgba(153,67,233,0.1)",
        borderRadius: 10,
    },
    selectedDropdownItemText: {
        fontSize: 18,
        fontWeight: "700",
        color: "rgb(153,67,233)",
    },
});
