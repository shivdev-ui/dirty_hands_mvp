export function buildWhatsAppInvoiceUrl(
  customerName: string,
  totalDue: number,
  itemsPurchased?: string,
  phone: string = ''
): string {
  const cleanPhone = phone.replace(/[^0-9]/g, '') || '';
  const message = `*DIRTY-HANDS COUNTER OS — BILL STATEMENT*
----------------------------------------
Namaste *${customerName}* ji,
Aapke counter khata ka updated hisaab:

Current Balance Due: *₹${totalDue.toLocaleString('en-IN')}*
${itemsPurchased ? `Recent Transaction: ${itemsPurchased}\n` : ''}
Kripya baki udhaar samay par clear karein.
Dhanyawad!
_Dirty-Hands Auto & Truck Spare Parts_`;

  const encoded = encodeURIComponent(message);
  return cleanPhone ? `https://wa.me/${cleanPhone}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}
