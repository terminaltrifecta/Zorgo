// BillReceipt.tsx - Customer Bill Receipt Component (Parallel to Kitchen Receipts)
import React, { forwardRef } from "react";
import { View, Text } from "react-native";
import ViewShot from "react-native-view-shot";
import { useAppSelector } from "../redux/store";
import { WorkingOrder } from "../redux/slices/salesSlice";
import { SplitPaymentDetails } from "../stores/usePaymentStore";

interface BillReceiptProps {
  order: WorkingOrder;
  paymentDetails?: {
    method: "card" | "cash" | "split";
    transactionId?: string;
    splitDetails?: SplitPaymentDetails;
    paidAmount: number;
    changeAmount?: number;
  };
  receiptNumber?: string;
}

export const BillReceipt = forwardRef<ViewShot, BillReceiptProps>(
  ({ order, paymentDetails, receiptNumber }, ref) => {
    const location = useAppSelector(
      (state) => state.restaurant.SelectedLocation
    );
    const { printerWidth } = useAppSelector((state) => state.print);

    // Calculate totals
    const subtotal = order.items.reduce((sum, item) => {
      const itemTotal = (item.base_price + 
        item.components.reduce((compSum, comp) => compSum + comp.total_price, 0)
      ) * item.quantity;
      return sum + itemTotal;
    }, 0);

    const tax = subtotal * 0.08; // 8% tax rate - should be configurable
    const total = subtotal + tax;

    const formatCurrency = (cents: number) => `$${(cents / 100).toFixed(2)}`;
    const currentDate = new Date().toLocaleDateString();
    const currentTime = new Date().toLocaleTimeString();

    return (
      <ViewShot
        ref={ref}
        options={{ format: "png", quality: 1.0 }}
      >
        <View
          style={{
            width: printerWidth || 576,
            backgroundColor: "white",
            padding: 16,
          }}
        >
          {/* Header */}
          <View style={{ alignItems: "center", marginBottom: 16 }}>
            <Text style={{ fontSize: 24, fontWeight: "bold" }}>
              {location?.name || "Restaurant Name"}
            </Text>
            <Text style={{ fontSize: 16, marginTop: 4 }}>
              {location?.address || "Restaurant Address"}
            </Text>
            <Text style={{ fontSize: 14, marginTop: 2 }}>
              Phone: {location?.phone || "(555) 123-4567"}
            </Text>
          </View>

          {/* Receipt Info */}
          <View style={{ marginBottom: 16 }}>
            <Text style={{ fontSize: 14 }}>
              Receipt #: {receiptNumber || `R${Date.now().toString().slice(-6)}`}
            </Text>
            <Text style={{ fontSize: 14 }}>
              Date: {currentDate} {currentTime}
            </Text>
            {paymentDetails?.transactionId && (
              <Text style={{ fontSize: 14 }}>
                Transaction: {paymentDetails.transactionId}
              </Text>
            )}
          </View>

          {/* Customer Info */}
          {order.customer && (order.customer.first_name || order.customer.phone_number) && (
            <View style={{ marginBottom: 16 }}>
              <Text style={{ fontSize: 16, fontWeight: "bold" }}>Customer:</Text>
              {order.customer.first_name && (
                <Text style={{ fontSize: 14 }}>
                  Name: {order.customer.first_name} {order.customer.last_name || ""}
                </Text>
              )}
              {order.customer.phone_number && (
                <Text style={{ fontSize: 14 }}>
                  Phone: {order.customer.phone_number}
                </Text>
              )}
            </View>
          )}

          {/* Items */}
          <View style={{ marginBottom: 16 }}>
            <View
              style={{
                borderBottomWidth: 1,
                borderBottomColor: "#000",
                paddingBottom: 8,
                marginBottom: 8,
              }}
            >
              <Text style={{ fontSize: 16, fontWeight: "bold" }}>Items Ordered:</Text>
            </View>

            {order.items.map((item, index) => {
              const itemSubtotal = (item.base_price + 
                item.components.reduce((sum, comp) => sum + comp.total_price, 0)
              ) * item.quantity;

              return (
                <View key={index} style={{ marginBottom: 8 }}>
                  <View
                    style={{
                      flexDirection: "row",
                      justifyContent: "space-between",
                      alignItems: "flex-start",
                    }}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 14, fontWeight: "bold" }}>
                        {item.quantity}x {item.item_name}
                      </Text>
                      
                      {/* Components */}
                      {item.components.length > 0 && (
                        <View style={{ marginLeft: 16, marginTop: 4 }}>
                          {item.components.map((comp, compIndex) => (
                            <Text
                              key={compIndex}
                              style={{ fontSize: 12, color: "#666" }}
                            >
                              • {comp.component_name} {comp.quantity > 1 && `(${comp.quantity})`}
                            </Text>
                          ))}
                        </View>
                      )}

                      {/* Comments */}
                      {item.comments && (
                        <Text
                          style={{
                            fontSize: 12,
                            fontStyle: "italic",
                            color: "#666",
                            marginTop: 4,
                            marginLeft: 16,
                          }}
                        >
                          Note: {item.comments}
                        </Text>
                      )}
                    </View>

                    <Text style={{ fontSize: 14, fontWeight: "bold" }}>
                      {formatCurrency(itemSubtotal)}
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>

          {/* Totals */}
          <View
            style={{
              borderTopWidth: 1,
              borderTopColor: "#000",
              paddingTop: 8,
              marginBottom: 16,
            }}
          >
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                marginBottom: 4,
              }}
            >
              <Text style={{ fontSize: 14 }}>Subtotal:</Text>
              <Text style={{ fontSize: 14 }}>{formatCurrency(subtotal)}</Text>
            </View>

            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                marginBottom: 4,
              }}
            >
              <Text style={{ fontSize: 14 }}>Tax:</Text>
              <Text style={{ fontSize: 14 }}>{formatCurrency(tax)}</Text>
            </View>

            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                borderTopWidth: 1,
                borderTopColor: "#000",
                paddingTop: 4,
              }}
            >
              <Text style={{ fontSize: 16, fontWeight: "bold" }}>Total:</Text>
              <Text style={{ fontSize: 16, fontWeight: "bold" }}>
                {formatCurrency(total)}
              </Text>
            </View>
          </View>

          {/* Payment Details */}
          {paymentDetails && (
            <View style={{ marginBottom: 16 }}>
              <Text style={{ fontSize: 16, fontWeight: "bold", marginBottom: 8 }}>
                Payment Details:
              </Text>

              {paymentDetails.method === "split" && paymentDetails.splitDetails ? (
                <View>
                  <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                    <Text style={{ fontSize: 14 }}>Cash Payment:</Text>
                    <Text style={{ fontSize: 14 }}>
                      {formatCurrency(paymentDetails.splitDetails.cashAmount)}
                    </Text>
                  </View>
                  <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                    <Text style={{ fontSize: 14 }}>Card Payment:</Text>
                    <Text style={{ fontSize: 14 }}>
                      {formatCurrency(paymentDetails.splitDetails.cardAmount)}
                    </Text>
                  </View>
                </View>
              ) : (
                <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                  <Text style={{ fontSize: 14 }}>
                    {paymentDetails.method === "cash" ? "Cash Payment:" : "Card Payment:"}
                  </Text>
                  <Text style={{ fontSize: 14 }}>
                    {formatCurrency(paymentDetails.paidAmount)}
                  </Text>
                </View>
              )}

              {paymentDetails.changeAmount && paymentDetails.changeAmount > 0 && (
                <View
                  style={{
                    flexDirection: "row",
                    justifyContent: "space-between",
                    marginTop: 4,
                    borderTopWidth: 1,
                    borderTopColor: "#ccc",
                    paddingTop: 4,
                  }}
                >
                  <Text style={{ fontSize: 14, fontWeight: "bold" }}>Change:</Text>
                  <Text style={{ fontSize: 14, fontWeight: "bold" }}>
                    {formatCurrency(paymentDetails.changeAmount)}
                  </Text>
                </View>
              )}
            </View>
          )}

          {/* Footer */}
          <View style={{ alignItems: "center", marginTop: 16 }}>
            <Text style={{ fontSize: 14, textAlign: "center" }}>
              Thank you for your business!
            </Text>
            <Text style={{ fontSize: 12, textAlign: "center", marginTop: 8 }}>
              Please keep this receipt for your records
            </Text>
          </View>
        </View>
      </ViewShot>
    );
  }
);

BillReceipt.displayName = "BillReceipt";