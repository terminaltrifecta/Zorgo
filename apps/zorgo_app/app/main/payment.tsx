import React, { useState, useEffect } from "react";
import { 
  View, 
  Text, 
  TouchableOpacity, 
  Alert, 
  ScrollView, 
  ActivityIndicator,
  TextInput
} from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useAppSelector, useAppDispatch } from "../redux/store";
import { clearWorkingOrder, selectCartTotalPrice, selectCartTotalItems } from "../redux/slices/salesSlice";
import { usePaymentStore, PaymentMethodType, SplitPaymentDetails } from "../stores/usePaymentStore";
import { useTerminal, useTerminalReady, TerminalProvider } from "../components/TerminalInitializer";
import { 
  processCardPayment, 
  processCashPayment, 
  processSplitPayment,
  processInventoryDepletion 
} from "../services/paymentService";
import { useBillReceiptPrinter } from "../services/billReceiptService";
import { ItemLevelPaymentScreen } from "../components/ItemLevelPaymentScreen";

function PaymentScreenContent() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const terminal = useTerminal();
  const isTerminalReady = useTerminalReady();
  const { printBillReceipt } = useBillReceiptPrinter();

  // Redux state
  const workingOrder = useAppSelector((state) => state.sales.workingOrder);
  const locationId = useAppSelector((state) => state.restaurant.SelectedLocation?.location_id);
  const franchiseId = useAppSelector((state) => state.restaurant.SelectedLocation?.franchise_id);
  const orderTotal = useAppSelector(selectCartTotalPrice);
  const totalItems = useAppSelector(selectCartTotalItems);

  // Payment store state
  const {
    flowStage,
    error,
    selectedPaymentMethod,
    splitPaymentDetails,
    printOptions,
    cashDrawerStatus,
    setSelectedPaymentMethod,
    setSplitPaymentDetails,
    setPrintOptions,
    setFlowStage,
    setError,
    clearPaymentState,
    openCashDrawer,
    shouldCheckPermissions,
  } = usePaymentStore();

  // Local state
  const [cashAmount, setCashAmount] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [showItemLevelPayment, setShowItemLevelPayment] = useState(false);
  const [completedTransaction, setCompletedTransaction] = useState<{
    transactionId: string;
    paymentMethod: PaymentMethodType;
    splitDetails?: SplitPaymentDetails;
  } | null>(null);

  // Calculate split payment details when cash amount changes
  useEffect(() => {
    if (selectedPaymentMethod === "split" && cashAmount) {
      const cashCents = Math.round(parseFloat(cashAmount) * 100);
      const totalCents = Math.round(orderTotal * 100);
      const cardCents = Math.max(0, totalCents - cashCents);
      
      setSplitPaymentDetails({
        cashAmount: cashCents,
        cardAmount: cardCents,
        totalAmount: totalCents,
      });
    }
  }, [cashAmount, orderTotal, selectedPaymentMethod, setSplitPaymentDetails]);

  const handlePaymentMethodSelect = (method: PaymentMethodType) => {
    setSelectedPaymentMethod(method);
    clearPaymentState();
    
    if (method !== "split") {
      setCashAmount("");
      setSplitPaymentDetails(null);
    }
  };

  const validateOrder = () => {
    if (!workingOrder.items.length) {
      Alert.alert("Error", "No items in order");
      return false;
    }

    if (!locationId || !franchiseId) {
      Alert.alert("Error", "Location or franchise not found");
      return false;
    }

    if (orderTotal <= 0) {
      Alert.alert("Error", "Order total must be greater than zero");
      return false;
    }

    // Validate payment method specific requirements
    if (selectedPaymentMethod === "card" && !isTerminalReady) {
      Alert.alert("Error", "Payment terminal not ready. Please wait for initialization.");
      return false;
    }

    if (selectedPaymentMethod === "split") {
      if (!splitPaymentDetails) {
        Alert.alert("Error", "Split payment amounts not configured");
        return false;
      }
      
      if (splitPaymentDetails.cashAmount <= 0 && splitPaymentDetails.cardAmount <= 0) {
        Alert.alert("Error", "Invalid split payment amounts");
        return false;
      }

      if (Math.abs(splitPaymentDetails.totalAmount - Math.round(orderTotal * 100)) > 1) {
        Alert.alert("Error", "Split payment total doesn't match order total");
        return false;
      }
    }

    return true;
  };

  const processPaymentFlow = async () => {
    if (!validateOrder()) return;

    setIsProcessing(true);
    setError(null);

    try {
      let paymentResult;
      const orderTotalCents = Math.round(orderTotal * 100);

      switch (selectedPaymentMethod) {
        case "card":
          setFlowStage("creating_payment");
          paymentResult = await processCardPayment(
            terminal,
            workingOrder,
            locationId!,
            franchiseId!
          );
          break;

        case "cash":
          setFlowStage("processing_payment");
          
          // Attempt to open cash drawer for cash payments
          try {
            const drawerOpenSuccess = await openCashDrawer();
            if (!drawerOpenSuccess) {
              console.warn("[PAYMENT_SCREEN] Cash drawer failed to open, continuing with payment");
              // Don't fail the payment if cash drawer fails - this is a warning, not a blocker
            }
          } catch (drawerError) {
            console.warn("[PAYMENT_SCREEN] Cash drawer error:", drawerError);
            // Continue with payment even if drawer fails
          }
          
          paymentResult = await processCashPayment(
            workingOrder,
            locationId!,
            franchiseId!,
            orderTotalCents
          );
          break;

        case "split":
          if (!splitPaymentDetails) {
            throw new Error("Split payment details not configured");
          }
          
          setFlowStage("creating_payment");
          
          // Open cash drawer for cash portion if needed
          if (splitPaymentDetails.cashAmount > 0) {
            try {
              const drawerOpenSuccess = await openCashDrawer();
              if (!drawerOpenSuccess) {
                console.warn("[PAYMENT_SCREEN] Cash drawer failed to open for split payment, continuing");
              }
            } catch (drawerError) {
              console.warn("[PAYMENT_SCREEN] Cash drawer error in split payment:", drawerError);
              // Continue with payment even if drawer fails
            }
          }
          
          paymentResult = await processSplitPayment(
            terminal,
            workingOrder,
            locationId!,
            franchiseId!,
            splitPaymentDetails
          );
          break;

        default:
          throw new Error("Invalid payment method");
      }

      if (!paymentResult.success) {
        throw new Error(paymentResult.error || "Payment processing failed");
      }

      // Process inventory depletion
      await processInventoryDepletion(workingOrder, locationId!);

      // Set completed transaction
      setCompletedTransaction({
        transactionId: paymentResult.transactionId || "unknown",
        paymentMethod: selectedPaymentMethod,
        splitDetails: splitPaymentDetails || undefined,
      });

      setFlowStage("success");
    } catch (error: any) {
      console.error("[PAYMENT_SCREEN] Payment error:", error);
      setError(error.message);
      setFlowStage("error");
    } finally {
      setIsProcessing(false);
    }
  };

  const handlePrintReceipts = async () => {
    if (!completedTransaction) return;

    try {
      const billReceiptData = {
        order: workingOrder,
        paymentDetails: {
          method: completedTransaction.paymentMethod,
          transactionId: completedTransaction.transactionId,
          splitDetails: completedTransaction.splitDetails,
          paidAmount: Math.round(orderTotal * 100),
        },
      };

      if (printOptions.printBillReceipt) {
        const billSuccess = await printBillReceipt(billReceiptData);
        if (!billSuccess) {
          Alert.alert("Warning", "Failed to print bill receipt");
        }
      }

      if (printOptions.printKitchenReceipt) {
        // Trigger kitchen receipt through existing infrastructure
        const kitchenResponse = await fetch("https://api.zorgotech.com/print-receipt", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            locationId: locationId,
            orderId: completedTransaction.transactionId,
            is_supplier_order: false,
          }),
        });

        if (!kitchenResponse.ok) {
          Alert.alert("Warning", "Failed to print kitchen receipt");
        }
      }

      // Complete the order
      dispatch(clearWorkingOrder());
      router.back();
    } catch (error) {
      console.error("[PAYMENT_SCREEN] Print receipts error:", error);
      Alert.alert("Error", "Failed to print receipts");
    }
  };

  const handleCompleteWithoutPrint = () => {
    dispatch(clearWorkingOrder());
    router.back();
  };

  const handleItemLevelPaymentComplete = () => {
    router.back();
  };

  const handleItemLevelPaymentCancel = () => {
    setShowItemLevelPayment(false);
  };

  // Show item-level payment screen
  if (showItemLevelPayment) {
    return (
      <ItemLevelPaymentScreen
        onComplete={handleItemLevelPaymentComplete}
        onCancel={handleItemLevelPaymentCancel}
      />
    );
  }

  // Show loading if terminal not ready
  if (!isTerminalReady && selectedPaymentMethod === "card") {
    return (
      <View className="flex-1 bg-gray-50 items-center justify-center p-6">
        <ActivityIndicator size="large" color="#7c3aed" />
        <Text className="text-xl font-semibold text-gray-800 mt-4">
          Initializing Payment System
        </Text>
        <Text className="text-gray-600 text-center mt-2">Please wait...</Text>
      </View>
    );
  }

  return (
    <View className="flex-1 bg-gray-50 p-6">
      <Text className="text-2xl font-bold text-center mb-6">Payment</Text>

      {/* Order Summary */}
      <View className="bg-white p-4 rounded-lg mb-6 shadow-sm">
        <Text className="text-lg font-semibold mb-4">Order Summary</Text>
        <View className="flex-row justify-between items-center mb-4">
          <Text className="text-gray-600">Total ({totalItems} items):</Text>
          <Text className="text-2xl font-bold text-purple-600">
            ${orderTotal.toFixed(2)}
          </Text>
        </View>
        
        {/* Item-Level Payment Option */}
        <TouchableOpacity
          onPress={() => setShowItemLevelPayment(true)}
          className="bg-blue-50 border border-blue-200 p-3 rounded-lg"
        >
          <View className="flex-row items-center justify-center">
            <Ionicons name="people" size={20} color="#2563eb" />
            <Text className="ml-2 text-blue-700 font-medium">
              Split by Items (Group Payment)
            </Text>
          </View>
          <Text className="text-xs text-blue-600 text-center mt-1">
            Allow different people to pay for individual items
          </Text>
        </TouchableOpacity>
      </View>

      {/* Payment Method Selection */}
      <View className="bg-white p-4 rounded-lg mb-6 shadow-sm">
        <Text className="text-lg font-semibold mb-4">Payment Method</Text>
        
        <View className="space-y-3">
          {/* Card Payment */}
          <TouchableOpacity
            onPress={() => handlePaymentMethodSelect("card")}
            className={`p-4 rounded-lg border-2 ${
              selectedPaymentMethod === "card"
                ? "border-purple-600 bg-purple-50"
                : "border-gray-200"
            }`}
          >
            <View className="flex-row items-center">
              <Ionicons 
                name="card" 
                size={24} 
                color={selectedPaymentMethod === "card" ? "#7c3aed" : "#666"} 
              />
              <Text className={`ml-3 text-lg font-medium ${
                selectedPaymentMethod === "card" ? "text-purple-600" : "text-gray-700"
              }`}>
                Credit/Debit Card
              </Text>
            </View>
          </TouchableOpacity>

          {/* Cash Payment */}
          <TouchableOpacity
            onPress={() => handlePaymentMethodSelect("cash")}
            className={`p-4 rounded-lg border-2 ${
              selectedPaymentMethod === "cash"
                ? "border-green-600 bg-green-50"
                : "border-gray-200"
            }`}
          >
            <View className="flex-row items-center">
              <Ionicons 
                name="cash" 
                size={24} 
                color={selectedPaymentMethod === "cash" ? "#059669" : "#666"} 
              />
              <Text className={`ml-3 text-lg font-medium ${
                selectedPaymentMethod === "cash" ? "text-green-600" : "text-gray-700"
              }`}>
                Cash
              </Text>
            </View>
          </TouchableOpacity>

          {/* Split Payment */}
          <TouchableOpacity
            onPress={() => handlePaymentMethodSelect("split")}
            className={`p-4 rounded-lg border-2 ${
              selectedPaymentMethod === "split"
                ? "border-blue-600 bg-blue-50"
                : "border-gray-200"
            }`}
          >
            <View className="flex-row items-center">
              <Ionicons 
                name="card" 
                size={20} 
                color={selectedPaymentMethod === "split" ? "#2563eb" : "#666"} 
              />
              <Ionicons 
                name="cash" 
                size={20} 
                color={selectedPaymentMethod === "split" ? "#2563eb" : "#666"} 
                style={{ marginLeft: -8 }}
              />
              <Text className={`ml-3 text-lg font-medium ${
                selectedPaymentMethod === "split" ? "text-blue-600" : "text-gray-700"
              }`}>
                Split Payment (Cash + Card)
              </Text>
            </View>
          </TouchableOpacity>
        </View>

        {/* Split Payment Configuration */}
        {selectedPaymentMethod === "split" && (
          <View className="mt-4 p-4 bg-blue-50 rounded-lg">
            <Text className="text-sm font-medium text-blue-800 mb-2">
              Cash Amount:
            </Text>
            <TextInput
              value={cashAmount}
              onChangeText={setCashAmount}
              placeholder="Enter cash amount"
              keyboardType="decimal-pad"
              className="bg-white p-3 rounded-lg border border-blue-200 text-lg"
            />
            {splitPaymentDetails && (
              <View className="mt-3 space-y-1">
                <Text className="text-sm text-blue-700">
                  Cash: ${(splitPaymentDetails.cashAmount / 100).toFixed(2)}
                </Text>
                <Text className="text-sm text-blue-700">
                  Card: ${(splitPaymentDetails.cardAmount / 100).toFixed(2)}
                </Text>
              </View>
            )}
          </View>
        )}
      </View>

      {/* Receipt Options */}
      <View className="bg-white p-4 rounded-lg mb-6 shadow-sm">
        <Text className="text-lg font-semibold mb-4">Receipt Options</Text>
        
        <TouchableOpacity
          onPress={() => setPrintOptions({ printBillReceipt: !printOptions.printBillReceipt })}
          className="flex-row items-center justify-between py-2"
        >
          <Text className="text-gray-700">Print Bill Receipt</Text>
          <View className={`w-6 h-6 rounded ${printOptions.printBillReceipt ? "bg-purple-600" : "bg-gray-300"}`}>
            {printOptions.printBillReceipt && (
              <Ionicons name="checkmark" size={20} color="white" />
            )}
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => setPrintOptions({ printKitchenReceipt: !printOptions.printKitchenReceipt })}
          className="flex-row items-center justify-between py-2"
        >
          <Text className="text-gray-700">Print Kitchen Receipt</Text>
          <View className={`w-6 h-6 rounded ${printOptions.printKitchenReceipt ? "bg-purple-600" : "bg-gray-300"}`}>
            {printOptions.printKitchenReceipt && (
              <Ionicons name="checkmark" size={20} color="white" />
            )}
          </View>
        </TouchableOpacity>
      </View>

      {/* Status Display */}
      {(isProcessing || flowStage !== "idle") && (
        <View className="bg-white p-4 rounded-lg mb-6 shadow-sm">
          {isProcessing && (
            <View className="flex-row items-center">
              <ActivityIndicator size="small" color="#7c3aed" />
              <Text className="ml-3 text-gray-700">Processing payment...</Text>
            </View>
          )}
          
          {error && (
            <View className="flex-row items-center">
              <Ionicons name="alert-circle" size={24} color="#dc2626" />
              <Text className="ml-3 text-red-600">{error}</Text>
            </View>
          )}
        </View>
      )}

      {/* Action Buttons */}
      <View className="space-y-3">
        {completedTransaction ? (
          <>
            <TouchableOpacity
              onPress={handlePrintReceipts}
              className="bg-green-600 p-4 rounded-lg"
            >
              <Text className="text-white text-center text-lg font-bold">
                Complete Order & Print Receipts
              </Text>
            </TouchableOpacity>
            
            <TouchableOpacity
              onPress={handleCompleteWithoutPrint}
              className="bg-gray-500 p-4 rounded-lg"
            >
              <Text className="text-white text-center text-lg">
                Complete Without Printing
              </Text>
            </TouchableOpacity>
          </>
        ) : (
          <>
            <TouchableOpacity
              onPress={processPaymentFlow}
              disabled={isProcessing || (selectedPaymentMethod === "split" && !splitPaymentDetails)}
              className={`p-4 rounded-lg ${
                isProcessing || (selectedPaymentMethod === "split" && !splitPaymentDetails)
                  ? "bg-gray-400"
                  : "bg-purple-600"
              }`}
            >
              <Text className="text-white text-center text-lg font-bold">
                {isProcessing
                  ? "Processing..."
                  : `Process Payment - $${orderTotal.toFixed(2)}`
                }
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => router.back()}
              disabled={isProcessing}
              className="bg-gray-500 p-4 rounded-lg"
            >
              <Text className="text-white text-center text-lg">Cancel</Text>
            </TouchableOpacity>
          </>
        )}
      </View>
    </View>
  );
}

export default function PaymentScreen() {
  return (
    <TerminalProvider>
      <PaymentScreenContent />
    </TerminalProvider>
  );
}
