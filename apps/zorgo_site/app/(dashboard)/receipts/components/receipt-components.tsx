import Image from "next/image";

interface ReceiptComponentProps {
  type: string;
  props: Record<string, any>;
}

export function ReceiptComponent({ type, props }: ReceiptComponentProps) {
  const getAlignment = (alignment: string) => {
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

  const getFontWeight = (weight: string) => {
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

  const getCommonStyles = (props: any) => {
    return {
      fontSize: props.fontSize || "14px",
      color: props.color || "#000000",
      backgroundColor: props.backgroundColor || "transparent",
      padding: props.padding || "0",
      margin: props.margin || "0",
    };
  };

  switch (type) {
    case "LOGO":
      return <LogoComponent {...props} />;
    case "BUSINESS_INFO":
    case "STORE_INFO":
      return (
        <BusinessInfoComponent
          {...props}
          getAlignment={getAlignment}
          getCommonStyles={getCommonStyles}
        />
      );
    case "DATE_TIME":
      return (
        <DateTimeComponent
          {...props}
          getAlignment={getAlignment}
          getCommonStyles={getCommonStyles}
        />
      );
    case "ORDER_NUMBER":
      return (
        <OrderNumberComponent
          {...props}
          getAlignment={getAlignment}
          getFontWeight={getFontWeight}
          getCommonStyles={getCommonStyles}
        />
      );
    case "TRANSACTION_ID":
      return (
        <TransactionIdComponent
          {...props}
          getAlignment={getAlignment}
          getCommonStyles={getCommonStyles}
        />
      );
    case "CUSTOMER_INFO":
      return (
        <CustomerInfoComponent
          {...props}
          getAlignment={getAlignment}
          getCommonStyles={getCommonStyles}
        />
      );
    case "EMPLOYEE_INFO":
      return (
        <EmployeeInfoComponent
          {...props}
          getAlignment={getAlignment}
          getCommonStyles={getCommonStyles}
        />
      );
    case "TABLE_NUMBER":
      return (
        <TableNumberComponent
          {...props}
          getAlignment={getAlignment}
          getCommonStyles={getCommonStyles}
        />
      );
    case "ITEM_LIST":
      return (
        <ItemListComponent
          {...props}
          getAlignment={getAlignment}
          getCommonStyles={getCommonStyles}
        />
      );
    case "TOTALS_TABLE":
    case "TOTAL":
      return (
        <TotalsTableComponent
          {...props}
          getAlignment={getAlignment}
          getCommonStyles={getCommonStyles}
        />
      );
    case "TAX_BREAKDOWN":
      return (
        <TaxBreakdownComponent
          {...props}
          getAlignment={getAlignment}
          getCommonStyles={getCommonStyles}
        />
      );
    case "PAYMENT_METHOD":
      return (
        <PaymentMethodComponent
          {...props}
          getAlignment={getAlignment}
          getCommonStyles={getCommonStyles}
        />
      );
    case "QR_CODE":
      return <QRCodeComponent {...props} getAlignment={getAlignment} />;
    case "TEXT_BLOCK":
    case "TEXT":
      return (
        <TextComponent
          {...props}
          getAlignment={getAlignment}
          getFontWeight={getFontWeight}
          getCommonStyles={getCommonStyles}
        />
      );
    case "DIVIDER":
      return <DividerComponent {...props} />;
    case "KITCHEN_NOTES":
      return (
        <KitchenNotesComponent
          {...props}
          getAlignment={getAlignment}
          getCommonStyles={getCommonStyles}
        />
      );
    case "PROMOTIONAL_MESSAGE":
      return (
        <PromotionalMessageComponent
          {...props}
          getAlignment={getAlignment}
          getFontWeight={getFontWeight}
          getCommonStyles={getCommonStyles}
        />
      );
    case "SOCIAL_MEDIA":
      return (
        <SocialMediaComponent
          {...props}
          getAlignment={getAlignment}
          getCommonStyles={getCommonStyles}
        />
      );
    case "SURVEY_REQUEST":
      return (
        <SurveyRequestComponent
          {...props}
          getAlignment={getAlignment}
          getCommonStyles={getCommonStyles}
        />
      );
    case "LOYALTY_INFO":
      return (
        <LoyaltyInfoComponent
          {...props}
          getAlignment={getAlignment}
          getCommonStyles={getCommonStyles}
        />
      );
    case "RETURN_POLICY":
      return (
        <ReturnPolicyComponent
          {...props}
          getAlignment={getAlignment}
          getCommonStyles={getCommonStyles}
        />
      );
    case "HOURS_INFO":
      return (
        <HoursInfoComponent
          {...props}
          getAlignment={getAlignment}
          getCommonStyles={getCommonStyles}
        />
      );
    default:
      return (
        <div className="text-red-500 text-sm">
          Unknown component type: {type}
        </div>
      );
  }
}

function LogoComponent({ imageUrl, alt, width, height, alignment }: any) {
  return (
    <div
      className={`${alignment === "center" ? "text-center" : alignment === "right" ? "text-right" : "text-left"}`}
    >
      {imageUrl ? (
        <Image
          src={imageUrl}
          alt={alt || "Business Logo"}
          width={parseInt(width) || 150}
          height={parseInt(height) || 60}
          className="mx-auto"
        />
      ) : (
        <div
          className="bg-gray-200 flex items-center justify-center mx-auto text-gray-500"
          style={{
            width: width || "150px",
            height: height || "60px",
          }}
        >
          Logo
        </div>
      )}
    </div>
  );
}

function BusinessInfoComponent({
  businessName,
  address,
  city,
  state,
  zipCode,
  phone,
  website,
  alignment,
  getAlignment,
  getCommonStyles,
}: any) {
  const styles = getCommonStyles({ fontSize: "14px", alignment });

  return (
    <div className={`${getAlignment(alignment)} space-y-1`} style={styles}>
      {businessName && <h2 className="text-xl font-bold">{businessName}</h2>}
      {address && <p>{address}</p>}
      {(city || state || zipCode) && (
        <p>
          {city}
          {city && (state || zipCode) ? ", " : ""}
          {state} {zipCode}
        </p>
      )}
      {phone && <p>{phone}</p>}
      {website && <p>{website}</p>}
    </div>
  );
}

function DateTimeComponent({
  format,
  showSeconds,
  alignment,
  getAlignment,
  getCommonStyles,
}: any) {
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

  const styles = getCommonStyles({ fontSize: "12px", alignment });

  return (
    <div className={`${getAlignment(alignment)} text-gray-600`} style={styles}>
      {dateTimeString}
    </div>
  );
}

function OrderNumberComponent({
  prefix,
  orderNumber,
  alignment,
  fontWeight,
  getAlignment,
  getFontWeight,
  getCommonStyles,
}: any) {
  const styles = getCommonStyles({ fontSize: "14px", fontWeight, alignment });

  return (
    <div
      className={`${getAlignment(alignment)} ${getFontWeight(fontWeight)}`}
      style={styles}
    >
      {prefix || "Order #"}
      {orderNumber || "12345"}
    </div>
  );
}

function TransactionIdComponent({
  prefix,
  transactionId,
  alignment,
  getAlignment,
  getCommonStyles,
}: any) {
  const styles = getCommonStyles({ fontSize: "12px", alignment });

  return (
    <div className={`${getAlignment(alignment)} text-gray-600`} style={styles}>
      {prefix || "Transaction: "}
      {transactionId || "TXN-789012"}
    </div>
  );
}

function CustomerInfoComponent({
  customerName,
  phone,
  email,
  showName,
  showPhone,
  showEmail,
  alignment,
  getAlignment,
  getCommonStyles,
}: any) {
  const styles = getCommonStyles({ fontSize: "14px", alignment });

  return (
    <div className={`${getAlignment(alignment)}`} style={styles}>
      {showName && customerName && (
        <div>
          <span className="font-medium">Customer:</span> {customerName}
        </div>
      )}
      {showPhone && phone && <div className="text-gray-600">{phone}</div>}
      {showEmail && email && <div className="text-gray-600">{email}</div>}
    </div>
  );
}

function EmployeeInfoComponent({
  employeeName,
  showName,
  label,
  alignment,
  getAlignment,
  getCommonStyles,
}: any) {
  const styles = getCommonStyles({ fontSize: "14px", alignment });

  return (
    <div className={`${getAlignment(alignment)}`} style={styles}>
      {showName && employeeName && (
        <div>
          <span className="font-medium">{label || "Served by:"}</span>{" "}
          {employeeName}
        </div>
      )}
    </div>
  );
}

function TableNumberComponent({
  prefix,
  tableNumber,
  alignment,
  getAlignment,
  getCommonStyles,
}: any) {
  const styles = getCommonStyles({ fontSize: "16px", alignment });

  return (
    <div className={`${getAlignment(alignment)} font-semibold`} style={styles}>
      {prefix || "Table: "}
      {tableNumber || "7"}
    </div>
  );
}

function ItemListComponent({
  items,
  showQuantities,
  showPrices,
  showModifiers,
  alignment,
  getAlignment,
  getCommonStyles,
}: any) {
  const styles = getCommonStyles({ fontSize: "14px", alignment });

  // Use items from props if available, otherwise use default items
  const orderItems = items || [
    {
      name: "Burger Deluxe",
      quantity: 1,
      price: 12.99,
      modifiers: ["Extra Cheese", "No Onions"],
    },
    { name: "Caesar Salad", quantity: 1, price: 8.99, modifiers: [] },
    { name: "Coffee", quantity: 2, price: 3.5, modifiers: ["Extra Shot"] },
  ];

  return (
    <div className="space-y-2" style={styles}>
      <div className="border-b border-gray-300 pb-1">
        <h3 className="font-semibold">Items</h3>
      </div>
      <div className="space-y-1">
        {orderItems.map((item: any, index: number) => (
          <div key={index} className="space-y-1">
            <div className="flex justify-between items-start">
              <div className="flex-1">
                <span className="flex items-center gap-2">
                  {showQuantities && (
                    <span className="font-medium">{item.quantity}x</span>
                  )}
                  <span>{item.name}</span>
                </span>
                {/* Show modifiers */}
                {showModifiers &&
                  item.modifiers &&
                  item.modifiers.length > 0 && (
                    <div className="ml-6 text-sm text-gray-600">
                      {item.modifiers.map(
                        (modifier: string, modIndex: number) => (
                          <div key={modIndex}>+ {modifier}</div>
                        )
                      )}
                    </div>
                  )}
              </div>
              {showPrices && (
                <span className="font-medium ml-4">
                  ${(item.price * (item.quantity || 1)).toFixed(2)}
                </span>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function TotalsTableComponent({
  subtotal,
  tax,
  total,
  taxRate,
  showSubtotal,
  showTax,
  showTotal,
  alignment,
  getAlignment,
  getCommonStyles,
}: any) {
  const styles = getCommonStyles({ fontSize: "14px", alignment });

  return (
    <div className="space-y-1 border-t border-gray-300 pt-2" style={styles}>
      {showSubtotal && (
        <div className="flex justify-between">
          <span>Subtotal:</span>
          <span>${(subtotal || 55.5).toFixed(2)}</span>
        </div>
      )}
      {showTax && (
        <div className="flex justify-between">
          <span>Sales Tax ({taxRate || 8.25}%):</span>
          <span>${(tax || 4.58).toFixed(2)}</span>
        </div>
      )}
      {showTotal && (
        <div className="flex justify-between font-bold text-lg border-t border-gray-300 pt-1">
          <span>Total:</span>
          <span>${(total || 60.08).toFixed(2)}</span>
        </div>
      )}
    </div>
  );
}

function TaxBreakdownComponent({
  taxRate,
  taxAmount,
  alignment,
  getAlignment,
  getCommonStyles,
}: any) {
  const styles = getCommonStyles({ fontSize: "12px", alignment });

  return (
    <div className={`${getAlignment(alignment)} text-gray-600`} style={styles}>
      Tax Rate: {taxRate || "8.25"}% = ${(taxAmount || 4.58).toFixed(2)}
    </div>
  );
}

function PaymentMethodComponent({
  method,
  last4,
  cardType,
  showLast4,
  alignment,
  getAlignment,
  getCommonStyles,
}: any) {
  const styles = getCommonStyles({ fontSize: "12px", alignment });

  return (
    <div className={`${getAlignment(alignment)}`} style={styles}>
      <div>
        <span className="font-medium">Payment:</span> {method || "Credit Card"}
      </div>
      {showLast4 && last4 && (
        <div className="text-gray-600">
          {cardType || "Card"} ending in {last4}
        </div>
      )}
    </div>
  );
}

function QRCodeComponent({
  value,
  size,
  showText,
  text,
  alignment,
  getAlignment,
}: any) {
  const qrSize = parseInt(size) || 100;

  return (
    <div className={`${getAlignment(alignment)}`}>
      <div
        className="bg-gray-200 flex items-center justify-center mx-auto text-gray-500 text-xs"
        style={{
          width: `${qrSize}px`,
          height: `${qrSize}px`,
        }}
      >
        QR Code
      </div>
      {showText && text && (
        <p className="text-xs text-center mt-2 text-gray-600">{text}</p>
      )}
    </div>
  );
}

function TextComponent({
  text,
  alignment,
  fontWeight,
  getAlignment,
  getFontWeight,
  getCommonStyles,
}: any) {
  const styles = getCommonStyles({ fontSize: "14px", fontWeight, alignment });

  return (
    <div
      className={`${getAlignment(alignment)} ${getFontWeight(fontWeight)}`}
      style={styles}
    >
      {text || "Custom text goes here"}
    </div>
  );
}

function DividerComponent({ style, thickness, color, width, margin }: any) {
  return (
    <div
      className="mx-auto"
      style={{
        width: width || "100%",
        height: thickness || "1px",
        backgroundColor: color || "#cccccc",
        margin: margin || "8px 0",
        borderStyle: style === "dashed" ? "dashed" : "solid",
      }}
    />
  );
}

function KitchenNotesComponent({
  notes,
  alignment,
  getAlignment,
  getCommonStyles,
}: any) {
  const styles = getCommonStyles({ fontSize: "12px", alignment });

  return (
    <div className={`${getAlignment(alignment)} text-gray-600`} style={styles}>
      <div className="font-medium">Kitchen Notes:</div>
      <div>{notes || "No special instructions"}</div>
    </div>
  );
}

function PromotionalMessageComponent({
  message,
  alignment,
  fontWeight,
  backgroundColor,
  padding,
  getAlignment,
  getFontWeight,
  getCommonStyles,
}: any) {
  const styles = {
    ...getCommonStyles({ fontSize: "12px", fontWeight, alignment }),
    backgroundColor: backgroundColor || "#f0f9ff",
    padding: padding || "8px",
  };

  return (
    <div
      className={`${getAlignment(alignment)} ${getFontWeight(fontWeight)} rounded`}
      style={styles}
    >
      {message || "Special offer message goes here!"}
    </div>
  );
}

function SocialMediaComponent({
  instagram,
  facebook,
  twitter,
  showInstagram,
  showFacebook,
  showTwitter,
  alignment,
  getAlignment,
  getCommonStyles,
}: any) {
  const styles = getCommonStyles({ fontSize: "12px", alignment });

  return (
    <div className={`${getAlignment(alignment)} space-y-1`} style={styles}>
      <div className="font-medium">Follow Us:</div>
      {showInstagram && <div>Instagram: {instagram || "@yourrestaurant"}</div>}
      {showFacebook && <div>Facebook: {facebook || "Your Restaurant"}</div>}
      {showTwitter && <div>Twitter: {twitter || "@yourrestaurant"}</div>}
    </div>
  );
}

function SurveyRequestComponent({
  text,
  url,
  alignment,
  getAlignment,
  getCommonStyles,
}: any) {
  const styles = getCommonStyles({ fontSize: "12px", alignment });

  return (
    <div className={`${getAlignment(alignment)}`} style={styles}>
      <div>{text || "Please rate your experience!"}</div>
      {url && <div className="text-blue-600">{url}</div>}
    </div>
  );
}

function LoyaltyInfoComponent({
  pointsEarned,
  pointsBalance,
  nextReward,
  showEarned,
  showBalance,
  showNext,
  alignment,
  getAlignment,
  getCommonStyles,
}: any) {
  const styles = getCommonStyles({ fontSize: "12px", alignment });

  return (
    <div className={`${getAlignment(alignment)} space-y-1`} style={styles}>
      <div className="font-medium">Loyalty Points:</div>
      {showEarned && <div>Points Earned: {pointsEarned || 25}</div>}
      {showBalance && <div>Points Balance: {pointsBalance || 150}</div>}
      {showNext && (
        <div>Next Reward: {nextReward || "Free appetizer at 200 pts"}</div>
      )}
    </div>
  );
}

function ReturnPolicyComponent({
  text,
  alignment,
  getAlignment,
  getCommonStyles,
}: any) {
  const styles = getCommonStyles({ fontSize: "10px", alignment });

  return (
    <div className={`${getAlignment(alignment)} text-gray-600`} style={styles}>
      {text || "Returns accepted within 30 days with receipt."}
    </div>
  );
}

function HoursInfoComponent({
  hours,
  showAllDays,
  format,
  alignment,
  getAlignment,
  getCommonStyles,
}: any) {
  const styles = getCommonStyles({ fontSize: "12px", alignment });

  const defaultHours = {
    monday: "9:00 AM - 9:00 PM",
    tuesday: "9:00 AM - 9:00 PM",
    wednesday: "9:00 AM - 9:00 PM",
    thursday: "9:00 AM - 9:00 PM",
    friday: "9:00 AM - 10:00 PM",
    saturday: "9:00 AM - 10:00 PM",
    sunday: "10:00 AM - 8:00 PM",
  };

  const businessHours = hours || defaultHours;

  return (
    <div className={`${getAlignment(alignment)} space-y-1`} style={styles}>
      <div className="font-medium">Hours:</div>
      {showAllDays ? (
        Object.entries(businessHours).map(([day, time]) => (
          <div key={day} className="flex justify-between">
            <span className="capitalize">{day}:</span>
            <span>{time as string}</span>
          </div>
        ))
      ) : (
        <div>Mon-Sun: 9:00 AM - 9:00 PM</div>
      )}
    </div>
  );
}
