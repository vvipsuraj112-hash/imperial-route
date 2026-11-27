import React from 'react';
import { Mail } from 'lucide-react';
import { AppRoute } from '../types/travel';
import { COMPANY_INFO } from '../data/catalog';
import { WhatsAppIcon } from './BrandIcons';

interface FooterProps {
  onNavigate: (route: AppRoute, subTab?: string) => void;
}

export const Footer: React.FC<FooterProps> = ({ onNavigate }) => {
  const go = (route: AppRoute, subTab?: string) => {
    onNavigate(route, subTab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="bg-[#070709] border-t border-[#C9A24D]/20 text-[#A8A398] no-print">
      <div className="max-w-7xl mx-auto px-6 py-16 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
        {/* Brand */}
        <div className="space-y-4">
          <div className="flex items-center gap-3.5">
            <img
              src={COMPANY_INFO.logoUrl}
              alt="Imperial Route Logo"
              className="w-14 h-14 object-cover rounded-md border border-[#C9A24D]/50 bg-[#050811] shrink-0"
            />
            <div>
              <h2 className="font-display text-2xl font-semibold tracking-[0.12em] text-[#F5F2EB]">
                IMPERIAL ROUTE
              </h2>
              <p className="text-xs text-[#C9A24D] font-medium">
                {COMPANY_INFO.tagline}
              </p>
            </div>
          </div>
          <p className="text-sm leading-relaxed text-[#9E9A90]">
            Curated domestic and international holidays, bespoke honeymoons, group departures, and B2B partner operations across India.
          </p>
          <div className="space-y-2 pt-2 text-xs">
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
              <span>{COMPANY_INFO.email}</span>
            </a>
            <p className="text-[#858178] pt-1">
              {COMPANY_INFO.domain} · {COMPANY_INFO.headquarters} · INR ₹
            </p>
          </div>
        </div>

        {/* Destinations & Packages */}
        <div>
          <h3 className="text-sm font-semibold text-[#F5F2EB] mb-4">
            Journeys & Collections
          </h3>
          <ul className="space-y-2.5 text-sm">
            <li>
              <button type="button" onClick={() => go('book')} className="hover:text-[#C9A24D] transition-colors">
                Book Holidays (All Destinations)
              </button>
            </li>
            <li>
              <button type="button" onClick={() => go('domestic')} className="hover:text-[#C9A24D] transition-colors">
                Domestic Packages (India)
              </button>
            </li>
            <li>
              <button type="button" onClick={() => go('international')} className="hover:text-[#C9A24D] transition-colors">
                International Packages
              </button>
            </li>
            <li>
              <button type="button" onClick={() => go('collections')} className="hover:text-[#C9A24D] transition-colors">
                Honeymoon & Luxury Holidays
              </button>
            </li>
            <li>
              <button type="button" onClick={() => go('customize')} className="hover:text-[#C9A24D] transition-colors">
                Customize Your Trip
              </button>
            </li>
            <li>
              <button type="button" onClick={() => go('gallery')} className="hover:text-[#C9A24D] transition-colors">
                Destination Gallery
              </button>
            </li>
            <li>
              <button type="button" onClick={() => go('blog')} className="hover:text-[#C9A24D] transition-colors">
                Travel Guides & Blog
              </button>
            </li>
          </ul>
        </div>

        {/* Portals & Services */}
        <div>
          <h3 className="text-sm font-semibold text-[#F5F2EB] mb-4">
            Portals & Desk Services
          </h3>
          <ul className="space-y-2.5 text-sm">
            <li>
              <button type="button" onClick={() => go('portal', 'customer')} className="hover:text-[#C9A24D] transition-colors">
                Customer Login & My Bookings
              </button>
            </li>
            <li>
              <button type="button" onClick={() => go('portal', 'agent')} className="hover:text-[#C9A24D] transition-colors">
                B2B Travel Agent Portal
              </button>
            </li>
            <li>
              <button type="button" onClick={() => go('services')} className="hover:text-[#C9A24D] transition-colors">
                Hotels, Flights, Visa & Insurance
              </button>
            </li>
            <li>
              <button type="button" onClick={() => go('about')} className="hover:text-[#C9A24D] transition-colors">
                About Imperial Route
              </button>
            </li>
            <li>
              <button type="button" onClick={() => go('contact')} className="hover:text-[#C9A24D] transition-colors">
                Contact Us
              </button>
            </li>
            <li>
              <button type="button" onClick={() => go('faq')} className="hover:text-[#C9A24D] transition-colors">
                Frequently Asked Questions
              </button>
            </li>
          </ul>
        </div>

        {/* Policies & Payment Information */}
        <div>
          <h3 className="text-sm font-semibold text-[#F5F2EB] mb-4">
            Policies & Payment Security
          </h3>
          <ul className="space-y-2.5 text-sm mb-5">
            <li>
              <button type="button" onClick={() => go('legal', 'privacy')} className="hover:text-[#C9A24D] transition-colors">
                Privacy Policy
              </button>
            </li>
            <li>
              <button type="button" onClick={() => go('legal', 'terms')} className="hover:text-[#C9A24D] transition-colors">
                Terms & Conditions
              </button>
            </li>
            <li>
              <button type="button" onClick={() => go('legal', 'cancellation')} className="hover:text-[#C9A24D] transition-colors">
                Cancellation & Refund Policy
              </button>
            </li>
            <li>
              <button type="button" onClick={() => go('legal', 'payment')} className="hover:text-[#C9A24D] transition-colors">
                Payment & Booking Conditions
              </button>
            </li>
          </ul>
          <div className="pt-4 border-t border-white/10 text-xs text-[#858178] space-y-1.5">
            <p className="text-[#D4CFC4] font-medium">Supported Payment Modes (INR)</p>
            <p>UPI ({COMPANY_INFO.upiId}) · Scan &amp; Pay QR · Gateway</p>
            <p>Admin &amp; server-verified checkout · Zero card storage</p>
          </div>
        </div>
      </div>

      <div className="border-t border-white/5 py-5 px-6">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#7D7970]">
          <p>© {new Date().getFullYear()} Imperial Route. All rights reserved.</p>
          <p>B2C & B2B Travel Platform · India (INR ₹)</p>
        </div>
      </div>
    </footer>
  );
};
