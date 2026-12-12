import { FixitOrder, StorePartner } from '../types/fixitTypes';

export const formatIDR = (amount: number): string => {
  const formattedNumber = new Intl.NumberFormat('id-ID', {
    maximumFractionDigits: 0,
  }).format(Math.round(amount));

  return `Rp${formattedNumber}`;
};

export const buildOrderWhatsAppUrl = (
  order: FixitOrder,
  store: StorePartner,
  serviceTitle: string
): string => {
  const scheduleLabel =
    order.scheduleType === 'urgent'
      ? 'Darurat (Segera)'
      : `Terjadwal (${order.scheduledDate ?? '-'}${
          order.scheduledTimeSlot ? ` • ${order.scheduledTimeSlot}` : ''
        })`;

  const materialLine = order.includeMaterialPackage
    ? `Ya (${formatIDR(order.materialSubtotal)})`
    : 'Tidak (Material sendiri / tanpa paket)';

  const lines: string[] = [
    `*ORDER BARU FIXIT28 — ${store.name.toUpperCase()}*`,
    `ID Order: *${order.id}*`,
    ``,
    `*Data Pelanggan:*`,
    `• Nama: ${order.customerName}`,
    `• No. HP: ${order.customerPhone}`,
    `• Alamat: ${order.customerAddress}`,
    `• Jarak dari Toko: ${order.distanceFromStoreKm.toFixed(1)} km`,
    ``,
    `*Detail Pekerjaan:*`,
    `• Layanan: ${serviceTitle}`,
    `• Volume / Jumlah: ${order.quantity} satuan`,
    `• Paket Material TB Blotongan: ${materialLine}`,
    `• Jadwal: ${scheduleLabel}`,
  ];

  if (order.notes && order.notes.trim().length > 0) {
    lines.push(`• Catatan: ${order.notes.trim()}`);
  }

  lines.push(
    ``,
    `*Rincian Biaya:*`,
    `• Jasa Tukang: ${formatIDR(order.serviceSubtotal)}`,
    `• Paket Material: ${formatIDR(order.materialSubtotal)}`
  );

  if (order.urgentFee > 0) {
    lines.push(`• Biaya Layanan Darurat: ${formatIDR(order.urgentFee)}`);
  }

  lines.push(
    `• Biaya Platform: ${formatIDR(order.platformFee)}`,
    `• *Total Pembayaran: ${formatIDR(order.totalPrice)}*`
  );

  const sanitizedPhone = store.whatsappNumber.replace(/\D/g, '');
  const encodedMessage = encodeURIComponent(lines.join('\n'));

  return `https://wa.me/${sanitizedPhone}?text=${encodedMessage}`;
};
