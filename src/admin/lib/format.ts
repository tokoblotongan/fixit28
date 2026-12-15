const rupiahFormatter = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
});

const dateTimeFormatter = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'Asia/Jakarta',
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

export function formatRupiah(nominal: number | null | undefined): string {
  const safe =
    typeof nominal === 'number' && Number.isFinite(nominal) ? nominal : 0;
  return rupiahFormatter.format(safe);
}

export function formatTanggalWib(
  isoString: string | null | undefined
): string {
  if (!isoString) return '-';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '-';
  return `${dateTimeFormatter.format(date)} WIB`;
}

export function formatKodePesanan(orderId: string): string {
  return `#FX28-${orderId.slice(0, 6).toUpperCase()}`;
}
