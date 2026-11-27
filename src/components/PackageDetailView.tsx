import React, { useState } from 'react';
import { ArrowLeft, Check, Mail, X } from 'lucide-react';
import { COMPANY_INFO, formatInr } from '../data/catalog';
import { submitEnquiry } from '../services/travelService';
import { AgentPackageRate, EnquirySubmitResult, TravelPackage } from '../types/travel';
import { WhatsAppIcon } from './BrandIcons';

interface PackageDetailViewProps {
  pkg: TravelPackage;
  b2bRate?: AgentPackageRate | null;
  onBack: () => void;
  onBookOrEnquire: (pkg: TravelPackage) => void;
}

export const PackageDetailView: React.FC<PackageDetailViewProps> = ({
  pkg,
  b2bRate,
  onBack,
  onBookOrEnquire,
}) => {
  const [showEnquiryForm, setShowEnquiryForm] = useState(false);
  const [enqName, setEnqName] = useState('');
  const [enqEmail, setEnqEmail] = useState('');
  const [enqMobile, setEnqMobile] = useState('');
  const [enqMessage, setEnqMessage] = useState('');
  const [enqSent, setEnqSent] = useState(false);
  const [enqResult, setEnqResult] = useState<EnquirySubmitResult | null>(null);
  const [enqError, setEnqError] = useState('');
  const [sending, setSending] = useState(false);

  const hasVerifiedPrice =
    pkg.priceDisplayMode === 'fixed' && pkg.startingPriceInr > 0;

  const whatsappHref = `https://wa.me/${COMPANY_INFO.whatsappDigits}?text=${encodeURIComponent(
    `Hello Imperial Route! I am interested in your ${pkg.title} (${pkg.durationLabel} - ${pkg.destination}) travel package. Please share the details.`
  )}`;

  const handleEnquirySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setEnqError('');
    setSending(true);
    try {
      const result = await submitEnquiry({
        type: 'package',
        name: enqName,
        email: enqEmail,
        mobile: enqMobile,
        destination: `${pkg.title} (${pkg.destination})`,
        packageTitle: pkg.title,
        scope: pkg.scope,
        source: 'Package Detail Page',
        message: enqMessage || `Enquiry regarding ${pkg.title} (${pkg.durationLabel}).`,
      });
      setEnqResult(result);
      setEnqSent(true);
    } catch (err) {
      setEnqError(err instanceof Error ? err.message : 'Unable to submit enquiry.');
    } finally {
      setSending(false);
    }
  };

  return (
    <section className="max-w-7xl mx-auto px-6 py-12 space-y-12">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-xs font-medium text-[#C9A24D] hover:underline"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Packages</span>
      </button>

      {/* Top Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-7 rounded-lg overflow-hidden border border-white/10 bg-[#121216]">
          <img
            src={pkg.imageUrl}
            alt={pkg.title}
            referrerPolicy="no-referrer"
            className="w-full h-full min-h-[320px] max-h-[500px] object-cover"
          />
        </div>

        <div className="lg:col-span-5 bg-[#121216] border border-[#C9A24D]/30 rounded-lg p-6 md:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <div className="text-xs text-[#C9A24D]">
              <span>{pkg.scope === 'domestic' ? 'India Domestic' : 'International'}</span>
              <span aria-hidden="true"> · </span>
              <span>{pkg.category}</span>
              <span aria-hidden="true"> · </span>
              <span>{pkg.availability}</span>
            </div>

            <h1 className="font-display text-3xl md:text-4xl font-semibold text-[#F5F2EB]">
              {pkg.title}
            </h1>
            <p className="text-sm text-[#B8B3A8]">{pkg.destination}</p>
            <p className="text-sm text-[#D4CFC4] leading-relaxed">{pkg.summary}</p>

            {/* Specification Grid */}
            <div className="grid grid-cols-2 gap-3 pt-4 border-t border-white/10 text-xs">
              <div>
                <p className="text-[#8E8A80]">Duration</p>
                <p className="text-[#F5F2EB] font-medium mt-0.5 tabular-nums">{pkg.durationLabel}</p>
              </div>
              <div>
                <p className="text-[#8E8A80]">Hotel Category</p>
                <p className="text-[#F5F2EB] font-medium mt-0.5">{pkg.hotelCategory}</p>
              </div>
              <div>
                <p className="text-[#8E8A80]">Meal Plan</p>
                <p className="text-[#F5F2EB] font-medium mt-0.5">{pkg.mealPlan}</p>
              </div>
              <div>
                <p className="text-[#8E8A80]">Transport & Transfers</p>
                <p className="text-[#F5F2EB] font-medium mt-0.5">
                  {pkg.transport} · {pkg.transfers}
                </p>
              </div>
            </div>
          </div>

          <div className="pt-5 border-t border-white/10 space-y-4">
            <div className="flex items-baseline justify-between">
              <div>
                <p className="text-xs text-[#8E8A80]">
                  {hasVerifiedPrice ? 'Starting B2C Tariff (INR)' : 'Tariff Status'}
                </p>
                <p className="font-mono text-2xl font-semibold text-[#F5F2EB] tabular-nums">
                  {hasVerifiedPrice ? `${formatInr(pkg.startingPriceInr)} / guest` : 'Enquire Now'}
                </p>
              </div>
              {b2bRate && b2bRate.b2bRateInr > 0 && (
                <div className="text-right">
                  <p className="text-xs text-[#C9A24D]">Approved B2B Net</p>
                  <p className="font-mono text-xl font-semibold text-[#C9A24D] tabular-nums">
                    {formatInr(b2bRate.b2bRateInr)}
                  </p>
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => onBookOrEnquire(pkg)}
                className="flex-1 min-w-[140px] py-2.5 px-4 bg-[#C9A24D] hover:bg-[#D8B45E] text-[#0A0A0C] text-xs font-semibold rounded-md transition-colors"
              >
                {hasVerifiedPrice ? 'Book Now' : 'Request Quote'}
              </button>
              <button
                type="button"
                onClick={() => setShowEnquiryForm(true)}
                className="py-2.5 px-4 border border-white/20 hover:border-[#C9A24D] text-xs font-medium rounded-md transition-colors"
              >
                Send Enquiry
              </button>
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 py-2.5 px-4 border border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/10 text-xs font-medium rounded-md transition-colors"
              >
                <WhatsAppIcon className="w-4 h-4" />
                <span>WhatsApp</span>
              </a>
              <a
                href={`${COMPANY_INFO.mailtoLink}?subject=${encodeURIComponent(`Package Enquiry: ${pkg.title}`)}`}
                className="inline-flex items-center gap-1.5 py-2.5 px-4 border border-[#C9A24D]/40 text-[#C9A24D] hover:bg-[#C9A24D]/10 text-xs font-medium rounded-md transition-colors"
                aria-label="Send email to Imperial Route"
              >
                <Mail className="w-4 h-4" />
                <span>Email</span>
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* Day-wise Itinerary & Sightseeing */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 bg-[#121216] border border-white/10 rounded-lg p-6 md:p-8">
          <h2 className="font-display text-2xl md:text-3xl font-semibold text-[#F5F2EB] mb-6">
            Day-by-Day Itinerary
          </h2>
          <div className="space-y-6">
            {pkg.itinerary.map((day) => (
              <div key={day.day} className="border-b border-white/10 pb-5 last:border-b-0 last:pb-0">
                <p className="font-mono text-xs text-[#C9A24D] mb-1">Day {day.day}</p>
                <h3 className="text-base font-semibold text-[#F5F2EB]">{day.title}</h3>
                <p className="text-sm text-[#9E9A90] mt-1.5 leading-relaxed">{day.description}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 space-y-6">
          <div className="bg-[#121216] border border-white/10 rounded-lg p-6">
            <h3 className="font-display text-2xl font-semibold text-[#F5F2EB] mb-3">
              Sightseeing Highlights
            </h3>
            <ul className="space-y-2 text-sm text-[#D4CFC4]">
              {pkg.sightseeing.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-[#C9A24D] shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="bg-[#121216] border border-white/10 rounded-lg p-6 space-y-4">
            <div>
              <h3 className="font-display text-xl font-semibold text-[#F5F2EB] mb-2">
                Inclusions
              </h3>
              <ul className="space-y-1.5 text-xs text-[#B8B3A8]">
                {pkg.inclusions.map((inc) => (
                  <li key={inc}>• {inc}</li>
                ))}
              </ul>
            </div>
            <div className="pt-4 border-t border-white/10">
              <h3 className="font-display text-xl font-semibold text-[#F5F2EB] mb-2">
                Exclusions
              </h3>
              <ul className="space-y-1.5 text-xs text-[#9E9A90]">
                {pkg.exclusions.map((exc) => (
                  <li key={exc}>• {exc}</li>
                ))}
              </ul>
            </div>
            <div className="pt-4 border-t border-white/10">
              <h3 className="font-display text-xl font-semibold text-[#F5F2EB] mb-1">
                Cancellation Policy
              </h3>
              <p className="text-xs text-[#9E9A90] leading-relaxed">{pkg.cancellationPolicy}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Inline Enquiry Modal */}
      {showEnquiryForm && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#121216] border border-[#C9A24D]/30 rounded-lg max-w-md w-full p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display text-2xl font-semibold text-[#F5F2EB]">
                Enquire: {pkg.title}
              </h3>
              <button type="button" onClick={() => setShowEnquiryForm(false)}>
                <X className="w-5 h-5 text-[#9E9A90]" />
              </button>
            </div>

            {enqSent ? (
              <div className="py-6 text-center space-y-3">
                <p className="text-sm text-[#C9A24D] font-medium">
                  Enquiry Saved (Reference: {enqResult?.enquiryCode || 'Logged'})
                </p>
                <p className="text-xs text-[#B8B3A8]">
                  Email notification to {COMPANY_INFO.email}:{' '}
                  <span className="text-[#F5F2EB] font-medium">
                    {enqResult?.emailNotificationStatus || 'Recorded'}
                  </span>
                  {enqResult?.emailDeliveryError &&
                  enqResult.emailNotificationStatus !== 'Sent'
                    ? ` (${enqResult.emailDeliveryError})`
                    : '.'}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setShowEnquiryForm(false);
                    setEnqSent(false);
                  }}
                  className="px-5 py-2 bg-[#C9A24D] text-[#0A0A0C] text-xs font-semibold rounded-md"
                >
                  Done
                </button>
              </div>
            ) : (
              <form onSubmit={handleEnquirySubmit} className="space-y-3">
                {enqError && (
                  <p className="text-xs text-red-300 bg-red-950/40 border border-red-500/35 p-2.5 rounded">
                    {enqError}
                  </p>
                )}
                <input
                  type="text"
                  required
                  placeholder="Full Name"
                  value={enqName}
                  onChange={(e) => setEnqName(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#0A0A0C] border border-white/15 rounded-md text-sm"
                />
                <input
                  type="email"
                  required
                  placeholder="Email Address"
                  value={enqEmail}
                  onChange={(e) => setEnqEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#0A0A0C] border border-white/15 rounded-md text-sm"
                />
                <input
                  type="tel"
                  required
                  placeholder="Mobile / WhatsApp Number"
                  value={enqMobile}
                  onChange={(e) => setEnqMobile(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#0A0A0C] border border-white/15 rounded-md text-sm"
                />
                <textarea
                  rows={3}
                  placeholder="Preferred dates, hotel tier, departure city..."
                  value={enqMessage}
                  onChange={(e) => setEnqMessage(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#0A0A0C] border border-white/15 rounded-md text-sm"
                />
                <button
                  type="submit"
                  disabled={sending}
                  className="w-full py-2.5 bg-[#C9A24D] text-[#0A0A0C] text-xs font-semibold rounded-md"
                >
                  {sending ? 'Sending...' : 'Submit Enquiry'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
