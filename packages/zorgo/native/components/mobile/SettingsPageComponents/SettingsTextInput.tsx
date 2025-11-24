import { View, Text, StyleSheet, TouchableOpacity, Image, TextInput } from "react-native";
import { useState } from "react";

interface SettingsTextInputProps {
    name: string,
    detail: string,
    onValueChange?: (newValue: string) => void,
    placeholder?: string,
    editable?: boolean,
    keyboardType?: 'default' | 'numeric' | 'email-address' | 'phone-pad'
}

const ZORGO_PURPLE = "rgb(153,67,233)";

const SettingsTextInput = (props: SettingsTextInputProps) => {
    const [value, setValue] = useState(props.detail);

    const handleValueChange = (newValue: string) => {
        setValue(newValue);
        props.onValueChange?.(newValue);
    };

    return (
        <View style={styles.container}>
            <View style={{ marginLeft: 15, flex: 1 }}>
                <Text style={styles.name}>{props.name}</Text>
                <TextInput
                    style={[
                        styles.input,
                        !props.editable && styles.disabledInput
                    ]}
                    value={value}
                    onChangeText={handleValueChange}
                    placeholder={props.placeholder}
                    editable={props.editable !== false}
                    keyboardType={props.keyboardType || 'default'}
                />
            </View>
        </View>
    )
}

const styles = StyleSheet.create({
    container: {
        backgroundColor: "rgb(255,255,255)",
        width: "100%",
        padding: 10,
        paddingLeft: 20,
        borderRadius: 20,
        marginBottom: 10,
        flexDirection: "row",
        alignItems: "center",
    },






    name: {
        fontSize: 20,
        fontWeight: 600,

    },

    detail: {
        color: "rgb(100,100,100)",
    },

    input: {
        borderWidth: 1,
        borderColor: "rgb(200,200,200)",
        borderRadius: 8,
        paddingHorizontal: 12,
        paddingVertical: 8,
        marginTop: 4,
        fontSize: 16,
        color: "rgb(50,50,50)",
        backgroundColor: "rgb(250,250,250)",
    },

    disabledInput: {
        backgroundColor: "rgb(245,245,245)",
        color: "rgb(150,150,150)",
    },

});

export default SettingsTextInput;