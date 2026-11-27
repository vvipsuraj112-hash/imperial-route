import {
  User,
  createUserWithEmailAndPassword,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  updateProfile,
} from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  OperationType,
  auth,
  db,
  handleFirestoreError,
} from '../lib/firebase';
import {
  COMPANY_INFO,
  DEFAULT_MANAGED_DESTINATIONS,
  SAMPLE_PACKAGES,
  TRAVEL_GUIDES,
} from '../data/catalog';
import {
  AgentPackageRate,
  AuthDiagnosticsInfo,
  BookingRecord,
  CouponRecord,
  EmailDeliveryStatus,
  EmailLogRecord,
  EnquiryRecord,
  EnquirySubmitResult,
  ManagedDestination,
  PaymentSubmission,
  ReviewRecord,
  TravelGuide,
  TravelPackage,
  UpiVerificationStatus,
  UserProfile,
} from '../types/travel';

export function isAdminEmail(email?: string | null): boolean {
  return Boolean(email && email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase());
}

async function generateCustomerId(): Promise<string> {
  const currentYear = new Date().getFullYear();
  const counterRef = doc(db, 'counters', `customers_${currentYear}`);
  const nextSeq = await runTransaction(db, async (tx) => {
    const snap = await tx.get(counterRef);
    if (snap.exists()) {
      const data = snap.data() as { year: number; sequence: number };
      const next = (data.sequence || 0) + 1;
      tx.update(counterRef, { year: currentYear, sequence: next });
      return next;
    }
    tx.set(counterRef, { year: currentYear, sequence: 1 });
    return 1;
  });
  return `IR-CUST-${currentYear}-${String(nextSeq).padStart(6, '0')}`;
}

async function logEmailAttempt(params: {
  userId: string;
  event: string;
  recipientEmail: string;
  subject: string;
  relatedId?: string;
  status: EmailDeliveryStatus;
  providerMessageId?: string;
  errorMessage?: string;
}): Promise<void> {
  try {
    const logId = `log_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const payload: Record<string, unknown> = {
      id: logId,
      userId: params.userId.slice(0, 128),
      event: params.event.slice(0, 60),
      recipientEmail: params.recipientEmail.slice(0, 160),
      subject: params.subject.slice(0, 200),
      status: params.status,
      provider: 'resend',
      createdAtIso: new Date().toISOString(),
      createdAt: serverTimestamp(),
    };
    if (params.relatedId) payload.relatedId = params.relatedId.slice(0, 80);
    if (params.providerMessageId) {
      payload.providerMessageId = params.providerMessageId.slice(0, 120);
    }
    if (params.errorMessage) {
      payload.errorMessage = params.errorMessage.slice(0, 300);
    }
    await setDoc(doc(db, 'emailLogs', logId), payload);
  } catch (err) {
    console.warn('Unable to store email log record:', err);
  }
}

interface ResendOutcomeDto {
  ok?: boolean;
  configured?: boolean;
  status?: EmailDeliveryStatus;
  messageId?: string;
  error?: string;
}

async function dispatchRegistrationEmails(params: {
  user: User;
  customerId: string;
  fullName: string;
  mobile: string;
  role: UserProfile['role'];
  agencyName?: string;
  registeredAtIso: string;
}): Promise<{
  registrationEmailStatus: EmailDeliveryStatus;
  welcomeEmailStatus: EmailDeliveryStatus;
  emailDeliveryNote: string;
}> {
  let registrationEmailStatus: EmailDeliveryStatus = 'Failed';
  let welcomeEmailStatus: EmailDeliveryStatus = 'Failed';
  let emailDeliveryNote = '';
  let adminMsgId: string | undefined;
  let welcomeMsgId: string | undefined;
  let adminErr: string | undefined;
  let welcomeErr: string | undefined;

  try {
    const idToken = await params.user.getIdToken();
    const res = await fetch('/api/emails/registration', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({
        customerId: params.customerId,
        fullName: params.fullName,
        mobile: params.mobile,
        role: params.role,
        agencyName: params.agencyName,
        registeredAtIso: params.registeredAtIso,
      }),
    });

    const data = (await res.json().catch(() => ({}))) as {
      configured?: boolean;
      error?: string;
      adminNotification?: ResendOutcomeDto;
      customerWelcome?: ResendOutcomeDto;
    };

    if (data.adminNotification?.status) {
      registrationEmailStatus = data.adminNotification.status;
      adminMsgId = data.adminNotification.messageId;
      adminErr = data.adminNotification.error;
    } else if (data.configured === false) {
      registrationEmailStatus = 'Not Configured';
      adminErr = data.error || 'Email service not configured.';
    } else {
      adminErr = data.error || `Server returned HTTP ${res.status}`;
    }

    if (data.customerWelcome?.status) {
      welcomeEmailStatus = data.customerWelcome.status;
      welcomeMsgId = data.customerWelcome.messageId;
      welcomeErr = data.customerWelcome.error;
    } else if (data.configured === false) {
      welcomeEmailStatus = 'Not Configured';
      welcomeErr = data.error || 'Email service not configured.';
    } else {
      welcomeErr = data.error || `Server returned HTTP ${res.status}`;
    }

    emailDeliveryNote =
      registrationEmailStatus === 'Sent'
        ? `Admin alert sent (${adminMsgId || 'accepted'}). Welcome email: ${welcomeEmailStatus}.`
        : adminErr || 'Registration email could not be sent.';
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Network error dispatching registration email.';
    registrationEmailStatus = 'Failed';
    welcomeEmailStatus = 'Failed';
    adminErr = msg;
    welcomeErr = msg;
    emailDeliveryNote = msg;
  }

  await Promise.all([
    logEmailAttempt({
      userId: params.user.uid,
      event: 'NEW_CUSTOMER_ADMIN',
      recipientEmail: BOOTSTRAPPED_ADMIN_EMAIL,
      subject: 'New Customer Registration – Imperial Route',
      relatedId: params.customerId,
      status: registrationEmailStatus,
      providerMessageId: adminMsgId,
      errorMessage: adminErr,
    }),
    logEmailAttempt({
      userId: params.user.uid,
      event: 'NEW_CUSTOMER_WELCOME',
      recipientEmail: params.user.email || BOOTSTRAPPED_ADMIN_EMAIL,
      subject: `Welcome to Imperial Route – Account Registered (${params.customerId})`,
      relatedId: params.customerId,
      status: welcomeEmailStatus,
      providerMessageId: welcomeMsgId,
      errorMessage: welcomeErr,
    }),
  ]);

  return {
    registrationEmailStatus,
    welcomeEmailStatus,
    emailDeliveryNote: emailDeliveryNote.slice(0, 300),
  };
}

export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    return snap.exists() ? (snap.data() as UserProfile) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function registerCustomerWithEmailPassword(params: {
  fullName: string;
  mobile: string;
  email: string;
  password: string;
  role: 'customer' | 'agent';
  termsAccepted: boolean;
  agencyName?: string;
  ownerName?: string;
  officeAddress?: string;
  city?: string;
  state?: string;
  gstin?: string;
  pan?: string;
  website?: string;
}): Promise<{ profile: UserProfile; verificationEmailSent: boolean }> {
  const cleanEmail = params.email.trim().toLowerCase();
  const cleanName = params.fullName.trim();
  const cleanMobile = params.mobile.trim();

  const credential = await createUserWithEmailAndPassword(auth, cleanEmail, params.password);
  const user = credential.user;

  await updateProfile(user, { displayName: cleanName.slice(0, 120) }).catch(() => undefined);

  let verificationEmailSent = false;
  try {
    await sendEmailVerification(user);
    verificationEmailSent = true;
  } catch (err) {
    console.warn('Verification email could not be queued immediately:', err);
  }

  const safeRole: UserProfile['role'] = params.role === 'agent' ? 'agent' : 'customer';
  const safeAgentStatus: UserProfile['agentStatus'] =
    safeRole === 'agent' ? 'pending' : 'none';
  const registeredAtIso = new Date().toISOString();
  const customerId = await generateCustomerId();

  const newProfile: Record<string, unknown> = {
    uid: user.uid,
    customerId,
    email: cleanEmail.slice(0, 160),
    fullName: cleanName.slice(0, 120),
    mobile: cleanMobile.slice(0, 24),
    role: safeRole,
    agentStatus: safeAgentStatus,
    authProvider: 'password',
    emailVerified: Boolean(user.emailVerified),
    registeredAtIso,
    registrationEmailStatus: 'Pending',
    welcomeEmailStatus: 'Pending',
    emailDeliveryNote: 'Dispatching registration emails...',
    termsAccepted: Boolean(params.termsAccepted),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (safeRole === 'agent') {
    if (params.agencyName) newProfile.agencyName = params.agencyName.trim().slice(0, 140);
    if (params.ownerName) newProfile.ownerName = params.ownerName.trim().slice(0, 120);
    if (params.officeAddress) newProfile.officeAddress = params.officeAddress.trim().slice(0, 300);
    if (params.city) newProfile.city = params.city.trim().slice(0, 80);
    if (params.state) newProfile.state = params.state.trim().slice(0, 80);
    if (params.gstin) newProfile.gstin = params.gstin.trim().toUpperCase().slice(0, 20);
    if (params.pan) newProfile.pan = params.pan.trim().toUpperCase().slice(0, 20);
    if (params.website) newProfile.website = params.website.trim().slice(0, 160);
  }

  try {
    await setDoc(doc(db, 'users', user.uid), newProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `users/${user.uid}`);
  }

  const emailStatus = await dispatchRegistrationEmails({
    user,
    customerId,
    fullName: cleanName,
    mobile: cleanMobile,
    role: safeRole,
    agencyName: params.agencyName,
    registeredAtIso,
  });

  await updateDoc(doc(db, 'users', user.uid), {
    registrationEmailStatus: emailStatus.registrationEmailStatus,
    welcomeEmailStatus: emailStatus.welcomeEmailStatus,
    emailDeliveryNote: emailStatus.emailDeliveryNote,
    updatedAt: serverTimestamp(),
  }).catch(() => undefined);

  const finalProfile: UserProfile = {
    ...(newProfile as unknown as UserProfile),
    registrationEmailStatus: emailStatus.registrationEmailStatus,
    welcomeEmailStatus: emailStatus.welcomeEmailStatus,
    emailDeliveryNote: emailStatus.emailDeliveryNote,
  };

  return { profile: finalProfile, verificationEmailSent };
}

export async function loginCustomerWithEmailPassword(
  email: string,
  password: string
): Promise<UserProfile | null> {
  const credential = await signInWithEmailAndPassword(auth, email.trim().toLowerCase(), password);
  const user = credential.user;
  const profile = await getUserProfile(user.uid);
  if (profile && profile.emailVerified !== user.emailVerified) {
    await updateDoc(doc(db, 'users', user.uid), {
      emailVerified: Boolean(user.emailVerified),
      updatedAt: serverTimestamp(),
    }).catch(() => undefined);
    return { ...profile, emailVerified: Boolean(user.emailVerified) };
  }
  return profile;
}

export async function sendCustomerPasswordReset(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, email.trim().toLowerCase());
}

export async function resendCustomerVerificationEmail(): Promise<void> {
  if (!auth.currentUser) {
    throw new Error('Please sign in first to request a verification email.');
  }
  await sendEmailVerification(auth.currentUser);
}

export async function refreshCustomerVerificationStatus(): Promise<boolean> {
  if (!auth.currentUser) return false;
  await reload(auth.currentUser);
  const verified = Boolean(auth.currentUser.emailVerified);
  if (verified) {
    await updateDoc(doc(db, 'users', auth.currentUser.uid), {
      emailVerified: true,
      updatedAt: serverTimestamp(),
    }).catch(() => undefined);
  }
  return verified;
}

export async function createOrUpdateUserProfile(
  uid: string,
  payload: Omit<UserProfile, 'uid' | 'createdAt' | 'updatedAt'>
): Promise<UserProfile> {
  const path = `users/${uid}`;
  try {
    const existing = await getDoc(doc(db, 'users', uid));
    if (!existing.exists()) {
      const safeRole = isAdminEmail(payload.email)
        ? 'admin'
        : payload.role === 'agent'
        ? 'agent'
        : 'customer';
      const safeAgentStatus =
        safeRole === 'agent' ? 'pending' : 'none';
      const registeredAtIso = new Date().toISOString();
      const customerId = await generateCustomerId();

      const newProfile: Record<string, unknown> = {
        uid,
        customerId,
        email: payload.email.slice(0, 160),
        fullName: payload.fullName.slice(0, 120),
        mobile: payload.mobile.slice(0, 24),
        role: safeRole,
        agentStatus: safeAgentStatus,
        authProvider: payload.authProvider || 'google',
        emailVerified: Boolean(auth.currentUser?.emailVerified),
        registeredAtIso,
        registrationEmailStatus: 'Pending',
        welcomeEmailStatus: 'Pending',
        termsAccepted: Boolean(payload.termsAccepted),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      if (payload.agencyName) newProfile.agencyName = payload.agencyName.slice(0, 140);
      if (payload.ownerName) newProfile.ownerName = payload.ownerName.slice(0, 120);
      if (payload.officeAddress) newProfile.officeAddress = payload.officeAddress.slice(0, 300);
      if (payload.city) newProfile.city = payload.city.slice(0, 80);
      if (payload.state) newProfile.state = payload.state.slice(0, 80);
      if (payload.gstin) newProfile.gstin = payload.gstin.slice(0, 20);
      if (payload.pan) newProfile.pan = payload.pan.slice(0, 20);
      if (payload.website) newProfile.website = payload.website.slice(0, 160);

      await setDoc(doc(db, 'users', uid), newProfile);

      if (auth.currentUser) {
        const emailStatus = await dispatchRegistrationEmails({
          user: auth.currentUser,
          customerId,
          fullName: payload.fullName,
          mobile: payload.mobile,
          role: safeRole,
          agencyName: payload.agencyName,
          registeredAtIso,
        });
        await updateDoc(doc(db, 'users', uid), {
          registrationEmailStatus: emailStatus.registrationEmailStatus,
          welcomeEmailStatus: emailStatus.welcomeEmailStatus,
          emailDeliveryNote: emailStatus.emailDeliveryNote,
          updatedAt: serverTimestamp(),
        }).catch(() => undefined);

        return {
          ...(newProfile as unknown as UserProfile),
          ...emailStatus,
        };
      }

      return { ...newProfile, uid } as unknown as UserProfile;
    } else {
      const updateData: Record<string, unknown> = {
        fullName: payload.fullName.slice(0, 120),
        mobile: payload.mobile.slice(0, 24),
        emailVerified: Boolean(auth.currentUser?.emailVerified),
        updatedAt: serverTimestamp(),
      };
      if (payload.agencyName !== undefined) updateData.agencyName = payload.agencyName.slice(0, 140);
      if (payload.ownerName !== undefined) updateData.ownerName = payload.ownerName.slice(0, 120);
      if (payload.officeAddress !== undefined) updateData.officeAddress = payload.officeAddress.slice(0, 300);
      if (payload.city !== undefined) updateData.city = payload.city.slice(0, 80);
      if (payload.state !== undefined) updateData.state = payload.state.slice(0, 80);
      if (payload.gstin !== undefined) updateData.gstin = payload.gstin.slice(0, 20);
      if (payload.pan !== undefined) updateData.pan = payload.pan.slice(0, 20);
      if (payload.website !== undefined) updateData.website = payload.website.slice(0, 160);

      await updateDoc(doc(db, 'users', uid), updateData);
      const updated = await getDoc(doc(db, 'users', uid));
      return updated.data() as UserProfile;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchPublishedPackages(): Promise<TravelPackage[]> {
  const path = 'packages';
  try {
    const q = query(collection(db, path), where('published', '==', true));
    const snap = await getDocs(q);
    if (snap.empty) {
      return SAMPLE_PACKAGES;
    }
    const dbMap = new Map<string, TravelPackage>();
    snap.forEach((d) => {
      dbMap.set(d.id, d.data() as TravelPackage);
    });
    // Merge sample catalogue with admin-updated Firestore packages so every region stays rich
    const merged = SAMPLE_PACKAGES.map((pkg) => dbMap.get(pkg.id) || pkg);
    dbMap.forEach((pkg, id) => {
      if (!SAMPLE_PACKAGES.some((s) => s.id === id)) {
        merged.unshift(pkg);
      }
    });
    return merged;
  } catch (error) {
    console.warn('Falling back to sample catalogue:', error);
    return SAMPLE_PACKAGES;
  }
}

export async function fetchAllPackagesAdmin(): Promise<TravelPackage[]> {
  const path = 'packages';
  try {
    const snap = await getDocs(collection(db, path));
    const dbMap = new Map<string, TravelPackage>();
    snap.forEach((d) => dbMap.set(d.id, d.data() as TravelPackage));
    const merged = SAMPLE_PACKAGES.map((pkg) => dbMap.get(pkg.id) || pkg);
    dbMap.forEach((pkg, id) => {
      if (!SAMPLE_PACKAGES.some((s) => s.id === id)) {
        merged.unshift(pkg);
      }
    });
    return merged;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function savePackageAdmin(pkg: TravelPackage): Promise<void> {
  const path = `packages/${pkg.id}`;
  try {
    const payload: Record<string, unknown> = {
      id: pkg.id.slice(0, 128),
      slug: pkg.slug.slice(0, 128),
      title: pkg.title.slice(0, 140),
      scope: pkg.scope,
      region: pkg.region.slice(0, 100),
      destination: pkg.destination.slice(0, 140),
      category: pkg.category,
      durationNights: Number(pkg.durationNights),
      durationDays: Number(pkg.durationDays),
      durationLabel: pkg.durationLabel.slice(0, 40),
      startingPriceInr: Math.max(0, Number(pkg.startingPriceInr) || 0),
      priceDisplayMode: pkg.priceDisplayMode,
      hotelCategory: pkg.hotelCategory,
      mealPlan: pkg.mealPlan,
      transport: pkg.transport,
      transfers: pkg.transfers,
      availability: pkg.availability,
      published: Boolean(pkg.published),
      featured: Boolean(pkg.featured),
      imageUrl: pkg.imageUrl.slice(0, 300),
      summary: pkg.summary.slice(0, 600),
      sightseeing: pkg.sightseeing.slice(0, 15).map((s) => s.slice(0, 120)),
      inclusions: pkg.inclusions.slice(0, 15).map((s) => s.slice(0, 180)),
      exclusions: pkg.exclusions.slice(0, 15).map((s) => s.slice(0, 180)),
      cancellationPolicy: pkg.cancellationPolicy.slice(0, 600),
      itinerary: pkg.itinerary.slice(0, 15),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'packages', pkg.id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deletePackageAdmin(packageId: string): Promise<void> {
  const path = `packages/${packageId}`;
  try {
    await deleteDoc(doc(db, 'packages', packageId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// Confidential B2B Rate Access — protected by Firestore rules (approved agents & admin only)
export async function fetchAgentRateForPackage(packageId: string): Promise<AgentPackageRate | null> {
  const path = `agentRates/${packageId}`;
  try {
    const snap = await getDoc(doc(db, 'agentRates', packageId));
    return snap.exists() ? (snap.data() as AgentPackageRate) : null;
  } catch (error) {
    // Non-agents or unauthenticated users cannot read agentRates; return null gracefully if denied
    if (error instanceof Error && error.message.toLowerCase().includes('permission')) {
      return null;
    }
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchAllAgentRatesAdmin(): Promise<Record<string, AgentPackageRate>> {
  const path = 'agentRates';
  try {
    const snap = await getDocs(collection(db, path));
    const map: Record<string, AgentPackageRate> = {};
    snap.forEach((d) => {
      map[d.id] = d.data() as AgentPackageRate;
    });
    return map;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveAgentRateAdmin(rate: AgentPackageRate): Promise<void> {
  const path = `agentRates/${rate.packageId}`;
  try {
    await setDoc(doc(db, 'agentRates', rate.packageId), {
      packageId: rate.packageId,
      b2bRateInr: Math.max(0, Number(rate.b2bRateInr)),
      commissionNote: rate.commissionNote.slice(0, 200),
      minPax: Math.max(1, Number(rate.minPax) || 2),
      validUntil: rate.validUntil.slice(0, 40),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// Atomic Backend Sequential Booking ID Generator: IR-YYYY-000001
export async function createBookingWithAtomicId(
  input: Omit<
    BookingRecord,
    'bookingId' | 'paymentStatus' | 'bookingStatus' | 'amountPaidInr' | 'balanceAmountInr' | 'createdAt' | 'updatedAt'
  >
): Promise<BookingRecord> {
  const currentYear = new Date().getFullYear();
  const counterRef = doc(db, 'counters', `bookings_${currentYear}`);

  try {
    const createdBooking = await runTransaction(db, async (tx) => {
      const counterSnap = await tx.get(counterRef);
      let nextSeq = 1;
      if (counterSnap.exists()) {
        const data = counterSnap.data() as { year: number; sequence: number };
        nextSeq = (data.sequence || 0) + 1;
        tx.update(counterRef, { year: currentYear, sequence: nextSeq });
      } else {
        tx.set(counterRef, { year: currentYear, sequence: 1 });
      }

      const padded = String(nextSeq).padStart(6, '0');
      const bookingId = `IR-${currentYear}-${padded}`;
      const bookingRef = doc(db, 'bookings', bookingId);

      const bookingPayload: Record<string, unknown> = {
        bookingId,
        userId: input.userId,
        channel: input.channel,
        packageId: input.packageId,
        packageTitle: input.packageTitle.slice(0, 140),
        destination: input.destination.slice(0, 140),
        durationLabel: input.durationLabel.slice(0, 40),
        travelDate: input.travelDate.slice(0, 32),
        returnDate: input.returnDate.slice(0, 32),
        adults: Number(input.adults),
        children: Number(input.children),
        roomConfig: input.roomConfig.slice(0, 100),
        leadName: input.leadName.slice(0, 120),
        mobile: input.mobile.slice(0, 24),
        email: input.email.slice(0, 160),
        totalAmountInr: Math.max(0, Number(input.totalAmountInr)),
        amountPaidInr: 0,
        balanceAmountInr: Math.max(0, Number(input.totalAmountInr)),
        discountInr: Math.max(0, Number(input.discountInr || 0)),
        paymentStatus: 'Pending',
        bookingStatus: 'Pending',
        termsAccepted: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      if (input.agencyName) bookingPayload.agencyName = input.agencyName.slice(0, 140);
      if (typeof input.rooms === 'number' && input.rooms > 0) bookingPayload.rooms = Number(input.rooms);
      if (input.childAges) bookingPayload.childAges = input.childAges.slice(0, 100);
      if (input.tripType) bookingPayload.tripType = input.tripType.slice(0, 40);
      if (input.budgetRange) bookingPayload.budgetRange = input.budgetRange.slice(0, 80);
      if (input.specialRequirements) bookingPayload.specialRequirements = input.specialRequirements.slice(0, 600);
      if (input.couponCode) bookingPayload.couponCode = input.couponCode.slice(0, 40);

      tx.set(bookingRef, bookingPayload);

      return {
        ...bookingPayload,
        bookingId,
      } as unknown as BookingRecord;
    });

    // Trigger notification dispatch receipt
    fetch('/api/notifications/dispatch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        event: 'BOOKING_CREATED',
        recipientEmail: input.email,
        bookingId: createdBooking.bookingId,
        summary: `New ${input.channel} booking created for ${input.packageTitle}`,
      }),
    }).catch(() => undefined);

    return createdBooking;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'bookings');
  }
}

export async function reconcileVerifiedPayment(params: {
  booking: BookingRecord;
  amountPaidNowInr: number;
  orderId: string;
  paymentTransactionId: string;
  paymentSignature: string;
  paymentMethod: string;
}): Promise<BookingRecord> {
  const { booking, amountPaidNowInr, orderId, paymentTransactionId, paymentSignature, paymentMethod } = params;
  const path = `bookings/${booking.bookingId}`;

  const totalPaid = Math.min(booking.totalAmountInr, (booking.amountPaidInr || 0) + amountPaidNowInr);
  const balance = Math.max(0, booking.totalAmountInr - totalPaid);
  const paymentStatus =
    balance === 0 ? 'Fully Paid' : (booking.amountPaidInr || 0) === 0 ? 'Advance Paid' : 'Partially Paid';

  try {
    await updateDoc(doc(db, 'bookings', booking.bookingId), {
      amountPaidInr: totalPaid,
      balanceAmountInr: balance,
      paymentStatus,
      bookingStatus: 'Confirmed',
      paymentOrderId: orderId.slice(0, 120),
      paymentTransactionId: paymentTransactionId.slice(0, 120),
      paymentSignature: paymentSignature.slice(0, 200),
      paymentMethod: paymentMethod.slice(0, 60),
      updatedAt: serverTimestamp(),
    });

    fetch('/api/notifications/dispatch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        event: 'PAYMENT_VERIFIED',
        recipientEmail: booking.email,
        bookingId: booking.bookingId,
        summary: `Verified payment of INR ${amountPaidNowInr} (${paymentStatus})`,
      }),
    }).catch(() => undefined);

    return {
      ...booking,
      amountPaidInr: totalPaid,
      balanceAmountInr: balance,
      paymentStatus,
      bookingStatus: 'Confirmed',
      paymentOrderId: orderId,
      paymentTransactionId,
      paymentSignature,
      paymentMethod,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function requestBookingCancellation(bookingId: string): Promise<void> {
  const path = `bookings/${bookingId}`;
  try {
    await updateDoc(doc(db, 'bookings', bookingId), {
      bookingStatus: 'Cancellation Requested',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchUserBookings(uid: string): Promise<BookingRecord[]> {
  const path = 'bookings';
  try {
    const q = query(collection(db, path), where('userId', '==', uid));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as BookingRecord);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllBookingsAdmin(): Promise<BookingRecord[]> {
  const path = 'bookings';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as BookingRecord);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateBookingAdmin(
  bookingId: string,
  updates: Partial<Pick<BookingRecord, 'bookingStatus' | 'paymentStatus' | 'amountPaidInr' | 'balanceAmountInr'>>
): Promise<void> {
  const path = `bookings/${bookingId}`;
  try {
    await updateDoc(doc(db, 'bookings', bookingId), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchAllUsersAdmin(): Promise<UserProfile[]> {
  const path = 'users';
  try {
    const snap = await getDocs(collection(db, path));
    return snap.docs.map((d) => d.data() as UserProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateAgentStatusAdmin(
  uid: string,
  agentStatus: UserProfile['agentStatus'],
  creditLimit?: number
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const updateData: Record<string, unknown> = {
      agentStatus,
      updatedAt: serverTimestamp(),
    };
    if (typeof creditLimit === 'number') {
      updateData.creditLimit = Math.max(0, creditLimit);
    }
    await updateDoc(doc(db, 'users', uid), updateData);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function submitEnquiry(
  enquiry: Omit<EnquiryRecord, 'id' | 'userId' | 'status' | 'createdAt'>
): Promise<EnquirySubmitResult> {
  const path = 'enquiries';
  try {
    const uid = auth.currentUser?.uid || 'guest';
    const docRef = doc(collection(db, path));
    const dateStamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const enquiryCode =
      enquiry.enquiryCode || `INQ-${dateStamp}-${docRef.id.slice(0, 6).toUpperCase()}`;
    const submittedAtIso = new Date().toISOString();

    let emailNotificationStatus: EmailDeliveryStatus = 'Failed';
    let emailMessageId: string | undefined;
    let emailDeliveryError: string | undefined;

    try {
      const emailRes = await fetch('/api/emails/enquiry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          enquiryCode,
          type: enquiry.type,
          name: enquiry.name,
          email: enquiry.email,
          mobile: enquiry.mobile,
          destination: enquiry.destination,
          packageTitle: enquiry.packageTitle,
          travelDate: enquiry.travelDate,
          travellers: enquiry.travellers,
          budget: enquiry.budget,
          message: enquiry.message,
          source: enquiry.source || enquiry.type,
          submittedAtIso,
        }),
      });
      const data = (await emailRes.json().catch(() => ({}))) as {
        configured?: boolean;
        error?: string;
        adminNotification?: ResendOutcomeDto;
      };

      if (data.adminNotification?.status) {
        emailNotificationStatus = data.adminNotification.status;
        emailMessageId = data.adminNotification.messageId;
        emailDeliveryError = data.adminNotification.error;
      } else if (data.configured === false) {
        emailNotificationStatus = 'Not Configured';
        emailDeliveryError = data.error || 'Email service not configured.';
      } else {
        emailNotificationStatus = 'Failed';
        emailDeliveryError = data.error || `Email dispatch failed (HTTP ${emailRes.status}).`;
      }
    } catch (err) {
      emailNotificationStatus = 'Failed';
      emailDeliveryError =
        err instanceof Error ? err.message : 'Network error sending enquiry email.';
    }

    const payload: Record<string, unknown> = {
      userId: uid,
      enquiryCode: enquiryCode.slice(0, 40),
      type: enquiry.type,
      name: enquiry.name.slice(0, 120),
      email: enquiry.email.slice(0, 160),
      mobile: enquiry.mobile.slice(0, 24),
      destination: enquiry.destination.slice(0, 140),
      message: enquiry.message.slice(0, 1200),
      status: 'New',
      submittedAtIso,
      emailNotificationStatus,
      createdAt: serverTimestamp(),
    };
    if (enquiry.packageTitle) payload.packageTitle = enquiry.packageTitle.slice(0, 140);
    if (enquiry.scope) payload.scope = enquiry.scope.slice(0, 40);
    if (enquiry.source) payload.source = enquiry.source.slice(0, 80);
    if (enquiry.travelDate) payload.travelDate = enquiry.travelDate.slice(0, 40);
    if (enquiry.travellers) payload.travellers = enquiry.travellers.slice(0, 60);
    if (enquiry.budget) payload.budget = enquiry.budget.slice(0, 60);
    if (emailMessageId) payload.emailMessageId = emailMessageId.slice(0, 120);
    if (emailDeliveryError) payload.emailDeliveryError = emailDeliveryError.slice(0, 300);

    await setDoc(docRef, payload);

    await logEmailAttempt({
      userId: uid,
      event: `ENQUIRY_${enquiry.type.toUpperCase()}`,
      recipientEmail: BOOTSTRAPPED_ADMIN_EMAIL,
      subject: `New Enquiry (${enquiryCode}) – ${enquiry.destination.slice(0, 80)}`,
      relatedId: enquiryCode,
      status: emailNotificationStatus,
      providerMessageId: emailMessageId,
      errorMessage: emailDeliveryError,
    });

    return {
      id: docRef.id,
      enquiryCode,
      emailNotificationStatus,
      emailMessageId,
      emailDeliveryError,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchAllEnquiriesAdmin(): Promise<EnquiryRecord[]> {
  const path = 'enquiries';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as EnquiryRecord) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllEmailLogsAdmin(): Promise<EmailLogRecord[]> {
  const path = 'emailLogs';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ ...(d.data() as EmailLogRecord), id: d.id }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAuthDiagnostics(): Promise<AuthDiagnosticsInfo> {
  const res = await fetch('/api/auth/diagnostics');
  if (!res.ok) {
    throw new Error('Unable to load auth & email diagnostics.');
  }
  return (await res.json()) as AuthDiagnosticsInfo;
}

export async function updateEnquiryAdmin(
  enquiryId: string,
  status: EnquiryRecord['status'],
  adminNotes: string
): Promise<void> {
  const path = `enquiries/${enquiryId}`;
  try {
    await updateDoc(doc(db, 'enquiries', enquiryId), {
      status,
      adminNotes: adminNotes.slice(0, 600),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchPublishedReviews(): Promise<ReviewRecord[]> {
  const path = 'reviews';
  try {
    const q = query(collection(db, path), where('status', '==', 'Published'));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as ReviewRecord) }));
  } catch (error) {
    console.warn('Unable to load reviews:', error);
    return [];
  }
}

export async function fetchAllReviewsAdmin(): Promise<ReviewRecord[]> {
  const path = 'reviews';
  try {
    const snap = await getDocs(collection(db, path));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as ReviewRecord) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function submitCustomerReview(review: {
  bookingId: string;
  authorName: string;
  destination: string;
  rating: number;
  comment: string;
}): Promise<void> {
  const path = 'reviews';
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Please sign in to submit a verified review.');
  try {
    await addDoc(collection(db, path), {
      userId: uid,
      bookingId: review.bookingId.slice(0, 40),
      authorName: review.authorName.slice(0, 100),
      destination: review.destination.slice(0, 120),
      rating: Math.min(5, Math.max(1, Number(review.rating))),
      comment: review.comment.slice(0, 800),
      status: 'Pending',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateReviewStatusAdmin(
  reviewId: string,
  status: ReviewRecord['status']
): Promise<void> {
  const path = `reviews/${reviewId}`;
  try {
    await updateDoc(doc(db, 'reviews', reviewId), { status });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchActiveCoupons(): Promise<CouponRecord[]> {
  const path = 'coupons';
  try {
    const q = query(collection(db, path), where('active', '==', true));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as CouponRecord) }));
  } catch (error) {
    console.warn('Unable to load coupons:', error);
    return [];
  }
}

export async function fetchAllCouponsAdmin(): Promise<CouponRecord[]> {
  const path = 'coupons';
  try {
    const snap = await getDocs(collection(db, path));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as CouponRecord) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveCouponAdmin(coupon: CouponRecord): Promise<void> {
  const id = coupon.code.toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  const path = `coupons/${id}`;
  try {
    await setDoc(doc(db, 'coupons', id), {
      code: id.slice(0, 32),
      discountPercent: Math.min(80, Math.max(1, Number(coupon.discountPercent))),
      maxDiscountInr: Math.max(0, Number(coupon.maxDiscountInr)),
      description: coupon.description.slice(0, 240),
      active: Boolean(coupon.active),
      validUntil: coupon.validUntil.slice(0, 32),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchPublishedBlogs(): Promise<TravelGuide[]> {
  const path = 'blogs';
  try {
    const q = query(collection(db, path), where('published', '==', true));
    const snap = await getDocs(q);
    if (snap.empty) return TRAVEL_GUIDES;
    return snap.docs.map((d) => ({ ...(d.data() as TravelGuide), id: d.id }));
  } catch (error) {
    console.warn('Falling back to editorial guides:', error);
    return TRAVEL_GUIDES;
  }
}

// ---------------------------------------------------------------------------
// Image Compression & Server Upload Helper
// ---------------------------------------------------------------------------
async function fileToCompressedDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Unsupported image format.'));
      img.onload = () => {
        const maxDim = 1280;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export async function uploadImageFile(
  file: File,
  folder: 'destinations' | 'packages' | 'upi'
): Promise<string> {
  const dataUrl = await fileToCompressedDataUrl(file);
  const res = await fetch('/api/uploads/image', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ dataUrl, folder }),
  });
  const data = (await res.json()) as { url?: string; error?: string };
  if (!res.ok || !data.url) {
    throw new Error(data.error || 'Failed to upload image.');
  }
  return data.url;
}

// ---------------------------------------------------------------------------
// Managed Destinations (Admin-editable + 65 Domestic & International defaults)
// ---------------------------------------------------------------------------
export async function fetchActiveDestinations(): Promise<ManagedDestination[]> {
  const path = 'destinations';
  try {
    const snap = await getDocs(query(collection(db, path), where('active', '==', true)));
    if (snap.empty) {
      return DEFAULT_MANAGED_DESTINATIONS;
    }
    const dbMap = new Map<string, ManagedDestination>();
    snap.forEach((d) => {
      dbMap.set(d.id, d.data() as ManagedDestination);
    });
    const merged = DEFAULT_MANAGED_DESTINATIONS.map((dest) => dbMap.get(dest.id) || dest).filter(
      (dest) => dest.active !== false
    );
    dbMap.forEach((dest, id) => {
      if (!DEFAULT_MANAGED_DESTINATIONS.some((d) => d.id === id) && dest.active) {
        merged.unshift(dest);
      }
    });
    return merged;
  } catch (error) {
    console.warn('Falling back to default destinations:', error);
    return DEFAULT_MANAGED_DESTINATIONS;
  }
}

export async function fetchAllDestinationsAdmin(): Promise<ManagedDestination[]> {
  const path = 'destinations';
  try {
    const snap = await getDocs(collection(db, path));
    const dbMap = new Map<string, ManagedDestination>();
    snap.forEach((d) => dbMap.set(d.id, d.data() as ManagedDestination));
    const merged = DEFAULT_MANAGED_DESTINATIONS.map((dest) => dbMap.get(dest.id) || dest).filter(
      (dest) => dest.active !== false
    );
    dbMap.forEach((dest, id) => {
      if (!DEFAULT_MANAGED_DESTINATIONS.some((d) => d.id === id) && dest.active !== false) {
        merged.unshift(dest);
      }
    });
    return merged;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveDestinationAdmin(dest: ManagedDestination): Promise<void> {
  const path = `destinations/${dest.id}`;
  try {
    const payload = {
      id: dest.id.slice(0, 128),
      name: dest.name.slice(0, 100),
      scope: dest.scope,
      region: dest.region.slice(0, 100),
      highlights: dest.highlights.slice(0, 15).map((h) => h.slice(0, 80)),
      description: dest.description.slice(0, 500),
      imageUrl: dest.imageUrl.slice(0, 300),
      featured: Boolean(dest.featured),
      active: Boolean(dest.active),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'destinations', dest.id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteDestinationAdmin(dest: ManagedDestination): Promise<void> {
  const path = `destinations/${dest.id}`;
  try {
    const isDefault = DEFAULT_MANAGED_DESTINATIONS.some((d) => d.id === dest.id);
    if (isDefault) {
      await setDoc(doc(db, 'destinations', dest.id), {
        id: dest.id,
        name: dest.name.slice(0, 100),
        scope: dest.scope,
        region: dest.region.slice(0, 100),
        highlights: dest.highlights.slice(0, 15).map((h) => h.slice(0, 80)),
        description: dest.description.slice(0, 500),
        imageUrl: dest.imageUrl.slice(0, 300),
        featured: false,
        active: false,
        updatedAt: serverTimestamp(),
      });
    } else {
      await deleteDoc(doc(db, 'destinations', dest.id));
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function seedDefaultDestinationsAdmin(): Promise<void> {
  for (const dest of DEFAULT_MANAGED_DESTINATIONS) {
    await saveDestinationAdmin(dest);
  }
}

// ---------------------------------------------------------------------------
// Manual UPI / QR Payment Proof Submissions & Admin Verification
// ---------------------------------------------------------------------------
export async function submitManualUpiPaymentProof(params: {
  booking: BookingRecord;
  claimedAmountInr: number;
  paymentMethod: 'UPI Payment' | 'Scan & Pay QR Code';
  utrNumber: string;
  screenshotUrl: string;
}): Promise<{ submission: PaymentSubmission; booking: BookingRecord }> {
  const { booking, claimedAmountInr, paymentMethod, utrNumber, screenshotUrl } = params;
  const uid = auth.currentUser?.uid || booking.userId;
  const submissionId = `upi_${booking.bookingId}_${Date.now()}`;
  const cleanUtr = utrNumber.trim().slice(0, 80);
  const cleanScreenshot = screenshotUrl.trim().slice(0, 300);
  const cleanClaimed = Math.max(1, Math.round(claimedAmountInr));

  try {
    const submissionPayload = {
      id: submissionId,
      bookingId: booking.bookingId,
      userId: uid,
      customerName: booking.leadName.slice(0, 120),
      customerEmail: booking.email.slice(0, 160),
      destination: booking.destination.slice(0, 140),
      packageTitle: booking.packageTitle.slice(0, 140),
      totalAmountInr: booking.totalAmountInr,
      claimedAmountInr: cleanClaimed,
      verifiedAmountInr: 0,
      paymentMethod,
      upiId: COMPANY_INFO.upiId,
      utrNumber: cleanUtr,
      screenshotUrl: cleanScreenshot,
      verificationStatus: 'Pending' as const,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(doc(db, 'paymentSubmissions', submissionId), submissionPayload);

    // IMPORTANT: Never auto-approve payment or booking status here.
    await updateDoc(doc(db, 'bookings', booking.bookingId), {
      paymentStatus: 'Verification Pending',
      paymentMethod: paymentMethod.slice(0, 60),
      upiUtrNumber: cleanUtr,
      paymentScreenshotUrl: cleanScreenshot,
      claimedAmountInr: cleanClaimed,
      updatedAt: serverTimestamp(),
    });

    fetch('/api/notifications/dispatch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        event: 'UPI_PROOF_SUBMITTED',
        recipientEmail: BOOTSTRAPPED_ADMIN_EMAIL,
        bookingId: booking.bookingId,
        summary: `Manual ${paymentMethod} proof submitted (UTR: ${cleanUtr}, Claimed: INR ${cleanClaimed}) — pending admin verification.`,
      }),
    }).catch(() => undefined);

    const updatedBooking: BookingRecord = {
      ...booking,
      paymentStatus: 'Verification Pending',
      paymentMethod,
      upiUtrNumber: cleanUtr,
      paymentScreenshotUrl: cleanScreenshot,
      claimedAmountInr: cleanClaimed,
    };

    return {
      submission: submissionPayload as unknown as PaymentSubmission,
      booking: updatedBooking,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `paymentSubmissions/${submissionId}`);
  }
}

export async function fetchAllPaymentSubmissionsAdmin(): Promise<PaymentSubmission[]> {
  const path = 'paymentSubmissions';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as PaymentSubmission);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchUserPaymentSubmissions(uid: string): Promise<PaymentSubmission[]> {
  const path = 'paymentSubmissions';
  try {
    const q = query(collection(db, path), where('userId', '==', uid));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as PaymentSubmission);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function verifyPaymentSubmissionAdmin(params: {
  submission: PaymentSubmission;
  booking?: BookingRecord;
  verificationStatus: UpiVerificationStatus;
  verifiedAmountInr: number;
  adminNotes?: string;
}): Promise<void> {
  const { submission, booking, verificationStatus, verifiedAmountInr, adminNotes } = params;
  const subPath = `paymentSubmissions/${submission.id}`;
  const bookingPath = `bookings/${submission.bookingId}`;

  try {
    const safeVerifiedAmount =
      verificationStatus === 'Failed' || verificationStatus === 'Pending'
        ? 0
        : Math.max(0, Math.round(verifiedAmountInr));

    await updateDoc(doc(db, 'paymentSubmissions', submission.id), {
      verificationStatus,
      verifiedAmountInr: safeVerifiedAmount,
      adminNotes: (adminNotes || '').slice(0, 400),
      updatedAt: serverTimestamp(),
    });

    const targetBooking =
      booking ||
      ((await getDoc(doc(db, 'bookings', submission.bookingId))).data() as BookingRecord | undefined);

    if (targetBooking) {
      let nextPaid = targetBooking.amountPaidInr || 0;
      let nextBalance = targetBooking.balanceAmountInr;
      let nextPaymentStatus = targetBooking.paymentStatus;
      let nextBookingStatus = targetBooking.bookingStatus;

      if (verificationStatus === 'Paid' || verificationStatus === 'Partially Paid') {
        nextPaid = Math.min(targetBooking.totalAmountInr, (targetBooking.amountPaidInr || 0) + safeVerifiedAmount);
        nextBalance = Math.max(0, targetBooking.totalAmountInr - nextPaid);
        nextPaymentStatus =
          verificationStatus === 'Paid' && nextBalance === 0
            ? 'Fully Paid'
            : nextBalance === 0
            ? 'Fully Paid'
            : 'Partially Paid';
        nextBookingStatus = nextPaid > 0 ? 'Confirmed' : targetBooking.bookingStatus;
      } else if (verificationStatus === 'Failed') {
        nextPaymentStatus = 'Failed';
      } else {
        nextPaymentStatus = 'Pending';
      }

      await updateDoc(doc(db, 'bookings', submission.bookingId), {
        amountPaidInr: nextPaid,
        balanceAmountInr: nextBalance,
        paymentStatus: nextPaymentStatus,
        bookingStatus: nextBookingStatus,
        paymentTransactionId: submission.utrNumber,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${subPath} -> ${bookingPath}`);
  }
}
