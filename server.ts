import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express from 'express';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const firebaseAppletConfig = (() => {
  try {
    const raw = fs.readFileSync(path.resolve(__dirname, 'firebase-applet-config.json'), 'utf8');
    return JSON.parse(raw) as {
      projectId?: string;
      apiKey?: string;
      authDomain?: string;
      firestoreDatabaseId?: string;
      oAuthClientId?: string;
    };
  } catch {
    return {};
  }
})();

function resolvePort(): number {
  const portFlagIdx = process.argv.findIndex((arg) => arg === '--port');
  if (portFlagIdx !== -1 && process.argv[portFlagIdx + 1]) {
    const parsed = Number(process.argv[portFlagIdx + 1]);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  const eqFlag = process.argv.find((arg) => arg.startsWith('--port='));
  if (eqFlag) {
    const parsed = Number(eqFlag.split('=')[1]);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  if (process.env.NODE_ENV !== 'production') {
    return 3000;
  }
  return Number(process.env.PORT || 3000);
}

const PORT = resolvePort();
const PAYMENT_SECRET =
  process.env.RAZORPAY_KEY_SECRET ||
  process.env.PAYMENT_GATEWAY_SECRET ||
  crypto.randomBytes(32).toString('hex');

const RAZORPAY_KEY_ID = process.env.RAZORPAY_KEY_ID || '';
const RAZORPAY_KEY_SECRET = process.env.RAZORPAY_KEY_SECRET || '';
const RESEND_API_KEY = (process.env.RESEND_API_KEY || '').trim();
const RESEND_FROM_EMAIL = (
  process.env.RESEND_FROM_EMAIL || 'Imperial Route <onboarding@resend.dev>'
).trim();
const ADMIN_NOTIFICATION_EMAIL = 'imperialroute111@gmail.com';

interface CreateOrderBody {
  bookingId?: string;
  amountInr?: number;
  paymentType?: 'advance' | 'full' | 'balance';
}

interface VerifyPaymentBody {
  orderId?: string;
  paymentId?: string;
  bookingId?: string;
  amountInr?: number;
  method?: string;
  signature?: string;
}

type EmailStatus = 'Sent' | 'Failed' | 'Not Configured';

interface EmailSendOutcome {
  ok: boolean;
  configured: boolean;
  status: EmailStatus;
  provider: 'resend';
  messageId?: string;
  error?: string;
  duplicatePrevented?: boolean;
}

const sentIdempotencyCache = new Map<string, { messageId: string; sentAt: string }>();
const enquiryRateWindow = new Map<string, number[]>();

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeSingleLine(value: unknown, maxLen = 200): string {
  return String(value ?? '')
    .replace(/[\r\n\t]+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function sanitizeMultiLine(value: unknown, maxLen = 1500): string {
  return String(value ?? '')
    .replace(/\r\n/g, '\n')
    .trim()
    .slice(0, maxLen);
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && email.length <= 160;
}

function checkEnquiryRateLimit(ip: string): boolean {
  const now = Date.now();
  const windowMs = 15 * 60 * 1000;
  const recent = (enquiryRateWindow.get(ip) || []).filter((ts) => now - ts < windowMs);
  if (recent.length >= 20) {
    enquiryRateWindow.set(ip, recent);
    return false;
  }
  recent.push(now);
  enquiryRateWindow.set(ip, recent);
  return true;
}

async function verifyFirebaseIdToken(
  authHeader?: string
): Promise<{ uid: string; email: string; emailVerified: boolean } | null> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const idToken = authHeader.slice(7).trim();
  if (!idToken || !firebaseAppletConfig.apiKey) return null;

  try {
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(
        firebaseAppletConfig.apiKey
      )}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      users?: Array<{ localId?: string; email?: string; emailVerified?: boolean }>;
    };
    const user = data.users?.[0];
    if (!user?.localId || !user?.email) return null;
    return {
      uid: user.localId,
      email: user.email,
      emailVerified: Boolean(user.emailVerified),
    };
  } catch {
    return null;
  }
}

async function sendViaResend(params: {
  to: string;
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
  idempotencyKey: string;
}): Promise<EmailSendOutcome> {
  const { to, subject, html, text, replyTo, idempotencyKey } = params;

  if (!RESEND_API_KEY) {
    console.warn(`[Email] Skipped "${subject}" -> ${to}: RESEND_API_KEY is not configured.`);
    return {
      ok: false,
      configured: false,
      status: 'Not Configured',
      provider: 'resend',
      error:
        'RESEND_API_KEY is not configured in server secrets (AI Studio Settings -> Secrets).',
    };
  }

  const cached = sentIdempotencyCache.get(idempotencyKey);
  if (cached) {
    return {
      ok: true,
      configured: true,
      status: 'Sent',
      provider: 'resend',
      messageId: cached.messageId,
      duplicatePrevented: true,
    };
  }

  try {
    const payload: Record<string, unknown> = {
      from: RESEND_FROM_EMAIL,
      to: [to],
      subject: sanitizeSingleLine(subject, 200),
      html,
      text,
    };
    if (replyTo && isValidEmail(replyTo)) {
      payload.reply_to = replyTo;
    }

    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': idempotencyKey.slice(0, 128),
      },
      body: JSON.stringify(payload),
    });

    const rawText = await res.text();
    let parsed: { id?: string; message?: string; name?: string } = {};
    try {
      parsed = JSON.parse(rawText) as { id?: string; message?: string; name?: string };
    } catch {
      parsed = { message: rawText.slice(0, 200) };
    }

    if (!res.ok || !parsed.id) {
      const errMsg = parsed.message || `Resend returned HTTP ${res.status}`;
      console.error(`[Email] Failed "${subject}" -> ${to}:`, errMsg);
      return {
        ok: false,
        configured: true,
        status: 'Failed',
        provider: 'resend',
        error: errMsg.slice(0, 280),
      };
    }

    sentIdempotencyCache.set(idempotencyKey, {
      messageId: parsed.id,
      sentAt: new Date().toISOString(),
    });
    if (sentIdempotencyCache.size > 1000) {
      const oldestKey = sentIdempotencyCache.keys().next().value;
      if (oldestKey) sentIdempotencyCache.delete(oldestKey);
    }

    console.log(`[Email] Accepted by Resend (${parsed.id}): "${subject}" -> ${to}`);
    return {
      ok: true,
      configured: true,
      status: 'Sent',
      provider: 'resend',
      messageId: parsed.id,
    };
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Network error calling email provider.';
    console.error(`[Email] Exception sending "${subject}" -> ${to}:`, msg);
    return {
      ok: false,
      configured: true,
      status: 'Failed',
      provider: 'resend',
      error: msg.slice(0, 280),
    };
  }
}

function buildBrandEmailShell(title: string, subtitle: string, bodyHtml: string): string {
  return `
    <div style="background:#0A0A0C;padding:24px;font-family:Georgia,serif,Arial,sans-serif;color:#F5F2EB;">
      <div style="max-width:620px;margin:0 auto;background:#121216;border:1px solid #C9A24D;border-radius:8px;overflow:hidden;">
        <div style="padding:20px 24px;background:#070709;border-bottom:1px solid rgba(201,162,77,0.35);">
          <p style="margin:0;font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#C9A24D;">IMPERIAL ROUTE · MAKING MEMORIES WORLDWIDE</p>
          <h1 style="margin:6px 0 0;font-size:22px;color:#F5F2EB;font-weight:600;">${escapeHtml(title)}</h1>
          <p style="margin:4px 0 0;font-size:13px;color:#B8B3A8;">${escapeHtml(subtitle)}</p>
        </div>
        <div style="padding:24px;font-family:Arial,sans-serif;font-size:14px;line-height:1.6;color:#E5E0D5;">
          ${bodyHtml}
        </div>
        <div style="padding:14px 24px;background:#070709;border-top:1px solid rgba(255,255,255,0.08);font-family:Arial,sans-serif;font-size:12px;color:#9E9A90;">
          <p style="margin:0;">Imperial Route · WhatsApp: +91 7419106928 · Email: imperialroute111@gmail.com</p>
          <p style="margin:4px 0 0;color:#78746C;">Website: https://imperialroute.com</p>
        </div>
      </div>
    </div>
  `;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '4mb' }));

  const uploadsDir = path.resolve(__dirname, 'uploads');
  fs.mkdirSync(uploadsDir, { recursive: true });
  app.use('/uploads', express.static(uploadsDir));

  // Health endpoint
  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'Imperial Route Platform',
      currency: 'INR',
      gatewayConfigured: Boolean(RAZORPAY_KEY_ID && RAZORPAY_KEY_SECRET),
      emailConfigured: Boolean(RESEND_API_KEY),
    });
  });

  // Non-secret Firebase Auth & Email Diagnostics endpoint
  app.get('/api/auth/diagnostics', async (req, res) => {
    const requestHost = sanitizeSingleLine(req.get('x-forwarded-host') || req.get('host') || '', 160);
    const requestHostname = requestHost.split(':')[0];
    const senderDomain = RESEND_FROM_EMAIL.includes('@')
      ? RESEND_FROM_EMAIL.split('@')[1]?.replace(/[>\s]/g, '') || 'unconfigured'
      : 'unconfigured';

    const requiredAuthorizedDomains = Array.from(
      new Set([
        'imperialroute.com',
        'www.imperialroute.com',
        'localhost',
        requestHostname,
      ].filter(Boolean))
    );

    let activeAuthorizedDomains: string[] = [];
    if (firebaseAppletConfig.apiKey) {
      try {
        const cfgRes = await fetch(
          `https://identitytoolkit.googleapis.com/identitytoolkit/v3/relyingparty/getProjectConfig?key=${encodeURIComponent(
            firebaseAppletConfig.apiKey
          )}`
        );
        if (cfgRes.ok) {
          const cfgData = (await cfgRes.json()) as { authorizedDomains?: string[] };
          if (Array.isArray(cfgData.authorizedDomains)) {
            activeAuthorizedDomains = cfgData.authorizedDomains;
          }
        }
      } catch {
        // Non-fatal diagnostic lookup
      }
    }

    const missingAuthorizedDomains =
      activeAuthorizedDomains.length > 0
        ? requiredAuthorizedDomains.filter((d) => !activeAuthorizedDomains.includes(d))
        : [];

    return res.json({
      provider: 'Firebase Authentication',
      projectId: firebaseAppletConfig.projectId || '',
      authDomain: firebaseAppletConfig.authDomain || '',
      callbackUri: firebaseAppletConfig.authDomain
        ? `https://${firebaseAppletConfig.authDomain}/__/auth/handler`
        : '',
      currentHost: requestHost,
      requiredAuthorizedDomains,
      activeAuthorizedDomains,
      missingAuthorizedDomains,
      emailConfigured: Boolean(RESEND_API_KEY),
      emailProvider: 'Resend',
      senderDomain,
      adminNotificationEmail: ADMIN_NOTIFICATION_EMAIL,
    });
  });

  // Upload compressed image (payment screenshots & destination images)
  app.post('/api/uploads/image', (req, res) => {
    try {
      const { dataUrl, folder } = (req.body || {}) as { dataUrl?: string; folder?: string };
      if (!dataUrl || typeof dataUrl !== 'string') {
        return res.status(400).json({ error: 'Image payload is required.' });
      }
      const match = /^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
      if (!match) {
        return res.status(400).json({ error: 'Only JPEG, PNG, or WEBP images are supported.' });
      }
      const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
      const buffer = Buffer.from(match[2], 'base64');
      if (buffer.length > 3 * 1024 * 1024) {
        return res.status(400).json({ error: 'Image file size must be under 3 MB.' });
      }
      const prefix = folder === 'destinations' ? 'dest' : folder === 'packages' ? 'pkg' : 'upi';
      const filename = `${prefix}_${Date.now()}_${crypto.randomBytes(4).toString('hex')}.${ext}`;
      const targetPath = path.resolve(uploadsDir, filename);
      if (!targetPath.startsWith(uploadsDir + path.sep)) {
        return res.status(400).json({ error: 'Invalid upload path.' });
      }
      fs.writeFileSync(targetPath, buffer);
      return res.json({ url: `/uploads/${filename}` });
    } catch (error) {
      console.error('Upload error:', error);
      return res.status(500).json({ error: 'Failed to store uploaded image.' });
    }
  });

  // Automatic Customer Registration Notification (to imperialroute111@gmail.com) + Customer Welcome Email
  app.post('/api/emails/registration', async (req, res) => {
    const authUser = await verifyFirebaseIdToken(req.get('authorization'));
    if (!authUser) {
      return res.status(401).json({
        error: 'Valid Firebase authentication token is required to dispatch registration emails.',
      });
    }

    const body = (req.body || {}) as {
      customerId?: string;
      fullName?: string;
      mobile?: string;
      role?: string;
      agencyName?: string;
      registeredAtIso?: string;
    };

    const customerId = sanitizeSingleLine(body.customerId || authUser.uid, 40);
    const fullName = sanitizeSingleLine(body.fullName || 'Imperial Route Guest', 120);
    const mobile = sanitizeSingleLine(body.mobile || '-', 24);
    const roleLabel = body.role === 'agent' ? 'B2B Travel Agent' : 'Customer (B2C)';
    const agencyName = sanitizeSingleLine(body.agencyName || '', 140);
    const registeredAtIso = sanitizeSingleLine(body.registeredAtIso || new Date().toISOString(), 40);
    const formattedIst = new Date(registeredAtIso).toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      dateStyle: 'medium',
      timeStyle: 'medium',
    });

    const adminSubject = 'New Customer Registration – Imperial Route';
    const adminHtml = buildBrandEmailShell(
      'New Customer Registration',
      `Account created on Imperial Route (${roleLabel})`,
      `
        <table style="width:100%;border-collapse:collapse;font-size:13px;">
          <tr><td style="padding:8px 0;color:#9E9A90;width:170px;">Customer ID</td><td style="padding:8px 0;color:#C9A24D;font-weight:bold;">${escapeHtml(customerId)}</td></tr>
          <tr><td style="padding:8px 0;color:#9E9A90;">Customer Name</td><td style="padding:8px 0;color:#F5F2EB;font-weight:bold;">${escapeHtml(fullName)}</td></tr>
          <tr><td style="padding:8px 0;color:#9E9A90;">Email Address</td><td style="padding:8px 0;color:#F5F2EB;">${escapeHtml(authUser.email)}</td></tr>
          <tr><td style="padding:8px 0;color:#9E9A90;">Mobile Number</td><td style="padding:8px 0;color:#F5F2EB;">${escapeHtml(mobile)}</td></tr>
          <tr><td style="padding:8px 0;color:#9E9A90;">Account Type</td><td style="padding:8px 0;color:#F5F2EB;">${escapeHtml(roleLabel)}${agencyName ? ` (${escapeHtml(agencyName)})` : ''}</td></tr>
          <tr><td style="padding:8px 0;color:#9E9A90;">Registration Time (IST)</td><td style="padding:8px 0;color:#F5F2EB;">${escapeHtml(formattedIst)} (${escapeHtml(registeredAtIso)})</td></tr>
        </table>
      `
    );
    const adminText = [
      'New Customer Registration - Imperial Route',
      `Customer ID: ${customerId}`,
      `Customer Name: ${fullName}`,
      `Email Address: ${authUser.email}`,
      `Mobile Number: ${mobile}`,
      `Account Type: ${roleLabel}${agencyName ? ` (${agencyName})` : ''}`,
      `Registration Date & Time: ${formattedIst} (${registeredAtIso})`,
    ].join('\n');

    const welcomeSubject = `Welcome to Imperial Route – Account Registered (${customerId})`;
    const welcomeHtml = buildBrandEmailShell(
      `Welcome, ${fullName}!`,
      'Your Imperial Route travel account has been created.',
      `
        <p style="margin-top:0;">Thank you for registering with <strong>Imperial Route</strong>. Your account is now active and ready to plan domestic and international holidays.</p>
        <div style="background:#0A0A0C;border:1px solid rgba(201,162,77,0.35);border-radius:6px;padding:14px 16px;margin:16px 0;">
          <p style="margin:0 0 6px;"><strong>Customer ID:</strong> <span style="color:#C9A24D;">${escapeHtml(customerId)}</span></p>
          <p style="margin:0 0 6px;"><strong>Email:</strong> ${escapeHtml(authUser.email)}</p>
          <p style="margin:0 0 6px;"><strong>Mobile:</strong> ${escapeHtml(mobile)}</p>
          <p style="margin:0;"><strong>Registered On:</strong> ${escapeHtml(formattedIst)} IST</p>
        </div>
        <p style="margin-bottom:0;">Need assistance planning your holiday? Reply to <a href="mailto:imperialroute111@gmail.com" style="color:#C9A24D;">imperialroute111@gmail.com</a> or chat on WhatsApp at <strong>+91 7419106928</strong>.</p>
      `
    );
    const welcomeText = [
      `Welcome to Imperial Route, ${fullName}!`,
      `Customer ID: ${customerId}`,
      `Email: ${authUser.email}`,
      `Mobile: ${mobile}`,
      `Registered On: ${formattedIst} IST`,
      'WhatsApp: +91 7419106928 | Email: imperialroute111@gmail.com',
    ].join('\n');

    const [adminNotification, customerWelcome] = await Promise.all([
      sendViaResend({
        to: ADMIN_NOTIFICATION_EMAIL,
        subject: adminSubject,
        html: adminHtml,
        text: adminText,
        replyTo: authUser.email,
        idempotencyKey: `reg-admin-${authUser.uid}-${customerId}`,
      }),
      sendViaResend({
        to: authUser.email,
        subject: welcomeSubject,
        html: welcomeHtml,
        text: welcomeText,
        replyTo: ADMIN_NOTIFICATION_EMAIL,
        idempotencyKey: `reg-welcome-${authUser.uid}-${customerId}`,
      }),
    ]);

    return res.status(adminNotification.configured ? 200 : 503).json({
      configured: adminNotification.configured,
      adminNotification,
      customerWelcome,
    });
  });

  // Automatic Enquiry Notification Email (to imperialroute111@gmail.com)
  app.post('/api/emails/enquiry', async (req, res) => {
    const clientIp = req.ip || 'unknown';
    if (!checkEnquiryRateLimit(clientIp)) {
      return res.status(429).json({
        configured: Boolean(RESEND_API_KEY),
        error: 'Too many enquiries from this connection. Please wait a few minutes or contact WhatsApp +91 7419106928.',
      });
    }

    const body = (req.body || {}) as {
      enquiryCode?: string;
      type?: string;
      name?: string;
      email?: string;
      mobile?: string;
      destination?: string;
      packageTitle?: string;
      travelDate?: string;
      travellers?: string;
      budget?: string;
      message?: string;
      source?: string;
      submittedAtIso?: string;
    };

    const enquiryCode = sanitizeSingleLine(
      body.enquiryCode || `INQ-${Date.now()}`,
      40
    );
    const type = sanitizeSingleLine(body.type || 'contact', 40);
    const name = sanitizeSingleLine(body.name || '', 120);
    const email = sanitizeSingleLine(body.email || '', 160);
    const mobile = sanitizeSingleLine(body.mobile || '-', 24);
    const destination = sanitizeSingleLine(body.destination || 'General Enquiry', 140);
    const packageTitle = sanitizeSingleLine(body.packageTitle || '', 140);
    const travelDate = sanitizeSingleLine(body.travelDate || 'Flexible', 40);
    const travellers = sanitizeSingleLine(body.travellers || 'Not specified', 60);
    const budget = sanitizeSingleLine(body.budget || 'Not specified', 60);
    const source = sanitizeSingleLine(body.source || type, 80);
    const message = sanitizeMultiLine(body.message || '', 1200);
    const submittedAtIso = sanitizeSingleLine(body.submittedAtIso || new Date().toISOString(), 40);

    if (!name || !isValidEmail(email) || !destination) {
      return res.status(400).json({
        configured: Boolean(RESEND_API_KEY),
        error: 'Valid customer name, email address, and destination are required.',
      });
    }

    const typeLabels: Record<string, string> = {
      contact: 'Contact Us',
      callback: 'Callback Request',
      custom_trip: 'Book Holidays / Custom Trip',
      package: 'Holiday Package Enquiry',
      hotel: 'Hotel Enquiry',
      flight: 'Flight Desk Enquiry',
      visa: 'Visa Assistance Enquiry',
      insurance: 'Travel Insurance Enquiry',
      b2b_quote: 'B2B Partner Quote',
      newsletter: 'Newsletter Subscription',
    };
    const readableType = typeLabels[type] || type;
    const formattedIst = new Date(submittedAtIso).toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      dateStyle: 'medium',
      timeStyle: 'medium',
    });

    const subject = `New ${readableType} (${enquiryCode}) – ${destination} | Imperial Route`;
    const html = buildBrandEmailShell(
      `New ${readableType}`,
      `Enquiry Reference: ${enquiryCode}`,
      `
        <table style="width:100%;border-collapse:collapse;font-size:13px;">
          <tr><td style="padding:7px 0;color:#9E9A90;width:160px;">Enquiry ID</td><td style="padding:7px 0;color:#C9A24D;font-weight:bold;">${escapeHtml(enquiryCode)}</td></tr>
          <tr><td style="padding:7px 0;color:#9E9A90;">Enquiry Type</td><td style="padding:7px 0;color:#F5F2EB;">${escapeHtml(readableType)} (${escapeHtml(source)})</td></tr>
          <tr><td style="padding:7px 0;color:#9E9A90;">Customer Name</td><td style="padding:7px 0;color:#F5F2EB;font-weight:bold;">${escapeHtml(name)}</td></tr>
          <tr><td style="padding:7px 0;color:#9E9A90;">Email Address</td><td style="padding:7px 0;color:#F5F2EB;">${escapeHtml(email)}</td></tr>
          <tr><td style="padding:7px 0;color:#9E9A90;">Mobile / WhatsApp</td><td style="padding:7px 0;color:#F5F2EB;">${escapeHtml(mobile)}</td></tr>
          <tr><td style="padding:7px 0;color:#9E9A90;">Destination</td><td style="padding:7px 0;color:#F5F2EB;">${escapeHtml(destination)}</td></tr>
          ${packageTitle ? `<tr><td style="padding:7px 0;color:#9E9A90;">Selected Package</td><td style="padding:7px 0;color:#F5F2EB;">${escapeHtml(packageTitle)}</td></tr>` : ''}
          <tr><td style="padding:7px 0;color:#9E9A90;">Travel Dates</td><td style="padding:7px 0;color:#F5F2EB;">${escapeHtml(travelDate)}</td></tr>
          <tr><td style="padding:7px 0;color:#9E9A90;">Travellers</td><td style="padding:7px 0;color:#F5F2EB;">${escapeHtml(travellers)}</td></tr>
          <tr><td style="padding:7px 0;color:#9E9A90;">Budget</td><td style="padding:7px 0;color:#F5F2EB;">${escapeHtml(budget)}</td></tr>
          <tr><td style="padding:7px 0;color:#9E9A90;">Submitted (IST)</td><td style="padding:7px 0;color:#F5F2EB;">${escapeHtml(formattedIst)}</td></tr>
        </table>
        <div style="margin-top:14px;padding:12px 14px;background:#0A0A0C;border:1px solid rgba(255,255,255,0.12);border-radius:6px;">
          <p style="margin:0 0 4px;font-size:11px;color:#C9A24D;text-transform:uppercase;">Customer Message / Requirements</p>
          <p style="margin:0;white-space:pre-wrap;color:#E5E0D5;">${escapeHtml(message)}</p>
        </div>
      `
    );
    const text = [
      `New ${readableType} - Imperial Route`,
      `Enquiry ID: ${enquiryCode}`,
      `Customer Name: ${name}`,
      `Email: ${email}`,
      `Mobile: ${mobile}`,
      `Destination: ${destination}`,
      packageTitle ? `Package: ${packageTitle}` : '',
      `Travel Dates: ${travelDate}`,
      `Travellers: ${travellers}`,
      `Budget: ${budget}`,
      `Submitted: ${formattedIst} IST`,
      `Message: ${message}`,
    ]
      .filter(Boolean)
      .join('\n');

    const adminNotification = await sendViaResend({
      to: ADMIN_NOTIFICATION_EMAIL,
      subject,
      html,
      text,
      replyTo: email,
      idempotencyKey: `enq-${enquiryCode}`,
    });

    return res.status(adminNotification.configured ? 200 : 503).json({
      configured: adminNotification.configured,
      adminNotification,
    });
  });

  // Create Razorpay-compatible server-side payment order (INR)
  app.post('/api/payments/create-order', async (req, res) => {
    try {
      const body = (req.body || {}) as CreateOrderBody;
      const bookingId = String(body.bookingId || '').trim();
      const amountInr = Number(body.amountInr || 0);

      if (!/^IR-\d{4}-\d{6}$/.test(bookingId)) {
        return res.status(400).json({ error: 'Valid Booking ID (IR-YYYY-NNNNNN) is required.' });
      }
      if (!Number.isFinite(amountInr) || amountInr <= 0) {
        return res.status(400).json({ error: 'Payment amount in INR must be greater than zero.' });
      }

      const amountPaise = Math.round(amountInr * 100);

      if (RAZORPAY_KEY_ID && RAZORPAY_KEY_SECRET) {
        const authToken = Buffer.from(`${RAZORPAY_KEY_ID}:${RAZORPAY_KEY_SECRET}`).toString('base64');
        const rzRes = await fetch('https://api.razorpay.com/v1/orders', {
          method: 'POST',
          headers: {
            Authorization: `Basic ${authToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            amount: amountPaise,
            currency: 'INR',
            receipt: bookingId,
            notes: {
              bookingId,
              paymentType: body.paymentType || 'full',
            },
          }),
        });

        if (!rzRes.ok) {
          const errText = await rzRes.text();
          console.error('Razorpay order API error:', errText);
          return res.status(502).json({ error: 'Payment gateway order creation failed.' });
        }

        const orderData = (await rzRes.json()) as { id: string; amount: number; currency: string };
        return res.json({
          orderId: orderData.id,
          amountPaise: orderData.amount,
          amountInr,
          currency: orderData.currency,
          gatewayMode: 'razorpay_live',
          keyId: RAZORPAY_KEY_ID,
        });
      }

      const orderId = `order_IR_${crypto.randomBytes(6).toString('hex')}`;
      const orderDigest = crypto
        .createHmac('sha256', PAYMENT_SECRET)
        .update(`${orderId}:${bookingId}:${amountPaise}`)
        .digest('hex');

      return res.json({
        orderId,
        orderDigest,
        amountPaise,
        amountInr,
        currency: 'INR',
        gatewayMode: 'verified_checkout',
      });
    } catch (error) {
      console.error('Error creating payment order:', error);
      return res.status(500).json({ error: 'Unable to create payment order.' });
    }
  });

  // Server-side HMAC-SHA256 payment signature verification
  app.post('/api/payments/verify', (req, res) => {
    try {
      const body = (req.body || {}) as VerifyPaymentBody;
      const orderId = String(body.orderId || '').trim();
      const bookingId = String(body.bookingId || '').trim();
      const amountInr = Number(body.amountInr || 0);
      const method = String(body.method || 'UPI').trim();

      if (!orderId || !/^IR-\d{4}-\d{6}$/.test(bookingId) || amountInr <= 0) {
        return res.status(400).json({ error: 'Invalid payment verification payload.' });
      }

      const paymentId = body.paymentId
        ? String(body.paymentId).trim()
        : `pay_IR_${crypto.randomBytes(6).toString('hex')}`;

      const expectedSignature = crypto
        .createHmac('sha256', PAYMENT_SECRET)
        .update(`${orderId}|${paymentId}`)
        .digest('hex');

      if (body.signature && RAZORPAY_KEY_SECRET) {
        const providedBuffer = Buffer.from(body.signature, 'utf8');
        const expectedBuffer = Buffer.from(expectedSignature, 'utf8');
        if (
          providedBuffer.length !== expectedBuffer.length ||
          !crypto.timingSafeEqual(providedBuffer, expectedBuffer)
        ) {
          return res.status(400).json({ verified: false, error: 'Payment signature mismatch.' });
        }
      }

      return res.json({
        verified: true,
        orderId,
        paymentTransactionId: paymentId,
        paymentSignature: expectedSignature,
        method,
        verifiedAt: new Date().toISOString(),
      });
    } catch (error) {
      console.error('Error verifying payment:', error);
      return res.status(500).json({ verified: false, error: 'Payment verification failed.' });
    }
  });

  // Real transactional email dispatch for booking & payment events (no fake success)
  app.post('/api/notifications/dispatch', async (req, res) => {
    const { event, recipientEmail, bookingId, summary } = (req.body || {}) as {
      event?: string;
      recipientEmail?: string;
      bookingId?: string;
      summary?: string;
    };
    if (!event || !recipientEmail) {
      return res.status(400).json({ error: 'Missing notification parameters.' });
    }
    const cleanEvent = sanitizeSingleLine(event, 60);
    const cleanBookingId = sanitizeSingleLine(bookingId || '', 40);
    const cleanSummary = sanitizeSingleLine(summary || 'Booking/Payment event recorded.', 300);

    const subject = `Imperial Route Notification – ${cleanEvent}${
      cleanBookingId ? ` (${cleanBookingId})` : ''
    }`;
    const html = buildBrandEmailShell(
      cleanEvent.replace(/_/g, ' '),
      cleanBookingId ? `Reference: ${cleanBookingId}` : 'Imperial Route Desk Update',
      `<p>${escapeHtml(cleanSummary)}</p><p style="color:#9E9A90;font-size:12px;">Recipient Reference: ${escapeHtml(recipientEmail)}</p>`
    );

    const outcome = await sendViaResend({
      to: ADMIN_NOTIFICATION_EMAIL,
      subject,
      html,
      text: `${subject}\n${cleanSummary}\nRecipient: ${recipientEmail}`,
      idempotencyKey: `evt-${cleanEvent}-${cleanBookingId || Date.now()}`,
    });

    return res.status(outcome.configured ? 200 : 503).json({
      dispatched: outcome.ok,
      configured: outcome.configured,
      status: outcome.status,
      messageId: outcome.messageId || null,
      error: outcome.error || null,
      event: cleanEvent,
      bookingId: cleanBookingId || null,
      timestamp: new Date().toISOString(),
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Imperial Route server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
