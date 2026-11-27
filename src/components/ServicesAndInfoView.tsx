import React, { useState } from 'react';
import { CheckCircle2, Mail } from 'lucide-react';
import {
  COMPANY_INFO,
  FAQ_ITEMS,
  LEGAL_POLICIES,
  TRAVEL_GUIDES,
} from '../data/catalog';
import { submitEnquiry } from '../services/travelService';
import { AppRoute, EnquirySubmitResult, EnquiryType, TravelGuide } from '../types/travel';
import { WhatsAppIcon } from './BrandIcons';

interface ServicesAndInfoViewProps {
  route: Extract<
    AppRoute,
    'customize' | 'services' | 'about' | 'contact' | 'blog' | 'faq' | 'legal'
  >;
  legalKey?: string;
  guides?: TravelGuide[];
}

export const ServicesAndInfoView: React.FC<ServicesAndInfoViewProps> = ({
  route,
  legalKey = 'privacy',
  guides = TRAVEL_GUIDES,
}) => {
  const [serviceTab, setServiceTab] = useState<'hotel' | 'flight' | 'visa' | 'insurance'>('hotel');
  const [activeLegal, setActiveLegal] = useState(legalKey);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [mobile, setMobile] = useState('');
  const [destination, setDestination] = useState('');
  const [travelDate, setTravelDate] = useState('');
  const [travellers, setTravellers] = useState('2 Adults');
  const [budget, setBudget] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [submitResult, setSubmitResult] = useState<EnquirySubmitResult | null>(null);
  const [submitError, setSubmitError] = useState('');

  const handleLeadSubmit = async (e: React.FormEvent, type: EnquiryType) => {
    e.preventDefault();
    setSubmitError('');
    setSubmitting(true);
    try {
      const result = await submitEnquiry({
        type,
        name,
        email,
        mobile,
        destination: destination || 'General Enquiry',
        source:
          route === 'customize'
            ? 'Customize Your Trip'
            : route === 'contact'
            ? 'Contact Us Page'
            : `Travel Desk (${serviceTab})`,
        travelDate,
        travellers,
        budget,
        message: message || `Request submitted via ${type} desk`,
      });
      setSubmitResult(result);
      setSubmitted(true);
      setMessage('');
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to submit request.');
    } finally {
      setSubmitting(false);
    }
  };

  if (route === 'about') {
    return (
      <section className="max-w-5xl mx-auto px-6 py-16 space-y-12">
        <div className="border-b border-white/10 pb-8 flex flex-col sm:flex-row sm:items-center gap-6">
          <img
            src={COMPANY_INFO.logoUrl}
            alt="Imperial Route Logo"
            className="w-24 h-24 object-cover rounded-lg border border-[#C9A24D]/50 bg-[#050811] shrink-0"
          />
          <div>
            <p className="text-xs text-[#C9A24D] font-medium mb-1">Company Profile</p>
            <h1 className="font-display text-4xl md:text-5xl font-semibold text-[#F5F2EB]">
              About Imperial Route
            </h1>
            <p className="text-base italic text-[#C9A24D] mt-1">{COMPANY_INFO.tagline}</p>
          </div>
        </div>

        <div className="space-y-6 text-base text-[#D4CFC4] leading-relaxed">
          <p>
            Welcome to Imperial Route — Making Memories Worldwide. Imperial Route is an Indian travel and tourism company dedicated to creating memorable holiday experiences across India and around the world.
          </p>
          <p>
            We specialize in domestic and international holiday packages, honeymoon vacations, family holidays, group tours, luxury travel experiences, and customized travel itineraries. Our operations serve both direct travellers (B2C) and registered travel agent partners (B2B) strictly in Indian Rupees (INR ₹).
          </p>
          <p>
            Whether you are dreaming of exploring the mountains of Himachal Pradesh and Kashmir, enjoying the overwater villas of Maldives, discovering the skyline of Dubai, or traversing Europe by rail, Imperial Route coordinates every transfer, stay, and excursion with clarity.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4">
          <div className="bg-[#121216] border border-[#C9A24D]/30 p-6 rounded-lg">
            <h2 className="font-display text-2xl font-semibold text-[#F5F2EB] mb-2">
              Our Vision
            </h2>
            <p className="text-sm text-[#B8B3A8] leading-relaxed">
              To become a trusted travel brand known for personalized service, quality experiences, transparent pricing, and memorable journeys.
            </p>
          </div>
          <div className="bg-[#121216] border border-[#C9A24D]/30 p-6 rounded-lg">
            <h2 className="font-display text-2xl font-semibold text-[#F5F2EB] mb-2">
              Our Mission
            </h2>
            <p className="text-sm text-[#B8B3A8] leading-relaxed">
              Making every journey special, comfortable, and unforgettable through thoughtfully designed itineraries and reliable travel assistance.
            </p>
          </div>
        </div>
      </section>
    );
  }

  if (route === 'faq') {
    return (
      <section className="max-w-4xl mx-auto px-6 py-16 space-y-8">
        <div>
          <p className="text-xs text-[#C9A24D] font-medium mb-1">Help Centre</p>
          <h1 className="font-display text-4xl font-semibold text-[#F5F2EB]">
            Frequently Asked Questions
          </h1>
        </div>
        <div className="space-y-4">
          {FAQ_ITEMS.map((item) => (
            <div
              key={item.q}
              className="bg-[#121216] border border-white/10 rounded-lg p-6"
            >
              <h2 className="text-base font-semibold text-[#F5F2EB]">{item.q}</h2>
              <p className="text-sm text-[#9E9A90] mt-2 leading-relaxed">{item.a}</p>
            </div>
          ))}
        </div>
      </section>
    );
  }

  if (route === 'blog') {
    return (
      <section className="max-w-6xl mx-auto px-6 py-16 space-y-10">
        <div>
          <p className="text-xs text-[#C9A24D] font-medium mb-1">Travel Editorial</p>
          <h1 className="font-display text-4xl md:text-5xl font-semibold text-[#F5F2EB]">
            Travel Guides & Destination Insights
          </h1>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {guides.map((guide) => (
            <article
              key={guide.id}
              className="bg-[#121216] border border-white/10 rounded-lg overflow-hidden"
            >
              <div className="aspect-[16/9] overflow-hidden">
                <img
                  src={guide.imageUrl}
                  alt={guide.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-6 space-y-3">
                <div className="text-xs text-[#C9A24D]">
                  {guide.category} · {guide.readTime} · {guide.publishedAt}
                </div>
                <h2 className="font-display text-2xl font-semibold text-[#F5F2EB]">
                  {guide.title}
                </h2>
                <p className="text-sm text-[#B8B3A8] leading-relaxed">{guide.content}</p>
              </div>
            </article>
          ))}
        </div>
      </section>
    );
  }

  if (route === 'legal') {
    const policy = LEGAL_POLICIES[activeLegal] || LEGAL_POLICIES.privacy;
    return (
      <section className="max-w-4xl mx-auto px-6 py-16 space-y-8">
        <div className="flex flex-wrap gap-2">
          {Object.entries(LEGAL_POLICIES).map(([key, item]) => (
            <button
              key={key}
              type="button"
              onClick={() => setActiveLegal(key)}
              className={`px-3.5 py-2 text-xs font-medium rounded-md border ${
                activeLegal === key
                  ? 'bg-[#C9A24D] text-[#0A0A0C] border-[#C9A24D]'
                  : 'bg-[#121216] text-[#B8B3A8] border-white/10'
              }`}
            >
              {item.title}
            </button>
          ))}
        </div>

        <div className="bg-[#121216] border border-white/10 rounded-lg p-6 md:p-8 space-y-5">
          <h1 className="font-display text-3xl md:text-4xl font-semibold text-[#F5F2EB]">
            {policy.title}
          </h1>
          <p className="text-sm text-[#C9A24D]">{policy.summary}</p>
          <ul className="space-y-4 text-sm text-[#D4CFC4] leading-relaxed">
            {policy.clauses.map((clause, idx) => (
              <li key={idx} className="border-t border-white/10 pt-4">
                {clause}
              </li>
            ))}
          </ul>
        </div>
      </section>
    );
  }

  const formType: EnquiryType =
    route === 'customize'
      ? 'custom_trip'
      : route === 'contact'
      ? 'contact'
      : serviceTab;

  return (
    <section className="max-w-5xl mx-auto px-6 py-16 space-y-10">
      <div>
        <p className="text-xs text-[#C9A24D] font-medium mb-1">
          {route === 'customize'
            ? 'Bespoke Itinerary Desk'
            : route === 'contact'
            ? 'Customer & Partner Relations'
            : 'Travel Desk Services'}
        </p>
        <h1 className="font-display text-4xl md:text-5xl font-semibold text-[#F5F2EB]">
          {route === 'customize'
            ? 'Customize Your Trip'
            : route === 'contact'
            ? 'Contact Imperial Route'
            : 'Hotels, Flights, Visa & Travel Insurance'}
        </h1>
      </div>

      {route === 'services' && (
        <div className="flex flex-wrap gap-2 bg-[#121216] p-1.5 rounded-lg border border-white/10 w-fit">
          {(
            [
              { id: 'hotel', label: 'Hotels Enquiry' },
              { id: 'flight', label: 'Flight Desk' },
              { id: 'visa', label: 'Visa Assistance' },
              { id: 'insurance', label: 'Travel Insurance' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setServiceTab(tab.id);
                setSubmitted(false);
              }}
              className={`px-4 py-2 text-xs font-medium rounded-md transition-colors ${
                serviceTab === tab.id
                  ? 'bg-[#C9A24D] text-[#0A0A0C]'
                  : 'text-[#B8B3A8] hover:text-[#F5F2EB]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-8 bg-[#121216] border border-white/10 rounded-lg p-6 md:p-8">
          {submitted ? (
            <div className="py-10 text-center space-y-4">
              <CheckCircle2 className="w-11 h-11 text-[#C9A24D] mx-auto" />
              <h2 className="font-display text-3xl font-semibold">Request Logged</h2>
              {submitResult && (
                <p className="font-mono text-sm font-semibold text-[#C9A24D]">
                  Reference ID: {submitResult.enquiryCode}
                </p>
              )}
              <p className="text-sm text-[#B8B3A8] max-w-md mx-auto">
                Our desk has recorded your submission and will respond to {email} with verified options in INR.
              </p>
              {submitResult && (
                <p className="text-xs text-[#9E9A90] max-w-md mx-auto">
                  Notification to {COMPANY_INFO.email}:{' '}
                  <span className="text-[#F5F2EB] font-medium">
                    {submitResult.emailNotificationStatus}
                  </span>
                  {submitResult.emailDeliveryError &&
                  submitResult.emailNotificationStatus !== 'Sent'
                    ? ` (${submitResult.emailDeliveryError})`
                    : '.'}
                </p>
              )}
              <button
                type="button"
                onClick={() => {
                  setSubmitted(false);
                  setSubmitResult(null);
                }}
                className="px-5 py-2 bg-[#C9A24D] text-[#0A0A0C] text-xs font-semibold rounded-md"
              >
                Submit Another Request
              </button>
            </div>
          ) : (
            <form onSubmit={(e) => handleLeadSubmit(e, formType)} className="space-y-4">
              {submitError && (
                <p className="text-xs text-red-300 bg-red-950/40 border border-red-500/35 p-3 rounded">
                  {submitError}
                </p>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-[#9E9A90] mb-1.5">Full Name</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#0A0A0C] border border-white/15 rounded-md text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#9E9A90] mb-1.5">Mobile / WhatsApp</label>
                  <input
                    type="tel"
                    required
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#0A0A0C] border border-white/15 rounded-md text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-[#9E9A90] mb-1.5">Email Address</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#0A0A0C] border border-white/15 rounded-md text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#9E9A90] mb-1.5">
                    {route === 'services' && serviceTab === 'visa'
                      ? 'Destination Country & Visa Type'
                      : 'Destination / Route'}
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Switzerland, Kashmir, Dubai..."
                    value={destination}
                    onChange={(e) => setDestination(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#0A0A0C] border border-white/15 rounded-md text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs text-[#9E9A90] mb-1.5">Travel Date</label>
                  <input
                    type="date"
                    value={travelDate}
                    onChange={(e) => setTravelDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#0A0A0C] border border-white/15 rounded-md text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#9E9A90] mb-1.5">Travellers</label>
                  <input
                    type="text"
                    value={travellers}
                    onChange={(e) => setTravellers(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#0A0A0C] border border-white/15 rounded-md text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#9E9A90] mb-1.5">Estimated Budget (INR)</label>
                  <input
                    type="text"
                    placeholder="e.g. ₹1,50,000"
                    value={budget}
                    onChange={(e) => setBudget(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#0A0A0C] border border-white/15 rounded-md text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-[#9E9A90] mb-1.5">
                  Preferences & Requirements
                </label>
                <textarea
                  rows={4}
                  required
                  placeholder="Share preferred hotel category, departure city, sightseeing goals, or passport/visa notes..."
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#0A0A0C] border border-white/15 rounded-md text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="px-6 py-2.5 bg-[#C9A24D] hover:bg-[#D8B45E] text-[#0A0A0C] text-xs font-semibold rounded-md transition-colors disabled:opacity-50"
              >
                {submitting ? 'Submitting...' : 'Submit Request'}
              </button>
            </form>
          )}
        </div>

        <aside className="lg:col-span-4 space-y-4">
          <div className="bg-[#121216] border border-[#C9A24D]/30 rounded-lg p-6 space-y-5 text-sm">
            <div className="flex items-center gap-3.5 border-b border-white/10 pb-4">
              <img
                src={COMPANY_INFO.logoUrl}
                alt="Imperial Route Logo"
                className="w-16 h-16 object-cover rounded-md border border-[#C9A24D]/50 bg-[#050811] shrink-0"
              />
              <div>
                <h2 className="font-display text-2xl font-semibold tracking-[0.06em] text-[#F5F2EB]">
                  IMPERIAL ROUTE
                </h2>
                <p className="text-xs italic text-[#C9A24D] mt-0.5">
                  {COMPANY_INFO.tagline}
                </p>
              </div>
            </div>

            <div className="space-y-3 text-xs">
              <a
                href={COMPANY_INFO.whatsappLink}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2.5 text-[#D4CFC4] hover:text-emerald-300 transition-colors"
              >
                <WhatsAppIcon className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>WhatsApp: {COMPANY_INFO.whatsappNumber}</span>
              </a>
              <a
                href={COMPANY_INFO.mailtoLink}
                className="flex items-center gap-2.5 text-[#D4CFC4] hover:text-[#C9A24D] transition-colors"
              >
                <Mail className="w-4 h-4 text-[#C9A24D] shrink-0" />
                <span>Email: {COMPANY_INFO.email}</span>
              </a>
              <p className="text-[#8E8A80]">
                Domain: {COMPANY_INFO.domain} · Currency: INR ₹
              </p>
            </div>

            <div className="flex flex-col gap-2.5 pt-1">
              <a
                href={COMPANY_INFO.whatsappLink}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-md text-xs font-semibold transition-colors"
              >
                <WhatsAppIcon className="w-4 h-4 shrink-0" />
                <span>Chat on WhatsApp</span>
              </a>
              <a
                href={COMPANY_INFO.mailtoLink}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#C9A24D] hover:bg-[#D8B45E] text-[#0A0A0C] rounded-md text-xs font-semibold transition-colors"
              >
                <Mail className="w-4 h-4 shrink-0" />
                <span>Send us an Email</span>
              </a>
            </div>
          </div>
        </aside>
      </div>
    </section>
  );
};
