import React, { useState } from 'react';
import { ArrowRight, Check, Mail, Search, Star, X } from 'lucide-react';
import {
  BRAND_IMAGES,
  COMPANY_INFO,
  POPULAR_DESTINATIONS,
  TRAVEL_GUIDES,
} from '../data/catalog';
import { submitEnquiry } from '../services/travelService';
import {
  AgentPackageRate,
  AppRoute,
  EnquirySubmitResult,
  PackageCategory,
  ReviewRecord,
  TravelGuide,
  TravelPackage,
} from '../types/travel';
import { WhatsAppIcon } from './BrandIcons';
import { PackageCard } from './PackageCard';

interface HomeViewProps {
  packages: TravelPackage[];
  agentRates: Record<string, AgentPackageRate>;
  reviews: ReviewRecord[];
  guides: TravelGuide[];
  onNavigate: (route: AppRoute, subTab?: string) => void;
  onSearchPackages: (criteria: {
    destination: string;
    category: string;
    budget: string;
  }) => void;
  onSelectCategory: (category: PackageCategory) => void;
  onSelectDestination: (name: string, scope: 'domestic' | 'international') => void;
  onViewPackage: (pkg: TravelPackage) => void;
  onBookPackage: (pkg: TravelPackage) => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  packages,
  agentRates,
  reviews,
  guides,
  onNavigate,
  onSearchPackages,
  onSelectCategory,
  onSelectDestination,
  onViewPackage,
  onBookPackage,
}) => {
  const [searchDest, setSearchDest] = useState('');
  const [travelDate, setTravelDate] = useState('');
  const [returnDate, setReturnDate] = useState('');
  const [adults, setAdults] = useState('2');
  const [children, setChildren] = useState('0');
  const [budget, setBudget] = useState('Any');
  const [category, setCategory] = useState('All');

  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterConsent, setNewsletterConsent] = useState(false);
  const [newsletterState, setNewsletterState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [newsletterResult, setNewsletterResult] = useState<EnquirySubmitResult | null>(null);
  const [activeGuide, setActiveGuide] = useState<TravelGuide | null>(null);

  // Contact Us & Callback Request Form State
  const [contactType, setContactType] = useState<'contact' | 'callback'>('contact');
  const [contactName, setContactName] = useState('');
  const [contactMobile, setContactMobile] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactDest, setContactDest] = useState('');
  const [contactMessage, setContactMessage] = useState('');
  const [contactSending, setContactSending] = useState(false);
  const [contactError, setContactError] = useState('');
  const [contactResult, setContactResult] = useState<EnquirySubmitResult | null>(null);

  const featuredPackages = packages.filter((p) => p.featured).slice(0, 6);
  const displayFeatured = featuredPackages.length > 0 ? featuredPackages : packages.slice(0, 6);

  const categories: { title: PackageCategory; subtitle: string }[] = [
    { title: 'Honeymoon', subtitle: 'Private villas & romantic retreats' },
    { title: 'Family', subtitle: 'Seamless multi-generation journeys' },
    { title: 'Adventure', subtitle: 'High-altitude passes & expeditions' },
    { title: 'Luxury', subtitle: '5-star palaces & chauffeur touring' },
    { title: 'Group Tours', subtitle: 'Curated fixed-departure itineraries' },
    { title: 'Weekend Getaways', subtitle: 'Refined 3 to 5 day escapes' },
  ];

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSearchPackages({ destination: searchDest, category, budget });
  };

  const handleNewsletterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newsletterEmail.trim() || !newsletterConsent) return;
    setNewsletterState('saving');
    try {
      const result = await submitEnquiry({
        type: 'newsletter',
        name: 'Newsletter Subscriber',
        email: newsletterEmail.trim(),
        mobile: '-',
        destination: 'Offers & Editorial Dispatches',
        source: 'Homepage Newsletter',
        message: 'Consented to receive Imperial Route holiday updates and seasonal offers.',
      });
      setNewsletterResult(result);
      setNewsletterState('saved');
      setNewsletterEmail('');
    } catch {
      setNewsletterState('error');
    }
  };

  const handleContactFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setContactError('');
    if (!contactName.trim() || !contactMobile.trim() || !contactEmail.trim()) {
      setContactError('Please enter your name, mobile number, and email address.');
      return;
    }
    setContactSending(true);
    try {
      const result = await submitEnquiry({
        type: contactType,
        name: contactName.trim(),
        email: contactEmail.trim(),
        mobile: contactMobile.trim(),
        destination: contactDest.trim() || 'General Travel Enquiry',
        source: contactType === 'callback' ? 'Homepage Callback Request' : 'Homepage Contact Us',
        message:
          contactMessage.trim() ||
          `Visitor requested a ${contactType === 'callback' ? 'callback' : 'holiday consultation'} from Homepage Contact Us.`,
      });
      setContactResult(result);
      setContactMessage('');
    } catch (err) {
      setContactError(err instanceof Error ? err.message : 'Unable to submit your enquiry.');
    } finally {
      setContactSending(false);
    }
  };

  return (
    <div>
      {/* Hero Banner */}
      <section className="relative min-h-[76vh] flex items-end border-b border-[#C9A24D]/20 overflow-hidden">
        <img
          src={BRAND_IMAGES.hero}
          alt="Imperial Route luxury coastal sanctuary at golden twilight"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0A0A0C] via-[#0A0A0C]/60 to-[#0A0A0C]/30" />

        <div className="relative z-10 max-w-7xl mx-auto w-full px-6 py-16 md:py-24">
          <div className="max-w-2xl">
            <div className="flex items-center gap-4 mb-5">
              <img
                src={COMPANY_INFO.logoUrl}
                alt="Imperial Route Logo"
                className="w-16 h-16 sm:w-20 sm:h-20 object-cover rounded-lg border border-[#C9A24D]/50 bg-[#050811] shadow-xl shrink-0"
              />
              <div>
                <p className="text-xs font-medium tracking-[0.22em] text-[#C9A24D] uppercase">
                  Imperial Route
                </p>
                <p className="text-sm text-[#D4CFC4] italic mt-0.5">
                  {COMPANY_INFO.tagline}
                </p>
              </div>
            </div>
            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-semibold text-[#F5F2EB] leading-[1.08] [text-wrap:balance]">
              Discover The World With Us
            </h1>
            <p className="mt-4 text-base sm:text-lg text-[#D4CFC4] leading-relaxed max-w-xl">
              Thoughtfully designed domestic and international holidays, private honeymoons, luxury itineraries, and dedicated B2B travel partner solutions in INR.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => onNavigate('book')}
                className="inline-flex items-center gap-2 px-6 py-3 bg-[#C9A24D] hover:bg-[#D8B45E] text-[#0A0A0C] text-sm font-semibold rounded-md transition-colors"
              >
                <span>Book Holidays</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('domestic')}
                className="px-6 py-3 border border-white/25 hover:border-[#C9A24D] text-[#F5F2EB] text-sm font-medium rounded-md transition-colors bg-[#0A0A0C]/50 backdrop-blur-sm"
              >
                Explore Holiday Packages
              </button>
              <button
                type="button"
                onClick={() => onNavigate('customize')}
                className="px-6 py-3 border border-white/25 hover:border-[#C9A24D] text-[#F5F2EB] text-sm font-medium rounded-md transition-colors bg-[#0A0A0C]/50 backdrop-blur-sm"
              >
                Customize Your Trip
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Search Holiday Strip */}
      <section className="bg-[#121216] border-b border-white/10">
        <div className="max-w-7xl mx-auto px-6 py-8">
          <form
            onSubmit={handleSearchSubmit}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-8 gap-3 items-end"
          >
            <div className="lg:col-span-2">
              <label className="block text-xs text-[#9E9A90] mb-1.5">Destination</label>
              <input
                type="text"
                placeholder="Kashmir, Dubai, Bali..."
                value={searchDest}
                onChange={(e) => setSearchDest(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#0A0A0C] border border-white/15 rounded-md text-sm text-[#F5F2EB] focus:border-[#C9A24D] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs text-[#9E9A90] mb-1.5">Travel Date</label>
              <input
                type="date"
                value={travelDate}
                onChange={(e) => setTravelDate(e.target.value)}
                className="w-full px-3 py-2.5 bg-[#0A0A0C] border border-white/15 rounded-md text-sm text-[#F5F2EB] focus:border-[#C9A24D] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs text-[#9E9A90] mb-1.5">Return Date</label>
              <input
                type="date"
                value={returnDate}
                onChange={(e) => setReturnDate(e.target.value)}
                className="w-full px-3 py-2.5 bg-[#0A0A0C] border border-white/15 rounded-md text-sm text-[#F5F2EB] focus:border-[#C9A24D] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs text-[#9E9A90] mb-1.5">Adults / Kids</label>
              <div className="flex gap-1.5">
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={adults}
                  onChange={(e) => setAdults(e.target.value)}
                  aria-label="Adults"
                  className="w-1/2 px-2.5 py-2.5 bg-[#0A0A0C] border border-white/15 rounded-md text-sm text-[#F5F2EB] tabular-nums"
                />
                <input
                  type="number"
                  min={0}
                  max={20}
                  value={children}
                  onChange={(e) => setChildren(e.target.value)}
                  aria-label="Children"
                  className="w-1/2 px-2.5 py-2.5 bg-[#0A0A0C] border border-white/15 rounded-md text-sm text-[#F5F2EB] tabular-nums"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-[#9E9A90] mb-1.5">Budget (INR)</label>
              <select
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
                className="w-full px-3 py-2.5 bg-[#0A0A0C] border border-white/15 rounded-md text-sm text-[#F5F2EB]"
              >
                <option value="Any">Any Budget</option>
                <option value="Under 50000">Under ₹50,000</option>
                <option value="50000-150000">₹50,000 – ₹1,50,000</option>
                <option value="Above 150000">₹1,50,000+</option>
              </select>
            </div>

            <div>
              <label className="block text-xs text-[#9E9A90] mb-1.5">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2.5 bg-[#0A0A0C] border border-white/15 rounded-md text-sm text-[#F5F2EB]"
              >
                <option value="All">All Categories</option>
                <option value="Honeymoon">Honeymoon</option>
                <option value="Family">Family</option>
                <option value="Luxury">Luxury</option>
                <option value="Group Tours">Group Tours</option>
                <option value="Adventure">Adventure</option>
                <option value="Weekend Getaways">Weekend Getaways</option>
              </select>
            </div>

            <button
              type="submit"
              className="inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-[#C9A24D] hover:bg-[#D8B45E] text-[#0A0A0C] text-sm font-semibold rounded-md transition-colors whitespace-nowrap"
            >
              <Search className="w-4 h-4" />
              <span>Search</span>
            </button>
          </form>
        </div>
      </section>

      {/* Popular Destinations */}
      <section className="max-w-7xl mx-auto px-6 py-16 md:py-20">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <p className="text-xs text-[#C9A24D] font-medium mb-1">Curated Geography</p>
            <h2 className="font-display text-3xl md:text-4xl font-semibold text-[#F5F2EB]">
              Popular Destinations
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-5 text-sm">
            <button
              type="button"
              onClick={() => onNavigate('book')}
              className="text-[#C9A24D] font-medium hover:underline"
            >
              Book Holidays (All 65+ Destinations)
            </button>
            <button
              type="button"
              onClick={() => onNavigate('domestic')}
              className="text-[#D4CFC4] hover:text-[#C9A24D]"
            >
              Domestic India
            </button>
            <button
              type="button"
              onClick={() => onNavigate('international')}
              className="text-[#D4CFC4] hover:text-[#C9A24D]"
            >
              International
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-6">
          {POPULAR_DESTINATIONS.map((dest) => (
            <button
              key={dest.name}
              type="button"
              onClick={() => onSelectDestination(dest.name, dest.scope)}
              className="group relative aspect-[4/3] rounded-lg overflow-hidden border border-white/10 hover:border-[#C9A24D]/60 text-left transition-all"
            >
              <img
                src={dest.imageUrl}
                alt={dest.name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />
              <div className="absolute bottom-3.5 left-4 right-4">
                <p className="text-xs text-[#C9A24D]">
                  {dest.scope === 'domestic' ? 'India' : 'International'}
                </p>
                <h3 className="font-display text-xl font-semibold text-[#F5F2EB]">
                  {dest.name}
                </h3>
                <p className="text-xs text-[#B8B3A8] truncate">{dest.subtitle}</p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Featured Packages */}
      <section className="bg-[#0F0F13] border-y border-white/10 py-16 md:py-20">
        <div className="max-w-7xl mx-auto px-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-xs text-[#C9A24D] font-medium mb-1">Signature Collection</p>
              <h2 className="font-display text-3xl md:text-4xl font-semibold text-[#F5F2EB]">
                Featured Holiday Packages
              </h2>
            </div>
            <p className="text-xs text-[#8E8A80] max-w-md">
              Sample catalogue entries shown below. Live INR rates, dates, and hotel availability are published and verified by the administrator.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 md:gap-8">
            {displayFeatured.map((pkg) => (
              <PackageCard
                key={pkg.id}
                pkg={pkg}
                b2bRate={agentRates[pkg.id]}
                onViewDetails={onViewPackage}
                onBookOrEnquire={onBookPackage}
              />
            ))}
          </div>
        </div>
      </section>

      {/* Explore by Category */}
      <section className="max-w-7xl mx-auto px-6 py-16 md:py-20">
        <div className="mb-10">
          <p className="text-xs text-[#C9A24D] font-medium mb-1">Travel Styles</p>
          <h2 className="font-display text-3xl md:text-4xl font-semibold text-[#F5F2EB]">
            Explore by Category
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {categories.map((cat, idx) => (
            <button
              key={cat.title}
              type="button"
              onClick={() => onSelectCategory(cat.title)}
              className="group p-6 bg-[#121216] border border-white/10 hover:border-[#C9A24D]/60 rounded-lg text-left transition-colors flex items-center justify-between gap-4"
            >
              <div>
                <p className="text-xs text-[#C9A24D] font-mono tabular-nums mb-1">
                  0{idx + 1}.
                </p>
                <h3 className="font-display text-2xl font-semibold text-[#F5F2EB] group-hover:text-[#C9A24D] transition-colors">
                  {cat.title}
                </h3>
                <p className="text-sm text-[#9E9A90] mt-1">{cat.subtitle}</p>
              </div>
              <ArrowRight className="w-5 h-5 text-[#8E8A80] group-hover:text-[#C9A24D] shrink-0 transition-colors" />
            </button>
          ))}
        </div>
      </section>

      {/* Why Choose Imperial Route & How Booking Works */}
      <section className="bg-[#121216] border-y border-white/10 py-16 md:py-20">
        <div className="max-w-7xl mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-12">
          <div className="lg:col-span-7">
            <p className="text-xs text-[#C9A24D] font-medium mb-1">Our Standards</p>
            <h2 className="font-display text-3xl md:text-4xl font-semibold text-[#F5F2EB] mb-8">
              Why Choose Imperial Route
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              {[
                { num: '01.', title: 'Customized Packages', desc: 'Tailored pacing, room categories, and private sightseeing matched to your dates.' },
                { num: '02.', title: 'Professional Travel Assistance', desc: 'Dedicated guidance across flights, visas, travel insurance, and ground operations.' },
                { num: '03.', title: 'Domestic & International Reach', desc: '16 Indian holiday regions and 20 global countries under one coordinated desk.' },
                { num: '04.', title: 'Quality Accommodation', desc: 'Carefully vetted 3-star, 4-star, 5-star, and boutique heritage properties.' },
                { num: '05.', title: 'Transparent INR Pricing', desc: 'Clear itemized totals in Indian Rupees with server-verified payment receipts.' },
                { num: '06.', title: 'B2C & B2B Partner Platform', desc: 'Dedicated portals for individual travellers and verified Indian travel agencies.' },
              ].map((item) => (
                <div key={item.num} className="border-t border-white/10 pt-4">
                  <span className="font-mono text-xs text-[#C9A24D] tabular-nums">{item.num}</span>
                  <h3 className="text-base font-semibold text-[#F5F2EB] mt-1">{item.title}</h3>
                  <p className="text-sm text-[#9E9A90] mt-1.5 leading-relaxed">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 bg-[#0A0A0C] border border-[#C9A24D]/25 rounded-lg p-6 md:p-8">
            <p className="text-xs text-[#C9A24D] font-medium mb-1">Booking Workflow</p>
            <h2 className="font-display text-2xl md:text-3xl font-semibold text-[#F5F2EB] mb-6">
              How Booking Works
            </h2>
            <ol className="space-y-5">
              {[
                { step: '01', title: 'Search Destination', desc: 'Filter domestic or international itineraries by season, duration, or style.' },
                { step: '02', title: 'Select Package', desc: 'Review day-wise sightseeing, meal plans, hotel tier, and inclusions.' },
                { step: '03', title: 'Enter Traveller Details', desc: 'Generate an official sequential IR-YYYY-000001 booking reference.' },
                { step: '04', title: 'Verified INR Payment', desc: 'Pay advance or full amount via UPI, Cards, or Net Banking with server verification.' },
                { step: '05', title: 'Confirmation & Voucher', desc: 'Download your confirmation voucher and invoice from your dashboard.' },
              ].map((s) => (
                <li key={s.step} className="flex gap-4">
                  <span className="font-mono text-xs text-[#C9A24D] pt-1 tabular-nums">{s.step}</span>
                  <div>
                    <h3 className="text-sm font-semibold text-[#F5F2EB]">{s.title}</h3>
                    <p className="text-xs text-[#9E9A90] mt-0.5 leading-relaxed">{s.desc}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* Genuine Customer Reviews (Verified from Firestore only) */}
      <section className="max-w-7xl mx-auto px-6 py-16 md:py-20">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs text-[#C9A24D] font-medium mb-1">Traveller Feedback</p>
            <h2 className="font-display text-3xl md:text-4xl font-semibold text-[#F5F2EB]">
              Verified Customer Reviews
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('portal')}
            className="text-xs font-medium text-[#C9A24D] hover:underline"
          >
            Submit Review via Booking Dashboard
          </button>
        </div>

        {reviews.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {reviews.map((rev) => (
              <div
                key={rev.id}
                className="bg-[#121216] border border-white/10 p-6 rounded-lg space-y-3"
              >
                <div className="flex items-center gap-1 text-[#C9A24D]">
                  {Array.from({ length: rev.rating }).map((_, idx) => (
                    <Star key={idx} className="w-4 h-4 fill-[#C9A24D]" />
                  ))}
                </div>
                <p className="text-sm text-[#D4CFC4] leading-relaxed">
                  &ldquo;{rev.comment}&rdquo;
                </p>
                <div className="pt-3 border-t border-white/10 text-xs text-[#9E9A90]">
                  <span className="font-semibold text-[#F5F2EB]">{rev.authorName}</span>
                  <span aria-hidden="true"> · </span>
                  <span>{rev.destination}</span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="bg-[#121216] border border-white/10 rounded-lg p-8 text-center">
            <p className="font-display text-2xl text-[#F5F2EB]">
              Only Genuine Verified Reviews
            </p>
            <p className="text-sm text-[#9E9A90] max-w-xl mx-auto mt-2 leading-relaxed">
              Imperial Route publishes strictly authentic feedback submitted by verified travellers after completing their journey and moderated by our team.
            </p>
          </div>
        )}
      </section>

      {/* Travel Blog / Guides */}
      <section className="bg-[#0F0F13] border-y border-white/10 py-16 md:py-20">
        <div className="max-w-7xl mx-auto px-6">
          <div className="flex items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-xs text-[#C9A24D] font-medium mb-1">Editorial Dispatches</p>
              <h2 className="font-display text-3xl md:text-4xl font-semibold text-[#F5F2EB]">
                Travel Guides & Insights
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('blog')}
              className="text-xs text-[#C9A24D] hover:underline"
            >
              Read All Guides
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {(guides.length > 0 ? guides : TRAVEL_GUIDES).slice(0, 4).map((guide) => (
              <article
                key={guide.id}
                onClick={() => setActiveGuide(guide)}
                className="group cursor-pointer bg-[#121216] border border-white/10 hover:border-[#C9A24D]/50 rounded-lg overflow-hidden transition-colors flex flex-col"
              >
                <div className="aspect-[4/3] overflow-hidden bg-[#18181D]">
                  <img
                    src={guide.imageUrl}
                    alt={guide.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                </div>
                <div className="p-5 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="text-xs text-[#9E9A90] mb-2">
                      <span>{guide.category}</span>
                      <span aria-hidden="true"> · </span>
                      <span>{guide.readTime}</span>
                    </div>
                    <h3 className="font-display text-xl font-semibold text-[#F5F2EB] group-hover:text-[#C9A24D] transition-colors leading-snug">
                      {guide.title}
                    </h3>
                    <p className="text-xs text-[#9E9A90] mt-2 line-clamp-3 leading-relaxed">
                      {guide.excerpt}
                    </p>
                  </div>
                  <p className="text-xs font-medium text-[#C9A24D] mt-4">Read Guide →</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Contact Us Section */}
      <section id="contact-us" className="border-t border-white/10 bg-[#0D0D11]">
        <div className="max-w-7xl mx-auto px-6 py-16">
          <div className="bg-[#121216] border border-[#C9A24D]/35 rounded-lg p-8 md:p-12 space-y-10">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-7 flex flex-col sm:flex-row items-start sm:items-center gap-6">
                <img
                  src={COMPANY_INFO.logoUrl}
                  alt="Imperial Route Logo"
                  className="w-24 h-24 sm:w-28 sm:h-28 object-cover rounded-lg border border-[#C9A24D]/50 bg-[#050811] shadow-xl shrink-0"
                />
                <div className="space-y-2">
                  <p className="text-xs font-medium tracking-[0.18em] text-[#C9A24D] uppercase">
                    Contact Us
                  </p>
                  <h2 className="font-display text-3xl md:text-4xl font-semibold tracking-[0.06em] text-[#F5F2EB]">
                    IMPERIAL ROUTE
                  </h2>
                  <p className="text-sm italic text-[#C9A24D]">
                    {COMPANY_INFO.tagline}
                  </p>
                  <p className="text-sm text-[#9E9A90] max-w-lg pt-1">
                    Speak directly with our holiday specialists for curated domestic and international itineraries, group departures, and B2B enquiries.
                  </p>
                </div>
              </div>

              <div className="lg:col-span-5 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3">
                  <a
                    href={COMPANY_INFO.whatsappLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-3.5 px-4 py-3 bg-[#0A0A0C] border border-white/10 hover:border-emerald-500/50 rounded-md transition-colors group"
                  >
                    <WhatsAppIcon className="w-5 h-5 text-emerald-400 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs text-[#8E8A80]">WhatsApp</p>
                      <p className="text-sm font-medium text-[#F5F2EB] group-hover:text-emerald-300 transition-colors tabular-nums">
                        {COMPANY_INFO.whatsappNumber}
                      </p>
                    </div>
                  </a>

                  <a
                    href={COMPANY_INFO.mailtoLink}
                    className="flex items-center gap-3.5 px-4 py-3 bg-[#0A0A0C] border border-white/10 hover:border-[#C9A24D]/60 rounded-md transition-colors group"
                  >
                    <Mail className="w-5 h-5 text-[#C9A24D] shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs text-[#8E8A80]">Email</p>
                      <p className="text-sm font-medium text-[#F5F2EB] group-hover:text-[#C9A24D] transition-colors truncate">
                        {COMPANY_INFO.email}
                      </p>
                    </div>
                  </a>
                </div>

                <div className="flex flex-col sm:flex-row gap-3 pt-1">
                  <a
                    href={COMPANY_INFO.whatsappLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-md transition-colors whitespace-nowrap"
                  >
                    <WhatsAppIcon className="w-4 h-4 shrink-0" />
                    <span>Chat on WhatsApp</span>
                  </a>
                  <a
                    href={COMPANY_INFO.mailtoLink}
                    className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 bg-[#C9A24D] hover:bg-[#D8B45E] text-[#0A0A0C] text-xs font-semibold rounded-md transition-colors whitespace-nowrap"
                  >
                    <Mail className="w-4 h-4 shrink-0" />
                    <span>Send us an Email</span>
                  </a>
                </div>
              </div>
            </div>

            {/* Instant Enquiry & Callback Form */}
            <div className="pt-8 border-t border-white/10">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
                <div>
                  <h3 className="font-display text-2xl font-semibold text-[#F5F2EB]">
                    Send an Enquiry or Request a Callback
                  </h3>
                  <p className="text-xs text-[#9E9A90]">
                    Every enquiry is saved with a reference ID and routed directly to {COMPANY_INFO.email}.
                  </p>
                </div>
                <div className="flex gap-1.5 bg-[#0A0A0C] p-1 rounded-lg border border-white/10 w-fit text-xs">
                  <button
                    type="button"
                    onClick={() => setContactType('contact')}
                    className={`px-3 py-1.5 rounded font-medium ${
                      contactType === 'contact'
                        ? 'bg-[#C9A24D] text-[#0A0A0C]'
                        : 'text-[#B8B3A8]'
                    }`}
                  >
                    General Enquiry
                  </button>
                  <button
                    type="button"
                    onClick={() => setContactType('callback')}
                    className={`px-3 py-1.5 rounded font-medium ${
                      contactType === 'callback'
                        ? 'bg-[#C9A24D] text-[#0A0A0C]'
                        : 'text-[#B8B3A8]'
                    }`}
                  >
                    Request Callback
                  </button>
                </div>
              </div>

              {contactError && (
                <p className="mb-4 text-xs text-red-300 bg-red-950/40 border border-red-500/35 p-3 rounded">
                  {contactError}
                </p>
              )}

              {contactResult ? (
                <div className="p-4 bg-[#0A0A0C] border border-[#C9A24D]/40 rounded-md flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                  <div className="space-y-1">
                    <p className="text-emerald-300 font-semibold flex items-center gap-1.5">
                      <Check className="w-4 h-4" />
                      <span>
                        Enquiry Saved — Reference ID: {contactResult.enquiryCode}
                      </span>
                    </p>
                    <p className="text-[#B8B3A8]">
                      Email notification to {COMPANY_INFO.email}:{' '}
                      <span className="text-[#F5F2EB] font-medium">
                        {contactResult.emailNotificationStatus}
                      </span>
                      {contactResult.emailDeliveryError &&
                      contactResult.emailNotificationStatus !== 'Sent'
                        ? ` (${contactResult.emailDeliveryError})`
                        : '.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setContactResult(null)}
                    className="px-4 py-2 bg-[#C9A24D] text-[#0A0A0C] font-semibold rounded w-fit shrink-0"
                  >
                    Send Another
                  </button>
                </div>
              ) : (
                <form onSubmit={handleContactFormSubmit} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                  <input
                    type="text"
                    required
                    placeholder="Full Name *"
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    className="px-3.5 py-2.5 bg-[#0A0A0C] border border-white/15 rounded-md text-sm text-[#F5F2EB]"
                  />
                  <input
                    type="tel"
                    required
                    placeholder="Mobile / WhatsApp *"
                    value={contactMobile}
                    onChange={(e) => setContactMobile(e.target.value)}
                    className="px-3.5 py-2.5 bg-[#0A0A0C] border border-white/15 rounded-md text-sm text-[#F5F2EB]"
                  />
                  <input
                    type="email"
                    required
                    placeholder="Email Address *"
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    className="px-3.5 py-2.5 bg-[#0A0A0C] border border-white/15 rounded-md text-sm text-[#F5F2EB]"
                  />
                  <input
                    type="text"
                    placeholder="Destination / Package Interest"
                    value={contactDest}
                    onChange={(e) => setContactDest(e.target.value)}
                    className="px-3.5 py-2.5 bg-[#0A0A0C] border border-white/15 rounded-md text-sm text-[#F5F2EB]"
                  />
                  <textarea
                    rows={2}
                    placeholder={
                      contactType === 'callback'
                        ? 'Preferred callback time & travel dates...'
                        : 'Tell us your destination, travel dates, and number of travellers...'
                    }
                    value={contactMessage}
                    onChange={(e) => setContactMessage(e.target.value)}
                    className="sm:col-span-2 lg:col-span-3 px-3.5 py-2.5 bg-[#0A0A0C] border border-white/15 rounded-md text-sm text-[#F5F2EB]"
                  />
                  <button
                    type="submit"
                    disabled={contactSending}
                    className="py-2.5 px-5 bg-[#C9A24D] hover:bg-[#D8B45E] text-[#0A0A0C] text-xs font-semibold rounded-md transition-colors disabled:opacity-50"
                  >
                    {contactSending
                      ? 'Submitting...'
                      : contactType === 'callback'
                      ? 'Request Callback'
                      : 'Submit Enquiry'}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Newsletter */}
      <section className="max-w-7xl mx-auto px-6 py-16">
        <div className="bg-[#121216] border border-[#C9A24D]/30 rounded-lg p-8 md:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-6">
            <p className="text-xs text-[#C9A24D] font-medium mb-1">Seasonal Dispatches</p>
            <h2 className="font-display text-3xl font-semibold text-[#F5F2EB]">
              Receive Curated Holiday Releases
            </h2>
            <p className="text-sm text-[#9E9A90] mt-2">
              Subscribe for new domestic & international departure windows and verified seasonal offers.
            </p>
          </div>

          <form onSubmit={handleNewsletterSubmit} className="lg:col-span-6 space-y-3">
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="email"
                required
                placeholder="Enter your email address"
                value={newsletterEmail}
                onChange={(e) => setNewsletterEmail(e.target.value)}
                className="flex-1 px-4 py-2.5 bg-[#0A0A0C] border border-white/15 rounded-md text-sm text-[#F5F2EB] focus:border-[#C9A24D] focus:outline-none"
              />
              <button
                type="submit"
                disabled={newsletterState === 'saving' || !newsletterConsent}
                className="px-6 py-2.5 bg-[#C9A24D] hover:bg-[#D8B45E] text-[#0A0A0C] text-xs font-semibold rounded-md transition-colors disabled:opacity-50 whitespace-nowrap"
              >
                {newsletterState === 'saving' ? 'Subscribing...' : 'Subscribe'}
              </button>
            </div>
            <label className="flex items-center gap-2 text-xs text-[#9E9A90] cursor-pointer">
              <input
                type="checkbox"
                checked={newsletterConsent}
                onChange={(e) => setNewsletterConsent(e.target.checked)}
                className="accent-[#C9A24D]"
              />
              <span>I consent to receive travel updates and offers from Imperial Route.</span>
            </label>
            {newsletterState === 'saved' && (
              <p className="text-xs text-[#C9A24D] flex items-center gap-1.5">
                <Check className="w-4 h-4" />
                <span>
                  Subscription recorded ({newsletterResult?.enquiryCode}). Notification status:{' '}
                  {newsletterResult?.emailNotificationStatus || 'Recorded'}.
                </span>
              </p>
            )}
          </form>
        </div>
      </section>

      {/* Guide Reader Modal */}
      {activeGuide && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#121216] border border-[#C9A24D]/30 rounded-lg max-w-2xl w-full overflow-hidden my-8">
            <div className="aspect-[16/9] relative">
              <img
                src={activeGuide.imageUrl}
                alt={activeGuide.title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <button
                type="button"
                onClick={() => setActiveGuide(null)}
                className="absolute top-3 right-3 p-2 bg-black/70 text-white rounded-md"
                aria-label="Close guide"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 md:p-8 space-y-4">
              <div className="text-xs text-[#C9A24D]">
                <span>{activeGuide.category}</span>
                <span aria-hidden="true"> · </span>
                <span>{activeGuide.readTime}</span>
              </div>
              <h3 className="font-display text-3xl font-semibold text-[#F5F2EB]">
                {activeGuide.title}
              </h3>
              <p className="text-sm text-[#D4CFC4] leading-relaxed">{activeGuide.content}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
