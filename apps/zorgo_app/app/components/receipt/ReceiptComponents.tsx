import React from "react";
import { View, Text, Image } from "react-native";
import { twMerge } from "tailwind-merge";
import type { Order } from "@zorgo/shared"; // Use new interfaces

interface BaseComponentProps {
  props: Record<string, any>;
  order?: Order;
}

// Helper functions for styling
const getAlignmentClass = (alignment: string) => {
  switch (alignment) {
    case "left":
      return "text-left";
    case "center":
      return "text-center";
    case "right":
      return "text-right";
    default:
      return "text-left";
  }
};

const getFontWeightClass = (weight: string) => {
  switch (weight) {
    case "bold":
      return "font-bold";
    case "light":
      return "font-light";
    case "normal":
    default:
      return "font-normal";
  }
};

const getFontSizeClass = (size: string | number) => {
  const sizeStr = String(size);
  switch (sizeStr) {
    case "10":
      return "text-xs";
    case "12":
      return "text-sm";
    case "14":
      return "text-base";
    case "16":
      return "text-lg";
    case "18":
      return "text-xl";
    case "20":
      return "text-2xl";
    case "24":
      return "text-3xl";
    default:
      return "text-base";
  }
};

// LOGO Component
export const LogoComponent: React.FC<BaseComponentProps> = ({ props }) => {
  const { imageUrl, alt, width, height, alignment } = props;

  return (
    <View className={twMerge("items-center", getAlignmentClass(alignment))}>
      {imageUrl && imageUrl !== "/api/placeholder/150/60" ? (
        <Image
          source={{ uri: imageUrl }}
          style={{
            width: parseInt(width) || 150,
            height: parseInt(height) || 60,
          }}
          resizeMode="contain"
        />
      ) : (
        <View
          className="bg-gray-200 items-center justify-center rounded"
          style={{
            width: parseInt(width) || 150,
            height: parseInt(height) || 60,
          }}
        >
          <Text className="text-gray-500 text-sm">
            {alt || "Business Logo"}
          </Text>
        </View>
      )}
    </View>
  );
};

// BUSINESS_INFO Component
export const BusinessInfoComponent: React.FC<BaseComponentProps> = ({
  props,
}) => {
  const {
    businessName,
    address,
    city,
    state,
    zipCode,
    phone,
    website,
    alignment,
    fontSize,
  } = props;

  return (
    <View className={twMerge("space-y-1", getAlignmentClass(alignment))}>
      {businessName && (
        <Text
          className={twMerge("font-bold text-xl", getFontSizeClass(fontSize))}
        >
          {businessName}
        </Text>
      )}
      {address && <Text className={getFontSizeClass(fontSize)}>{address}</Text>}
      {(city || state || zipCode) && (
        <Text className={getFontSizeClass(fontSize)}>
          {city}
          {city && (state || zipCode) ? ", " : ""}
          {state} {zipCode}
        </Text>
      )}
      {phone && <Text className={getFontSizeClass(fontSize)}>{phone}</Text>}
      {website && <Text className={getFontSizeClass(fontSize)}>{website}</Text>}
    </View>
  );
};

// DATE_TIME Component
export const DateTimeComponent: React.FC<BaseComponentProps> = ({ props }) => {
  const { format, showSeconds, alignment, fontSize } = props;
  const now = new Date();

  let dateTimeString = "";
  switch (format) {
    case "MM/DD/YYYY hh:mm A":
      dateTimeString = now.toLocaleString("en-US", {
        month: "2-digit",
        day: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      });
      break;
    case "DD/MM/YYYY HH:mm":
      dateTimeString = now.toLocaleString("en-GB", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      });
      break;
    case "YYYY-MM-DD HH:mm":
      dateTimeString = now.toISOString().slice(0, 16).replace("T", " ");
      break;
    case "MMM DD, YYYY":
      dateTimeString = now.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      });
      break;
    default:
      dateTimeString = now.toLocaleString();
  }

  return (
    <View className={getAlignmentClass(alignment)}>
      <Text className={twMerge("text-gray-600", getFontSizeClass(fontSize))}>
        {dateTimeString}
      </Text>
    </View>
  );
};

// ORDER_NUMBER Component
export const OrderNumberComponent: React.FC<BaseComponentProps> = ({
  props,
  order,
}) => {
  const { prefix, orderNumber, alignment, fontWeight, fontSize } = props;
  const displayOrderNumber = order?.order_id || orderNumber || "12345";

  return (
    <View className={getAlignmentClass(alignment)}>
      <Text
        className={twMerge(
          getFontWeightClass(fontWeight),
          getFontSizeClass(fontSize)
        )}
      >
        {prefix || "Order #"}
        {displayOrderNumber}
      </Text>
    </View>
  );
};

// CUSTOMER_INFO Component
export const CustomerInfoComponent: React.FC<BaseComponentProps> = ({
  props,
  order,
}) => {
  const { showName, showPhone, showEmail, alignment, fontSize } = props;
  const customer = order?.customer;

  if (!customer) return null;

  return (
    <View className={getAlignmentClass(alignment)}>
      {showName && customer.name && (
        <Text className={getFontSizeClass(fontSize)}>
          <Text className="font-medium">Customer: </Text>
          {customer.name}
        </Text>
      )}
      {showPhone && customer.phone_number && (
        <Text className={twMerge("text-gray-600", getFontSizeClass(fontSize))}>
          {customer.phone_number}
        </Text>
      )}
      {showEmail && customer.email && (
        <Text className={twMerge("text-gray-600", getFontSizeClass(fontSize))}>
          {customer.email}
        </Text>
      )}
    </View>
  );
};

// ITEM_LIST Component
export const ItemListComponent: React.FC<BaseComponentProps> = ({
  props,
  order,
}) => {
  const { showQuantities, showPrices, showModifiers, alignment, fontSize } =
    props;
  const items = order?.items || props.items || [];

  return (
    <View className="space-y-2">
      <View className="border-b border-gray-300 pb-1">
        <Text className={twMerge("font-semibold", getFontSizeClass(fontSize))}>
          Items
        </Text>
      </View>
      <View className="space-y-1">
        {items.map((item: any, index: number) => (
          <View key={item.ordered_item_id || index} className="space-y-1">
            <View className="flex-row justify-between items-start">
              <View className="flex-1">
                <View className="flex-row items-center gap-2">
                  {showQuantities && (
                    <Text
                      className={twMerge(
                        "font-medium",
                        getFontSizeClass(fontSize)
                      )}
                    >
                      {item.quantity}x
                    </Text>
                  )}
                  <Text className={getFontSizeClass(fontSize)}>
                    {item.name}
                  </Text>
                </View>
                {/* Show modifications */}
                {showModifiers &&
                  item.components &&
                  item.components.length > 0 && (
                    <View className="ml-6">
                      {item.components.map((comp: any, compIndex: number) => (
                        <Text
                          key={compIndex}
                          className={twMerge(
                            "text-sm text-gray-600",
                            getFontSizeClass(fontSize)
                          )}
                        >
                          • {comp.component_name}{" "}
                          {comp.total_price &&
                            `($${(comp.total_price / 100).toFixed(2)})`}
                        </Text>
                      ))}
                    </View>
                  )}
                {/* Show comments if available */}
                {item.comments && (
                  <Text
                    className={twMerge(
                      "text-sm text-gray-600 italic ml-6",
                      getFontSizeClass(fontSize)
                    )}
                  >
                    Note: {item.comments}
                  </Text>
                )}
              </View>
              {showPrices && (
                <Text
                  className={twMerge(
                    "font-medium ml-4",
                    getFontSizeClass(fontSize)
                  )}
                >
                  ${((item.price || 0) * (item.quantity || 1)).toFixed(2)}
                </Text>
              )}
            </View>
          </View>
        ))}
      </View>
    </View>
  );
};

// TOTALS_TABLE Component
export const TotalsTableComponent: React.FC<BaseComponentProps> = ({
  props,
  order,
}) => {
  const { showSubtotal, showTax, showTotal, taxRate, alignment, fontSize } =
    props;

  // Calculate from order if available, otherwise use props
  let subtotal, tax, total;
  if (order?.items) {
    subtotal = order.items.reduce((sum, item) => {
      const basePrice = item.price * item.quantity;
      const componentTotal =
        (item.components || []).reduce(
          (compSum: number, comp: any) => compSum + comp.total_price / 100,
          0
        ) * item.quantity;
      return sum + basePrice + componentTotal;
    }, 0);
    tax = subtotal * ((taxRate || 6) / 100);
    total = subtotal + tax;
  } else {
    subtotal = props.subtotal || 55.5;
    tax = props.tax || 4.58;
    total = props.total || 60.08;
  }

  return (
    <View className="space-y-1 border-t border-gray-300 pt-2">
      {showSubtotal && (
        <View className="flex-row justify-between">
          <Text className={getFontSizeClass(fontSize)}>Subtotal:</Text>
          <Text className={getFontSizeClass(fontSize)}>
            ${subtotal.toFixed(2)}
          </Text>
        </View>
      )}
      {showTax && (
        <View className="flex-row justify-between">
          <Text className={getFontSizeClass(fontSize)}>
            Sales Tax ({taxRate || 6}%):
          </Text>
          <Text className={getFontSizeClass(fontSize)}>${tax.toFixed(2)}</Text>
        </View>
      )}
      {showTotal && (
        <View className="flex-row justify-between font-bold text-lg border-t border-gray-300 pt-1">
          <Text className={twMerge("font-bold", getFontSizeClass(fontSize))}>
            Total:
          </Text>
          <Text className={twMerge("font-bold", getFontSizeClass(fontSize))}>
            ${total.toFixed(2)}
          </Text>
        </View>
      )}
    </View>
  );
};

// QR_CODE Component
export const QRCodeComponent: React.FC<BaseComponentProps> = ({ props }) => {
  const { value, size, showText, text, alignment } = props;
  const qrSize = parseInt(size) || 100;

  return (
    <View className={getAlignmentClass(alignment)}>
      <View
        className="bg-gray-200 items-center justify-center border border-gray-300"
        style={{
          width: qrSize,
          height: qrSize,
        }}
      >
        <Text className="text-gray-500 text-xs">QR Code</Text>
      </View>
      {showText && text && (
        <Text className="text-xs text-center mt-2 text-gray-600">{text}</Text>
      )}
    </View>
  );
};

// TEXT Component
export const TextComponent: React.FC<BaseComponentProps> = ({ props }) => {
  const { text, alignment, fontWeight, fontSize, color } = props;

  return (
    <View className={getAlignmentClass(alignment)}>
      <Text
        className={twMerge(
          getFontWeightClass(fontWeight),
          getFontSizeClass(fontSize)
        )}
        style={{ color: color || "#000000" }}
      >
        {text || "Custom text goes here"}
      </Text>
    </View>
  );
};

// DIVIDER Component
export const DividerComponent: React.FC<BaseComponentProps> = ({ props }) => {
  const { style, thickness, color, width, margin } = props;

  return (
    <View
      style={{
        width: width || "100%",
        height: parseInt(thickness) || 1,
        backgroundColor: color || "#cccccc",
        marginVertical: parseInt(margin) || 8,
        borderStyle: style === "dashed" ? "dashed" : "solid",
        borderWidth: style === "dashed" ? 1 : 0,
        borderColor: color || "#cccccc",
      }}
    />
  );
};

// PAYMENT_METHOD Component
export const PaymentMethodComponent: React.FC<BaseComponentProps> = ({
  props,
  order,
}) => {
  const { method, last4, cardType, showLast4, alignment, fontSize } = props;
  // TODO: Extract payment method from order when available

  return (
    <View className={getAlignmentClass(alignment)}>
      <Text className={getFontSizeClass(fontSize)}>
        <Text className="font-medium">Payment: </Text>
        {method || "Credit Card"}
      </Text>
      {showLast4 && last4 && (
        <Text className={twMerge("text-gray-600", getFontSizeClass(fontSize))}>
          {cardType || "Card"} ending in {last4}
        </Text>
      )}
    </View>
  );
};

// PROMOTIONAL_MESSAGE Component
export const PromotionalMessageComponent: React.FC<BaseComponentProps> = ({
  props,
}) => {
  const { message, alignment, fontWeight, backgroundColor, padding, fontSize } =
    props;

  return (
    <View
      className={twMerge("rounded", getAlignmentClass(alignment))}
      style={{
        backgroundColor: backgroundColor || "#f0f9ff",
        padding: parseInt(padding) || 8,
      }}
    >
      <Text
        className={twMerge(
          getFontWeightClass(fontWeight),
          getFontSizeClass(fontSize)
        )}
      >
        {message || "Special offer message goes here!"}
      </Text>
    </View>
  );
};

// Main component renderer
interface ReceiptComponentProps {
  type: string;
  props: Record<string, any>;
  order?: Order;
}

export const ReceiptComponent: React.FC<ReceiptComponentProps> = ({
  type,
  props,
  order,
}) => {
  switch (type) {
    case "LOGO":
      return <LogoComponent props={props} order={order} />;
    case "BUSINESS_INFO":
      return <BusinessInfoComponent props={props} order={order} />;
    case "DATE_TIME":
      return <DateTimeComponent props={props} order={order} />;
    case "ORDER_NUMBER":
      return <OrderNumberComponent props={props} order={order} />;
    case "CUSTOMER_INFO":
      return <CustomerInfoComponent props={props} order={order} />;
    case "ITEM_LIST":
      return <ItemListComponent props={props} order={order} />;
    case "TOTALS_TABLE":
      return <TotalsTableComponent props={props} order={order} />;
    case "QR_CODE":
      return <QRCodeComponent props={props} order={order} />;
    case "TEXT":
      return <TextComponent props={props} order={order} />;
    case "DIVIDER":
      return <DividerComponent props={props} order={order} />;
    case "PAYMENT_METHOD":
      return <PaymentMethodComponent props={props} order={order} />;
    case "PROMOTIONAL_MESSAGE":
      return <PromotionalMessageComponent props={props} order={order} />;
    default:
      return (
        <View>
          <Text className="text-red-500 text-sm">
            Unknown component type: {type}
          </Text>
        </View>
      );
  }
};
