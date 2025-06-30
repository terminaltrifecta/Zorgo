import Image from "next/image";

interface ReceiptComponentProps {
  type: string;
  props: Record<string, any>;
}

export function ReceiptComponent({ type, props }: ReceiptComponentProps) {
  switch (type) {
    case "LOGO":
      return <LogoComponent {...props} />;
    case "BUSINESS_INFO":
      return <BusinessInfoComponent {...props} />;
    case "DATE_TIME":
      return <DateTimeComponent {...props} />;
    case "ITEM_LIST":
      return <ItemListComponent {...props} />;
    case "TOTAL":
      return <TotalComponent {...props} />;
    case "QR_CODE":
      return <QRCodeComponent {...props} />;
    case "TEXT":
      return <TextComponent {...props} />;
    default:
      return <div className="text-red-500">Unknown component type: {type}</div>;
  }
}

function LogoComponent({ src, alt, width, height }: any) {
  return (
    <div className="text-center">
      <Image
        src={src || "/placeholder.svg"}
        alt={alt}
        width={width}
        height={height}
        className="mx-auto"
      />
    </div>
  );
}

function BusinessInfoComponent({ businessName, address, city, phone }: any) {
  return (
    <div className="text-center space-y-1">
      <h2 className="text-xl font-bold">{businessName}</h2>
      <p className="text-sm">{address}</p>
      <p className="text-sm">{city}</p>
      <p className="text-sm">{phone}</p>
    </div>
  );
}

function DateTimeComponent({ showDate, showTime, format }: any) {
  const now = new Date();
  const dateStr = showDate ? now.toLocaleDateString() : "";
  const timeStr = showTime ? now.toLocaleTimeString() : "";

  return (
    <div className="text-center text-sm text-gray-600">
      {showDate && <span>{dateStr}</span>}
      {showDate && showTime && <span> </span>}
      {showTime && <span>{timeStr}</span>}
    </div>
  );
}

function ItemListComponent({
  showQuantity,
  showPrice,
  showDescription,
  showItemCode,
}: any) {
  const mockItems = [
    {
      code: "BUR001",
      name: "Burger Deluxe",
      quantity: 2,
      price: 12.99,
      description: "With fries and drink",
    },
    {
      code: "SAL001",
      name: "Caesar Salad",
      quantity: 1,
      price: 8.99,
      description: "Fresh romaine, croutons",
    },
    {
      code: "BEV001",
      name: "Coffee",
      quantity: 2,
      price: 3.5,
      description: "House blend",
    },
  ];

  return (
    <div className="space-y-2">
      <div className="border-b border-gray-300 pb-1">
        <h3 className="font-semibold">Items</h3>
      </div>
      {mockItems.map((item, index) => (
        <div key={index} className="text-sm">
          <div className="flex justify-between">
            <div className="flex-1">
              <div className="flex items-center gap-2">
                {showQuantity && (
                  <span className="font-medium">{item.quantity}x</span>
                )}
                <span>{item.name}</span>
                {showItemCode && (
                  <span className="text-xs text-gray-500">({item.code})</span>
                )}
              </div>
              {showDescription && (
                <div className="text-xs text-gray-600 ml-6">
                  {item.description}
                </div>
              )}
            </div>
            {showPrice && (
              <span className="font-medium">
                ${(item.quantity * item.price).toFixed(2)}
              </span>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

function TotalComponent({
  showSubtotal,
  showTax,
  showTotal,
  currency,
  showDiscount,
}: any) {
  const subtotal = 50.96;
  const discount = 5.0;
  const tax = 4.58;
  const total = subtotal - (showDiscount ? discount : 0) + tax;

  return (
    <div className="space-y-1 border-t border-gray-300 pt-2">
      {showSubtotal && (
        <div className="flex justify-between text-sm">
          <span>Subtotal:</span>
          <span>
            {currency}
            {subtotal.toFixed(2)}
          </span>
        </div>
      )}
      {showDiscount && (
        <div className="flex justify-between text-sm text-green-600">
          <span>Discount:</span>
          <span>
            -{currency}
            {discount.toFixed(2)}
          </span>
        </div>
      )}
      {showTax && (
        <div className="flex justify-between text-sm">
          <span>Tax:</span>
          <span>
            {currency}
            {tax.toFixed(2)}
          </span>
        </div>
      )}
      {showTotal && (
        <div className="flex justify-between font-bold text-lg border-t border-gray-300 pt-1">
          <span>Total:</span>
          <span>
            {currency}
            {total.toFixed(2)}
          </span>
        </div>
      )}
    </div>
  );
}

function QRCodeComponent({ url, size, label, showLabel }: any) {
  return (
    <div className="text-center space-y-2">
      <div
        className="mx-auto bg-gray-200 flex items-center justify-center text-xs border-2 border-dashed border-gray-400"
        style={{ width: size, height: size }}
      >
        QR Code
      </div>
      {showLabel && <p className="text-xs text-gray-600">{label}</p>}
      <p className="text-xs text-gray-500 break-all">{url}</p>
    </div>
  );
}

function TextComponent({ text, fontSize, alignment, fontWeight }: any) {
  return (
    <div
      className={`text-${alignment}`}
      style={{
        fontSize: `${fontSize}px`,
        fontWeight: fontWeight || "normal",
      }}
    >
      {text}
    </div>
  );
}
