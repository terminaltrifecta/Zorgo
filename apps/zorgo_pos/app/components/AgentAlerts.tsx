import React, { useState, useEffect } from "react";
import { View, Pressable, Text, Modal, StyleSheet } from "react-native";
import { MailOpen } from "iconoir-react-native";
import useAgentAlertStore from "@zorgo/universal/store/AgentAlertStore";
import Alert from "@zorgo/native/components/Alert/Alert";

const NAV_ICON = {
    color: "white" as const,
    strokeWidth: 2 as const,
    width: 24,
    height: 24,
};

export default function AgentAlerts() {
    const alerts = useAgentAlertStore((state) => state.alerts);

    const activeAlerts = alerts.filter(a => a.status === "pending" || a.status === "seen");

    const [isOpen, setIsOpen] = useState(false);
    const [currentIndex, setCurrentIndex] = useState(0);

    useEffect(() => {
        if (activeAlerts.length > 0 && currentIndex >= activeAlerts.length) {
            setCurrentIndex(activeAlerts.length - 1);
        } else if (activeAlerts.length === 0 && currentIndex !== 0) {
            setCurrentIndex(0);
        }
    }, [activeAlerts.length, currentIndex]);

    // When there are no active alerts, close the modal automatically
    useEffect(() => {
        if (activeAlerts.length === 0 && isOpen) {
            setIsOpen(false);
        }
    }, [activeAlerts.length, isOpen]);

    const currentAlert = activeAlerts[currentIndex];

    return (
        <View>
            <Pressable
                className="p-2 relative flex-row items-center justify-center"
                onPress={() => {
                    if (activeAlerts.length > 0) {
                        setIsOpen(!isOpen);
                    }
                }}
            >
                <MailOpen {...NAV_ICON} />
                {activeAlerts.length > 0 && (
                    <View className="absolute top-1 right-1 w-4 h-4 rounded-full bg-red-500 items-center text-center justify-center">
                        <Text className="text-white text-xs font-bold">
                            {activeAlerts.length > 9 ? '9+' : activeAlerts.length}
                        </Text>
                    </View>
                )}
            </Pressable>

            <Modal
                transparent={true}
                visible={isOpen && activeAlerts.length > 0}
                animationType="fade"
                onRequestClose={() => setIsOpen(false)}
            >
                <View 
                    style={StyleSheet.absoluteFill} 
                    pointerEvents="box-none"
                    className="flex-1"
                >
                    {currentAlert && (
                        <View className="absolute bottom-[90px] left-4">
                            <Alert
                                alertId={currentAlert.id}
                                alertPage={currentAlert.alert_page}
                                onClose={() => {
                                    useAgentAlertStore.getState().dismiss(currentAlert.id, "User closed alert");
                                }}
                                onNext={() => setCurrentIndex((prev) => Math.min(activeAlerts.length - 1, prev + 1))}
                                onPrev={() => setCurrentIndex((prev) => Math.max(0, prev - 1))}
                                currentIndex={currentIndex}
                                totalCount={activeAlerts.length}
                            />
                        </View>
                    )}
                </View>
            </Modal>
        </View>
    );
}
