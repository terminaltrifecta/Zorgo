import React from "react";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import {
    View,
    Text,
    StyleSheet,
    TouchableOpacity,
    ScrollView,
    Image,
} from "react-native";
import { StripeStore as useStripeStore } from "@shared";
import { useStripeTerminal, Reader } from "@stripe/stripe-terminal-react-native";


const ReaderSettingsPage = () => {
    const router = useRouter();
    const terminal = useStripeTerminal();

    const readers = useStripeStore((state) => state.readers);
    const connectedReader = useStripeStore((state) => state.connectedReader);
    const connectToReader = useStripeStore((state) => state.connectToReader);
    const disconnectReader = useStripeStore((state) => state.disconnectReader);
    const rebootReader = useStripeStore((state) => state.rebootReader);
    const discoverReaders = useStripeStore((state) => state.discoverReaders);

    return (
        <SafeAreaView style={styles.safeArea}>
            <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
                <View style={styles.actionRow}>
                    <TouchableOpacity
                        onPress={() => discoverReaders(terminal)}
                        style={[styles.primaryAction, styles.shadow]}
                        activeOpacity={0.85}
                    >
                        <Text style={styles.primaryActionText}>Discover Readers</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                        onPress={() => {
                            console.log("log info ============");
                            console.log("connectedReader", connectedReader);
                            console.log("readers", readers);
                            console.log("====================");
                        }}
                        style={[styles.primaryAction, styles.shadow]}
                        activeOpacity={0.85}
                    >
                        <Text style={styles.primaryActionText}>Log Info</Text>
                    </TouchableOpacity>
                </View>

                <View style={styles.readerSummaryRow}>
                    <View
                        style={[
                            styles.readerIconWrapper,
                            connectedReader ? styles.readerIconConnected : styles.readerIconDisconnected,
                            connectedReader && styles.shadow,
                        ]}
                    >
                        {/*<Image source={BLUETOOTH_ICON} style={styles.readerIcon} /> */}
                    </View>

                    <View style={styles.readerSummaryTextContainer}>
                        <Text style={styles.readerSummaryTitle}>Paired Reader</Text>
                        <Text style={styles.readerSummarySubtitle}>
                            View the currently paired reader or select a new one.
                        </Text>
                    </View>
                    <View style={styles.flexSpacer} />
                </View>

                <View style={styles.availableReadersContainer}>
                    <Text style={styles.availableReadersTitle}>Available Readers</Text>
                    <View style={styles.readerListCard}>
                        {readers.length > 0 ? (
                            readers.map((item) =>
                                connectedReader?.deviceType === item.deviceType ? (
                                    <SelectedReader
                                        key={item.id}
                                        reader={item}
                                        onDisconnect={() => disconnectReader(terminal)}
                                        onReboot={() => rebootReader(terminal)}
                                    />
                                ) : (
                                    <ReaderListItem
                                        key={item.id}
                                        reader={item}
                                        onSelect={() => connectToReader(item, terminal)}
                                    />
                                )
                            )
                        ) : (
                            <Text style={styles.emptyStateText}>No readers found</Text>
                        )}
                    </View>
                </View>
            </ScrollView>
        </SafeAreaView>
    );
};

type ReaderListProps = {
    reader: Reader.Type;
    onSelect: () => void;
};

const ReaderListItem = ({ reader, onSelect }: ReaderListProps) => {
    return (
        <TouchableOpacity
            onPress={onSelect}
            style={styles.readerItem}
            activeOpacity={0.85}
        >
            <Text style={styles.readerItemLabel}>{reader.deviceType}</Text>
        </TouchableOpacity>
    );
};

type SelectedReaderProps = {
    reader: Reader.Type;
    onDisconnect: () => void;
    onReboot: () => void;
};

const SelectedReader = ({ reader, onDisconnect, onReboot }: SelectedReaderProps) => {
    return (
        <View style={styles.selectedReaderContainer}>
            <View>
                {reader.batteryLevel !== undefined && reader.batteryLevel !== null && (
                    <View style={styles.readerBatteryRow}>
                        <Text style={styles.readerBatteryText}>
                            {(reader.batteryLevel * 100).toFixed(0)}%
                        </Text>
                    </View>
                )}
                <Text style={styles.selectedReaderLabel}>{reader.deviceType}</Text>
            </View>

            <View style={styles.selectedReaderActions}>
                <TouchableOpacity
                    onPress={onDisconnect}
                    style={[styles.readerActionButton, styles.shadow]}
                    activeOpacity={0.85}
                >
                    <Text style={styles.readerActionButtonLabel}>X</Text>
                </TouchableOpacity>

                <TouchableOpacity
                    onPress={onReboot}
                    style={[styles.readerActionButton, styles.shadow]}
                    activeOpacity={0.85}
                >
                    {/*<Image source={RESTART_ICON} style={styles.readerActionIcon} /> */}
                </TouchableOpacity>
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    safeArea: {
        flex: 1,
        backgroundColor: "#ffffff",
    },
    backButtonWrapper: {
        paddingHorizontal: 20,
        paddingTop: 20,
        paddingBottom: 8,
    },
    backButton: {
        width: 60,
        height: 60,
        borderRadius: 20,
        backgroundColor: "rgb(75,75,100)",
        justifyContent: "center",
        alignItems: "center",
    },
    backButtonIcon: {
        width: 30,
        height: 30,
        resizeMode: "contain",
    },
    scroll: {
        flex: 1,
    },
    scrollContent: {
        paddingBottom: 60,
    },
    actionRow: {
        flexDirection: "row",
        justifyContent: "flex-start",
        alignItems: "center",
        marginHorizontal: 40,
        marginBottom: 48,
    },
    primaryAction: {
        backgroundColor: "rgb(153,67,233)",
        borderRadius: 20,
        paddingVertical: 16,
        paddingHorizontal: 30,
        marginRight: 16,
    },
    primaryActionText: {
        fontSize: 20,
        fontWeight: "600",
        color: "#ffffff",
    },
    readerSummaryRow: {
        flexDirection: "row",
        alignItems: "center",
        width: 500,
        alignSelf: "center",
        marginBottom: 60,
    },
    readerIconWrapper: {
        width: 80,
        height: 80,
        borderRadius: 30,
        justifyContent: "center",
        alignItems: "center",
        marginRight: 20,
    },
    readerIconConnected: {
        backgroundColor: "rgb(153,67,233)",
    },
    readerIconDisconnected: {
        backgroundColor: "rgb(220,220,220)",
    },
    readerIcon: {
        width: 50,
        height: 50,
        resizeMode: "contain",
    },
    readerSummaryTextContainer: {
        flex: 1,
    },
    readerSummaryTitle: {
        fontSize: 35,
        fontWeight: "600",
        color: "rgb(75,75,100)",
    },
    readerSummarySubtitle: {
        fontSize: 20,
        color: "rgba(75,75,100,0.75)",
    },
    flexSpacer: {
        width: 0,
    },
    availableReadersContainer: {
        alignItems: "center",
    },
    availableReadersTitle: {
        fontSize: 20,
        color: "rgba(75,75,100,0.75)",
        marginBottom: 20,
    },
    readerListCard: {
        width: 500,
        borderRadius: 20,
        backgroundColor: "rgb(240,240,240)",
        overflow: "hidden",
        paddingVertical: 4,
    },
    readerItem: {
        paddingVertical: 24,
        paddingHorizontal: 48,
        borderBottomWidth: 1,
        borderBottomColor: "rgba(0,0,0,0.1)",
    },
    readerItemLabel: {
        fontSize: 20,
        fontWeight: "600",
        color: "rgb(75,75,100)",
    },
    selectedReaderContainer: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        backgroundColor: "rgb(153,67,233)",
        paddingHorizontal: 48,
        paddingVertical: 24,
        borderBottomWidth: 1,
        borderBottomColor: "rgba(0,0,0,0.1)",
    },
    readerBatteryRow: {
        flexDirection: "row",
        alignItems: "center",
        marginBottom: 4,
    },
    readerBatteryText: {
        color: "#ffffff",
        fontWeight: "600",
    },
    selectedReaderLabel: {
        fontSize: 24,
        fontWeight: "700",
        color: "#ffffff",
    },
    selectedReaderActions: {
        flexDirection: "row",
        alignItems: "center",
    },
    readerActionButton: {
        width: 56,
        height: 56,
        borderRadius: 16,
        backgroundColor: "#ffffff",
        justifyContent: "center",
        alignItems: "center",
        marginLeft: 16,
    },
    readerActionButtonLabel: {
        fontSize: 22,
        fontWeight: "700",
        color: "#000000",
    },
    readerActionIcon: {
        width: 40,
        height: 40,
        tintColor: "#000000",
        resizeMode: "contain",
    },
    emptyStateText: {
        fontSize: 18,
        color: "rgba(75,75,100,0.8)",
        paddingVertical: 24,
        textAlign: "center",
    },
    shadow: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.25,
        shadowRadius: 10,
        elevation: 10,
    },
});

export default ReaderSettingsPage;
