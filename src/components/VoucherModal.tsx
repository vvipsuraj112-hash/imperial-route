import React from 'react';
import { Download, Printer, X } from 'lucide-react';
import { COMPANY_INFO, formatInr } from '../data/catalog';
import { BookingRecord } from '../types/travel';

interface VoucherModalProps {
  booking: BookingRecord;
  onClose: () => void;
}

export const VoucherModal: React.FC<VoucherModalProps> = ({ booking, onClose }) => {
  const handleDownloadHtml = () => {
    const htmlContent = `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<title>Imperial Route Voucher - ${booking.bookingId}</title>
<style>
  body { font-family: Arial, sans-serif; color: #111; padding: 36px; max-width: 780px; margin: 0 auto; }
  .header { border-bottom: 2px solid #c9a24d; padding-bottom: 16px; display: flex; justify-content: space-between; align-items: baseline; }
  .brand { font-size: 24px; font-weight: bold; letter-spacing: 2px; }
  .id { font-family: monospace; font-size: 18px; font-weight: bold; }
  table { width: 100%; border-collapse: collapse; margin-top: 20px; }
  td, th { border: 1px solid #ddd; padding: 10px 12px; text-align: left; font-size: 13px; }
  th { background: #f7f5f0; }
</style>
</head>
<body>
  <div class="header">
    <div>
      <div class="brand">IMPERIAL ROUTE</div>
      <div>Making Memories Worldwide · ${COMPANY_INFO.domain}</div>
    </div>
    <div class="id">${booking.bookingId}</div>
  </div>
  <h2>Booking Confirmation & Invoice Summary</h2>
  <table>
    <tr><th>Booking ID</th><td>${booking.bookingId}</td><th>Channel</th><td>${booking.channel}${booking.agencyName ? ` (${booking.agencyName})` : ''}</td></tr>
    <tr><th>Lead Traveller</th><td>${booking.leadName}</td><th>Contact</th><td>${booking.mobile} · ${booking.email}</td></tr>
    <tr><th>Package</th><td>${booking.packageTitle}</td><th>Destination</th><td>${booking.destination}</td></tr>
    <tr><th>Duration</th><td>${booking.durationLabel}</td><th>Dates</th><td>${booking.travelDate} to ${booking.returnDate}</td></tr>
    <tr><th>Travellers</th><td>${booking.adults} Adults, ${booking.children} Children</td><th>Room Config</th><td>${booking.roomConfig}</td></tr>
    <tr><th>Total Package Amount</th><td>${formatInr(booking.totalAmountInr)}</td><th>Discount</th><td>${formatInr(booking.discountInr || 0)}</td></tr>
    <tr><th>Amount Paid</th><td>${formatInr(booking.amountPaidInr)}</td><th>Balance Due</th><td>${formatInr(booking.balanceAmountInr)}</td></tr>
    <tr><th>Payment Status</th><td>${booking.paymentStatus}</td><th>Booking Status</th><td>${booking.bookingStatus}</td></tr>
    ${booking.paymentTransactionId ? `<tr><th>Transaction ID</th><td>${booking.paymentTransactionId}</td><th>Order ID</th><td>${booking.paymentOrderId || '-'}</td></tr>` : ''}
  </table>
  <p style="margin-top:24px;font-size:12px;color:#555;">Issued by Imperial Route (${COMPANY_INFO.email} · WhatsApp ${COMPANY_INFO.whatsappNumber}). Subject to booking terms & applicable supplier cancellation policies.</p>
</body>
</html>`;

    const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${booking.bookingId}-Imperial-Route-Voucher.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-[#121216] border border-[#C9A24D]/40 rounded-lg max-w-2xl w-full p-6 md:p-8 text-[#F5F2EB] my-8">
        <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4 mb-6">
          <div className="flex items-center gap-3.5">
            <img
              src={COMPANY_INFO.logoUrl}
              alt="Imperial Route Logo"
              className="w-12 h-12 object-cover rounded border border-[#C9A24D]/50 bg-[#050811] shrink-0"
            />
            <div>
              <p className="text-xs text-[#C9A24D] font-medium">
                Imperial Route · Confirmation & Tax Invoice
              </p>
              <h2 className="font-mono text-2xl font-semibold text-[#F5F2EB] mt-1 tabular-nums">
                {booking.bookingId}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-[#9E9A90] hover:text-[#F5F2EB] no-print"
            aria-label="Close voucher"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm mb-6">
          <div className="bg-[#0A0A0C] border border-white/10 p-4 rounded-md space-y-1.5">
            <p className="text-xs text-[#8E8A80]">Lead Traveller</p>
            <p className="font-semibold">{booking.leadName}</p>
            <p className="text-xs text-[#B8B3A8]">{booking.mobile} · {booking.email}</p>
            {booking.agencyName && (
              <p className="text-xs text-[#C9A24D]">B2B Agency: {booking.agencyName}</p>
            )}
          </div>

          <div className="bg-[#0A0A0C] border border-white/10 p-4 rounded-md space-y-1.5">
            <p className="text-xs text-[#8E8A80]">Journey Summary</p>
            <p className="font-semibold">{booking.packageTitle}</p>
            <p className="text-xs text-[#B8B3A8]">
              {booking.destination} · {booking.durationLabel}
            </p>
            <p className="text-xs text-[#B8B3A8] tabular-nums">
              {booking.travelDate} → {booking.returnDate}
            </p>
          </div>
        </div>

        <div className="border border-white/10 rounded-md overflow-hidden mb-6">
          <table className="w-full text-sm">
            <tbody>
              <tr className="border-b border-white/10">
                <td className="px-4 py-2.5 text-[#9E9A90]">Travellers & Rooms</td>
                <td className="px-4 py-2.5 text-right tabular-nums">
                  {booking.adults} Adults, {booking.children} Children · {booking.roomConfig}
                </td>
              </tr>
              <tr className="border-b border-white/10">
                <td className="px-4 py-2.5 text-[#9E9A90]">Package Total (INR)</td>
                <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                  {formatInr(booking.totalAmountInr)}
                </td>
              </tr>
              <tr className="border-b border-white/10">
                <td className="px-4 py-2.5 text-[#9E9A90]">Amount Paid</td>
                <td className="px-4 py-2.5 text-right font-mono text-emerald-400 tabular-nums">
                  {formatInr(booking.amountPaidInr)}
                </td>
              </tr>
              <tr className="border-b border-white/10">
                <td className="px-4 py-2.5 text-[#9E9A90]">Balance Payable</td>
                <td className="px-4 py-2.5 text-right font-mono text-[#C9A24D] tabular-nums">
                  {formatInr(booking.balanceAmountInr)}
                </td>
              </tr>
              <tr className="border-b border-white/10">
                <td className="px-4 py-2.5 text-[#9E9A90]">Payment Status</td>
                <td className="px-4 py-2.5 text-right font-medium">{booking.paymentStatus}</td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 text-[#9E9A90]">Booking Status</td>
                <td className="px-4 py-2.5 text-right font-semibold text-[#C9A24D]">
                  {booking.bookingStatus}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {booking.paymentTransactionId && (
          <div className="text-xs font-mono text-[#8E8A80] bg-[#0A0A0C] border border-white/10 p-3 rounded-md mb-6 space-y-1">
            <p>Order ID: {booking.paymentOrderId}</p>
            <p>Transaction ID: {booking.paymentTransactionId}</p>
            <p>Mode: {booking.paymentMethod || 'Online INR'}</p>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-end gap-3 no-print">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-4 py-2 border border-white/15 hover:border-[#C9A24D] text-xs font-medium rounded-md transition-colors"
          >
            <Printer className="w-4 h-4" />
            <span>Print Voucher</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadHtml}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#C9A24D] hover:bg-[#D8B45E] text-[#0A0A0C] text-xs font-semibold rounded-md transition-colors"
          >
            <Download className="w-4 h-4" />
            <span>Download Invoice</span>
          </button>
        </div>
      </div>
    </div>
  );
};
