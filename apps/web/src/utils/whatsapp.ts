export function createWhatsAppHref(phoneNumber: string): string {
  const normalizedPhoneNumber = phoneNumber.replace(/\D/g, '');

  return `https://wa.me/${normalizedPhoneNumber}`;
}
