import React, { useEffect, useState } from 'react';
import { signInWithPopup, signOut } from 'firebase/auth';
import {
  AlertTriangle,
  Briefcase,
  CheckCircle2,
  FileText,
  KeyRound,
  LogOut,
  Mail,
  RefreshCw,
  Shield,
  UserCheck,
  UserPlus,
  XCircle,
} from 'lucide-react';
import { COMPANY_INFO, formatInr } from '../data/catalog';
import { auth, formatFirebaseAuthError, googleAuthProvider } from '../lib/firebase';
import {
  createOrUpdateUserProfile,
  fetchUserBookings,
  isAdminEmail,
  loginCustomerWithEmailPassword,
  refreshCustomerVerificationStatus,
  registerCustomerWithEmailPassword,
  requestBookingCancellation,
  resendCustomerVerificationEmail,
  sendCustomerPasswordReset,
  submitCustomerReview,
  submitEnquiry,
} from '../services/travelService';
import {
  AgentPackageRate,
  BookingRecord,
  EnquirySubmitResult,
  TravelPackage,
  UserProfile,
} from '../types/travel';
import { AdminDashboard } from './AdminDashboard';
import { BookingModal } from './BookingModal';
import { VoucherModal } from './VoucherModal';

interface PortalViewProps {
  firebaseUser: {
    uid: string;
    email: string | null;
    displayName: string | null;
    emailVerified?: boolean;
  } | null;
  userProfile: UserProfile | null;
  initialPortalType?: 'customer' | 'agent' | 'admin';
  packages: TravelPackage[];
  agentRates: Record<string, AgentPackageRate>;
  onProfileUpdated: (profile: UserProfile) => void;
  onPackagesChanged: () => void;
  onDestinationsChanged?: () => void;
  onBookPackage: (pkg: TravelPackage) => void;
}

export const PortalView: React.FC<PortalViewProps> = ({
  firebaseUser,
  userProfile,
  initialPortalType = 'customer',
  packages,
  agentRates,
  onProfileUpdated,
  onPackagesChanged,
  onDestinationsChanged,
  onBookPackage,
}) => {
  const [accountType, setAccountType] = useState<'customer' | 'agent'>(
    initialPortalType === 'agent' ? 'agent' : 'customer'
  );
  const [authMode, setAuthMode] = useState<'register' | 'signin' | 'reset'>('register');
  const [authError, setAuthError] = useState('');
  const [authSuccess, setAuthSuccess] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  // Email/Password Registration & Sign-in Fields
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authConfirmPassword, setAuthConfirmPassword] = useState('');
  const [registrationNotice, setRegistrationNotice] = useState<{
    customerId?: string;
    verificationEmailSent?: boolean;
    registrationEmailStatus?: UserProfile['registrationEmailStatus'];
    welcomeEmailStatus?: UserProfile['welcomeEmailStatus'];
    emailDeliveryNote?: string;
  } | null>(null);
  const [verificationMsg, setVerificationMsg] = useState('');
  const [verificationBusy, setVerificationBusy] = useState(false);

  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [voucherBooking, setVoucherBooking] = useState<BookingRecord | null>(null);
  const [paymentModalBooking, setPaymentModalBooking] = useState<BookingRecord | null>(null);
  const [b2bQuoteResult, setB2bQuoteResult] = useState<EnquirySubmitResult | null>(null);

  // Onboarding / Profile Form State
  const [fullName, setFullName] = useState(firebaseUser?.displayName || '');
  const [mobile, setMobile] = useState('');
  const [agencyName, setAgencyName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [officeAddress, setOfficeAddress] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [gstin, setGstin] = useState('');
  const [pan, setPan] = useState('');
  const [website, setWebsite] = useState('');
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);

  // Verified Review Submission State
  const [reviewBookingId, setReviewBookingId] = useState('');
  const [reviewDest, setReviewDest] = useState('');
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewSubmitted, setReviewSubmitted] = useState(false);
  const [reviewError, setReviewError] = useState('');

  // Admin mode switcher for bootstrapped admin email
  const [adminViewMode, setAdminViewMode] = useState<'admin' | 'customer'>('admin');

  const isBootAdmin = isAdminEmail(firebaseUser?.email);

  useEffect(() => {
    if (firebaseUser) {
      fetchUserBookings(firebaseUser.uid)
        .then(setBookings)
        .catch(() => undefined);
    } else {
      setBookings([]);
    }
  }, [firebaseUser]);

  useEffect(() => {
    if (userProfile) {
      setFullName(userProfile.fullName || '');
      setMobile(userProfile.mobile || '');
      setAgencyName(userProfile.agencyName || '');
      setOwnerName(userProfile.ownerName || '');
      setOfficeAddress(userProfile.officeAddress || '');
      setCity(userProfile.city || '');
      setStateName(userProfile.state || '');
      setGstin(userProfile.gstin || '');
      setPan(userProfile.pan || '');
      setWebsite(userProfile.website || '');
    }
  }, [userProfile]);

  const handleGoogleSignIn = async () => {
    setAuthError('');
    setAuthSuccess('');
    setAuthBusy(true);
    try {
      await signInWithPopup(auth, googleAuthProvider);
    } catch (err) {
      setAuthError(
        formatFirebaseAuthError(
          err,
          typeof window !== 'undefined' ? window.location.hostname : undefined
        )
      );
    } finally {
      setAuthBusy(false);
    }
  };

  const handleEmailRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthSuccess('');

    if (!fullName.trim()) {
      setAuthError('Please enter your Full Name.');
      return;
    }
    if (!mobile.trim() || mobile.trim().length < 8) {
      setAuthError('Please enter a valid Mobile Number.');
      return;
    }
    if (!authEmail.trim()) {
      setAuthError('Please enter a valid Email Address.');
      return;
    }
    if (authPassword.length < 6) {
      setAuthError('Password must be at least 6 characters long.');
      return;
    }
    if (authPassword !== authConfirmPassword) {
      setAuthError('Password and Confirm Password do not match.');
      return;
    }
    if (!termsAccepted) {
      setAuthError('Please accept the Terms & Conditions to complete registration.');
      return;
    }
    if (accountType === 'agent' && (!agencyName.trim() || !pan.trim())) {
      setAuthError('Agency Name and PAN Number are required for B2B Travel Agent registration.');
      return;
    }

    setAuthBusy(true);
    try {
      const { profile, verificationEmailSent } = await registerCustomerWithEmailPassword({
        fullName: fullName.trim(),
        mobile: mobile.trim(),
        email: authEmail.trim(),
        password: authPassword,
        role: accountType,
        termsAccepted: true,
        agencyName: accountType === 'agent' ? agencyName : undefined,
        ownerName: accountType === 'agent' ? ownerName || fullName : undefined,
        officeAddress: accountType === 'agent' ? officeAddress : undefined,
        city: accountType === 'agent' ? city : undefined,
        state: accountType === 'agent' ? stateName : undefined,
        gstin: accountType === 'agent' ? gstin : undefined,
        pan: accountType === 'agent' ? pan : undefined,
        website: accountType === 'agent' ? website : undefined,
      });

      setRegistrationNotice({
        customerId: profile.customerId,
        verificationEmailSent,
        registrationEmailStatus: profile.registrationEmailStatus,
        welcomeEmailStatus: profile.welcomeEmailStatus,
        emailDeliveryNote: profile.emailDeliveryNote,
      });
      onProfileUpdated(profile);
    } catch (err) {
      setAuthError(formatFirebaseAuthError(err));
    } finally {
      setAuthBusy(false);
    }
  };

  const handleEmailSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthSuccess('');
    if (!authEmail.trim() || !authPassword) {
      setAuthError('Please enter your Email Address and Password.');
      return;
    }
    setAuthBusy(true);
    try {
      const profile = await loginCustomerWithEmailPassword(authEmail, authPassword);
      if (profile) {
        onProfileUpdated(profile);
      }
    } catch (err) {
      setAuthError(formatFirebaseAuthError(err));
    } finally {
      setAuthBusy(false);
    }
  };

  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthSuccess('');
    if (!authEmail.trim()) {
      setAuthError('Please enter your registered Email Address.');
      return;
    }
    setAuthBusy(true);
    try {
      await sendCustomerPasswordReset(authEmail);
      setAuthSuccess(
        `Password reset instructions have been sent to ${authEmail.trim().toLowerCase()}. Please check your inbox and spam folder.`
      );
    } catch (err) {
      setAuthError(formatFirebaseAuthError(err));
    } finally {
      setAuthBusy(false);
    }
  };

  const handleResendVerification = async () => {
    setVerificationMsg('');
    setVerificationBusy(true);
    try {
      await resendCustomerVerificationEmail();
      setVerificationMsg(
        `Verification link sent to ${firebaseUser?.email}. Open the email and click the verification link, then click "Refresh Status".`
      );
    } catch (err) {
      setVerificationMsg(formatFirebaseAuthError(err));
    } finally {
      setVerificationBusy(false);
    }
  };

  const handleRefreshVerification = async () => {
    setVerificationMsg('');
    setVerificationBusy(true);
    try {
      const verified = await refreshCustomerVerificationStatus();
      if (verified && userProfile) {
        onProfileUpdated({ ...userProfile, emailVerified: true });
        setVerificationMsg('Email verified successfully.');
      } else {
        setVerificationMsg('Email is not verified yet. Please click the verification link in your inbox.');
      }
    } catch (err) {
      setVerificationMsg(err instanceof Error ? err.message : 'Unable to refresh verification status.');
    } finally {
      setVerificationBusy(false);
    }
  };

  const handleCreateOrSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !firebaseUser.email) return;
    if (!userProfile && !termsAccepted) {
      setAuthError('Please accept the platform terms and conditions.');
      return;
    }
    setSavingProfile(true);
    setAuthError('');
    try {
      const saved = await createOrUpdateUserProfile(firebaseUser.uid, {
        email: firebaseUser.email,
        fullName: fullName.trim() || firebaseUser.displayName || 'Imperial Guest',
        mobile: mobile.trim() || 'Pending',
        role: isBootAdmin ? 'admin' : accountType,
        agentStatus: isBootAdmin
          ? 'approved'
          : accountType === 'agent'
          ? 'pending'
          : 'none',
        authProvider: 'google',
        agencyName: accountType === 'agent' ? agencyName : undefined,
        ownerName: accountType === 'agent' ? ownerName : undefined,
        officeAddress: accountType === 'agent' ? officeAddress : undefined,
        city: accountType === 'agent' ? city : undefined,
        state: accountType === 'agent' ? stateName : undefined,
        gstin: accountType === 'agent' ? gstin : undefined,
        pan: accountType === 'agent' ? pan : undefined,
        website: accountType === 'agent' ? website : undefined,
        termsAccepted: true,
      });
      setRegistrationNotice({
        customerId: saved.customerId,
        registrationEmailStatus: saved.registrationEmailStatus,
        welcomeEmailStatus: saved.welcomeEmailStatus,
        emailDeliveryNote: saved.emailDeliveryNote,
      });
      onProfileUpdated(saved);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Failed to save profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  // Balance or pending UPI payment is handled via BookingModal payment step

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userProfile) return;
    setReviewError('');
    try {
      await submitCustomerReview({
        bookingId: reviewBookingId || 'VERIFIED-TRIP',
        authorName: userProfile.fullName,
        destination: reviewDest,
        rating: reviewRating,
        comment: reviewComment,
      });
      setReviewSubmitted(true);
      setReviewComment('');
    } catch (err) {
      setReviewError(
        !firebaseUser?.emailVerified
          ? 'Please verify your email address above before submitting a verified trip review.'
          : err instanceof Error
            ? err.message
            : 'Unable to submit review right now.'
      );
    }
  };

  // Unauthenticated Registration, Sign-In & Password Reset Screen
  if (!firebaseUser) {
    return (
      <section className="max-w-6xl mx-auto px-6 py-12 md:py-16">
        <div className="bg-[#121216] border border-[#C9A24D]/35 rounded-lg p-6 md:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Branding & Portal Selector */}
          <div className="lg:col-span-5 space-y-6">
            <div className="flex items-center gap-3.5">
              <img
                src={COMPANY_INFO.logoUrl}
                alt="Imperial Route Logo"
                className="w-14 h-14 object-cover rounded-lg border border-[#C9A24D]/50 bg-[#050811] shrink-0"
              />
              <div>
                <p className="text-xs text-[#C9A24D] font-medium uppercase tracking-wider">
                  Imperial Route Accounts
                </p>
                <p className="text-xs text-[#9E9A90]">{COMPANY_INFO.tagline}</p>
              </div>
            </div>

            <div className="space-y-2.5">
              <h1 className="font-display text-3xl md:text-4xl font-semibold text-[#F5F2EB]">
                Customer &amp; B2B Travel Agent Portal
              </h1>
              <p className="text-sm text-[#B8B3A8] leading-relaxed">
                Register to generate your unique Imperial Route Customer ID, book domestic &amp; international holidays in INR, track UPI payments, and download official vouchers.
              </p>
            </div>

            <div className="space-y-2">
              <p className="text-xs text-[#9E9A90] font-medium">Account Category</p>
              <div className="flex gap-2 bg-[#0A0A0C] p-1 rounded-lg border border-white/10 w-fit">
                <button
                  type="button"
                  onClick={() => setAccountType('customer')}
                  className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-md transition-colors ${
                    accountType === 'customer'
                      ? 'bg-[#C9A24D] text-[#0A0A0C] font-semibold'
                      : 'text-[#B8B3A8]'
                  }`}
                >
                  <UserCheck className="w-4 h-4" />
                  <span>B2C Customer</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAccountType('agent')}
                  className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-md transition-colors ${
                    accountType === 'agent'
                      ? 'bg-[#C9A24D] text-[#0A0A0C] font-semibold'
                      : 'text-[#B8B3A8]'
                  }`}
                >
                  <Briefcase className="w-4 h-4" />
                  <span>B2B Travel Agent</span>
                </button>
              </div>
            </div>

            <div className="bg-[#0A0A0C] border border-white/10 rounded-md p-4 space-y-2 text-xs text-[#9E9A90]">
              <p className="text-[#F5F2EB] font-medium">What you receive on registration:</p>
              <ul className="space-y-1.5">
                <li>• Unique Customer ID (IR-CUST-YYYY-NNNNNN)</li>
                <li>• Instant dashboard access for holiday bookings &amp; UPI proof</li>
                <li>• Email verification &amp; password reset security</li>
              </ul>
            </div>
          </div>

          {/* Right Auth Card: Register / Sign In / Reset Password + Google */}
          <div className="lg:col-span-7 bg-[#0A0A0C] border border-white/10 p-6 md:p-8 rounded-lg space-y-5">
            <div className="flex flex-wrap gap-1.5 bg-[#121216] p-1 rounded-lg border border-white/10">
              <button
                type="button"
                onClick={() => {
                  setAuthMode('register');
                  setAuthError('');
                  setAuthSuccess('');
                }}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-md transition-colors ${
                  authMode === 'register'
                    ? 'bg-[#C9A24D] text-[#0A0A0C]'
                    : 'text-[#B8B3A8] hover:text-[#F5F2EB]'
                }`}
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Create Account</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode('signin');
                  setAuthError('');
                  setAuthSuccess('');
                }}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-md transition-colors ${
                  authMode === 'signin'
                    ? 'bg-[#C9A24D] text-[#0A0A0C]'
                    : 'text-[#B8B3A8] hover:text-[#F5F2EB]'
                }`}
              >
                <UserCheck className="w-3.5 h-3.5" />
                <span>Sign In</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode('reset');
                  setAuthError('');
                  setAuthSuccess('');
                }}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-md transition-colors ${
                  authMode === 'reset'
                    ? 'bg-[#C9A24D] text-[#0A0A0C]'
                    : 'text-[#B8B3A8] hover:text-[#F5F2EB]'
                }`}
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>Reset Password</span>
              </button>
            </div>

            {authError && (
              <div className="flex items-start gap-2 text-xs text-red-200 bg-red-950/45 border border-red-500/40 p-3 rounded-md leading-relaxed">
                <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                <span>{authError}</span>
              </div>
            )}

            {authSuccess && (
              <div className="flex items-start gap-2 text-xs text-emerald-200 bg-emerald-950/45 border border-emerald-500/40 p-3 rounded-md leading-relaxed">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>{authSuccess}</span>
              </div>
            )}

            {authMode === 'register' && (
              <form onSubmit={handleEmailRegister} className="space-y-3.5 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-[#9E9A90] mb-1">Full Name *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Aarav Sharma"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-[#121216] border border-white/15 rounded-md text-sm text-[#F5F2EB] focus:border-[#C9A24D] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[#9E9A90] mb-1">Mobile Number *</label>
                    <input
                      type="tel"
                      required
                      placeholder="+91 98XXXXXXXX"
                      value={mobile}
                      onChange={(e) => setMobile(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-[#121216] border border-white/15 rounded-md text-sm text-[#F5F2EB] focus:border-[#C9A24D] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[#9E9A90] mb-1">Email Address *</label>
                  <input
                    type="email"
                    required
                    placeholder="you@example.com"
                    value={authEmail}
                    onChange={(e) => setAuthEmail(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#121216] border border-white/15 rounded-md text-sm text-[#F5F2EB] focus:border-[#C9A24D] focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-[#9E9A90] mb-1">Password * (min 6 chars)</label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      placeholder="Create a password"
                      value={authPassword}
                      onChange={(e) => setAuthPassword(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-[#121216] border border-white/15 rounded-md text-sm text-[#F5F2EB] focus:border-[#C9A24D] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[#9E9A90] mb-1">Confirm Password *</label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      placeholder="Re-enter password"
                      value={authConfirmPassword}
                      onChange={(e) => setAuthConfirmPassword(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-[#121216] border border-white/15 rounded-md text-sm text-[#F5F2EB] focus:border-[#C9A24D] focus:outline-none"
                    />
                  </div>
                </div>

                {accountType === 'agent' && (
                  <div className="space-y-3 pt-2 border-t border-white/10">
                    <p className="text-[11px] font-semibold text-[#C9A24D]">
                      B2B Travel Agency Verification Details
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        type="text"
                        required
                        placeholder="Agency Name *"
                        value={agencyName}
                        onChange={(e) => setAgencyName(e.target.value)}
                        className="px-3 py-2 bg-[#121216] border border-white/15 rounded-md text-sm"
                      />
                      <input
                        type="text"
                        required
                        placeholder="PAN Number *"
                        value={pan}
                        onChange={(e) => setPan(e.target.value)}
                        className="px-3 py-2 bg-[#121216] border border-white/15 rounded-md text-sm uppercase"
                      />
                      <input
                        type="text"
                        placeholder="City"
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        className="px-3 py-2 bg-[#121216] border border-white/15 rounded-md text-sm"
                      />
                      <input
                        type="text"
                        placeholder="State"
                        value={stateName}
                        onChange={(e) => setStateName(e.target.value)}
                        className="px-3 py-2 bg-[#121216] border border-white/15 rounded-md text-sm"
                      />
                    </div>
                  </div>
                )}

                <label className="flex items-start gap-2 text-[#B8B3A8] cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={termsAccepted}
                    onChange={(e) => setTermsAccepted(e.target.checked)}
                    className="mt-0.5 accent-[#C9A24D]"
                  />
                  <span>
                    I accept Imperial Route&apos;s Terms &amp; Conditions and Privacy Policy, and consent to receive account &amp; booking communications.
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={authBusy}
                  className="w-full py-3 px-4 bg-[#C9A24D] hover:bg-[#D8B45E] text-[#0A0A0C] text-sm font-semibold rounded-md transition-colors disabled:opacity-50"
                >
                  {authBusy
                    ? 'Creating Your Account...'
                    : accountType === 'agent'
                    ? 'Register B2B Agency Account'
                    : 'Complete Customer Registration'}
                </button>
              </form>
            )}

            {authMode === 'signin' && (
              <form onSubmit={handleEmailSignIn} className="space-y-4 text-xs">
                <div>
                  <label className="block text-[#9E9A90] mb-1">Email Address</label>
                  <input
                    type="email"
                    required
                    placeholder="you@example.com"
                    value={authEmail}
                    onChange={(e) => setAuthEmail(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#121216] border border-white/15 rounded-md text-sm text-[#F5F2EB] focus:border-[#C9A24D] focus:outline-none"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[#9E9A90]">Password</label>
                    <button
                      type="button"
                      onClick={() => {
                        setAuthMode('reset');
                        setAuthError('');
                      }}
                      className="text-[#C9A24D] hover:underline"
                    >
                      Forgot Password?
                    </button>
                  </div>
                  <input
                    type="password"
                    required
                    placeholder="Enter your password"
                    value={authPassword}
                    onChange={(e) => setAuthPassword(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#121216] border border-white/15 rounded-md text-sm text-[#F5F2EB] focus:border-[#C9A24D] focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={authBusy}
                  className="w-full py-3 px-4 bg-[#C9A24D] hover:bg-[#D8B45E] text-[#0A0A0C] text-sm font-semibold rounded-md transition-colors disabled:opacity-50"
                >
                  {authBusy ? 'Signing In...' : 'Sign In to My Dashboard'}
                </button>
              </form>
            )}

            {authMode === 'reset' && (
              <form onSubmit={handlePasswordReset} className="space-y-4 text-xs">
                <p className="text-[#B8B3A8] leading-relaxed">
                  Enter your registered email address and we will send a Firebase password reset link immediately.
                </p>
                <div>
                  <label className="block text-[#9E9A90] mb-1">Registered Email Address</label>
                  <input
                    type="email"
                    required
                    placeholder="you@example.com"
                    value={authEmail}
                    onChange={(e) => setAuthEmail(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#121216] border border-white/15 rounded-md text-sm text-[#F5F2EB] focus:border-[#C9A24D] focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={authBusy}
                  className="w-full py-3 px-4 bg-[#C9A24D] hover:bg-[#D8B45E] text-[#0A0A0C] text-sm font-semibold rounded-md transition-colors disabled:opacity-50"
                >
                  {authBusy ? 'Sending Reset Link...' : 'Send Password Reset Email'}
                </button>
              </form>
            )}

            <div className="relative py-1 flex items-center">
              <div className="flex-grow border-t border-white/10" />
              <span className="px-3 text-[11px] text-[#8E8A80]">or continue with Google</span>
              <div className="flex-grow border-t border-white/10" />
            </div>

            <button
              type="button"
              disabled={authBusy}
              onClick={handleGoogleSignIn}
              className="w-full py-2.5 px-4 border border-white/20 hover:border-[#C9A24D] text-[#F5F2EB] text-xs font-semibold rounded-md transition-colors disabled:opacity-50"
            >
              Continue with Google
            </button>
          </div>
        </div>
      </section>
    );
  }

  // Show loading state while Email/Password registration is persisting Firestore profile
  if (!userProfile && !isBootAdmin && authBusy) {
    return (
      <section className="max-w-xl mx-auto px-6 py-24 text-center space-y-3">
        <p className="font-display text-2xl text-[#F5F2EB]">
          Completing Your Imperial Route Registration...
        </p>
        <p className="text-xs text-[#9E9A90]">
          Generating your Customer ID and saving your account securely.
        </p>
      </section>
    );
  }

  // First-Time Registration Onboarding (Google Sign-In Users without profile yet)
  if (!userProfile && !isBootAdmin) {
    return (
      <section className="max-w-3xl mx-auto px-6 py-16">
        <div className="bg-[#121216] border border-[#C9A24D]/30 rounded-lg p-6 md:p-8 space-y-6">
          <div className="flex items-center justify-between border-b border-white/10 pb-4">
            <div>
              <p className="text-xs text-[#C9A24D]">Complete Registration</p>
              <h1 className="font-display text-3xl font-semibold text-[#F5F2EB]">
                {accountType === 'agent' ? 'B2B Travel Agent Application' : 'Customer Profile Setup'}
              </h1>
            </div>
            <button
              type="button"
              onClick={() => signOut(auth)}
              className="text-xs text-[#9E9A90] hover:text-[#F5F2EB]"
            >
              Sign Out
            </button>
          </div>

          <div className="flex gap-2 bg-[#0A0A0C] p-1 rounded-lg border border-white/10 w-fit">
            <button
              type="button"
              onClick={() => setAccountType('customer')}
              className={`px-4 py-1.5 text-xs font-medium rounded ${
                accountType === 'customer' ? 'bg-[#C9A24D] text-[#0A0A0C]' : 'text-[#B8B3A8]'
              }`}
            >
              Customer Account
            </button>
            <button
              type="button"
              onClick={() => setAccountType('agent')}
              className={`px-4 py-1.5 text-xs font-medium rounded ${
                accountType === 'agent' ? 'bg-[#C9A24D] text-[#0A0A0C]' : 'text-[#B8B3A8]'
              }`}
            >
              B2B Travel Agency
            </button>
          </div>

          {authError && (
            <p className="text-xs text-red-300 bg-red-950/40 border border-red-500/30 p-3 rounded">
              {authError}
            </p>
          )}

          <form onSubmit={handleCreateOrSaveProfile} className="space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[#9E9A90] mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#0A0A0C] border border-white/15 rounded-md text-sm"
                />
              </div>
              <div>
                <label className="block text-[#9E9A90] mb-1">Mobile Number</label>
                <input
                  type="tel"
                  required
                  placeholder="+91 ..."
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#0A0A0C] border border-white/15 rounded-md text-sm"
                />
              </div>
            </div>

            {accountType === 'agent' && (
              <div className="space-y-4 pt-3 border-t border-white/10">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[#9E9A90] mb-1">Agency Name</label>
                    <input
                      type="text"
                      required
                      value={agencyName}
                      onChange={(e) => setAgencyName(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-[#0A0A0C] border border-white/15 rounded-md text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[#9E9A90] mb-1">Owner / Contact Person</label>
                    <input
                      type="text"
                      required
                      value={ownerName}
                      onChange={(e) => setOwnerName(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-[#0A0A0C] border border-white/15 rounded-md text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[#9E9A90] mb-1">Office Address</label>
                  <input
                    type="text"
                    required
                    value={officeAddress}
                    onChange={(e) => setOfficeAddress(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#0A0A0C] border border-white/15 rounded-md text-sm"
                  />
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <input
                    type="text"
                    required
                    placeholder="City"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="px-3 py-2 bg-[#0A0A0C] border border-white/15 rounded-md text-sm"
                  />
                  <input
                    type="text"
                    required
                    placeholder="State"
                    value={stateName}
                    onChange={(e) => setStateName(e.target.value)}
                    className="px-3 py-2 bg-[#0A0A0C] border border-white/15 rounded-md text-sm"
                  />
                  <input
                    type="text"
                    placeholder="GSTIN (Optional)"
                    value={gstin}
                    onChange={(e) => setGstin(e.target.value)}
                    className="px-3 py-2 bg-[#0A0A0C] border border-white/15 rounded-md text-sm uppercase"
                  />
                  <input
                    type="text"
                    required
                    placeholder="PAN Number"
                    value={pan}
                    onChange={(e) => setPan(e.target.value)}
                    className="px-3 py-2 bg-[#0A0A0C] border border-white/15 rounded-md text-sm uppercase"
                  />
                </div>
                <input
                  type="url"
                  placeholder="Business Website (Optional)"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#0A0A0C] border border-white/15 rounded-md text-sm"
                />
              </div>
            )}

            <label className="flex items-center gap-2 text-[#B8B3A8]">
              <input
                type="checkbox"
                checked={termsAccepted}
                onChange={(e) => setTermsAccepted(e.target.checked)}
                className="accent-[#C9A24D]"
              />
              <span>I agree to Imperial Route Terms & Conditions and Privacy Policy.</span>
            </label>

            <button
              type="submit"
              disabled={savingProfile}
              className="px-6 py-2.5 bg-[#C9A24D] text-[#0A0A0C] text-xs font-semibold rounded-md"
            >
              {savingProfile
                ? 'Saving...'
                : accountType === 'agent'
                ? 'Submit B2B Application for Admin Approval'
                : 'Complete Customer Setup'}
            </button>
          </form>
        </div>
      </section>
    );
  }

  // Admin Console (when signed in with Admin account)
  if (isBootAdmin && adminViewMode === 'admin') {
    return (
      <div>
        <div className="bg-[#121216] border-b border-white/10 px-6 py-3">
          <div className="max-w-7xl mx-auto flex items-center justify-between text-xs">
            <div className="flex items-center gap-2 text-[#C9A24D]">
              <Shield className="w-4 h-4" />
              <span>Signed in as Administrator ({firebaseUser.email})</span>
            </div>
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => setAdminViewMode('customer')}
                className="text-[#B8B3A8] hover:text-[#F5F2EB]"
              >
                Switch to My Bookings View
              </button>
              <button
                type="button"
                onClick={() => signOut(auth)}
                className="inline-flex items-center gap-1 text-[#9E9A90] hover:text-[#F5F2EB]"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        </div>
        <AdminDashboard
          onPackagesChanged={onPackagesChanged}
          onDestinationsChanged={onDestinationsChanged}
        />
      </div>
    );
  }

  const isAgent = userProfile?.role === 'agent';
  const isApprovedAgent = isAgent && userProfile?.agentStatus === 'approved';
  const upcomingCount = bookings.filter((b) => b.bookingStatus === 'Confirmed').length;
  const isEmailVerified = Boolean(firebaseUser.emailVerified || userProfile?.emailVerified);

  return (
    <section className="max-w-7xl mx-auto px-6 py-12 space-y-8">
      {/* Top Portal Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-6">
        <div>
          <p className="text-xs text-[#C9A24D] font-medium">
            {isAgent ? 'B2B Travel Agent Partner Portal' : 'My Travel Dashboard'}
          </p>
          <h1 className="font-display text-3xl md:text-4xl font-semibold text-[#F5F2EB]">
            {isAgent
              ? userProfile?.agencyName || userProfile?.fullName
              : `Welcome, ${userProfile?.fullName || firebaseUser.displayName || 'Traveller'}`}
          </h1>
          <div className="flex flex-wrap items-center gap-2.5 text-xs text-[#9E9A90] mt-1.5">
            {userProfile?.customerId && (
              <span className="font-mono font-semibold text-[#C9A24D] bg-[#C9A24D]/10 border border-[#C9A24D]/30 px-2 py-0.5 rounded">
                {userProfile.customerId}
              </span>
            )}
            <span>{firebaseUser.email}</span>
            {userProfile?.mobile && (
              <>
                <span aria-hidden="true">·</span>
                <span>{userProfile.mobile}</span>
              </>
            )}
            <span
              className={`px-2 py-0.5 rounded text-[11px] font-medium ${
                isEmailVerified
                  ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-500/30'
                  : 'bg-amber-950/60 text-amber-300 border border-amber-500/30'
              }`}
            >
              {isEmailVerified ? 'Email Verified' : 'Verification Pending'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {isBootAdmin && (
            <button
              type="button"
              onClick={() => setAdminViewMode('admin')}
              className="px-4 py-2 bg-[#C9A24D] text-[#0A0A0C] text-xs font-semibold rounded-md"
            >
              Open Admin Console
            </button>
          )}
          <button
            type="button"
            onClick={() => signOut(auth)}
            className="inline-flex items-center gap-2 px-4 py-2 border border-white/15 hover:border-[#C9A24D] text-xs rounded-md"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* Registration Confirmation Banner (Shown immediately after registration) */}
      {registrationNotice && (
        <div className="bg-[#121216] border border-emerald-500/40 rounded-lg p-5 space-y-2 text-xs">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-emerald-300 font-semibold text-sm">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Registration Successful — Account Saved</span>
            </div>
            <button
              type="button"
              onClick={() => setRegistrationNotice(null)}
              className="text-[#9E9A90] hover:text-[#F5F2EB]"
            >
              Dismiss
            </button>
          </div>
          <p className="text-[#D4CFC4]">
            Your Customer ID is{' '}
            <span className="font-mono font-semibold text-[#C9A24D]">
              {registrationNotice.customerId || userProfile?.customerId || firebaseUser.uid}
            </span>
            . Registered email: <span className="text-[#F5F2EB]">{firebaseUser.email}</span>.
          </p>
          <p className="text-[#9E9A90]">
            Admin alert ({COMPANY_INFO.email}):{' '}
            <span className="text-[#F5F2EB] font-medium">
              {registrationNotice.registrationEmailStatus || 'Recorded'}
            </span>{' '}
            · Welcome email:{' '}
            <span className="text-[#F5F2EB] font-medium">
              {registrationNotice.welcomeEmailStatus || 'Recorded'}
            </span>
            {registrationNotice.emailDeliveryNote &&
              registrationNotice.registrationEmailStatus !== 'Sent' && (
                <span> — {registrationNotice.emailDeliveryNote}</span>
              )}
          </p>
        </div>
      )}

      {/* Email Verification Prompt */}
      {!isEmailVerified && (
        <div className="bg-[#121216] border border-amber-500/35 rounded-lg p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
          <div className="space-y-1">
            <p className="font-semibold text-amber-300 flex items-center gap-1.5">
              <Mail className="w-4 h-4" />
              <span>Verify Your Email Address</span>
            </p>
            <p className="text-[#B8B3A8]">
              A verification email was sent to {firebaseUser.email}. Verify your address to unlock verified traveller reviews and priority notifications.
            </p>
            {verificationMsg && (
              <p className="text-[#C9A24D] pt-1">{verificationMsg}</p>
            )}
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <button
              type="button"
              disabled={verificationBusy}
              onClick={handleResendVerification}
              className="px-3.5 py-2 border border-white/20 hover:border-[#C9A24D] rounded-md text-[#F5F2EB] disabled:opacity-50"
            >
              Resend Verification Email
            </button>
            <button
              type="button"
              disabled={verificationBusy}
              onClick={handleRefreshVerification}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#C9A24D] text-[#0A0A0C] font-semibold rounded-md disabled:opacity-50"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Refresh Status</span>
            </button>
          </div>
        </div>
      )}

      {/* B2B Approval Gate Notice */}
      {isAgent && userProfile?.agentStatus !== 'approved' && (
        <div className="bg-[#121216] border border-[#C9A24D]/40 rounded-lg p-6">
          <p className="text-sm font-semibold text-[#C9A24D]">
            Agency Status: {userProfile?.agentStatus.toUpperCase()}
          </p>
          <p className="text-xs text-[#B8B3A8] mt-1.5 leading-relaxed">
            Your B2B partner registration is currently under administrator verification. Confidential B2B wholesale rates and agency booking channels unlock automatically upon approval.
          </p>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#121216] border border-white/10 p-5 rounded-lg">
          <p className="text-xs text-[#9E9A90]">Total Bookings</p>
          <p className="font-mono text-2xl font-semibold mt-1 tabular-nums">
            {String(bookings.length).padStart(2, '0')}
          </p>
        </div>
        <div className="bg-[#121216] border border-white/10 p-5 rounded-lg">
          <p className="text-xs text-[#9E9A90]">Confirmed Trips</p>
          <p className="font-mono text-2xl font-semibold mt-1 tabular-nums text-[#C9A24D]">
            {String(upcomingCount).padStart(2, '0')}
          </p>
        </div>
        <div className="bg-[#121216] border border-white/10 p-5 rounded-lg">
          <p className="text-xs text-[#9E9A90]">Total Settled (INR)</p>
          <p className="font-mono text-2xl font-semibold mt-1 tabular-nums">
            {formatInr(bookings.reduce((s, b) => s + (b.amountPaidInr || 0), 0))}
          </p>
        </div>
        <div className="bg-[#121216] border border-white/10 p-5 rounded-lg">
          <p className="text-xs text-[#9E9A90]">
            {isApprovedAgent ? 'Approved Credit Limit' : 'Balance Payable'}
          </p>
          <p className="font-mono text-2xl font-semibold mt-1 tabular-nums">
            {isApprovedAgent
              ? formatInr(userProfile?.creditLimit || 0)
              : formatInr(bookings.reduce((s, b) => s + (b.balanceAmountInr || 0), 0))}
          </p>
        </div>
      </div>

      {/* Approved B2B Exclusive Net Rate Sheet */}
      {isApprovedAgent && (
        <div className="bg-[#121216] border border-[#C9A24D]/30 rounded-lg p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <p className="text-xs text-[#C9A24D] font-medium">Confidential Partner Tariff</p>
              <h2 className="font-display text-2xl font-semibold">
                Approved B2B Package Rate Sheet
              </h2>
            </div>
            <button
              type="button"
              onClick={() =>
                submitEnquiry({
                  type: 'b2b_quote',
                  name: userProfile?.agencyName || userProfile?.fullName || 'Agent',
                  email: userProfile?.email || COMPANY_INFO.email,
                  mobile: userProfile?.mobile || '-',
                  destination: 'B2B Custom Group Quotation',
                  source: 'B2B Portal Rate Sheet',
                  message: 'Agent requested custom B2B itinerary quotation.',
                }).then(setB2bQuoteResult)
              }
              className="px-4 py-2 border border-[#C9A24D]/50 text-[#C9A24D] text-xs font-medium rounded-md hover:bg-[#C9A24D]/10"
            >
              Request Custom B2B Quote
            </button>
          </div>
          {b2bQuoteResult && (
            <p className="text-xs text-emerald-300 bg-emerald-950/35 border border-emerald-500/30 p-3 rounded">
              B2B quote request logged ({b2bQuoteResult.enquiryCode}). Email notification status:{' '}
              {b2bQuoteResult.emailNotificationStatus}
              {b2bQuoteResult.emailDeliveryError ? ` (${b2bQuoteResult.emailDeliveryError})` : ''}.
            </p>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-white/10 text-[#9E9A90] text-left">
                  <th className="py-2.5 pr-4">Package</th>
                  <th className="py-2.5 pr-4">Duration</th>
                  <th className="py-2.5 pr-4 text-right">B2C Public</th>
                  <th className="py-2.5 pr-4 text-right">B2B Net Rate</th>
                  <th className="py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {packages.map((pkg) => {
                  const rate = agentRates[pkg.id];
                  return (
                    <tr key={pkg.id} className="border-b border-white/5">
                      <td className="py-3 pr-4 font-medium">{pkg.title}</td>
                      <td className="py-3 pr-4 tabular-nums">{pkg.durationLabel}</td>
                      <td className="py-3 pr-4 text-right font-mono tabular-nums">
                        {pkg.startingPriceInr > 0 ? formatInr(pkg.startingPriceInr) : 'Enquire'}
                      </td>
                      <td className="py-3 pr-4 text-right font-mono text-[#C9A24D] tabular-nums">
                        {rate ? formatInr(rate.b2bRateInr) : 'On Request'}
                      </td>
                      <td className="py-3 text-right">
                        <button
                          type="button"
                          onClick={() => onBookPackage(pkg)}
                          className="px-3 py-1 bg-[#C9A24D] text-[#0A0A0C] font-semibold rounded"
                        >
                          {rate ? 'Book B2B' : 'Quote'}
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

      {/* My Bookings & Invoices */}
      <div className="space-y-4">
        <h2 className="font-display text-2xl md:text-3xl font-semibold">
          My Bookings & Payment History
        </h2>
        {bookings.length === 0 ? (
          <div className="bg-[#121216] border border-white/10 p-8 rounded-lg text-center text-sm text-[#9E9A90]">
            You have no bookings yet. Explore Domestic or International packages to start a booking.
          </div>
        ) : (
          <div className="space-y-4">
            {bookings.map((b) => (
              <div
                key={b.bookingId}
                className="bg-[#121216] border border-white/10 p-6 rounded-lg flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-mono font-semibold text-[#C9A24D] tabular-nums">
                      {b.bookingId}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>Booking: {b.bookingStatus}</span>
                    <span aria-hidden="true">·</span>
                    <span>Payment: {b.paymentStatus}</span>
                  </div>
                  <h3 className="font-display text-2xl font-semibold">{b.packageTitle}</h3>
                  <p className="text-xs text-[#9E9A90]">
                    {b.destination} · {b.travelDate} to {b.returnDate} · {b.adults} Adults, {b.children} Children
                  </p>
                  <p className="text-xs font-mono tabular-nums text-[#D4CFC4]">
                    Total: {formatInr(b.totalAmountInr)} · Paid: {formatInr(b.amountPaidInr)} · Balance: {formatInr(b.balanceAmountInr)}
                  </p>
                  {b.upiUtrNumber && (
                    <p className="text-xs text-[#C9A24D]">
                      UTR Submitted: {b.upiUtrNumber}
                      {b.claimedAmountInr ? ` (${formatInr(b.claimedAmountInr)})` : ''}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  {b.balanceAmountInr > 0 && b.bookingStatus !== 'Cancelled' && (
                    <button
                      type="button"
                      onClick={() => setPaymentModalBooking(b)}
                      className="px-4 py-2 bg-[#C9A24D] text-[#0A0A0C] text-xs font-semibold rounded-md hover:bg-[#D8B45E]"
                    >
                      {b.amountPaidInr > 0
                        ? `Pay Balance (${formatInr(b.balanceAmountInr)})`
                        : `Pay / Upload UPI Proof (${formatInr(b.balanceAmountInr)})`}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setVoucherBooking(b)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-white/15 hover:border-[#C9A24D] text-xs rounded-md"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>Invoice / Voucher</span>
                  </button>
                  {b.bookingStatus !== 'Cancelled' &&
                    b.bookingStatus !== 'Cancellation Requested' && (
                      <button
                        type="button"
                        onClick={() =>
                          requestBookingCancellation(b.bookingId).then(() =>
                            fetchUserBookings(firebaseUser.uid).then(setBookings)
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-red-500/30 text-red-300 text-xs rounded-md"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Request Cancel</span>
                      </button>
                    )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Verified Traveller Review Form */}
      {bookings.length > 0 && (
        <div className="bg-[#121216] border border-white/10 p-6 rounded-lg space-y-4">
          <h2 className="font-display text-2xl font-semibold">
            Share Verified Trip Feedback
          </h2>
          {reviewSubmitted ? (
            <p className="text-xs text-[#C9A24D]">
              Thank you. Your review has been queued for administrator moderation before publication.
            </p>
          ) : (
            <form onSubmit={handleReviewSubmit} className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
              <select
                value={reviewBookingId}
                onChange={(e) => {
                  setReviewBookingId(e.target.value);
                  const found = bookings.find((b) => b.bookingId === e.target.value);
                  if (found) setReviewDest(found.destination);
                }}
                required
                className="px-3 py-2 bg-[#0A0A0C] border border-white/15 rounded"
              >
                <option value="">Select Booking ID</option>
                {bookings.map((b) => (
                  <option key={b.bookingId} value={b.bookingId}>
                    {b.bookingId} — {b.destination}
                  </option>
                ))}
              </select>
              <select
                value={reviewRating}
                onChange={(e) => setReviewRating(Number(e.target.value))}
                className="px-3 py-2 bg-[#0A0A0C] border border-white/15 rounded"
              >
                <option value={5}>5 Stars — Exceptional</option>
                <option value={4}>4 Stars — Very Good</option>
                <option value={3}>3 Stars — Satisfactory</option>
              </select>
              <input
                type="text"
                required
                placeholder="Write your genuine experience..."
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                className="md:col-span-2 px-3 py-2 bg-[#0A0A0C] border border-white/15 rounded"
              />
              <button
                type="submit"
                className="px-4 py-2 bg-[#C9A24D] text-[#0A0A0C] font-semibold rounded md:w-fit"
              >
                Submit Review
              </button>
            </form>
          )}
          {reviewError && (
            <p className="text-xs text-red-200 bg-red-950/45 border border-red-500/40 px-3 py-2 rounded">
              {reviewError}
            </p>
          )}
        </div>
      )}

      {voucherBooking && (
        <VoucherModal
          booking={voucherBooking}
          onClose={() => setVoucherBooking(null)}
        />
      )}

      {paymentModalBooking && (
        <BookingModal
          pkg={
            packages.find((p) => p.id === paymentModalBooking.packageId) || {
              id: paymentModalBooking.packageId,
              slug: paymentModalBooking.packageId,
              title: paymentModalBooking.packageTitle,
              scope: 'domestic',
              region: paymentModalBooking.destination,
              destination: paymentModalBooking.destination,
              category: 'Family',
              durationNights: 4,
              durationDays: 5,
              durationLabel: paymentModalBooking.durationLabel,
              startingPriceInr: paymentModalBooking.totalAmountInr,
              priceDisplayMode: 'fixed',
              hotelCategory: '4 Star',
              mealPlan: 'MAP',
              transport: 'Private',
              transfers: 'Included',
              availability: 'Available',
              published: true,
              featured: false,
              imageUrl: COMPANY_INFO.logoUrl,
              summary: '',
              sightseeing: [],
              inclusions: [],
              exclusions: [],
              cancellationPolicy: '',
              itinerary: [],
            }
          }
          userProfile={userProfile}
          existingBookingForPayment={paymentModalBooking}
          onRequireAuth={() => undefined}
          onClose={() => setPaymentModalBooking(null)}
          onBookingCompleted={() => {
            if (firebaseUser) {
              fetchUserBookings(firebaseUser.uid).then(setBookings).catch(() => undefined);
            }
          }}
        />
      )}
    </section>
  );
};
