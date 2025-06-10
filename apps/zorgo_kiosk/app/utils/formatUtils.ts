export function formatPhoneNumber(phoneNumber: string | number): string {
  const phoneNumberString = phoneNumber.toString();
  const cleaned = ("" + phoneNumberString).replace(/\D/g, "");
  const match = cleaned.match(/^(\d{3})(\d{3})(\d{4})$/);
  
  if (match) {
    return "(" + match[1] + ") " + match[2] + "-" + match[3];
  }
  return cleaned;
}

export function unformatPhoneNumber(formattedNumber: string): string {
  return formattedNumber.replace(/\D/g, "");
} 