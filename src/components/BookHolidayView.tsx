import React, { useMemo, useState } from 'react';
import {
  Calendar,
  Check,
  Compass,
  Globe2,
  MapPin,
  Search,
  Send,
  Sparkles,
  Users,
} from 'lucide-react';
import { COMPANY_INFO, formatInr } from '../data/catalog';
import { submitEnquiry } from '../services/travelService';
import {
  AgentPackageRate,
  BookHolidayContext,
  EnquirySubmitResult,
  ManagedDestination,
  TravelPackage,
} from '../types/travel';
import { WhatsAppIcon } from './BrandIcons';
import { PackageCard } from './PackageCard';

interface BookHolidayViewProps {
  destinations: ManagedDestination[];
  packages: TravelPackage[];
  agentRates: Record<string, AgentPackageRate>;
  initialDestination?: string;
  onViewPackage: (pkg: TravelPackage) => void;
  onBookPackage: (pkg: TravelPackage, context?: BookHolidayContext) => void;
}

const TRIP_TYPES = [
  'Family',
  'Honeymoon',
  'Couple',
  'Group',
  'Friends',
  'Solo',
] as const;

const BUDGET_RANGES = [
  'Flexible / Best Quote',
  'Under ₹25,000',
  '₹25,000 – ₹50,000',
  '₹50,000 – ₹1,00,000',
  '₹1,00,000 – ₹2,50,000',
  '₹2,50,000+ Luxury',
] as const;

export const BookHolidayView: React.FC<BookHolidayViewProps> = ({
  destinations,
  packages,
  agentRates,
  initialDestination = '',
  onViewPackage,
  onBookPackage,
}) => {
  const [scopeFilter, setScopeFilter] = useState<'all' | 'domestic' | 'international'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDestName, setSelectedDestName] = useState<string>(initialDestination);

  // Trip planner inputs
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [adults, setAdults] = useState(2);
  const [children, setChildren] = useState(0);
  const [rooms, setRooms] = useState(1);
  const [tripType, setTripType] = useState<string>('Family');
  const [budgetRange, setBudgetRange] = useState<string>('Flexible / Best Quote');
  const [specialRequirements, setSpecialRequirements] = useState('');

  // Quick Enquiry modal/drawer state for custom destination enquiry
  const [showEnquiryBox, setShowEnquiryBox] = useState(false);
  const [guestName, setGuestName] = useState('');
  const [guestMobile, setGuestMobile] = useState('');
  const [guestEmail, setGuestEmail] = useState('');
  const [enqSubmitting, setEnqSubmitting] = useState(false);
  const [enqSubmitted, setEnqSubmitted] = useState(false);
  const [enqResult, setEnqResult] = useState<EnquirySubmitResult | null>(null);
  const [enqError, setEnqError] = useState('');

  const domesticDestinations = useMemo(
    () => destinations.filter((d) => d.scope === 'domestic' && d.active !== false),
    [destinations]
  );

  const internationalDestinations = useMemo(
    () => destinations.filter((d) => d.scope === 'international' && d.active !== false),
    [destinations]
  );

  const filteredDestinations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return destinations.filter((d) => {
      if (d.active === false) return false;
      if (scopeFilter !== 'all' && d.scope !== scopeFilter) return false;
      if (!q) return true;
      return (
        d.name.toLowerCase().includes(q) ||
        d.region.toLowerCase().includes(q) ||
        d.highlights.some((h) => h.toLowerCase().includes(q))
      );
    });
  }, [destinations, scopeFilter, searchQuery]);

  const selectedDestinationObj = useMemo(() => {
    if (!selectedDestName) return null;
    return (
      destinations.find(
        (d) => d.name.toLowerCase() === selectedDestName.toLowerCase()
      ) || null
    );
  }, [destinations, selectedDestName]);

  const matchingPackages = useMemo(() => {
    if (!selectedDestinationObj) return [];
    const nameL = selectedDestinationObj.name.toLowerCase();
    const regionL = selectedDestinationObj.region.toLowerCase();
    return packages.filter((pkg) => {
      if (!pkg.published) return false;
      const hay = `${pkg.title} ${pkg.destination} ${pkg.region} ${pkg.summary}`.toLowerCase();
      return hay.includes(nameL) || hay.includes(regionL);
    });
  }, [packages, selectedDestinationObj]);

  const currentContext: BookHolidayContext = {
    destination: selectedDestinationObj?.name || selectedDestName || '',
    startDate,
    endDate,
    adults,
    children,
    rooms,
    tripType,
    budgetRange,
    specialRequirements,
  };

  const handleSelectDestination = (dest: ManagedDestination) => {
    setSelectedDestName(dest.name);
    setEnqSubmitted(false);
    setShowEnquiryBox(false);
    const panel = document.getElementById('selected-destination-panel');
    if (panel) {
      panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleBookCustomDestination = () => {
    const targetName = selectedDestinationObj?.name || selectedDestName || 'Custom Holiday';
    const destObj = selectedDestinationObj;
    const customPkg: TravelPackage = {
      id: destObj ? `custom-${destObj.id}` : `custom-pkg-${Date.now()}`,
      slug: destObj ? `custom-${destObj.id}` : 'custom-holiday',
      title: `${targetName} ${tripType} Holiday`,
      scope: destObj?.scope || 'domestic',
      region: destObj?.region || targetName,
      destination: destObj ? `${destObj.name}, ${destObj.region}` : targetName,
      category:
        tripType === 'Honeymoon'
          ? 'Honeymoon'
          : tripType === 'Group'
          ? 'Group Tours'
          : 'Family',
      durationNights: 4,
      durationDays: 5,
      durationLabel: 'Customizable Itinerary',
      startingPriceInr: 0,
      priceDisplayMode: 'enquire',
      hotelCategory: '4 Star',
      mealPlan: 'MAP',
      transport: 'Private',
      transfers: 'Included',
      availability: 'Available',
      published: true,
      featured: false,
      imageUrl: destObj?.imageUrl || COMPANY_INFO.logoUrl,
      summary:
        destObj?.description ||
        `Tailored ${tripType.toLowerCase()} holiday package for ${targetName} with curated hotels, sightseeing, and private transfers.`,
      sightseeing: destObj?.highlights || ['Guided Local Highlights'],
      inclusions: [
        'Verified hotel accommodation as per trip preferences',
        'Daily breakfast & curated transfers',
        'Dedicated Imperial Route concierge support',
      ],
      exclusions: ['Airfare unless specifically requested', 'Personal expenses'],
      cancellationPolicy: 'As per confirmed supplier & Imperial Route booking schedule.',
      itinerary: [
        {
          day: 1,
          title: `Arrival in ${targetName}`,
          description: 'Meet & greet reception, private transfer, and leisure check-in.',
        },
        {
          day: 2,
          title: `${targetName} Signature Sightseeing`,
          description: `Curated touring covering ${destObj?.highlights.join(', ') || 'major attractions'}.`,
        },
      ],
    };

    onBookPackage(customPkg, currentContext);
  };

  const handleDirectEnquirySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setEnqError('');
    if (!guestName.trim() || !guestMobile.trim() || !guestEmail.trim()) {
      setEnqError('Please enter your name, mobile number, and email address.');
      return;
    }
    setEnqSubmitting(true);
    try {
      const result = await submitEnquiry({
        type: 'custom_trip',
        name: guestName.trim(),
        email: guestEmail.trim(),
        mobile: guestMobile.trim(),
        destination: selectedDestinationObj
          ? `${selectedDestinationObj.name} (${selectedDestinationObj.region})`
          : selectedDestName || 'All Destinations',
        packageTitle: selectedDestinationObj
          ? `${selectedDestinationObj.name} ${tripType} Holiday`
          : undefined,
        scope: selectedDestinationObj?.scope,
        source: 'Book Holidays Explorer',
        travelDate:
          startDate && endDate
            ? `${startDate} to ${endDate}`
            : startDate || 'Flexible',
        travellers: `${adults} Adults, ${children} Children · ${rooms} Room(s) · ${tripType}`,
        budget: budgetRange,
        message:
          specialRequirements.trim() ||
          `Holiday booking enquiry for ${selectedDestName || 'custom destination'} (${tripType}, ${rooms} rooms).`,
      });
      setEnqResult(result);
      setEnqSubmitted(true);
      setShowEnquiryBox(false);
    } catch (err) {
      setEnqError(err instanceof Error ? err.message : 'Unable to submit enquiry.');
    } finally {
      setEnqSubmitting(false);
    }
  };

  const whatsappDestLink = `https://wa.me/${COMPANY_INFO.whatsappDigits}?text=${encodeURIComponent(
    `Hello Imperial Route! I want to plan a ${tripType} trip to ${
      selectedDestinationObj?.name || selectedDestName || 'a holiday destination'
    } for ${adults} Adults, ${children} Children (${rooms} room/s). Budget: ${budgetRange}. Please share details.`
  )}`;

  return (
    <section className="max-w-7xl mx-auto px-6 py-12 space-y-10">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-white/10 pb-8">
        <div className="flex items-start sm:items-center gap-4">
          <img
            src={COMPANY_INFO.logoUrl}
            alt="Imperial Route Logo"
            className="w-16 h-16 object-cover rounded-lg border border-[#C9A24D]/50 bg-[#050811] shrink-0"
          />
          <div>
            <p className="text-xs font-medium tracking-[0.18em] text-[#C9A24D] uppercase">
              Imperial Route · Holiday Booking Desk
            </p>
            <h1 className="font-display text-4xl md:text-5xl font-semibold text-[#F5F2EB] mt-1">
              Book Holidays Worldwide
            </h1>
            <p className="text-sm text-[#9E9A90] mt-1.5">
              Choose from {domesticDestinations.length} Indian Domestic &amp;{' '}
              {internationalDestinations.length} International destinations, enter your travel preferences, and explore packages or pay via UPI.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 bg-[#121216] p-1 rounded-lg border border-white/10 w-fit shrink-0">
          {(
            [
              { id: 'all', label: `All (${domesticDestinations.length + internationalDestinations.length})` },
              { id: 'domestic', label: `Domestic (${domesticDestinations.length})` },
              { id: 'international', label: `International (${internationalDestinations.length})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setScopeFilter(tab.id)}
              className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                scopeFilter === tab.id
                  ? 'bg-[#C9A24D] text-[#0A0A0C] font-semibold'
                  : 'text-[#B8B3A8] hover:text-[#F5F2EB]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Interactive Trip Details & Destination Selector Panel */}
      <div className="bg-[#121216] border border-[#C9A24D]/30 rounded-lg p-6 md:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-4">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#F5F2EB]">
              Plan Your Holiday &amp; Select Destination
            </h2>
            <p className="text-xs text-[#9E9A90] mt-0.5">
              Search or pick any destination below, set your travel dates &amp; rooms, and view available packages or book immediately.
            </p>
          </div>
          {selectedDestName && (
            <span className="text-xs font-medium text-[#C9A24D] flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5" />
              <span>Selected: {selectedDestName}</span>
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Search destination by name */}
          <div>
            <label className="block text-xs text-[#9E9A90] mb-1.5">
              Search Destination by Name
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-[#8E8A80] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Type Manali, Dubai, Goa, Paris..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-2.5 bg-[#0A0A0C] border border-white/15 rounded-md text-sm text-[#F5F2EB] focus:border-[#C9A24D] focus:outline-none"
              />
            </div>
          </div>

          {/* Select Destination Dropdown (All 65+ destinations grouped) */}
          <div>
            <label className="block text-xs text-[#9E9A90] mb-1.5">
              Select Destination
            </label>
            <select
              value={selectedDestName}
              onChange={(e) => {
                setSelectedDestName(e.target.value);
                setEnqSubmitted(false);
              }}
              className="w-full px-3.5 py-2.5 bg-[#0A0A0C] border border-white/15 rounded-md text-sm text-[#F5F2EB] focus:border-[#C9A24D] focus:outline-none"
            >
              <option value="">-- Choose Any Destination --</option>
              {(scopeFilter === 'all' || scopeFilter === 'domestic') && (
                <optgroup label={`Domestic Destinations (${domesticDestinations.length})`}>
                  {domesticDestinations.map((d) => (
                    <option key={d.id} value={d.name}>
                      {d.name} ({d.region})
                    </option>
                  ))}
                </optgroup>
              )}
              {(scopeFilter === 'all' || scopeFilter === 'international') && (
                <optgroup label={`International Destinations (${internationalDestinations.length})`}>
                  {internationalDestinations.map((d) => (
                    <option key={d.id} value={d.name}>
                      {d.name} ({d.region})
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          </div>

          {/* Travel Start Date */}
          <div>
            <label className="block text-xs text-[#9E9A90] mb-1.5">
              Travel Start Date
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-[#0A0A0C] border border-white/15 rounded-md text-sm text-[#F5F2EB] focus:border-[#C9A24D] focus:outline-none"
            />
          </div>

          {/* Travel End Date */}
          <div>
            <label className="block text-xs text-[#9E9A90] mb-1.5">
              Travel End Date
            </label>
            <input
              type="date"
              value={endDate}
              min={startDate || undefined}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-[#0A0A0C] border border-white/15 rounded-md text-sm text-[#F5F2EB] focus:border-[#C9A24D] focus:outline-none"
            />
          </div>

          {/* Number of Adults */}
          <div>
            <label className="block text-xs text-[#9E9A90] mb-1.5">
              Number of Adults
            </label>
            <input
              type="number"
              min={1}
              max={40}
              value={adults}
              onChange={(e) => setAdults(Math.max(1, Number(e.target.value) || 1))}
              className="w-full px-3.5 py-2.5 bg-[#0A0A0C] border border-white/15 rounded-md text-sm text-[#F5F2EB] tabular-nums focus:border-[#C9A24D] focus:outline-none"
            />
          </div>

          {/* Number of Children */}
          <div>
            <label className="block text-xs text-[#9E9A90] mb-1.5">
              Number of Children
            </label>
            <input
              type="number"
              min={0}
              max={20}
              value={children}
              onChange={(e) => setChildren(Math.max(0, Number(e.target.value) || 0))}
              className="w-full px-3.5 py-2.5 bg-[#0A0A0C] border border-white/15 rounded-md text-sm text-[#F5F2EB] tabular-nums focus:border-[#C9A24D] focus:outline-none"
            />
          </div>

          {/* Number of Rooms */}
          <div>
            <label className="block text-xs text-[#9E9A90] mb-1.5">
              Number of Rooms
            </label>
            <input
              type="number"
              min={1}
              max={20}
              value={rooms}
              onChange={(e) => setRooms(Math.max(1, Number(e.target.value) || 1))}
              className="w-full px-3.5 py-2.5 bg-[#0A0A0C] border border-white/15 rounded-md text-sm text-[#F5F2EB] tabular-nums focus:border-[#C9A24D] focus:outline-none"
            />
          </div>

          {/* Trip Type */}
          <div>
            <label className="block text-xs text-[#9E9A90] mb-1.5">
              Trip Type
            </label>
            <select
              value={tripType}
              onChange={(e) => setTripType(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-[#0A0A0C] border border-white/15 rounded-md text-sm text-[#F5F2EB] focus:border-[#C9A24D] focus:outline-none"
            >
              {TRIP_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          {/* Budget Range */}
          <div>
            <label className="block text-xs text-[#9E9A90] mb-1.5">
              Budget Range (INR)
            </label>
            <select
              value={budgetRange}
              onChange={(e) => setBudgetRange(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-[#0A0A0C] border border-white/15 rounded-md text-sm text-[#F5F2EB] focus:border-[#C9A24D] focus:outline-none"
            >
              {BUDGET_RANGES.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>

          {/* Special Requirements */}
          <div className="sm:col-span-2 lg:col-span-3">
            <label className="block text-xs text-[#9E9A90] mb-1.5">
              Special Requirements
            </label>
            <input
              type="text"
              placeholder="Flight departure city, honeymoon decor, vegetarian/Jain meals, hotel preference, visa help..."
              value={specialRequirements}
              onChange={(e) => setSpecialRequirements(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-[#0A0A0C] border border-white/15 rounded-md text-sm text-[#F5F2EB] focus:border-[#C9A24D] focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Selected Destination Packages & Immediate Booking / Enquiry Actions */}
      {selectedDestinationObj && (
        <div
          id="selected-destination-panel"
          className="bg-[#121216] border border-[#C9A24D]/50 rounded-lg p-6 md:p-8 space-y-6"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-4 aspect-[16/10] rounded-lg overflow-hidden border border-white/10 bg-[#0A0A0C]">
              <img
                src={selectedDestinationObj.imageUrl}
                alt={selectedDestinationObj.name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>

            <div className="lg:col-span-8 space-y-3">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#C9A24D] font-medium">
                <span>
                  {selectedDestinationObj.scope === 'domestic'
                    ? 'India Domestic Destination'
                    : 'International Destination'}
                </span>
                <span aria-hidden="true">·</span>
                <span>{selectedDestinationObj.region}</span>
              </div>

              <h2 className="font-display text-3xl md:text-4xl font-semibold text-[#F5F2EB]">
                {selectedDestinationObj.name} Holidays
              </h2>

              <p className="text-sm text-[#D4CFC4] leading-relaxed">
                {selectedDestinationObj.description}
              </p>

              <p className="text-xs text-[#9E9A90]">
                Highlights: {selectedDestinationObj.highlights.join(' · ')}
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-2 text-xs text-[#B8B3A8]">
                <span className="inline-flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-[#C9A24D]" />
                  {adults} Adults{children > 0 ? `, ${children} Children` : ''} · {rooms} Room(s)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#C9A24D]" />
                  {tripType} Trip · {budgetRange}
                </span>
                {(startDate || endDate) && (
                  <span className="inline-flex items-center gap-1.5 tabular-nums">
                    <Calendar className="w-3.5 h-3.5 text-[#C9A24D]" />
                    {startDate || 'Flexible'} {endDate ? `to ${endDate}` : ''}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleBookCustomDestination}
                  className="px-5 py-2.5 bg-[#C9A24D] hover:bg-[#D8B45E] text-[#0A0A0C] text-xs font-semibold rounded-md transition-colors"
                >
                  Book {selectedDestinationObj.name} &amp; Pay via UPI / Gateway
                </button>
                <button
                  type="button"
                  onClick={() => setShowEnquiryBox((prev) => !prev)}
                  className="px-5 py-2.5 border border-white/20 hover:border-[#C9A24D] text-[#F5F2EB] text-xs font-medium rounded-md transition-colors"
                >
                  Send Custom Enquiry
                </button>
                <a
                  href={whatsappDestLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2.5 border border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/10 text-xs font-medium rounded-md transition-colors"
                >
                  <WhatsAppIcon className="w-4 h-4" />
                  <span>WhatsApp Expert</span>
                </a>
              </div>
            </div>
          </div>

          {/* Inline Custom Enquiry Box */}
          {showEnquiryBox && (
            <form
              onSubmit={handleDirectEnquirySubmit}
              className="bg-[#0A0A0C] border border-[#C9A24D]/30 rounded-lg p-5 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[#F5F2EB]">
                  Request Custom Quote for {selectedDestinationObj.name}
                </h3>
              </div>
              {enqError && (
                <p className="text-xs text-red-300">{enqError}</p>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  required
                  placeholder="Your Full Name"
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  className="px-3.5 py-2.5 bg-[#121216] border border-white/15 rounded-md text-sm text-[#F5F2EB]"
                />
                <input
                  type="tel"
                  required
                  placeholder="WhatsApp / Mobile (+91...)"
                  value={guestMobile}
                  onChange={(e) => setGuestMobile(e.target.value)}
                  className="px-3.5 py-2.5 bg-[#121216] border border-white/15 rounded-md text-sm text-[#F5F2EB]"
                />
                <input
                  type="email"
                  required
                  placeholder="Email Address"
                  value={guestEmail}
                  onChange={(e) => setGuestEmail(e.target.value)}
                  className="px-3.5 py-2.5 bg-[#121216] border border-white/15 rounded-md text-sm text-[#F5F2EB]"
                />
              </div>
              <button
                type="submit"
                disabled={enqSubmitting}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#C9A24D] text-[#0A0A0C] text-xs font-semibold rounded-md disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{enqSubmitting ? 'Submitting...' : 'Submit Enquiry'}</span>
              </button>
            </form>
          )}

          {enqSubmitted && (
            <div className="p-4 bg-emerald-950/40 border border-emerald-500/40 rounded-md flex items-start gap-2.5 text-xs text-emerald-200">
              <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p>
                  Enquiry saved for {selectedDestinationObj.name} (Reference:{' '}
                  <span className="font-mono font-semibold text-[#C9A24D]">
                    {enqResult?.enquiryCode || 'Recorded'}
                  </span>
                  ). Our holiday concierge will reach out to {guestEmail} &amp; {guestMobile}.
                </p>
                {enqResult && (
                  <p className="text-[11px] text-[#B8B3A8]">
                    Notification to {COMPANY_INFO.email}:{' '}
                    <span className="text-[#F5F2EB]">{enqResult.emailNotificationStatus}</span>
                    {enqResult.emailDeliveryError &&
                    enqResult.emailNotificationStatus !== 'Sent'
                      ? ` (${enqResult.emailDeliveryError})`
                      : ''}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Available Curated Packages for Selected Destination */}
          <div className="pt-4 border-t border-white/10 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-2xl font-semibold text-[#F5F2EB]">
                Available Packages for {selectedDestinationObj.name}
              </h3>
              <span className="text-xs text-[#9E9A90]">
                {matchingPackages.length} curated package(s)
              </span>
            </div>

            {matchingPackages.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {matchingPackages.map((pkg) => (
                  <PackageCard
                    key={pkg.id}
                    pkg={pkg}
                    b2bRate={agentRates[pkg.id]}
                    onViewDetails={onViewPackage}
                    onBookOrEnquire={(chosen) => onBookPackage(chosen, currentContext)}
                  />
                ))}
              </div>
            ) : (
              <div className="bg-[#0A0A0C] border border-white/10 rounded-lg p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-medium text-[#F5F2EB]">
                    Bespoke {selectedDestinationObj.name} Packages Available On Request
                  </p>
                  <p className="text-xs text-[#9E9A90] mt-1">
                    Custom hotels, transfers, and sightseeing for {selectedDestinationObj.name} are arranged in INR. Click Book to pay a booking advance via UPI or request a custom quotation.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleBookCustomDestination}
                  className="px-4 py-2 bg-[#C9A24D] text-[#0A0A0C] text-xs font-semibold rounded-md whitespace-nowrap"
                >
                  Book {selectedDestinationObj.name} Now
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Full Searchable Destinations Directory (All 65+ Domestic & International) */}
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <p className="text-xs text-[#C9A24D] font-medium mb-1">
              Complete Destination Explorer
            </p>
            <h2 className="font-display text-3xl font-semibold text-[#F5F2EB]">
              {scopeFilter === 'domestic'
                ? 'All Domestic Destinations (India)'
                : scopeFilter === 'international'
                ? 'All International Destinations'
                : 'All Domestic & International Destinations'}
            </h2>
          </div>
          <p className="text-xs text-[#9E9A90] tabular-nums">
            Showing {filteredDestinations.length} destinations
          </p>
        </div>

        {filteredDestinations.length === 0 ? (
          <div className="bg-[#121216] border border-white/10 rounded-lg p-10 text-center space-y-3">
            <p className="font-display text-2xl text-[#F5F2EB]">
              No destinations match &ldquo;{searchQuery}&rdquo;
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setScopeFilter('all');
              }}
              className="px-4 py-2 bg-[#C9A24D] text-[#0A0A0C] text-xs font-semibold rounded-md"
            >
              Show All Destinations
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {filteredDestinations.map((dest) => {
              const isSelected =
                selectedDestinationObj?.id === dest.id ||
                selectedDestName.toLowerCase() === dest.name.toLowerCase();

              const matchedPkgCount = packages.filter((p) => {
                const hay = `${p.title} ${p.destination} ${p.region}`.toLowerCase();
                return (
                  p.published &&
                  (hay.includes(dest.name.toLowerCase()) ||
                    hay.includes(dest.region.toLowerCase()))
                );
              }).length;

              const samplePrice = packages.find((p) => {
                const hay = `${p.title} ${p.destination} ${p.region}`.toLowerCase();
                return (
                  p.published &&
                  p.priceDisplayMode === 'fixed' &&
                  p.startingPriceInr > 0 &&
                  (hay.includes(dest.name.toLowerCase()) ||
                    hay.includes(dest.region.toLowerCase()))
                );
              })?.startingPriceInr;

              return (
                <button
                  key={dest.id}
                  type="button"
                  onClick={() => handleSelectDestination(dest)}
                  className={`group text-left rounded-lg overflow-hidden border transition-all flex flex-col ${
                    isSelected
                      ? 'bg-[#C9A24D]/12 border-[#C9A24D] ring-1 ring-[#C9A24D]'
                      : 'bg-[#121216] border-white/10 hover:border-[#C9A24D]/50'
                  }`}
                >
                  <div className="aspect-[16/10] w-full overflow-hidden bg-[#18181D] relative">
                    <img
                      src={dest.imageUrl}
                      alt={dest.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0A0A0C]/85 via-transparent to-transparent" />
                    <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-[11px] font-medium">
                      <span className="inline-flex items-center gap-1 text-[#C9A24D]">
                        {dest.scope === 'domestic' ? (
                          <Compass className="w-3 h-3" />
                        ) : (
                          <Globe2 className="w-3 h-3" />
                        )}
                        <span>
                          {dest.scope === 'domestic' ? 'Domestic' : 'International'}
                        </span>
                      </span>
                      <span className="text-[#E5E0D5]">{dest.region}</span>
                    </div>
                  </div>

                  <div className="p-4 flex-1 flex flex-col justify-between space-y-2.5 w-full">
                    <div>
                      <h3 className="font-display text-xl font-semibold text-[#F5F2EB] group-hover:text-[#C9A24D] transition-colors">
                        {dest.name}
                      </h3>
                      <p className="text-xs text-[#9E9A90] mt-1 line-clamp-2">
                        {dest.highlights.join(' · ')}
                      </p>
                    </div>
                    <div className="pt-2 border-t border-white/10 flex items-center justify-between text-xs">
                      <span className="text-[#B8B3A8]">
                        {samplePrice
                          ? `From ${formatInr(samplePrice)}`
                          : matchedPkgCount > 0
                          ? `${matchedPkgCount} Package(s)`
                          : 'Custom Packages'}
                      </span>
                      <span className="font-medium text-[#C9A24D]">
                        {isSelected ? 'Selected ✓' : 'Select →'}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};
