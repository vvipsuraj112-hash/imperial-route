import React, { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  ExternalLink,
  Lock,
  QrCode,
  ShieldCheck,
  Smartphone,
  Upload,
  X,
} from 'lucide-react';
import {
  COMPANY_INFO,
  buildUpiIntentUrl,
  formatInr,
} from '../data/catalog';
import {
  createBookingWithAtomicId,
  fetchActiveCoupons,
  reconcileVerifiedPayment,
  submitEnquiry,
  submitManualUpiPaymentProof,
  uploadImageFile,
} from '../services/travelService';
import {
  AgentPackageRate,
  BookHolidayContext,
  BookingRecord,
  CouponRecord,
  EnquirySubmitResult,
  TravelPackage,
  UserProfile,
} from '../types/travel';

interface BookingModalProps {
  pkg: TravelPackage;
  b2bRate?: AgentPackageRate | null;
  userProfile: UserProfile | null;
  initialContext?: BookHolidayContext;
  existingBookingForPayment?: BookingRecord | null;
  onRequireAuth: () => void;
  onClose: () => void;
  onBookingCompleted: (booking: BookingRecord) => void;
}

type CheckoutMethod = 'UPI Payment' | 'Scan & Pay QR Code' | 'Online Payment Gateway';

export const BookingModal: React.FC<BookingModalProps> = ({
  pkg,
  b2bRate,
  userProfile,
  initialContext,
  existingBookingForPayment = null,
  onRequireAuth,
  onClose,
  onBookingCompleted,
}) => {
  const isApprovedB2B =
    userProfile?.role === 'agent' &&
    userProfile?.agentStatus === 'approved' &&
    Boolean(b2bRate?.b2bRateInr);

  const catalogUnitPrice = isApprovedB2B
    ? b2bRate!.b2bRateInr
    : pkg.priceDisplayMode === 'fixed'
    ? pkg.startingPriceInr
    : 0;

  const hasFixedCatalogPrice = catalogUnitPrice > 0;

  const [step, setStep] = useState<'details' | 'payment' | 'confirmed' | 'enquired'>(
    existingBookingForPayment ? 'payment' : 'details'
  );
  const [bookingActionMode, setBookingActionMode] = useState<'book' | 'enquire'>(
    hasFixedCatalogPrice ? 'book' : 'book'
  );
  const [customPackageTotalInr, setCustomPackageTotalInr] = useState<number>(25000);

  const [travelDate, setTravelDate] = useState(initialContext?.startDate || '');
  const [returnDate, setReturnDate] = useState(initialContext?.endDate || '');
  const [adults, setAdults] = useState(initialContext?.adults || 2);
  const [children, setChildren] = useState(initialContext?.children || 0);
  const [rooms, setRooms] = useState(initialContext?.rooms || 1);
  const [childAges, setChildAges] = useState('');
  const [roomConfig, setRoomConfig] = useState(
    (initialContext?.rooms || 1) > 1
      ? `${initialContext?.rooms} Deluxe Double Rooms`
      : '1 Deluxe Double Room'
  );
  const [tripType, setTripType] = useState(initialContext?.tripType || 'Family');
  const [budgetRange, setBudgetRange] = useState(
    initialContext?.budgetRange || 'Flexible / Best Quote'
  );
  const [leadName, setLeadName] = useState(userProfile?.fullName || '');
  const [mobile, setMobile] = useState(userProfile?.mobile || '');
  const [email, setEmail] = useState(userProfile?.email || '');
  const [specialRequirements, setSpecialRequirements] = useState(
    initialContext?.specialRequirements || ''
  );

  const [couponCode, setCouponCode] = useState('');
  const [coupons, setCoupons] = useState<CouponRecord[]>([]);
  const [appliedCoupon, setAppliedCoupon] = useState<CouponRecord | null>(null);
  const [couponMsg, setCouponMsg] = useState('');
  const [termsAccepted, setTermsAccepted] = useState(false);

  // Payment step state
  const [createdBooking, setCreatedBooking] = useState<BookingRecord | null>(
    existingBookingForPayment
  );
  const [paymentOption, setPaymentOption] = useState<'advance' | 'full' | 'custom'>(
    existingBookingForPayment ? 'full' : 'advance'
  );
  const [customAmountDue, setCustomAmountDue] = useState<number>(
    existingBookingForPayment ? existingBookingForPayment.balanceAmountInr : 10000
  );
  const [checkoutMethod, setCheckoutMethod] = useState<CheckoutMethod>('Scan & Pay QR Code');
  const [gatewayChannel, setGatewayChannel] = useState<
    'UPI' | 'Debit Card' | 'Credit Card' | 'Net Banking'
  >('UPI');

  // UPI Proof state
  const [upiCopied, setUpiCopied] = useState(false);
  const [utrNumber, setUtrNumber] = useState('');
  const [screenshotUrl, setScreenshotUrl] = useState('');
  const [uploadingScreenshot, setUploadingScreenshot] = useState(false);
  const [proofSubmittedMode, setProofSubmittedMode] = useState(false);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [enquiryResult, setEnquiryResult] = useState<EnquirySubmitResult | null>(null);

  useEffect(() => {
    fetchActiveCoupons().then(setCoupons).catch(() => undefined);
  }, []);

  useEffect(() => {
    if (createdBooking) {
      const rem = createdBooking.balanceAmountInr ?? createdBooking.totalAmountInr;
      setCustomAmountDue(
        paymentOption === 'full'
          ? rem
          : paymentOption === 'advance'
          ? Math.max(1, Math.round(rem * 0.3))
          : customAmountDue
      );
    }
  }, [createdBooking]);

  const grossTotal = hasFixedCatalogPrice
    ? catalogUnitPrice * Math.max(1, adults) + Math.round(catalogUnitPrice * 0.5) * children
    : Math.max(1, Number(customPackageTotalInr) || 0);

  const discountInr = appliedCoupon
    ? Math.min(
        appliedCoupon.maxDiscountInr,
        Math.round((grossTotal * appliedCoupon.discountPercent) / 100)
      )
    : 0;
  const netTotal = Math.max(0, grossTotal - discountInr);

  const activeBookingBalance = createdBooking
    ? createdBooking.balanceAmountInr
    : netTotal;

  const payNowInr =
    paymentOption === 'full'
      ? activeBookingBalance
      : paymentOption === 'advance'
      ? Math.max(1, Math.round(activeBookingBalance * 0.3))
      : Math.max(1, Math.min(activeBookingBalance || 10000000, Math.round(customAmountDue || 0)));

  const handleApplyCoupon = () => {
    const clean = couponCode.trim().toUpperCase();
    const found = coupons.find((c) => c.code.toUpperCase() === clean && c.active);
    if (!found) {
      setAppliedCoupon(null);
      setCouponMsg('Coupon code not found or expired.');
    } else {
      setAppliedCoupon(found);
      setCouponMsg(
        `${found.code} applied (${found.discountPercent}% up to ${formatInr(found.maxDiscountInr)}).`
      );
    }
  };

  const handleCreatePendingBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!travelDate || !returnDate || !leadName.trim() || !mobile.trim() || !email.trim()) {
      setErrorMsg('Please complete all required traveller and travel date fields.');
      return;
    }
    if (!termsAccepted) {
      setErrorMsg('Please accept the booking terms and cancellation policy to proceed.');
      return;
    }

    if (!hasFixedCatalogPrice && bookingActionMode === 'enquire') {
      setLoading(true);
      try {
        const result = await submitEnquiry({
          type: isApprovedB2B ? 'b2b_quote' : 'package',
          name: leadName.trim(),
          email: email.trim(),
          mobile: mobile.trim(),
          destination: `${pkg.title} (${initialContext?.destination || pkg.destination})`,
          packageTitle: pkg.title,
          scope: pkg.scope,
          source: 'Booking Modal Quotation',
          travelDate: `${travelDate} to ${returnDate}`,
          travellers: `${adults} Adults, ${children} Children · ${rooms} Rooms · ${tripType}`,
          budget: budgetRange,
          message:
            specialRequirements.trim() ||
            `Quote request for ${pkg.title} (${tripType}, ${rooms} room/s).`,
        });
        setEnquiryResult(result);
        setStep('enquired');
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Unable to submit enquiry.');
      } finally {
        setLoading(false);
      }
      return;
    }

    if (netTotal <= 0) {
      setErrorMsg('Please enter a valid INR package/booking amount greater than zero.');
      return;
    }

    if (!userProfile) {
      onRequireAuth();
      return;
    }

    setLoading(true);
    try {
      const booking = await createBookingWithAtomicId({
        userId: userProfile.uid,
        channel: isApprovedB2B ? 'B2B' : 'B2C',
        agencyName: isApprovedB2B ? userProfile.agencyName : undefined,
        packageId: pkg.id,
        packageTitle: pkg.title,
        destination: initialContext?.destination || pkg.destination,
        durationLabel: pkg.durationLabel,
        travelDate,
        returnDate,
        adults,
        children,
        rooms,
        childAges: children > 0 ? childAges : undefined,
        roomConfig,
        tripType,
        budgetRange,
        leadName: leadName.trim(),
        mobile: mobile.trim(),
        email: email.trim(),
        specialRequirements: specialRequirements.trim() || undefined,
        totalAmountInr: netTotal,
        couponCode: appliedCoupon?.code,
        discountInr,
        termsAccepted: true,
      });

      setCreatedBooking(booking);
      setCustomAmountDue(Math.round(booking.totalAmountInr * 0.3));
      setStep('payment');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to generate booking record.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleCopyUpi = async () => {
    try {
      await navigator.clipboard.writeText(COMPANY_INFO.upiId);
      setUpiCopied(true);
      setTimeout(() => setUpiCopied(false), 2500);
    } catch {
      setErrorMsg(`Copy this UPI ID: ${COMPANY_INFO.upiId}`);
    }
  };

  const handleScreenshotUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');
    setUploadingScreenshot(true);
    try {
      const uploadedUrl = await uploadImageFile(file, 'upi');
      setScreenshotUrl(uploadedUrl);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to upload screenshot.');
    } finally {
      setUploadingScreenshot(false);
    }
  };

  const handleManualUpiProofSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!createdBooking) return;
    setErrorMsg('');

    if (!utrNumber.trim() || utrNumber.trim().length < 4) {
      setErrorMsg('Please enter a valid UTR / UPI Transaction Reference Number.');
      return;
    }
    if (!screenshotUrl) {
      setErrorMsg('Please upload your UPI payment screenshot for verification.');
      return;
    }
    if (payNowInr <= 0) {
      setErrorMsg('Please enter a valid payment amount in INR.');
      return;
    }

    setLoading(true);
    try {
      const { booking: updated } = await submitManualUpiPaymentProof({
        booking: createdBooking,
        claimedAmountInr: payNowInr,
        paymentMethod:
          checkoutMethod === 'UPI Payment' ? 'UPI Payment' : 'Scan & Pay QR Code',
        utrNumber: utrNumber.trim(),
        screenshotUrl,
      });

      setCreatedBooking(updated);
      setProofSubmittedMode(true);
      onBookingCompleted(updated);
      setStep('confirmed');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to submit payment proof.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleServerVerifiedPayment = async () => {
    if (!createdBooking) return;
    setLoading(true);
    setErrorMsg('');

    try {
      const orderRes = await fetch('/api/payments/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bookingId: createdBooking.bookingId,
          amountInr: payNowInr,
          paymentType: paymentOption === 'full' ? 'full' : 'advance',
        }),
      });
      if (!orderRes.ok) {
        const err = await orderRes.json();
        throw new Error(err.error || 'Failed to create payment order.');
      }
      const orderData = await orderRes.json();

      const verifyRes = await fetch('/api/payments/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId: orderData.orderId,
          bookingId: createdBooking.bookingId,
          amountInr: payNowInr,
          method: gatewayChannel,
        }),
      });
      const verifyData = await verifyRes.json();
      if (!verifyRes.ok || !verifyData.verified) {
        throw new Error(verifyData.error || 'Server payment verification failed.');
      }

      const confirmed = await reconcileVerifiedPayment({
        booking: createdBooking,
        amountPaidNowInr: payNowInr,
        orderId: verifyData.orderId,
        paymentTransactionId: verifyData.paymentTransactionId,
        paymentSignature: verifyData.paymentSignature,
        paymentMethod: `Online Gateway (${gatewayChannel})`,
      });

      setCreatedBooking(confirmed);
      setProofSubmittedMode(false);
      onBookingCompleted(confirmed);
      setStep('confirmed');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Payment processing failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-[#121216] border border-[#C9A24D]/35 rounded-lg max-w-3xl w-full p-6 md:p-8 text-[#F5F2EB] my-8 max-h-[92vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4 mb-6">
          <div className="flex items-center gap-3.5">
            <img
              src={COMPANY_INFO.logoUrl}
              alt="Imperial Route Logo"
              className="w-12 h-12 object-cover rounded border border-[#C9A24D]/50 bg-[#050811] shrink-0"
            />
            <div>
              <p className="text-xs text-[#C9A24D] font-medium">
                {step === 'payment'
                  ? 'Imperial Route · Secure INR & UPI Checkout'
                  : isApprovedB2B
                  ? 'B2B Travel Agent Booking · Confidential Net Rate'
                  : 'Imperial Route · Holiday Booking & Payment'}
              </p>
              <h2 className="font-display text-2xl md:text-3xl font-semibold mt-0.5">
                {pkg.title}
              </h2>
              <p className="text-xs text-[#9E9A90] mt-0.5">
                {initialContext?.destination || pkg.destination} · {pkg.durationLabel}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-[#9E9A90] hover:text-[#F5F2EB]"
            aria-label="Close booking dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {errorMsg && (
          <div className="mb-5 p-3.5 bg-red-950/50 border border-red-500/40 rounded-md text-xs text-red-200">
            {errorMsg}
          </div>
        )}

        {step === 'details' && (
          <form onSubmit={handleCreatePendingBooking} className="space-y-4">
            {!userProfile && bookingActionMode === 'book' && (
              <div className="p-4 bg-[#0A0A0C] border border-[#C9A24D]/30 rounded-md flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-xs text-[#D4CFC4]">
                  Register or sign in with Email/Password or Google to generate your unique sequential Booking ID (IR-YYYY-NNNNNN) and pay via UPI / Online Gateway.
                </p>
                <button
                  type="button"
                  onClick={onRequireAuth}
                  className="px-3.5 py-2 bg-[#C9A24D] text-[#0A0A0C] text-xs font-semibold rounded-md whitespace-nowrap"
                >
                  Sign In to Book
                </button>
              </div>
            )}

            {!hasFixedCatalogPrice && (
              <div className="bg-[#0A0A0C] border border-[#C9A24D]/30 rounded-md p-4 space-y-3">
                <p className="text-xs font-medium text-[#C9A24D]">
                  Choose Booking Mode for {initialContext?.destination || pkg.destination}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setBookingActionMode('book')}
                    className={`p-3 text-left rounded-md border transition-colors ${
                      bookingActionMode === 'book'
                        ? 'border-[#C9A24D] bg-[#C9A24D]/12 text-[#F5F2EB]'
                        : 'border-white/10 text-[#9E9A90]'
                    }`}
                  >
                    <p className="font-semibold">Book &amp; Pay Advance / Package (INR)</p>
                    <p className="text-[11px] opacity-80 mt-0.5">
                      Enter package/advance amount &amp; pay via UPI (7419106928@ptsbi)
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setBookingActionMode('enquire')}
                    className={`p-3 text-left rounded-md border transition-colors ${
                      bookingActionMode === 'enquire'
                        ? 'border-[#C9A24D] bg-[#C9A24D]/12 text-[#F5F2EB]'
                        : 'border-white/10 text-[#9E9A90]'
                    }`}
                  >
                    <p className="font-semibold">Request Free Quotation</p>
                    <p className="text-[11px] opacity-80 mt-0.5">
                      Get a custom itinerary &amp; INR quote before paying
                    </p>
                  </button>
                </div>

                {bookingActionMode === 'book' && (
                  <div>
                    <label className="block text-xs text-[#9E9A90] mb-1.5">
                      Agreed / Estimated Total Package Amount (INR ₹)
                    </label>
                    <input
                      type="number"
                      min={1000}
                      required
                      value={customPackageTotalInr}
                      onChange={(e) => setCustomPackageTotalInr(Number(e.target.value))}
                      className="w-full px-3.5 py-2.5 bg-[#121216] border border-white/15 rounded-md text-sm font-mono text-[#F5F2EB] focus:border-[#C9A24D] focus:outline-none"
                    />
                  </div>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-[#9E9A90] mb-1.5">Travel Start Date</label>
                <input
                  type="date"
                  required
                  value={travelDate}
                  onChange={(e) => setTravelDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#0A0A0C] border border-white/15 rounded-md text-sm text-[#F5F2EB] focus:border-[#C9A24D] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs text-[#9E9A90] mb-1.5">Travel End Date</label>
                <input
                  type="date"
                  required
                  min={travelDate || undefined}
                  value={returnDate}
                  onChange={(e) => setReturnDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#0A0A0C] border border-white/15 rounded-md text-sm text-[#F5F2EB] focus:border-[#C9A24D] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs text-[#9E9A90] mb-1.5">Adults</label>
                <input
                  type="number"
                  min={1}
                  max={40}
                  value={adults}
                  onChange={(e) => setAdults(Math.max(1, Number(e.target.value) || 1))}
                  className="w-full px-3 py-2.5 bg-[#0A0A0C] border border-white/15 rounded-md text-sm text-[#F5F2EB] tabular-nums focus:border-[#C9A24D] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs text-[#9E9A90] mb-1.5">Children</label>
                <input
                  type="number"
                  min={0}
                  max={20}
                  value={children}
                  onChange={(e) => setChildren(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full px-3 py-2.5 bg-[#0A0A0C] border border-white/15 rounded-md text-sm text-[#F5F2EB] tabular-nums focus:border-[#C9A24D] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs text-[#9E9A90] mb-1.5">Rooms</label>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={rooms}
                  onChange={(e) => setRooms(Math.max(1, Number(e.target.value) || 1))}
                  className="w-full px-3 py-2.5 bg-[#0A0A0C] border border-white/15 rounded-md text-sm text-[#F5F2EB] tabular-nums focus:border-[#C9A24D] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs text-[#9E9A90] mb-1.5">Trip Type</label>
                <select
                  value={tripType}
                  onChange={(e) => setTripType(e.target.value)}
                  className="w-full px-3 py-2.5 bg-[#0A0A0C] border border-white/15 rounded-md text-sm text-[#F5F2EB] focus:border-[#C9A24D] focus:outline-none"
                >
                  <option value="Family">Family</option>
                  <option value="Honeymoon">Honeymoon</option>
                  <option value="Couple">Couple</option>
                  <option value="Group">Group</option>
                  <option value="Friends">Friends</option>
                  <option value="Solo">Solo</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-[#9E9A90] mb-1.5">Room Configuration</label>
                <select
                  value={roomConfig}
                  onChange={(e) => setRoomConfig(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#0A0A0C] border border-white/15 rounded-md text-sm text-[#F5F2EB] focus:border-[#C9A24D] focus:outline-none"
                >
                  <option>1 Deluxe Double Room</option>
                  <option>2 Deluxe Double Rooms</option>
                  <option>3 Deluxe Double Rooms</option>
                  <option>1 Family Suite</option>
                  <option>Twin Sharing Configuration</option>
                  <option>Single Occupancy</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#9E9A90] mb-1.5">Budget Range</label>
                <select
                  value={budgetRange}
                  onChange={(e) => setBudgetRange(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#0A0A0C] border border-white/15 rounded-md text-sm text-[#F5F2EB] focus:border-[#C9A24D] focus:outline-none"
                >
                  <option>Flexible / Best Quote</option>
                  <option>Under ₹25,000</option>
                  <option>₹25,000 – ₹50,000</option>
                  <option>₹50,000 – ₹1,00,000</option>
                  <option>₹1,00,000 – ₹2,50,000</option>
                  <option>₹2,50,000+ Luxury</option>
                </select>
              </div>
            </div>

            {children > 0 && (
              <div>
                <label className="block text-xs text-[#9E9A90] mb-1.5">Child Ages</label>
                <input
                  type="text"
                  placeholder="e.g. 6 yrs, 9 yrs"
                  value={childAges}
                  onChange={(e) => setChildAges(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#0A0A0C] border border-white/15 rounded-md text-sm text-[#F5F2EB] focus:border-[#C9A24D] focus:outline-none"
                />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs text-[#9E9A90] mb-1.5">Lead Traveller Name</label>
                <input
                  type="text"
                  required
                  value={leadName}
                  onChange={(e) => setLeadName(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#0A0A0C] border border-white/15 rounded-md text-sm text-[#F5F2EB] focus:border-[#C9A24D] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs text-[#9E9A90] mb-1.5">Mobile / WhatsApp</label>
                <input
                  type="tel"
                  required
                  placeholder="+91 ..."
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#0A0A0C] border border-white/15 rounded-md text-sm text-[#F5F2EB] focus:border-[#C9A24D] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs text-[#9E9A90] mb-1.5">Email Address</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#0A0A0C] border border-white/15 rounded-md text-sm text-[#F5F2EB] focus:border-[#C9A24D] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-[#9E9A90] mb-1.5">Special Requirements</label>
              <textarea
                rows={2}
                placeholder="Flight timings, dietary preferences, honeymoon setup, or wheelchair assistance..."
                value={specialRequirements}
                onChange={(e) => setSpecialRequirements(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#0A0A0C] border border-white/15 rounded-md text-sm text-[#F5F2EB] focus:border-[#C9A24D] focus:outline-none"
              />
            </div>

            {bookingActionMode === 'book' && (
              <div className="bg-[#0A0A0C] border border-white/10 p-4 rounded-md space-y-3">
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    placeholder="Promo / Coupon Code (if active)"
                    value={couponCode}
                    onChange={(e) => setCouponCode(e.target.value)}
                    className="flex-1 px-3 py-2 bg-[#121216] border border-white/15 rounded-md text-xs text-[#F5F2EB] uppercase"
                  />
                  <button
                    type="button"
                    onClick={handleApplyCoupon}
                    className="px-4 py-2 border border-[#C9A24D]/50 text-[#C9A24D] text-xs font-medium rounded-md hover:bg-[#C9A24D]/10"
                  >
                    Apply Code
                  </button>
                </div>
                {couponMsg && <p className="text-xs text-[#C9A24D]">{couponMsg}</p>}

                <div className="flex items-center justify-between text-sm pt-2 border-t border-white/10">
                  <span className="text-[#9E9A90]">Total Package Amount (INR)</span>
                  <span className="font-mono text-lg font-semibold text-[#F5F2EB] tabular-nums">
                    {formatInr(netTotal)}
                  </span>
                </div>
              </div>
            )}

            <label className="flex items-start gap-2.5 text-xs text-[#B8B3A8] cursor-pointer">
              <input
                type="checkbox"
                checked={termsAccepted}
                onChange={(e) => setTermsAccepted(e.target.checked)}
                className="mt-0.5 accent-[#C9A24D]"
              />
              <span>
                I confirm the traveller details and accept Imperial Route&apos;s Booking Terms, Payment Policy, and Cancellation Policy.
              </span>
            </label>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 border border-white/15 text-xs font-medium rounded-md hover:border-white/30"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading}
                className="px-6 py-2.5 bg-[#C9A24D] hover:bg-[#D8B45E] text-[#0A0A0C] text-xs font-semibold rounded-md transition-colors disabled:opacity-50"
              >
                {loading
                  ? 'Processing...'
                  : bookingActionMode === 'book'
                  ? 'Continue to Payment & UPI QR'
                  : 'Request Verified INR Quotation'}
              </button>
            </div>
          </form>
        )}

        {step === 'payment' && createdBooking && (
          <div className="space-y-6">
            {/* Booking Summary Banner */}
            <div className="bg-[#0A0A0C] border border-[#C9A24D]/35 p-4 rounded-md flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <p className="text-xs text-[#9E9A90]">
                  Booking ID · {createdBooking.leadName} · {createdBooking.destination}
                </p>
                <p className="font-mono text-xl font-semibold text-[#C9A24D] tabular-nums">
                  {createdBooking.bookingId}
                </p>
              </div>
              <div className="text-left sm:text-right text-xs">
                <p className="text-[#9E9A90]">Total: {formatInr(createdBooking.totalAmountInr)}</p>
                <p className="font-medium text-[#F5F2EB]">
                  Balance Due: {formatInr(createdBooking.balanceAmountInr)}
                </p>
              </div>
            </div>

            {/* Amount Due Selector (Advance / Full / Custom Amount) */}
            <div className="space-y-3">
              <p className="text-xs text-[#9E9A90] font-medium">
                1. Enter or Choose Amount Due (INR ₹)
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <button
                  type="button"
                  onClick={() => setPaymentOption('advance')}
                  className={`p-3.5 text-left border rounded-md transition-colors ${
                    paymentOption === 'advance'
                      ? 'border-[#C9A24D] bg-[#C9A24D]/12'
                      : 'border-white/10 bg-[#0A0A0C]'
                  }`}
                >
                  <p className="text-xs text-[#9E9A90]">30% Advance</p>
                  <p className="font-mono text-lg font-semibold mt-0.5 tabular-nums">
                    {formatInr(Math.max(1, Math.round(activeBookingBalance * 0.3)))}
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentOption('full')}
                  className={`p-3.5 text-left border rounded-md transition-colors ${
                    paymentOption === 'full'
                      ? 'border-[#C9A24D] bg-[#C9A24D]/12'
                      : 'border-white/10 bg-[#0A0A0C]'
                  }`}
                >
                  <p className="text-xs text-[#9E9A90]">100% Full Balance</p>
                  <p className="font-mono text-lg font-semibold mt-0.5 tabular-nums">
                    {formatInr(activeBookingBalance)}
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentOption('custom')}
                  className={`p-3.5 text-left border rounded-md transition-colors ${
                    paymentOption === 'custom'
                      ? 'border-[#C9A24D] bg-[#C9A24D]/12'
                      : 'border-white/10 bg-[#0A0A0C]'
                  }`}
                >
                  <p className="text-xs text-[#9E9A90]">Custom Amount</p>
                  <p className="font-mono text-lg font-semibold mt-0.5 tabular-nums">
                    {formatInr(customAmountDue || 0)}
                  </p>
                </button>
              </div>

              {paymentOption === 'custom' && (
                <div className="bg-[#0A0A0C] border border-[#C9A24D]/30 p-3.5 rounded-md">
                  <label className="block text-xs text-[#C9A24D] mb-1.5">
                    Enter Exact Amount Due to Pay Now (INR ₹)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={activeBookingBalance}
                    value={customAmountDue}
                    onChange={(e) => setCustomAmountDue(Math.max(1, Number(e.target.value) || 0))}
                    className="w-full px-3.5 py-2 bg-[#121216] border border-white/15 rounded-md text-sm font-mono text-[#F5F2EB] focus:border-[#C9A24D] focus:outline-none"
                  />
                </div>
              )}
            </div>

            {/* Payment Option Selector */}
            <div className="space-y-3">
              <p className="text-xs text-[#9E9A90] font-medium">
                2. Select Payment Option
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <button
                  type="button"
                  onClick={() => setCheckoutMethod('Scan & Pay QR Code')}
                  className={`flex items-center justify-center gap-2 py-3 px-3 text-xs font-semibold border rounded-md transition-colors ${
                    checkoutMethod === 'Scan & Pay QR Code'
                      ? 'border-[#C9A24D] bg-[#C9A24D]/15 text-[#F5F2EB]'
                      : 'border-white/15 bg-[#0A0A0C] text-[#9E9A90]'
                  }`}
                >
                  <QrCode className="w-4 h-4 text-[#C9A24D]" />
                  <span>Scan &amp; Pay QR Code</span>
                </button>

                <button
                  type="button"
                  onClick={() => setCheckoutMethod('UPI Payment')}
                  className={`flex items-center justify-center gap-2 py-3 px-3 text-xs font-semibold border rounded-md transition-colors ${
                    checkoutMethod === 'UPI Payment'
                      ? 'border-[#C9A24D] bg-[#C9A24D]/15 text-[#F5F2EB]'
                      : 'border-white/15 bg-[#0A0A0C] text-[#9E9A90]'
                  }`}
                >
                  <Smartphone className="w-4 h-4 text-[#C9A24D]" />
                  <span>UPI Payment</span>
                </button>

                <button
                  type="button"
                  onClick={() => setCheckoutMethod('Online Payment Gateway')}
                  className={`flex items-center justify-center gap-2 py-3 px-3 text-xs font-semibold border rounded-md transition-colors ${
                    checkoutMethod === 'Online Payment Gateway'
                      ? 'border-[#C9A24D] bg-[#C9A24D]/15 text-[#F5F2EB]'
                      : 'border-white/15 bg-[#0A0A0C] text-[#9E9A90]'
                  }`}
                >
                  <CreditCard className="w-4 h-4 text-[#C9A24D]" />
                  <span>Online Payment Gateway</span>
                </button>
              </div>
            </div>

            {/* UPI Payment & Scan & Pay QR Code Panel */}
            {(checkoutMethod === 'UPI Payment' || checkoutMethod === 'Scan & Pay QR Code') && (
              <div className="bg-[#0A0A0C] border border-[#C9A24D]/40 rounded-lg p-5 space-y-5">
                <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
                  {/* Exact Original Uploaded QR Image */}
                  <div className="md:col-span-5 flex flex-col items-center">
                    <div className="bg-[#050811] p-2.5 rounded-lg border border-[#C9A24D]/40 shadow-xl w-full max-w-[230px]">
                      <img
                        src={COMPANY_INFO.upiQrUrl}
                        alt="Imperial Route Paytm UPI QR Code - 7419106928@ptsbi"
                        className="w-full h-auto rounded object-contain"
                      />
                    </div>
                    <p className="text-[11px] text-[#9E9A90] mt-2 text-center">
                      Scan with Paytm, PhonePe, Google Pay or BHIM
                    </p>
                  </div>

                  {/* Imperial Route UPI ID, Copy & Pay Now Actions */}
                  <div className="md:col-span-7 space-y-4">
                    <div className="flex items-center gap-3 border-b border-white/10 pb-3">
                      <img
                        src={COMPANY_INFO.logoUrl}
                        alt="Imperial Route"
                        className="w-10 h-10 object-cover rounded border border-[#C9A24D]/50"
                      />
                      <div>
                        <p className="font-display text-xl font-semibold text-[#F5F2EB]">
                          IMPERIAL ROUTE
                        </p>
                        <p className="text-xs text-[#C9A24D]">Official Merchant UPI Account</p>
                      </div>
                    </div>

                    <div className="bg-[#121216] border border-white/10 rounded-md p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <p className="text-[11px] text-[#8E8A80]">UPI ID</p>
                        <p className="font-mono text-base font-semibold text-[#F5F2EB] select-all">
                          {COMPANY_INFO.upiId}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handleCopyUpi}
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 border border-[#C9A24D]/50 text-[#C9A24D] hover:bg-[#C9A24D]/10 text-xs font-semibold rounded-md transition-colors whitespace-nowrap"
                      >
                        {upiCopied ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            <span>Copied!</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Copy UPI ID</span>
                          </>
                        )}
                      </button>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2.5">
                      <a
                        href={buildUpiIntentUrl(payNowInr, createdBooking.bookingId)}
                        className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 bg-[#C9A24D] hover:bg-[#D8B45E] text-[#0A0A0C] text-xs font-semibold rounded-md transition-colors"
                      >
                        <span>Pay Now ({formatInr(payNowInr)})</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                    <p className="text-[11px] text-[#8E8A80]">
                      Clicking &ldquo;Pay Now&rdquo; launches installed UPI apps on supported mobile/desktop browsers with {COMPANY_INFO.upiId} and {formatInr(payNowInr)} pre-filled.
                    </p>
                  </div>
                </div>

                {/* Mandatory Manual Payment Proof Submission (UTR + Screenshot) */}
                <form
                  onSubmit={handleManualUpiProofSubmit}
                  className="pt-4 border-t border-white/10 space-y-4"
                >
                  <div className="flex items-start gap-2.5 p-3 bg-amber-950/30 border border-amber-500/30 rounded-md text-xs text-amber-200">
                    <Clock className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                    <span>
                      After completing your UPI / QR payment, enter your UTR / Transaction Reference Number and upload the payment screenshot below. Your payment will be verified by our admin team before marking the booking as Paid.
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs text-[#9E9A90] mb-1.5">
                        UTR / Transaction Reference Number
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. 432198765432"
                        value={utrNumber}
                        onChange={(e) => setUtrNumber(e.target.value)}
                        className="w-full px-3.5 py-2.5 bg-[#121216] border border-white/15 rounded-md text-sm font-mono text-[#F5F2EB] focus:border-[#C9A24D] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs text-[#9E9A90] mb-1.5">
                        Upload Payment Screenshot (JPEG / PNG)
                      </label>
                      <label className="flex items-center justify-center gap-2 w-full px-3.5 py-2.5 bg-[#121216] border border-dashed border-[#C9A24D]/50 hover:border-[#C9A24D] rounded-md text-xs text-[#D4CFC4] cursor-pointer">
                        <Upload className="w-4 h-4 text-[#C9A24D]" />
                        <span>
                          {uploadingScreenshot
                            ? 'Uploading screenshot...'
                            : screenshotUrl
                            ? 'Screenshot Uploaded ✓ (Change)'
                            : 'Choose Payment Screenshot'}
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleScreenshotUpload}
                          className="hidden"
                        />
                      </label>
                    </div>
                  </div>

                  {screenshotUrl && (
                    <div className="flex items-center gap-3 p-2.5 bg-[#121216] border border-white/10 rounded-md">
                      <img
                        src={screenshotUrl}
                        alt="Uploaded UPI Payment Proof"
                        className="w-14 h-14 object-cover rounded border border-white/15"
                      />
                      <div className="text-xs">
                        <p className="text-emerald-300 font-medium">
                          Payment screenshot attached
                        </p>
                        <p className="text-[#8E8A80]">
                          Claimed Amount: {formatInr(payNowInr)} · Status after submit: Verification Pending
                        </p>
                      </div>
                    </div>
                  )}

                  <div className="flex items-center justify-between pt-2">
                    <button
                      type="button"
                      onClick={onClose}
                      className="text-xs text-[#9E9A90] hover:text-[#F5F2EB]"
                    >
                      Pay Later from My Bookings
                    </button>
                    <button
                      type="submit"
                      disabled={loading || uploadingScreenshot}
                      className="inline-flex items-center gap-2 px-6 py-2.5 bg-[#C9A24D] hover:bg-[#D8B45E] text-[#0A0A0C] text-xs font-semibold rounded-md transition-colors disabled:opacity-50"
                    >
                      <ShieldCheck className="w-4 h-4" />
                      <span>
                        {loading
                          ? 'Submitting Proof...'
                          : `Submit UPI Proof (${formatInr(payNowInr)})`}
                      </span>
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* Online Payment Gateway Option */}
            {checkoutMethod === 'Online Payment Gateway' && (
              <div className="bg-[#0A0A0C] border border-white/15 rounded-lg p-5 space-y-4">
                <div>
                  <p className="text-xs text-[#9E9A90] mb-2">
                    Select Gateway Channel (Server-Verified Checkout)
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {(['UPI', 'Debit Card', 'Credit Card', 'Net Banking'] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setGatewayChannel(m)}
                        className={`py-2.5 px-3 text-xs font-medium border rounded-md transition-colors ${
                          gatewayChannel === m
                            ? 'border-[#C9A24D] bg-[#C9A24D]/15 text-[#F5F2EB]'
                            : 'border-white/15 bg-[#121216] text-[#9E9A90]'
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-2 text-xs text-[#8E8A80]">
                  <Lock className="w-3.5 h-3.5 text-[#C9A24D]" />
                  <span>
                    Order creation &amp; cryptographic HMAC verification execute server-side. Zero card or PINs are stored.
                  </span>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-white/10">
                  <button
                    type="button"
                    onClick={onClose}
                    className="text-xs text-[#9E9A90] hover:text-[#F5F2EB]"
                  >
                    Pay Later from My Bookings
                  </button>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={handleServerVerifiedPayment}
                    className="inline-flex items-center gap-2 px-6 py-2.5 bg-[#C9A24D] hover:bg-[#D8B45E] text-[#0A0A0C] text-xs font-semibold rounded-md transition-colors disabled:opacity-50"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    <span>
                      {loading ? 'Verifying Payment...' : `Verify & Pay ${formatInr(payNowInr)}`}
                    </span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {step === 'confirmed' && createdBooking && (
          <div className="space-y-6 py-2">
            <div className="text-center space-y-2">
              {proofSubmittedMode ? (
                <Clock className="w-12 h-12 text-amber-400 mx-auto" />
              ) : (
                <CheckCircle2 className="w-12 h-12 text-[#C9A24D] mx-auto" />
              )}
              <p
                className={`text-xs font-semibold uppercase tracking-wider ${
                  proofSubmittedMode ? 'text-amber-300' : 'text-[#C9A24D]'
                }`}
              >
                {proofSubmittedMode
                  ? 'Payment Proof Received — Verification Pending'
                  : 'Payment Verified & Booking Confirmed'}
              </p>
              <h3 className="font-mono text-2xl font-semibold text-[#F5F2EB] tabular-nums">
                {createdBooking.bookingId}
              </h3>
              {proofSubmittedMode && (
                <p className="text-xs text-[#B8B3A8] max-w-lg mx-auto">
                  Your UTR and screenshot have been submitted for review. Our finance team will verify the transaction before updating your status to Paid / Partially Paid.
                </p>
              )}
            </div>

            <div className="bg-[#0A0A0C] border border-white/10 rounded-lg divide-y divide-white/10 text-xs">
              <div className="p-3.5 flex justify-between gap-4">
                <span className="text-[#9E9A90]">Booking ID</span>
                <span className="font-mono font-semibold text-[#C9A24D]">
                  {createdBooking.bookingId}
                </span>
              </div>
              <div className="p-3.5 flex justify-between gap-4">
                <span className="text-[#9E9A90]">Customer Name</span>
                <span className="font-medium text-[#F5F2EB]">{createdBooking.leadName}</span>
              </div>
              <div className="p-3.5 flex justify-between gap-4">
                <span className="text-[#9E9A90]">Selected Destination</span>
                <span className="font-medium text-[#F5F2EB]">{createdBooking.destination}</span>
              </div>
              <div className="p-3.5 flex justify-between gap-4">
                <span className="text-[#9E9A90]">Package Details</span>
                <span className="font-medium text-[#F5F2EB] text-right">
                  {createdBooking.packageTitle} ({createdBooking.travelDate} → {createdBooking.returnDate})
                </span>
              </div>
              <div className="p-3.5 flex justify-between gap-4">
                <span className="text-[#9E9A90]">Total Amount</span>
                <span className="font-mono font-semibold text-[#F5F2EB] tabular-nums">
                  {formatInr(createdBooking.totalAmountInr)}
                </span>
              </div>
              <div className="p-3.5 flex justify-between gap-4">
                <span className="text-[#9E9A90]">Verified Paid Amount</span>
                <span className="font-mono font-semibold text-emerald-400 tabular-nums">
                  {formatInr(createdBooking.amountPaidInr)}
                  {proofSubmittedMode && createdBooking.claimedAmountInr
                    ? ` (Submitted: ${formatInr(createdBooking.claimedAmountInr)})`
                    : ''}
                </span>
              </div>
              <div className="p-3.5 flex justify-between gap-4">
                <span className="text-[#9E9A90]">Remaining Balance</span>
                <span className="font-mono font-semibold text-[#C9A24D] tabular-nums">
                  {formatInr(createdBooking.balanceAmountInr)}
                </span>
              </div>
              <div className="p-3.5 flex justify-between gap-4">
                <span className="text-[#9E9A90]">Payment Status</span>
                <span
                  className={`font-semibold ${
                    createdBooking.paymentStatus === 'Verification Pending'
                      ? 'text-amber-300'
                      : 'text-emerald-300'
                  }`}
                >
                  {createdBooking.paymentStatus}
                </span>
              </div>
              {createdBooking.upiUtrNumber && (
                <div className="p-3.5 flex justify-between gap-4">
                  <span className="text-[#9E9A90]">UTR / Reference</span>
                  <span className="font-mono text-[#F5F2EB]">{createdBooking.upiUtrNumber}</span>
                </div>
              )}
            </div>

            <div className="flex justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="px-6 py-2.5 bg-[#C9A24D] text-[#0A0A0C] text-xs font-semibold rounded-md"
              >
                Done / View in My Bookings
              </button>
            </div>
          </div>
        )}

        {step === 'enquired' && (
          <div className="space-y-4 text-center py-6">
            <CheckCircle2 className="w-11 h-11 text-[#C9A24D] mx-auto" />
            <h3 className="font-display text-2xl font-semibold">
              Quotation Request Received
            </h3>
            {enquiryResult && (
              <p className="font-mono text-sm font-semibold text-[#C9A24D]">
                Reference ID: {enquiryResult.enquiryCode}
              </p>
            )}
            <p className="text-sm text-[#B8B3A8] max-w-md mx-auto leading-relaxed">
              Our travel specialists will prepare a verified INR itinerary and tariff for {pkg.title} and contact {email}.
            </p>
            {enquiryResult && (
              <p className="text-xs text-[#9E9A90] max-w-md mx-auto">
                Email notification to {COMPANY_INFO.email}:{' '}
                <span className="text-[#F5F2EB] font-medium">
                  {enquiryResult.emailNotificationStatus}
                </span>
                {enquiryResult.emailDeliveryError &&
                enquiryResult.emailNotificationStatus !== 'Sent'
                  ? ` (${enquiryResult.emailDeliveryError})`
                  : '.'}
              </p>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-6 py-2.5 bg-[#C9A24D] text-[#0A0A0C] text-xs font-semibold rounded-md"
            >
              Return to Holidays
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
