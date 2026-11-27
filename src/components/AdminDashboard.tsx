import React, { useEffect, useState } from 'react';
import {
  Check,
  Download,
  Edit3,
  Eye,
  FileText,
  Image as ImageIcon,
  Mail,
  MapPin,
  Plus,
  QrCode,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
  UploadCloud,
  Users,
  X,
} from 'lucide-react';
import { BRAND_IMAGES, SAMPLE_PACKAGES, formatInr } from '../data/catalog';
import {
  deleteDestinationAdmin,
  deletePackageAdmin,
  fetchAllAgentRatesAdmin,
  fetchAllBookingsAdmin,
  fetchAllCouponsAdmin,
  fetchAllDestinationsAdmin,
  fetchAllEmailLogsAdmin,
  fetchAllEnquiriesAdmin,
  fetchAllPackagesAdmin,
  fetchAllPaymentSubmissionsAdmin,
  fetchAllReviewsAdmin,
  fetchAllUsersAdmin,
  fetchAuthDiagnostics,
  saveAgentRateAdmin,
  saveCouponAdmin,
  saveDestinationAdmin,
  savePackageAdmin,
  seedDefaultDestinationsAdmin,
  updateAgentStatusAdmin,
  updateBookingAdmin,
  updateEnquiryAdmin,
  updateReviewStatusAdmin,
  uploadImageFile,
  verifyPaymentSubmissionAdmin,
} from '../services/travelService';
import {
  AgentPackageRate,
  AuthDiagnosticsInfo,
  BookingRecord,
  CouponRecord,
  EmailDeliveryStatus,
  EmailLogRecord,
  EnquiryRecord,
  ManagedDestination,
  PackageCategory,
  PackageScope,
  PaymentSubmission,
  ReviewRecord,
  TravelPackage,
  UpiVerificationStatus,
  UserProfile,
} from '../types/travel';
import { VoucherModal } from './VoucherModal';

interface AdminDashboardProps {
  onPackagesChanged: () => void;
  onDestinationsChanged?: () => void;
}

type AdminTab =
  | 'overview'
  | 'customers'
  | 'destinations'
  | 'packages'
  | 'upi'
  | 'bookings'
  | 'agents'
  | 'enquiries'
  | 'coupons'
  | 'reviews';

function csvCell(val: unknown): string {
  const raw = String(val ?? '');
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

function downloadCsv(filename: string, headers: string[], rows: unknown[][]): void {
  const lines = [
    headers.map(csvCell).join(','),
    ...rows.map((r) => r.map(csvCell).join(',')),
  ];
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function EmailStatusBadge({ status }: { status?: EmailDeliveryStatus }) {
  const s = status || 'Pending';
  const cls =
    s === 'Sent'
      ? 'bg-emerald-950/70 text-emerald-300 border-emerald-500/35'
      : s === 'Not Configured'
      ? 'bg-amber-950/70 text-amber-300 border-amber-500/35'
      : s === 'Failed'
      ? 'bg-red-950/70 text-red-300 border-red-500/35'
      : 'bg-white/10 text-[#D4CFC4] border-white/15';
  return (
    <span className={`inline-block px-2 py-0.5 rounded border text-[11px] font-medium ${cls}`}>
      {s}
    </span>
  );
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  onPackagesChanged,
  onDestinationsChanged,
}) => {
  const [tab, setTab] = useState<AdminTab>('overview');
  const [loading, setLoading] = useState(true);
  const [statusBanner, setStatusBanner] = useState('');

  const [destinations, setDestinations] = useState<ManagedDestination[]>([]);
  const [packages, setPackages] = useState<TravelPackage[]>([]);
  const [agentRates, setAgentRates] = useState<Record<string, AgentPackageRate>>({});
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [paymentSubmissions, setPaymentSubmissions] = useState<PaymentSubmission[]>([]);
  const [enquiries, setEnquiries] = useState<EnquiryRecord[]>([]);
  const [emailLogs, setEmailLogs] = useState<EmailLogRecord[]>([]);
  const [authDiagnostics, setAuthDiagnostics] = useState<AuthDiagnosticsInfo | null>(null);
  const [coupons, setCoupons] = useState<CouponRecord[]>([]);
  const [reviews, setReviews] = useState<ReviewRecord[]>([]);

  const [customerSearch, setCustomerSearch] = useState('');
  const [enquirySearch, setEnquirySearch] = useState('');
  const [enquiryNoteDrafts, setEnquiryNoteDrafts] = useState<Record<string, string>>({});
  const [bookingSearch, setBookingSearch] = useState('');
  const [destSearch, setDestSearch] = useState('');
  const [destScopeFilter, setDestScopeFilter] = useState<'all' | 'domestic' | 'international'>('all');
  const [upiFilter, setUpiFilter] = useState<'All' | UpiVerificationStatus>('All');
  const [voucherBooking, setVoucherBooking] = useState<BookingRecord | null>(null);
  const [screenshotModalUrl, setScreenshotModalUrl] = useState<string | null>(null);

  // Per-submission admin verification draft inputs
  const [verifyAmounts, setVerifyAmounts] = useState<Record<string, number>>({});
  const [verifyNotes, setVerifyNotes] = useState<Record<string, string>>({});

  // Destination Editor State
  const [editingDest, setEditingDest] = useState<ManagedDestination | null>(null);
  const [destHighlightsText, setDestHighlightsText] = useState('');
  const [uploadingDestImg, setUploadingDestImg] = useState(false);

  // Package Editor State
  const [editingPkg, setEditingPkg] = useState<TravelPackage | null>(null);
  const [editingB2BRate, setEditingB2BRate] = useState<number>(0);
  const [editingB2BNote, setEditingB2BNote] = useState('Net B2B Partner Rate');
  const [uploadingPkgImg, setUploadingPkgImg] = useState(false);

  // Coupon Form State
  const [newCouponCode, setNewCouponCode] = useState('');
  const [newCouponPercent, setNewCouponPercent] = useState(10);
  const [newCouponMax, setNewCouponMax] = useState(5000);
  const [newCouponDesc, setNewCouponDesc] = useState('Seasonal verified INR privilege');
  const [newCouponValid, setNewCouponValid] = useState('2026-12-31');

  const loadAllAdminData = async () => {
    setLoading(true);
    try {
      const [dests, pkgs, rates, usrs, bkgs, subs, enqs, cpns, revs, logs, diag] = await Promise.all([
        fetchAllDestinationsAdmin(),
        fetchAllPackagesAdmin(),
        fetchAllAgentRatesAdmin(),
        fetchAllUsersAdmin(),
        fetchAllBookingsAdmin(),
        fetchAllPaymentSubmissionsAdmin().catch(() => [] as PaymentSubmission[]),
        fetchAllEnquiriesAdmin(),
        fetchAllCouponsAdmin(),
        fetchAllReviewsAdmin(),
        fetchAllEmailLogsAdmin().catch(() => [] as EmailLogRecord[]),
        fetchAuthDiagnostics().catch(() => null),
      ]);
      setDestinations(dests);
      setPackages(pkgs);
      setAgentRates(rates);
      setUsers(usrs);
      setBookings(bkgs);
      setPaymentSubmissions(subs);
      setEnquiries(enqs);
      setCoupons(cpns);
      setReviews(revs);
      setEmailLogs(logs);
      setAuthDiagnostics(diag);

      const amountInit: Record<string, number> = {};
      subs.forEach((s) => {
        amountInit[s.id] = s.verifiedAmountInr > 0 ? s.verifiedAmountInr : s.claimedAmountInr;
      });
      setVerifyAmounts(amountInit);

      const noteInit: Record<string, string> = {};
      enqs.forEach((enq) => {
        if (enq.id) noteInit[enq.id] = enq.adminNotes || '';
      });
      setEnquiryNoteDrafts(noteInit);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAllAdminData();
  }, []);

  const notify = (msg: string) => {
    setStatusBanner(msg);
    setTimeout(() => setStatusBanner(''), 4500);
  };

  const handleSeedCatalogue = async () => {
    setLoading(true);
    try {
      for (const pkg of SAMPLE_PACKAGES) {
        await savePackageAdmin(pkg);
      }
      await loadAllAdminData();
      onPackagesChanged();
      notify('Sample package catalogue synchronized to Firestore.');
    } finally {
      setLoading(false);
    }
  };

  const handleSeedDestinations = async () => {
    setLoading(true);
    try {
      await seedDefaultDestinationsAdmin();
      await loadAllAdminData();
      onDestinationsChanged?.();
      notify('All 65 Domestic & International destinations synchronized to Firestore.');
    } finally {
      setLoading(false);
    }
  };

  // Destination Handlers
  const openNewDestinationModal = () => {
    const id = `dest-${Date.now()}`;
    setEditingDest({
      id,
      name: '',
      scope: 'domestic',
      region: 'Himachal Pradesh',
      highlights: ['Scenic Highlights', 'Luxury Stays', 'Private Transfers'],
      description: '',
      imageUrl: BRAND_IMAGES.kashmir,
      featured: false,
      active: true,
    });
    setDestHighlightsText('Scenic Highlights, Luxury Stays, Private Transfers');
  };

  const handleDestImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !editingDest) return;
    setUploadingDestImg(true);
    try {
      const url = await uploadImageFile(file, 'destinations');
      setEditingDest({ ...editingDest, imageUrl: url });
      notify('Destination image uploaded.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to upload image.');
    } finally {
      setUploadingDestImg(false);
    }
  };

  const handleSaveDestination = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDest || !editingDest.name.trim()) return;
    const cleanHighlights = destHighlightsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    await saveDestinationAdmin({
      ...editingDest,
      highlights: cleanHighlights.length > 0 ? cleanHighlights : ['Curated Experiences'],
    });
    setEditingDest(null);
    await loadAllAdminData();
    onDestinationsChanged?.();
    notify('Destination saved successfully.');
  };

  const handleDeleteDestination = async (dest: ManagedDestination) => {
    await deleteDestinationAdmin(dest);
    await loadAllAdminData();
    onDestinationsChanged?.();
    notify(`Destination "${dest.name}" removed.`);
  };

  // Package Handlers
  const openNewPackageModal = () => {
    const id = `custom-pkg-${Date.now()}`;
    setEditingPkg({
      id,
      slug: id,
      title: '',
      scope: 'domestic',
      region: 'Himachal Pradesh',
      destination: '',
      category: 'Luxury',
      durationNights: 4,
      durationDays: 5,
      durationLabel: '4N / 5D',
      startingPriceInr: 0,
      priceDisplayMode: 'fixed',
      hotelCategory: '4 Star',
      mealPlan: 'MAP',
      transport: 'Private',
      transfers: 'Included',
      availability: 'Available',
      published: true,
      featured: false,
      imageUrl: BRAND_IMAGES.kashmir,
      summary: '',
      sightseeing: ['Guided Local Highlights'],
      inclusions: ['Accommodation', 'Daily Breakfast'],
      exclusions: ['Airfare', 'Personal Expenses'],
      cancellationPolicy: 'Standard supplier cancellation schedule applies.',
      itinerary: [
        { day: 1, title: 'Arrival & Check-in', description: 'Private transfer to hotel and evening at leisure.' },
        { day: 2, title: 'Local Sightseeing', description: 'Curated guided tour of key landmarks.' },
      ],
    });
    setEditingB2BRate(0);
    setEditingB2BNote('Net B2B Partner Rate');
  };

  const handlePkgImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !editingPkg) return;
    setUploadingPkgImg(true);
    try {
      const url = await uploadImageFile(file, 'packages');
      setEditingPkg({ ...editingPkg, imageUrl: url });
      notify('Package image uploaded.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to upload package image.');
    } finally {
      setUploadingPkgImg(false);
    }
  };

  const handleSavePackage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPkg) return;
    await savePackageAdmin(editingPkg);
    if (editingB2BRate > 0) {
      await saveAgentRateAdmin({
        packageId: editingPkg.id,
        b2bRateInr: editingB2BRate,
        commissionNote: editingB2BNote,
        minPax: 2,
        validUntil: '2026-12-31',
      });
    }
    setEditingPkg(null);
    await loadAllAdminData();
    onPackagesChanged();
    notify('Package and pricing saved.');
  };

  const handleDeletePackage = async (id: string) => {
    await deletePackageAdmin(id);
    await loadAllAdminData();
    onPackagesChanged();
    notify('Package removed from Firestore.');
  };

  // UPI Verification Handler
  const handleVerifyUpiSubmission = async (
    sub: PaymentSubmission,
    nextStatus: UpiVerificationStatus
  ) => {
    const enteredAmount =
      verifyAmounts[sub.id] !== undefined ? verifyAmounts[sub.id] : sub.claimedAmountInr;
    const notes = verifyNotes[sub.id] ?? sub.adminNotes ?? '';
    const relatedBooking = bookings.find((b) => b.bookingId === sub.bookingId);

    await verifyPaymentSubmissionAdmin({
      submission: sub,
      booking: relatedBooking,
      verificationStatus: nextStatus,
      verifiedAmountInr: enteredAmount,
      adminNotes: notes,
    });
    await loadAllAdminData();
    notify(`UPI Payment for ${sub.bookingId} marked as ${nextStatus}.`);
  };

  const handleAgentDecision = async (
    uid: string,
    status: UserProfile['agentStatus'],
    creditLimit?: number
  ) => {
    await updateAgentStatusAdmin(uid, status, creditLimit);
    await loadAllAdminData();
    notify(`Agent status updated to ${status}.`);
  };

  const handleSaveCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCouponCode.trim()) return;
    await saveCouponAdmin({
      code: newCouponCode.trim().toUpperCase(),
      discountPercent: newCouponPercent,
      maxDiscountInr: newCouponMax,
      description: newCouponDesc,
      active: true,
      validUntil: newCouponValid,
    });
    setNewCouponCode('');
    await loadAllAdminData();
    notify('Coupon saved.');
  };

  const customers = users.filter((u) => u.role === 'customer');
  const agents = users.filter((u) => u.role === 'agent');
  const pendingAgents = agents.filter((a) => a.agentStatus === 'pending');
  const pendingEnquiries = enquiries.filter((e) => e.status === 'New');
  const pendingUpiCount = paymentSubmissions.filter((s) => s.verificationStatus === 'Pending').length;
  const collectedInr = bookings.reduce((acc, b) => acc + (b.amountPaidInr || 0), 0);

  const filteredCustomers = customers.filter((c) => {
    if (!customerSearch.trim()) return true;
    const q = customerSearch.toLowerCase();
    return (
      (c.customerId || '').toLowerCase().includes(q) ||
      c.fullName.toLowerCase().includes(q) ||
      c.email.toLowerCase().includes(q) ||
      c.mobile.toLowerCase().includes(q)
    );
  });

  const filteredEnquiries = enquiries.filter((e) => {
    if (!enquirySearch.trim()) return true;
    const q = enquirySearch.toLowerCase();
    return (
      (e.enquiryCode || '').toLowerCase().includes(q) ||
      e.name.toLowerCase().includes(q) ||
      e.email.toLowerCase().includes(q) ||
      e.destination.toLowerCase().includes(q) ||
      e.type.toLowerCase().includes(q)
    );
  });

  const filteredDestinations = destinations.filter((d) => {
    if (destScopeFilter !== 'all' && d.scope !== destScopeFilter) return false;
    if (!destSearch.trim()) return true;
    const q = destSearch.toLowerCase();
    return d.name.toLowerCase().includes(q) || d.region.toLowerCase().includes(q);
  });

  const filteredBookings = bookings.filter((b) => {
    if (!bookingSearch.trim()) return true;
    const q = bookingSearch.toLowerCase();
    return (
      b.bookingId.toLowerCase().includes(q) ||
      b.leadName.toLowerCase().includes(q) ||
      b.destination.toLowerCase().includes(q) ||
      (b.upiUtrNumber || '').toLowerCase().includes(q)
    );
  });

  const filteredSubmissions = paymentSubmissions.filter((s) => {
    if (upiFilter === 'All') return true;
    return s.verificationStatus === upiFilter;
  });

  return (
    <div className="max-w-7xl mx-auto px-6 py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/10 pb-6">
        <div>
          <p className="text-xs text-[#C9A24D] font-medium">
            Imperial Route · Travel Management System
          </p>
          <h1 className="font-display text-3xl md:text-4xl font-semibold text-[#F5F2EB]">
            Administrator Console
          </h1>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleSeedDestinations}
            className="inline-flex items-center gap-2 px-3.5 py-2 border border-white/15 hover:border-[#C9A24D] text-xs font-medium rounded-md transition-colors"
          >
            <MapPin className="w-4 h-4 text-[#C9A24D]" />
            <span>Sync 65 Destinations</span>
          </button>
          <button
            type="button"
            onClick={handleSeedCatalogue}
            className="inline-flex items-center gap-2 px-3.5 py-2 border border-white/15 hover:border-[#C9A24D] text-xs font-medium rounded-md transition-colors"
          >
            <UploadCloud className="w-4 h-4 text-[#C9A24D]" />
            <span>Sync Sample Catalogue</span>
          </button>
          <button
            type="button"
            onClick={openNewDestinationModal}
            className="inline-flex items-center gap-2 px-3.5 py-2 border border-[#C9A24D]/50 text-[#C9A24D] hover:bg-[#C9A24D]/10 text-xs font-semibold rounded-md transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Add Destination</span>
          </button>
          <button
            type="button"
            onClick={openNewPackageModal}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#C9A24D] hover:bg-[#D8B45E] text-[#0A0A0C] text-xs font-semibold rounded-md transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Add Package</span>
          </button>
        </div>
      </div>

      {statusBanner && (
        <div className="p-3.5 bg-[#C9A24D]/15 border border-[#C9A24D]/40 rounded-md text-xs text-[#F5F2EB] flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[#C9A24D]" />
          <span>{statusBanner}</span>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-1.5 bg-[#121216] p-1.5 rounded-lg border border-white/10">
        {(
          [
            { id: 'overview', label: 'Overview' },
            { id: 'customers', label: `Customers (${customers.length})` },
            { id: 'destinations', label: `Destinations (${destinations.length})` },
            { id: 'packages', label: `Packages & Rates (${packages.length})` },
            { id: 'upi', label: `UPI Payments (${pendingUpiCount} Pending)` },
            { id: 'bookings', label: `Bookings (${bookings.length})` },
            { id: 'enquiries', label: `Enquiries (${pendingEnquiries.length} New)` },
            { id: 'agents', label: `B2B Agents (${pendingAgents.length} Pending)` },
            { id: 'coupons', label: `Coupons (${coupons.length})` },
            { id: 'reviews', label: `Reviews (${reviews.length})` },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              tab === item.id
                ? 'bg-[#C9A24D] text-[#0A0A0C]'
                : 'text-[#B8B3A8] hover:text-[#F5F2EB]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="p-12 text-center text-sm text-[#9E9A90]">Loading live records...</div>
      ) : (
        <>
          {tab === 'overview' && (
            <div className="space-y-8">
              <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
                {[
                  { label: 'Registered Customers', value: String(customers.length) },
                  { label: 'Destinations Active', value: String(destinations.length) },
                  { label: 'Total Bookings', value: String(bookings.length) },
                  { label: 'Pending UPI Checks', value: String(pendingUpiCount) },
                  { label: 'New Enquiries', value: String(pendingEnquiries.length) },
                  { label: 'Verified Revenue', value: formatInr(collectedInr) },
                ].map((kpi) => (
                  <div
                    key={kpi.label}
                    className="bg-[#121216] border border-white/10 p-5 rounded-lg"
                  >
                    <p className="text-xs text-[#9E9A90]">{kpi.label}</p>
                    <p className="font-mono text-2xl font-semibold text-[#F5F2EB] mt-2 tabular-nums">
                      {kpi.value}
                    </p>
                  </div>
                ))}
              </div>

              {/* Auth & Email Diagnostics Card */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-5 bg-[#121216] border border-[#C9A24D]/30 rounded-lg p-6 space-y-3 text-xs">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-2xl font-semibold text-[#F5F2EB]">
                      Auth &amp; Email Health
                    </h2>
                    <span
                      className={`px-2.5 py-0.5 rounded font-semibold ${
                        authDiagnostics?.emailConfigured
                          ? 'bg-emerald-950/70 text-emerald-300 border border-emerald-500/35'
                          : 'bg-amber-950/70 text-amber-300 border border-amber-500/35'
                      }`}
                    >
                      {authDiagnostics?.emailConfigured ? 'Resend Connected' : 'RESEND_API_KEY Missing'}
                    </span>
                  </div>
                  {authDiagnostics ? (
                    <div className="space-y-2 text-[#B8B3A8] pt-1">
                      <p>
                        <span className="text-[#8E8A80]">Auth Provider:</span> {authDiagnostics.provider} ({authDiagnostics.projectId})
                      </p>
                      <p>
                        <span className="text-[#8E8A80]">Firebase Auth Domain:</span>{' '}
                        <span className="font-mono text-[#F5F2EB]">{authDiagnostics.authDomain}</span>
                      </p>
                      <p className="break-all">
                        <span className="text-[#8E8A80]">OAuth Callback URI:</span>{' '}
                        <span className="font-mono text-[#C9A24D]">{authDiagnostics.callbackUri}</span>
                      </p>
                      <p>
                        <span className="text-[#8E8A80]">Current Host:</span>{' '}
                        <span className="font-mono text-[#F5F2EB]">{authDiagnostics.currentHost}</span>
                      </p>
                      <p>
                        <span className="text-[#8E8A80]">Required Authorized Domains:</span>{' '}
                        <span className="font-mono text-[#F5F2EB]">
                          {authDiagnostics.requiredAuthorizedDomains.join(', ')}
                        </span>
                      </p>
                      {authDiagnostics.missingAuthorizedDomains &&
                        authDiagnostics.missingAuthorizedDomains.length > 0 && (
                          <p className="text-amber-300 bg-amber-950/40 border border-amber-500/30 rounded p-2 leading-relaxed">
                            Missing in Firebase Console Authorized Domains:{' '}
                            <span className="font-mono font-semibold">
                              {authDiagnostics.missingAuthorizedDomains.join(', ')}
                            </span>
                            . Also ensure <span className="font-semibold">Email/Password</span> &amp;{' '}
                            <span className="font-semibold">Google</span> are enabled under Authentication → Sign-in method.
                          </p>
                        )}
                      <p>
                        <span className="text-[#8E8A80]">Admin Notification Target:</span>{' '}
                        <span className="text-[#C9A24D]">{authDiagnostics.adminNotificationEmail}</span>
                      </p>
                      <p>
                        <span className="text-[#8E8A80]">Sender Domain:</span>{' '}
                        <span className="font-mono">{authDiagnostics.senderDomain}</span>
                      </p>
                    </div>
                  ) : (
                    <p className="text-[#9E9A90]">Diagnostics unavailable.</p>
                  )}
                </div>

                <div className="lg:col-span-7 bg-[#121216] border border-white/10 rounded-lg p-6 space-y-3 text-xs">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-2xl font-semibold text-[#F5F2EB] flex items-center gap-2">
                      <Mail className="w-5 h-5 text-[#C9A24D]" />
                      <span>Email Delivery Logs ({emailLogs.length})</span>
                    </h2>
                  </div>
                  {emailLogs.length === 0 ? (
                    <p className="text-[#9E9A90]">
                      No automated email dispatches logged yet. Registrations and website enquiries appear here with live Resend acceptance status.
                    </p>
                  ) : (
                    <div className="overflow-x-auto max-h-60 overflow-y-auto">
                      <table className="w-full text-xs">
                        <thead>
                          <tr className="border-b border-white/10 text-[#9E9A90] text-left">
                            <th className="py-2 pr-3">Event / Ref</th>
                            <th className="py-2 pr-3">Recipient</th>
                            <th className="py-2 pr-3">Status</th>
                            <th className="py-2">Time</th>
                          </tr>
                        </thead>
                        <tbody>
                          {emailLogs.slice(0, 12).map((log) => (
                            <tr key={log.id} className="border-b border-white/5">
                              <td className="py-2 pr-3">
                                <p className="font-medium text-[#F5F2EB]">{log.event}</p>
                                <p className="text-[11px] font-mono text-[#C9A24D]">
                                  {log.relatedId || log.providerMessageId || '-'}
                                </p>
                              </td>
                              <td className="py-2 pr-3 text-[#B8B3A8]">{log.recipientEmail}</td>
                              <td className="py-2 pr-3">
                                <EmailStatusBadge status={log.status} />
                                {log.errorMessage && log.status !== 'Sent' && (
                                  <p className="text-[10px] text-[#9E9A90] max-w-[200px] truncate mt-0.5" title={log.errorMessage}>
                                    {log.errorMessage}
                                  </p>
                                )}
                              </td>
                              <td className="py-2 text-[#8E8A80] tabular-nums">
                                {new Date(log.createdAtIso).toLocaleString('en-IN')}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>

              <div className="bg-[#121216] border border-white/10 rounded-lg p-6">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="font-display text-2xl font-semibold">
                    Recent Bookings &amp; Payment Status
                  </h2>
                  {pendingUpiCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setTab('upi')}
                      className="text-xs font-medium text-amber-300 hover:underline"
                    >
                      Verify {pendingUpiCount} Pending UPI Payment(s) →
                    </button>
                  )}
                </div>
                {bookings.length === 0 ? (
                  <p className="text-sm text-[#9E9A90]">
                    No live bookings recorded yet.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b border-white/10 text-[#9E9A90] text-left">
                          <th className="py-2.5 pr-4">Booking ID</th>
                          <th className="py-2.5 pr-4">Lead Traveller</th>
                          <th className="py-2.5 pr-4">Destination / Package</th>
                          <th className="py-2.5 pr-4">Method / UTR</th>
                          <th className="py-2.5 pr-4 text-right">Paid / Total</th>
                          <th className="py-2.5">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {bookings.slice(0, 8).map((b) => (
                          <tr key={b.bookingId} className="border-b border-white/5">
                            <td className="py-3 pr-4 font-mono text-[#C9A24D] tabular-nums">
                              {b.bookingId}
                            </td>
                            <td className="py-3 pr-4">{b.leadName}</td>
                            <td className="py-3 pr-4">
                              {b.destination} · {b.packageTitle}
                            </td>
                            <td className="py-3 pr-4 font-mono">
                              {b.upiUtrNumber || b.paymentMethod || '-'}
                            </td>
                            <td className="py-3 pr-4 text-right font-mono tabular-nums">
                              {formatInr(b.amountPaidInr)} / {formatInr(b.totalAmountInr)}
                            </td>
                            <td className="py-3">
                              {b.bookingStatus} · {b.paymentStatus}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* REGISTERED CUSTOMERS TAB */}
          {tab === 'customers' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="relative flex-1 max-w-md">
                  <Search className="w-4 h-4 text-[#8E8A80] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Search by Customer ID, Name, Email, Mobile..."
                    value={customerSearch}
                    onChange={(e) => setCustomerSearch(e.target.value)}
                    className="w-full pl-9 pr-4 py-2 bg-[#121216] border border-white/15 rounded-md text-xs text-[#F5F2EB]"
                  />
                </div>
                <button
                  type="button"
                  onClick={() =>
                    downloadCsv(
                      `imperial-route-customers-${new Date().toISOString().slice(0, 10)}.csv`,
                      [
                        'Customer ID',
                        'Full Name',
                        'Email',
                        'Mobile',
                        'Auth Provider',
                        'Email Verified',
                        'Registration Time',
                        'Admin Email Status',
                        'Welcome Email Status',
                      ],
                      filteredCustomers.map((c) => [
                        c.customerId || c.uid,
                        c.fullName,
                        c.email,
                        c.mobile,
                        c.authProvider || 'google',
                        c.emailVerified ? 'Verified' : 'Pending',
                        c.registeredAtIso || '',
                        c.registrationEmailStatus || '',
                        c.welcomeEmailStatus || '',
                      ])
                    )
                  }
                  className="inline-flex items-center gap-2 px-4 py-2 border border-[#C9A24D]/50 text-[#C9A24D] hover:bg-[#C9A24D]/10 text-xs font-semibold rounded-md w-fit"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export Customers CSV</span>
                </button>
              </div>

              {filteredCustomers.length === 0 ? (
                <div className="bg-[#121216] border border-white/10 p-8 rounded-lg text-center text-sm text-[#9E9A90] space-y-2">
                  <Users className="w-8 h-8 text-[#C9A24D] mx-auto opacity-80" />
                  <p>No registered customers match your search yet.</p>
                </div>
              ) : (
                <div className="bg-[#121216] border border-white/10 rounded-lg overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b border-white/10 text-[#9E9A90] text-left bg-[#0A0A0C]">
                          <th className="py-3 px-4">Customer ID</th>
                          <th className="py-3 px-4">Customer Name</th>
                          <th className="py-3 px-4">Email &amp; Mobile</th>
                          <th className="py-3 px-4">Verified</th>
                          <th className="py-3 px-4">Registered On</th>
                          <th className="py-3 px-4">Email Alerts</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredCustomers.map((c) => (
                          <tr key={c.uid} className="border-b border-white/5 hover:bg-white/[0.02]">
                            <td className="py-3 px-4 font-mono text-[#C9A24D] font-semibold">
                              {c.customerId || c.uid.slice(0, 12)}
                            </td>
                            <td className="py-3 px-4">
                              <p className="font-medium text-[#F5F2EB]">{c.fullName}</p>
                              <p className="text-[11px] text-[#8E8A80] capitalize">
                                {c.authProvider || 'google'} sign-up
                              </p>
                            </td>
                            <td className="py-3 px-4">
                              <p className="text-[#F5F2EB]">{c.email}</p>
                              <p className="text-[11px] text-[#9E9A90] tabular-nums">{c.mobile}</p>
                            </td>
                            <td className="py-3 px-4">
                              <span
                                className={`px-2 py-0.5 rounded text-[11px] font-medium ${
                                  c.emailVerified
                                    ? 'bg-emerald-950/70 text-emerald-300'
                                    : 'bg-amber-950/70 text-amber-300'
                                }`}
                              >
                                {c.emailVerified ? 'Verified' : 'Pending'}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-[#B8B3A8] tabular-nums">
                              {c.registeredAtIso
                                ? new Date(c.registeredAtIso).toLocaleString('en-IN')
                                : 'Recorded'}
                            </td>
                            <td className="py-3 px-4 space-y-1">
                              <div className="flex items-center gap-1.5">
                                <span className="text-[11px] text-[#8E8A80]">Admin:</span>
                                <EmailStatusBadge status={c.registrationEmailStatus} />
                              </div>
                              <div className="flex items-center gap-1.5">
                                <span className="text-[11px] text-[#8E8A80]">Welcome:</span>
                                <EmailStatusBadge status={c.welcomeEmailStatus} />
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* DESTINATIONS TAB */}
          {tab === 'destinations' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="relative flex-1 max-w-sm">
                  <Search className="w-4 h-4 text-[#8E8A80] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Search destinations..."
                    value={destSearch}
                    onChange={(e) => setDestSearch(e.target.value)}
                    className="w-full pl-9 pr-4 py-2 bg-[#121216] border border-white/15 rounded-md text-xs text-[#F5F2EB]"
                  />
                </div>
                <div className="flex items-center gap-1.5 bg-[#121216] p-1 rounded-lg border border-white/10 w-fit">
                  {(['all', 'domestic', 'international'] as const).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setDestScopeFilter(s)}
                      className={`px-3 py-1.5 text-xs font-medium rounded capitalize ${
                        destScopeFilter === s
                          ? 'bg-[#C9A24D] text-[#0A0A0C]'
                          : 'text-[#B8B3A8]'
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>

              <div className="bg-[#121216] border border-white/10 rounded-lg overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-white/10 text-[#9E9A90] text-left bg-[#0A0A0C]">
                        <th className="py-3 px-4">Destination</th>
                        <th className="py-3 px-4">Scope / Region</th>
                        <th className="py-3 px-4">Highlights</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredDestinations.map((dest) => (
                        <tr key={dest.id} className="border-b border-white/5 hover:bg-white/[0.02]">
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-3">
                              <img
                                src={dest.imageUrl}
                                alt={dest.name}
                                className="w-10 h-10 object-cover rounded border border-white/10 shrink-0"
                              />
                              <span className="font-medium text-[#F5F2EB]">{dest.name}</span>
                            </div>
                          </td>
                          <td className="py-3 px-4 text-[#B8B3A8] capitalize">
                            {dest.scope} · {dest.region}
                          </td>
                          <td className="py-3 px-4 text-[#9E9A90] max-w-xs truncate">
                            {dest.highlights.join(', ')}
                          </td>
                          <td className="py-3 px-4">
                            {dest.active ? 'Active' : 'Hidden'}
                            {dest.featured ? ' · Featured' : ''}
                          </td>
                          <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingDest({ ...dest });
                                setDestHighlightsText(dest.highlights.join(', '));
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 border border-white/15 hover:border-[#C9A24D] rounded text-xs"
                            >
                              <Edit3 className="w-3 h-3" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteDestination(dest)}
                              className="inline-flex items-center gap-1 px-2 py-1 border border-red-500/30 text-red-300 hover:bg-red-500/10 rounded text-xs"
                              aria-label={`Delete ${dest.name}`}
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* UPI PAYMENTS VERIFICATION TAB */}
          {tab === 'upi' && (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-2xl font-semibold text-[#F5F2EB]">
                    UPI &amp; Scan-to-Pay Verification Desk
                  </h2>
                  <p className="text-xs text-[#9E9A90]">
                    Verify customer UTR numbers &amp; screenshots before marking manual QR payments as Paid or Partially Paid.
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5 bg-[#121216] p-1 rounded-lg border border-white/10 w-fit">
                  {(['All', 'Pending', 'Paid', 'Partially Paid', 'Failed'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setUpiFilter(st)}
                      className={`px-3 py-1.5 text-xs font-medium rounded ${
                        upiFilter === st ? 'bg-[#C9A24D] text-[#0A0A0C]' : 'text-[#B8B3A8]'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>

              {filteredSubmissions.length === 0 ? (
                <div className="bg-[#121216] border border-white/10 p-10 rounded-lg text-center text-sm text-[#9E9A90]">
                  No UPI / QR payment submissions match the selected filter.
                </div>
              ) : (
                <div className="space-y-4">
                  {filteredSubmissions.map((sub) => (
                    <div
                      key={sub.id}
                      className="bg-[#121216] border border-[#C9A24D]/30 p-5 rounded-lg space-y-4 text-xs"
                    >
                      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-white/10 pb-4">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <QrCode className="w-4 h-4 text-[#C9A24D]" />
                            <span className="font-mono text-sm font-semibold text-[#C9A24D]">
                              {sub.bookingId}
                            </span>
                            <span className="text-[#9E9A90]">· {sub.paymentMethod}</span>
                            <span
                              className={`px-2 py-0.5 rounded font-semibold ${
                                sub.verificationStatus === 'Paid'
                                  ? 'bg-emerald-950 text-emerald-300'
                                  : sub.verificationStatus === 'Partially Paid'
                                  ? 'bg-blue-950 text-blue-300'
                                  : sub.verificationStatus === 'Failed'
                                  ? 'bg-red-950 text-red-300'
                                  : 'bg-amber-950 text-amber-300'
                              }`}
                            >
                              {sub.verificationStatus}
                            </span>
                          </div>
                          <p className="text-sm font-medium text-[#F5F2EB]">
                            {sub.customerName} ({sub.customerEmail}) — {sub.destination}
                          </p>
                          <p className="text-[#B8B3A8]">
                            Package: {sub.packageTitle} · UPI ID: {sub.upiId} · UTR:{' '}
                            <span className="font-mono text-[#F5F2EB] font-semibold">
                              {sub.utrNumber}
                            </span>
                          </p>
                          <p className="font-mono text-[#D4CFC4] tabular-nums">
                            Total Booking: {formatInr(sub.totalAmountInr)} · Claimed by Customer:{' '}
                            <span className="text-[#C9A24D] font-semibold">
                              {formatInr(sub.claimedAmountInr)}
                            </span>{' '}
                            · Verified Paid: {formatInr(sub.verifiedAmountInr)}
                          </p>
                        </div>

                        {sub.screenshotUrl && (
                          <button
                            type="button"
                            onClick={() => setScreenshotModalUrl(sub.screenshotUrl)}
                            className="inline-flex items-center gap-2 px-3.5 py-2 border border-[#C9A24D]/50 text-[#C9A24D] hover:bg-[#C9A24D]/10 rounded-md w-fit shrink-0"
                          >
                            <Eye className="w-4 h-4" />
                            <span>View Payment Screenshot</span>
                          </button>
                        )}
                      </div>

                      {/* Admin Verification Action Row */}
                      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-end">
                        <div className="lg:col-span-3">
                          <label className="block text-[11px] text-[#9E9A90] mb-1">
                            Verified Amount Received (INR)
                          </label>
                          <input
                            type="number"
                            min={0}
                            value={verifyAmounts[sub.id] ?? sub.claimedAmountInr}
                            onChange={(e) =>
                              setVerifyAmounts({
                                ...verifyAmounts,
                                [sub.id]: Number(e.target.value),
                              })
                            }
                            className="w-full px-3 py-2 bg-[#0A0A0C] border border-white/15 rounded font-mono text-xs text-[#F5F2EB]"
                          />
                        </div>

                        <div className="lg:col-span-4">
                          <label className="block text-[11px] text-[#9E9A90] mb-1">
                            Admin Verification Note
                          </label>
                          <input
                            type="text"
                            placeholder="Bank statement / UTR check remark..."
                            value={verifyNotes[sub.id] ?? sub.adminNotes ?? ''}
                            onChange={(e) =>
                              setVerifyNotes({
                                ...verifyNotes,
                                [sub.id]: e.target.value,
                              })
                            }
                            className="w-full px-3 py-2 bg-[#0A0A0C] border border-white/15 rounded text-xs text-[#F5F2EB]"
                          />
                        </div>

                        <div className="lg:col-span-5 flex flex-wrap gap-2 lg:justify-end">
                          <button
                            type="button"
                            onClick={() => handleVerifyUpiSubmission(sub, 'Paid')}
                            className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded"
                          >
                            Mark Paid
                          </button>
                          <button
                            type="button"
                            onClick={() => handleVerifyUpiSubmission(sub, 'Partially Paid')}
                            className="px-3.5 py-2 bg-[#C9A24D] hover:bg-[#D8B45E] text-[#0A0A0C] font-semibold rounded"
                          >
                            Partially Paid
                          </button>
                          <button
                            type="button"
                            onClick={() => handleVerifyUpiSubmission(sub, 'Pending')}
                            className="px-3 py-2 border border-white/15 hover:border-amber-400 text-amber-200 rounded"
                          >
                            Pending
                          </button>
                          <button
                            type="button"
                            onClick={() => handleVerifyUpiSubmission(sub, 'Failed')}
                            className="px-3 py-2 border border-red-500/40 text-red-300 hover:bg-red-500/10 rounded"
                          >
                            Failed
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'packages' && (
            <div className="bg-[#121216] border border-white/10 rounded-lg overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-white/10 text-[#9E9A90] text-left bg-[#0A0A0C]">
                      <th className="py-3 px-4">Package</th>
                      <th className="py-3 px-4">Scope / Region</th>
                      <th className="py-3 px-4">Duration</th>
                      <th className="py-3 px-4 text-right">B2C Rate (INR)</th>
                      <th className="py-3 px-4 text-right">B2B Net Rate</th>
                      <th className="py-3 px-4">Availability</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {packages.map((pkg) => {
                      const b2b = agentRates[pkg.id];
                      return (
                        <tr key={pkg.id} className="border-b border-white/5 hover:bg-white/[0.02]">
                          <td className="py-3 px-4 font-medium text-[#F5F2EB]">
                            {pkg.title}
                            {!pkg.published && (
                              <span className="ml-2 text-[#9E9A90]">(Draft)</span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-[#B8B3A8]">
                            {pkg.scope} · {pkg.region}
                          </td>
                          <td className="py-3 px-4 tabular-nums">{pkg.durationLabel}</td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums">
                            {pkg.priceDisplayMode === 'fixed' && pkg.startingPriceInr > 0
                              ? formatInr(pkg.startingPriceInr)
                              : 'Enquire Now'}
                          </td>
                          <td className="py-3 px-4 text-right font-mono text-[#C9A24D] tabular-nums">
                            {b2b ? formatInr(b2b.b2bRateInr) : 'Not Set'}
                          </td>
                          <td className="py-3 px-4">{pkg.availability}</td>
                          <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingPkg({ ...pkg });
                                setEditingB2BRate(b2b?.b2bRateInr || 0);
                                setEditingB2BNote(b2b?.commissionNote || 'Net B2B Partner Rate');
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 border border-white/15 hover:border-[#C9A24D] rounded text-xs"
                            >
                              <Edit3 className="w-3 h-3" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeletePackage(pkg.id)}
                              className="inline-flex items-center gap-1 px-2 py-1 border border-red-500/30 text-red-300 hover:bg-red-500/10 rounded text-xs"
                              aria-label={`Delete ${pkg.title}`}
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'agents' && (
            <div className="space-y-4">
              {agents.length === 0 ? (
                <div className="bg-[#121216] border border-white/10 p-8 rounded-lg text-center text-sm text-[#9E9A90]">
                  No B2B travel agent registrations found yet.
                </div>
              ) : (
                agents.map((ag) => (
                  <div
                    key={ag.uid}
                    className="bg-[#121216] border border-white/10 p-5 rounded-lg flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="space-y-1 text-xs">
                      <div className="flex items-center gap-2">
                        <h3 className="text-base font-semibold text-[#F5F2EB]">
                          {ag.agencyName || ag.fullName}
                        </h3>
                        <span className="text-[#C9A24D] font-medium">
                          · Status: {ag.agentStatus.toUpperCase()}
                        </span>
                      </div>
                      <p className="text-[#B8B3A8]">
                        Contact: {ag.ownerName || ag.fullName} · {ag.mobile} · {ag.email}
                      </p>
                      <p className="text-[#9E9A90]">
                        Location: {ag.city || '-'}, {ag.state || '-'} · GSTIN: {ag.gstin || 'N/A'} · PAN: {ag.pan || 'N/A'}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleAgentDecision(ag.uid, 'approved', ag.creditLimit || 200000)}
                        className="px-3.5 py-2 bg-[#C9A24D] text-[#0A0A0C] text-xs font-semibold rounded-md"
                      >
                        Approve Agent
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAgentDecision(ag.uid, 'rejected')}
                        className="px-3.5 py-2 border border-white/15 text-xs rounded-md hover:border-red-400"
                      >
                        Reject
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAgentDecision(ag.uid, 'suspended')}
                        className="px-3.5 py-2 border border-red-500/30 text-red-300 text-xs rounded-md"
                      >
                        Suspend
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'bookings' && (
            <div className="space-y-4">
              <div className="relative max-w-sm">
                <Search className="w-4 h-4 text-[#8E8A80] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search by IR-YYYY-000001, traveller, UTR..."
                  value={bookingSearch}
                  onChange={(e) => setBookingSearch(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 bg-[#121216] border border-white/15 rounded-md text-xs text-[#F5F2EB]"
                />
              </div>

              <div className="space-y-3">
                {filteredBookings.map((b) => (
                  <div
                    key={b.bookingId}
                    className="bg-[#121216] border border-white/10 p-5 rounded-lg flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-xs"
                  >
                    <div className="space-y-1">
                      <p className="font-mono text-sm font-semibold text-[#C9A24D] tabular-nums">
                        {b.bookingId} · {b.channel}
                        {b.tripType ? ` · ${b.tripType}` : ''}
                      </p>
                      <p className="text-sm font-medium text-[#F5F2EB]">
                        {b.packageTitle} ({b.destination})
                      </p>
                      <p className="text-[#9E9A90]">
                        {b.leadName} · {b.mobile} · {b.email} · {b.travelDate} to {b.returnDate}
                      </p>
                      <p className="font-mono tabular-nums text-[#D4CFC4]">
                        Total: {formatInr(b.totalAmountInr)} · Paid: {formatInr(b.amountPaidInr)} · Balance: {formatInr(b.balanceAmountInr)}
                      </p>
                      {(b.paymentMethod || b.upiUtrNumber) && (
                        <p className="text-[#C9A24D]">
                          Method: {b.paymentMethod || 'N/A'}
                          {b.upiUtrNumber ? ` · UTR: ${b.upiUtrNumber}` : ''}
                          {b.claimedAmountInr ? ` · Claimed: ${formatInr(b.claimedAmountInr)}` : ''}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {b.paymentScreenshotUrl && (
                        <button
                          type="button"
                          onClick={() => setScreenshotModalUrl(b.paymentScreenshotUrl!)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-white/20 hover:border-[#C9A24D] text-[#E5E0D5] rounded"
                        >
                          <ImageIcon className="w-3.5 h-3.5 text-[#C9A24D]" />
                          <span>Screenshot</span>
                        </button>
                      )}

                      <select
                        value={b.bookingStatus}
                        onChange={(e) =>
                          updateBookingAdmin(b.bookingId, {
                            bookingStatus: e.target.value as BookingRecord['bookingStatus'],
                          }).then(loadAllAdminData)
                        }
                        className="px-2.5 py-1.5 bg-[#0A0A0C] border border-white/15 rounded text-xs"
                      >
                        <option value="Pending">Pending</option>
                        <option value="Confirmed">Confirmed</option>
                        <option value="Cancellation Requested">Cancellation Requested</option>
                        <option value="Cancelled">Cancelled</option>
                      </select>

                      <select
                        value={b.paymentStatus}
                        onChange={(e) =>
                          updateBookingAdmin(b.bookingId, {
                            paymentStatus: e.target.value as BookingRecord['paymentStatus'],
                          }).then(loadAllAdminData)
                        }
                        className="px-2.5 py-1.5 bg-[#0A0A0C] border border-white/15 rounded text-xs"
                      >
                        <option value="Pending">Pending</option>
                        <option value="Verification Pending">Verification Pending</option>
                        <option value="Advance Paid">Advance Paid</option>
                        <option value="Partially Paid">Partially Paid</option>
                        <option value="Fully Paid">Fully Paid</option>
                        <option value="Failed">Failed</option>
                        <option value="Refunded">Refunded</option>
                      </select>

                      <button
                        type="button"
                        onClick={() => setVoucherBooking(b)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 border border-[#C9A24D]/40 text-[#C9A24D] rounded"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        <span>Invoice</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'enquiries' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="relative flex-1 max-w-md">
                  <Search className="w-4 h-4 text-[#8E8A80] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Search by Enquiry ID, Customer, Destination, Type..."
                    value={enquirySearch}
                    onChange={(e) => setEnquirySearch(e.target.value)}
                    className="w-full pl-9 pr-4 py-2 bg-[#121216] border border-white/15 rounded-md text-xs text-[#F5F2EB]"
                  />
                </div>
                <button
                  type="button"
                  onClick={() =>
                    downloadCsv(
                      `imperial-route-enquiries-${new Date().toISOString().slice(0, 10)}.csv`,
                      [
                        'Enquiry ID',
                        'Type',
                        'Source',
                        'Name',
                        'Email',
                        'Mobile',
                        'Destination',
                        'Package',
                        'Travel Dates',
                        'Travellers',
                        'Budget',
                        'Message',
                        'Status',
                        'Email Status',
                        'Submitted Time',
                      ],
                      filteredEnquiries.map((enq) => [
                        enq.enquiryCode || enq.id || '',
                        enq.type,
                        enq.source || '',
                        enq.name,
                        enq.email,
                        enq.mobile,
                        enq.destination,
                        enq.packageTitle || '',
                        enq.travelDate || '',
                        enq.travellers || '',
                        enq.budget || '',
                        enq.message,
                        enq.status,
                        enq.emailNotificationStatus || '',
                        enq.submittedAtIso || '',
                      ])
                    )
                  }
                  className="inline-flex items-center gap-2 px-4 py-2 border border-[#C9A24D]/50 text-[#C9A24D] hover:bg-[#C9A24D]/10 text-xs font-semibold rounded-md w-fit"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export Enquiries CSV</span>
                </button>
              </div>

              {filteredEnquiries.length === 0 ? (
                <div className="bg-[#121216] border border-white/10 p-8 rounded-lg text-center text-sm text-[#9E9A90]">
                  No enquiries match your filter yet.
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredEnquiries.map((enq) => (
                    <div
                      key={enq.id}
                      className="bg-[#121216] border border-white/10 p-5 rounded-lg flex flex-col lg:flex-row lg:items-start justify-between gap-4 text-xs"
                    >
                      <div className="space-y-1.5 max-w-2xl">
                        <div className="flex flex-wrap items-center gap-2">
                          {enq.enquiryCode && (
                            <span className="font-mono font-semibold text-[#C9A24D] bg-[#C9A24D]/10 px-2 py-0.5 rounded">
                              {enq.enquiryCode}
                            </span>
                          )}
                          <span className="text-[#C9A24D] font-medium uppercase">
                            {enq.type} · {enq.destination}
                          </span>
                          {enq.source && (
                            <span className="text-[#8E8A80]">({enq.source})</span>
                          )}
                          <EmailStatusBadge status={enq.emailNotificationStatus} />
                        </div>
                        <p className="text-sm font-semibold text-[#F5F2EB]">
                          {enq.name} ({enq.email} · {enq.mobile})
                        </p>
                        {(enq.packageTitle || enq.travelDate || enq.travellers || enq.budget) && (
                          <p className="text-[#9E9A90]">
                            {enq.packageTitle ? `Package: ${enq.packageTitle} · ` : ''}
                            {enq.travelDate ? `Dates: ${enq.travelDate}` : ''}
                            {enq.travellers ? ` · ${enq.travellers}` : ''}
                            {enq.budget ? ` · Budget: ${enq.budget}` : ''}
                          </p>
                        )}
                        <p className="text-[#B8B3A8] leading-relaxed">{enq.message}</p>
                        {enq.submittedAtIso && (
                          <p className="text-[11px] text-[#8E8A80] tabular-nums">
                            Submitted: {new Date(enq.submittedAtIso).toLocaleString('en-IN')}
                          </p>
                        )}
                        {enq.emailDeliveryError && enq.emailNotificationStatus !== 'Sent' && (
                          <p className="text-[11px] text-amber-300/90">
                            Email Notice: {enq.emailDeliveryError}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-col sm:flex-row lg:flex-col gap-2 min-w-[220px]">
                        <select
                          value={enq.status}
                          onChange={(e) =>
                            enq.id &&
                            updateEnquiryAdmin(
                              enq.id,
                              e.target.value as EnquiryRecord['status'],
                              enquiryNoteDrafts[enq.id] ?? enq.adminNotes ?? ''
                            ).then(loadAllAdminData)
                          }
                          className="px-3 py-2 bg-[#0A0A0C] border border-white/15 rounded text-xs"
                        >
                          <option value="New">New</option>
                          <option value="In Progress">In Progress</option>
                          <option value="Quoted">Quoted</option>
                          <option value="Closed">Closed</option>
                        </select>
                        <div className="flex gap-1.5">
                          <input
                            type="text"
                            placeholder="Admin follow-up note..."
                            value={enq.id ? enquiryNoteDrafts[enq.id] ?? enq.adminNotes ?? '' : ''}
                            onChange={(e) =>
                              enq.id &&
                              setEnquiryNoteDrafts({
                                ...enquiryNoteDrafts,
                                [enq.id]: e.target.value,
                              })
                            }
                            className="flex-1 px-2.5 py-1.5 bg-[#0A0A0C] border border-white/15 rounded text-xs"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              enq.id &&
                              updateEnquiryAdmin(
                                enq.id,
                                enq.status,
                                enquiryNoteDrafts[enq.id] ?? ''
                              ).then(() => notify('Enquiry note saved.'))
                            }
                            className="px-2.5 py-1.5 bg-[#C9A24D] text-[#0A0A0C] font-semibold rounded text-xs"
                          >
                            Save
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'coupons' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <form
                onSubmit={handleSaveCoupon}
                className="lg:col-span-5 bg-[#121216] border border-white/10 p-6 rounded-lg space-y-3"
              >
                <h3 className="font-display text-2xl font-semibold">Create Coupon</h3>
                <input
                  type="text"
                  required
                  placeholder="Code (e.g. IMPERIAL10)"
                  value={newCouponCode}
                  onChange={(e) => setNewCouponCode(e.target.value)}
                  className="w-full px-3 py-2 bg-[#0A0A0C] border border-white/15 rounded text-xs uppercase"
                />
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="number"
                    min={1}
                    max={80}
                    value={newCouponPercent}
                    onChange={(e) => setNewCouponPercent(Number(e.target.value))}
                    placeholder="Discount %"
                    className="w-full px-3 py-2 bg-[#0A0A0C] border border-white/15 rounded text-xs"
                  />
                  <input
                    type="number"
                    min={0}
                    value={newCouponMax}
                    onChange={(e) => setNewCouponMax(Number(e.target.value))}
                    placeholder="Max INR"
                    className="w-full px-3 py-2 bg-[#0A0A0C] border border-white/15 rounded text-xs"
                  />
                </div>
                <input
                  type="text"
                  value={newCouponDesc}
                  onChange={(e) => setNewCouponDesc(e.target.value)}
                  className="w-full px-3 py-2 bg-[#0A0A0C] border border-white/15 rounded text-xs"
                />
                <input
                  type="date"
                  value={newCouponValid}
                  onChange={(e) => setNewCouponValid(e.target.value)}
                  className="w-full px-3 py-2 bg-[#0A0A0C] border border-white/15 rounded text-xs"
                />
                <button
                  type="submit"
                  className="w-full py-2.5 bg-[#C9A24D] text-[#0A0A0C] text-xs font-semibold rounded-md"
                >
                  Save Coupon
                </button>
              </form>

              <div className="lg:col-span-7 space-y-3">
                {coupons.map((c) => (
                  <div
                    key={c.code}
                    className="bg-[#121216] border border-white/10 p-4 rounded-lg flex items-center justify-between text-xs"
                  >
                    <div>
                      <p className="font-mono text-sm font-semibold text-[#C9A24D]">{c.code}</p>
                      <p className="text-[#B8B3A8]">
                        {c.discountPercent}% off up to {formatInr(c.maxDiscountInr)} · Valid until {c.validUntil}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        saveCouponAdmin({ ...c, active: !c.active }).then(loadAllAdminData)
                      }
                      className="px-3 py-1.5 border border-white/15 rounded"
                    >
                      {c.active ? 'Disable' : 'Enable'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'reviews' && (
            <div className="space-y-3">
              {reviews.length === 0 ? (
                <div className="bg-[#121216] border border-white/10 p-8 rounded-lg text-center text-sm text-[#9E9A90]">
                  No customer reviews submitted yet.
                </div>
              ) : (
                reviews.map((r) => (
                  <div
                    key={r.id}
                    className="bg-[#121216] border border-white/10 p-5 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-[#F5F2EB]">
                        {r.authorName} · {r.destination} · {r.rating}/5
                      </p>
                      <p className="text-[#B8B3A8] mt-1">{r.comment}</p>
                      <p className="text-[#C9A24D] mt-1">Status: {r.status}</p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => r.id && updateReviewStatusAdmin(r.id, 'Published').then(loadAllAdminData)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#C9A24D] text-[#0A0A0C] font-semibold rounded"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Publish</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => r.id && updateReviewStatusAdmin(r.id, 'Rejected').then(loadAllAdminData)}
                        className="px-3 py-1.5 border border-white/15 rounded"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </>
      )}

      {/* Destination Editor Modal */}
      {editingDest && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleSaveDestination}
            className="bg-[#121216] border border-[#C9A24D]/40 rounded-lg max-w-xl w-full p-6 space-y-4 my-8"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h2 className="font-display text-2xl font-semibold">
                {editingDest.name ? `Edit Destination: ${editingDest.name}` : 'Add Destination'}
              </h2>
              <button type="button" onClick={() => setEditingDest(null)}>
                <X className="w-5 h-5 text-[#9E9A90]" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-[#9E9A90] mb-1">Destination Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Manali, Baku, Coorg..."
                  value={editingDest.name}
                  onChange={(e) => setEditingDest({ ...editingDest, name: e.target.value })}
                  className="w-full px-3 py-2 bg-[#0A0A0C] border border-white/15 rounded"
                />
              </div>
              <div>
                <label className="block text-[#9E9A90] mb-1">Scope</label>
                <select
                  value={editingDest.scope}
                  onChange={(e) =>
                    setEditingDest({ ...editingDest, scope: e.target.value as PackageScope })
                  }
                  className="w-full px-3 py-2 bg-[#0A0A0C] border border-white/15 rounded"
                >
                  <option value="domestic">Domestic (India)</option>
                  <option value="international">International</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[#9E9A90] mb-1">State / Region / Country</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Himachal Pradesh, Azerbaijan, UAE..."
                  value={editingDest.region}
                  onChange={(e) => setEditingDest({ ...editingDest, region: e.target.value })}
                  className="w-full px-3 py-2 bg-[#0A0A0C] border border-white/15 rounded"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[#9E9A90] mb-1">Highlights (comma-separated)</label>
                <input
                  type="text"
                  value={destHighlightsText}
                  onChange={(e) => setDestHighlightsText(e.target.value)}
                  className="w-full px-3 py-2 bg-[#0A0A0C] border border-white/15 rounded"
                />
              </div>
            </div>

            <div className="text-xs space-y-2">
              <label className="block text-[#9E9A90]">Destination Image</label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  required
                  value={editingDest.imageUrl}
                  onChange={(e) => setEditingDest({ ...editingDest, imageUrl: e.target.value })}
                  className="flex-1 px-3 py-2 bg-[#0A0A0C] border border-white/15 rounded"
                />
                <label className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 border border-[#C9A24D]/50 text-[#C9A24D] rounded cursor-pointer hover:bg-[#C9A24D]/10 whitespace-nowrap">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{uploadingDestImg ? 'Uploading...' : 'Upload Image'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleDestImageUpload}
                    className="hidden"
                  />
                </label>
              </div>
              {editingDest.imageUrl && (
                <img
                  src={editingDest.imageUrl}
                  alt="Destination Preview"
                  className="w-full h-32 object-cover rounded border border-white/10"
                />
              )}
            </div>

            <div className="text-xs">
              <label className="block text-[#9E9A90] mb-1">Description</label>
              <textarea
                rows={2}
                required
                value={editingDest.description}
                onChange={(e) => setEditingDest({ ...editingDest, description: e.target.value })}
                className="w-full px-3 py-2 bg-[#0A0A0C] border border-white/15 rounded"
              />
            </div>

            <div className="flex items-center gap-6 text-xs">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={editingDest.active}
                  onChange={(e) => setEditingDest({ ...editingDest, active: e.target.checked })}
                  className="accent-[#C9A24D]"
                />
                <span>Active on Book Holidays</span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={editingDest.featured}
                  onChange={(e) => setEditingDest({ ...editingDest, featured: e.target.checked })}
                  className="accent-[#C9A24D]"
                />
                <span>Featured Destination</span>
              </label>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setEditingDest(null)}
                className="px-4 py-2 border border-white/15 text-xs rounded-md"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={uploadingDestImg}
                className="px-5 py-2 bg-[#C9A24D] text-[#0A0A0C] text-xs font-semibold rounded-md disabled:opacity-50"
              >
                Save Destination
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Package Editor Modal */}
      {editingPkg && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleSavePackage}
            className="bg-[#121216] border border-[#C9A24D]/40 rounded-lg max-w-2xl w-full p-6 space-y-4 my-8"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h2 className="font-display text-2xl font-semibold">
                Edit Package &amp; Pricing
              </h2>
              <button type="button" onClick={() => setEditingPkg(null)}>
                <X className="w-5 h-5 text-[#9E9A90]" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-[#9E9A90] mb-1">Package Title</label>
                <input
                  type="text"
                  required
                  value={editingPkg.title}
                  onChange={(e) => setEditingPkg({ ...editingPkg, title: e.target.value })}
                  className="w-full px-3 py-2 bg-[#0A0A0C] border border-white/15 rounded"
                />
              </div>
              <div>
                <label className="block text-[#9E9A90] mb-1">Destination</label>
                <input
                  type="text"
                  required
                  list="admin-dest-options"
                  value={editingPkg.destination}
                  onChange={(e) => setEditingPkg({ ...editingPkg, destination: e.target.value })}
                  className="w-full px-3 py-2 bg-[#0A0A0C] border border-white/15 rounded"
                />
                <datalist id="admin-dest-options">
                  {destinations.map((d) => (
                    <option key={d.id} value={d.name} />
                  ))}
                </datalist>
              </div>
              <div>
                <label className="block text-[#9E9A90] mb-1">Scope</label>
                <select
                  value={editingPkg.scope}
                  onChange={(e) =>
                    setEditingPkg({ ...editingPkg, scope: e.target.value as PackageScope })
                  }
                  className="w-full px-3 py-2 bg-[#0A0A0C] border border-white/15 rounded"
                >
                  <option value="domestic">Domestic (India)</option>
                  <option value="international">International</option>
                </select>
              </div>
              <div>
                <label className="block text-[#9E9A90] mb-1">Region / Country</label>
                <input
                  type="text"
                  required
                  value={editingPkg.region}
                  onChange={(e) => setEditingPkg({ ...editingPkg, region: e.target.value })}
                  className="w-full px-3 py-2 bg-[#0A0A0C] border border-white/15 rounded"
                />
              </div>
              <div>
                <label className="block text-[#9E9A90] mb-1">Category</label>
                <select
                  value={editingPkg.category}
                  onChange={(e) =>
                    setEditingPkg({
                      ...editingPkg,
                      category: e.target.value as PackageCategory,
                    })
                  }
                  className="w-full px-3 py-2 bg-[#0A0A0C] border border-white/15 rounded"
                >
                  <option value="Honeymoon">Honeymoon</option>
                  <option value="Family">Family</option>
                  <option value="Group Tours">Group Tours</option>
                  <option value="Luxury">Luxury</option>
                  <option value="Adventure">Adventure</option>
                  <option value="Weekend Getaways">Weekend Getaways</option>
                </select>
              </div>
              <div>
                <label className="block text-[#9E9A90] mb-1">Duration Label</label>
                <input
                  type="text"
                  value={editingPkg.durationLabel}
                  onChange={(e) => setEditingPkg({ ...editingPkg, durationLabel: e.target.value })}
                  className="w-full px-3 py-2 bg-[#0A0A0C] border border-white/15 rounded"
                />
              </div>
              <div>
                <label className="block text-[#9E9A90] mb-1">Pricing Mode</label>
                <select
                  value={editingPkg.priceDisplayMode}
                  onChange={(e) =>
                    setEditingPkg({
                      ...editingPkg,
                      priceDisplayMode: e.target.value as 'fixed' | 'enquire',
                    })
                  }
                  className="w-full px-3 py-2 bg-[#0A0A0C] border border-white/15 rounded"
                >
                  <option value="fixed">Verified INR Online Booking</option>
                  <option value="enquire">Enquire Now (Sample Catalogue)</option>
                </select>
              </div>
              <div>
                <label className="block text-[#9E9A90] mb-1">B2C Starting Price (INR)</label>
                <input
                  type="number"
                  min={0}
                  value={editingPkg.startingPriceInr}
                  onChange={(e) =>
                    setEditingPkg({
                      ...editingPkg,
                      startingPriceInr: Number(e.target.value),
                    })
                  }
                  className="w-full px-3 py-2 bg-[#0A0A0C] border border-white/15 rounded font-mono"
                />
              </div>
              <div>
                <label className="block text-[#C9A24D] mb-1">Confidential B2B Net Rate (INR)</label>
                <input
                  type="number"
                  min={0}
                  value={editingB2BRate}
                  onChange={(e) => setEditingB2BRate(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-[#0A0A0C] border border-[#C9A24D]/40 rounded font-mono"
                />
              </div>
              <div>
                <label className="block text-[#9E9A90] mb-1">Availability</label>
                <select
                  value={editingPkg.availability}
                  onChange={(e) =>
                    setEditingPkg({
                      ...editingPkg,
                      availability: e.target.value as TravelPackage['availability'],
                    })
                  }
                  className="w-full px-3 py-2 bg-[#0A0A0C] border border-white/15 rounded"
                >
                  <option value="Available">Available</option>
                  <option value="On Request">On Request</option>
                  <option value="Sold Out">Sold Out</option>
                </select>
              </div>
            </div>

            <div className="text-xs space-y-2">
              <label className="block text-[#9E9A90]">Package Image URL or Upload</label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  required
                  value={editingPkg.imageUrl}
                  onChange={(e) => setEditingPkg({ ...editingPkg, imageUrl: e.target.value })}
                  className="flex-1 px-3 py-2 bg-[#0A0A0C] border border-white/15 rounded"
                />
                <label className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 border border-[#C9A24D]/50 text-[#C9A24D] rounded cursor-pointer hover:bg-[#C9A24D]/10 whitespace-nowrap">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{uploadingPkgImg ? 'Uploading...' : 'Upload Photo'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePkgImageUpload}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            <div className="text-xs">
              <label className="block text-[#9E9A90] mb-1">Package Summary</label>
              <textarea
                rows={2}
                value={editingPkg.summary}
                onChange={(e) => setEditingPkg({ ...editingPkg, summary: e.target.value })}
                className="w-full px-3 py-2 bg-[#0A0A0C] border border-white/15 rounded"
              />
            </div>

            <div className="flex items-center gap-6 text-xs">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={editingPkg.published}
                  onChange={(e) => setEditingPkg({ ...editingPkg, published: e.target.checked })}
                  className="accent-[#C9A24D]"
                />
                <span>Published on Website</span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={editingPkg.featured}
                  onChange={(e) => setEditingPkg({ ...editingPkg, featured: e.target.checked })}
                  className="accent-[#C9A24D]"
                />
                <span>Featured on Homepage</span>
              </label>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setEditingPkg(null)}
                className="px-4 py-2 border border-white/15 text-xs rounded-md"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={uploadingPkgImg}
                className="px-5 py-2 bg-[#C9A24D] text-[#0A0A0C] text-xs font-semibold rounded-md disabled:opacity-50"
              >
                Save Package &amp; Rates
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Payment Screenshot Lightbox Modal */}
      {screenshotModalUrl && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#121216] border border-[#C9A24D]/40 rounded-lg max-w-xl w-full p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="font-display text-xl font-semibold text-[#F5F2EB]">
                Customer UPI Payment Screenshot
              </h3>
              <button
                type="button"
                onClick={() => setScreenshotModalUrl(null)}
                className="p-1 text-[#9E9A90] hover:text-[#F5F2EB]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="bg-[#0A0A0C] rounded border border-white/10 p-2 max-h-[70vh] overflow-auto flex justify-center">
              <img
                src={screenshotModalUrl}
                alt="Customer Uploaded Payment Screenshot"
                className="max-w-full h-auto rounded object-contain"
              />
            </div>
          </div>
        </div>
      )}

      {voucherBooking && (
        <VoucherModal
          booking={voucherBooking}
          onClose={() => setVoucherBooking(null)}
        />
      )}
    </div>
  );
};
