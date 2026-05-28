import { Employee } from "@zorgo/universal";
import { Modal, Pressable, View, Text, ScrollView } from "react-native";



export default function ServerSelectionModal({
    visible,
    setVisible,
    employees,
    setServerId,
    getEmployeeDisplayLabel,

}: {
    visible: boolean;
    setVisible: (visible: boolean) => void;
    employees: Employee[];
    setServerId: (serverId: number) => void;
    getEmployeeDisplayLabel: (employee: Employee) => string;
}) {

    return (


        <Modal
            visible={visible}
            transparent
            animationType="fade"
            onRequestClose={() => setVisible(false)}
        >
            <Pressable
                className="flex-1 bg-[rgba(0,0,0,0.3)] justify-center items-center p-6"
                onPress={() => setVisible(false)}
            >
                <View
                    className="bg-primaryBg rounded-3xl border-2 border-faintWhite w-full max-w-md overflow-hidden"
                    style={{ elevation: 10, maxHeight: "70%" }}
                >
                    <Text className="text-white text-2xl font-semibold p-4 text-center border-b border-faintWhite">
                        Choose waiter(ess)
                    </Text>
                    <ScrollView
                        className="max-h-96"
                        keyboardShouldPersistTaps="handled"
                    >
                        {employees.length === 0 ? (
                            <Text className="text-white/70 text-lg p-6 text-center">
                                No employees in session
                            </Text>
                        ) : (
                            employees.map((employee) => (
                                <Pressable
                                    key={String(employee.employee_id)}
                                    className="border-b border-faintWhite px-5 py-4 active:bg-lighterBg"
                                    onPress={() => {
                                        setServerId(employee.employee_id);
                                        setVisible(false);
                                    }}
                                >
                                    <Text className="text-white text-xl">
                                        {getEmployeeDisplayLabel(employee)}
                                    </Text>
                                </Pressable>
                            ))
                        )}
                    </ScrollView>
                </View>
            </Pressable>
        </Modal>
    )

}