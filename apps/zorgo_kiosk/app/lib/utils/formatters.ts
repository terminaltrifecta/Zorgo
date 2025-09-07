/**
 * Text and data formatting utilities
 */

export function capitalizeWords(str: string): string {
  return str
    .toLowerCase()
    .split(" ")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export function formatPhoneNumber(phoneNumber: string | number): string {
  const phoneNumberString = phoneNumber.toString();
  const cleaned = phoneNumberString.replace(/\D/g, "");

  const match = cleaned.match(/^(\d{3})(\d{3})(\d{4})$/);

  if (match) {
    return "(" + match[1] + ") " + match[2] + "-" + match[3];
  }

  return cleaned;
}

export function formatPhoneDisplay(phoneNumber: string | number | undefined): string {
  if (!phoneNumber) return "";
  return formatPhoneNumber(phoneNumber);
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(amount);
}

export function formatCartItemPrice(item: {
  base_price: number;
  components: Array<{ price: number; quantity: number }>;
  quantity: number;
}): number {
  const itemBasePrice = item.base_price;
  const componentsPrice = item.components.reduce(
    (sum, component) => sum + component.price * component.quantity,
    0
  );
  return (itemBasePrice + componentsPrice) * item.quantity;
}

export function formatDate(date: Date | string | number): string {
  const dateObj = typeof date === 'string' || typeof date === 'number' ? new Date(date) : date;
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(dateObj);
}

export function formatOrderItemName(name: string, maxLength: number = 30): string {
  if (name.length <= maxLength) return name;
  return name.substring(0, maxLength - 3) + '...';
}

export function formatQuantity(quantity: number): string {
  return quantity === 1 ? '1 item' : `${quantity} items`;
}

export function formatTax(subtotal: number, taxRate: number = 0.06): number {
  return subtotal * taxRate;
}

export function formatImageUrl(imageArray: string[] | undefined, itemName: string): string {
  if (imageArray && imageArray.length > 0) {
    return imageArray[0];
  }
  return `https://via.placeholder.com/300x200.png?text=${encodeURIComponent(itemName)}`;
}