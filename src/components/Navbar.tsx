import React, { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { COMPANY_INFO } from '../data/catalog';
import { AppRoute, UserProfile } from '../types/travel';

interface NavbarProps {
  currentRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
  onOpenQuickBook: () => void;
  userProfile: UserProfile | null;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentRoute,
  onNavigate,
  onOpenQuickBook,
  userProfile,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems: { label: string; route: AppRoute }[] = [
    { label: 'Domestic', route: 'domestic' },
    { label: 'International', route: 'international' },
    { label: 'Collections', route: 'collections' },
    { label: 'Services', route: 'services' },
    { label: userProfile ? 'Dashboard' : 'Portal', route: 'portal' },
  ];

  const handleLink = (route: AppRoute) => {
    onNavigate(route);
    setMobileOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <header className="sticky top-0 z-40 bg-[#0A0A0C]/95 backdrop-blur-md border-b border-[#C9A24D]/20 no-print">
      <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Brand crest logo & wordmark */}
        <button
          type="button"
          onClick={() => handleLink('home')}
          className="inline-flex items-center gap-3 font-display text-xl sm:text-2xl font-semibold tracking-[0.14em] text-[#F5F2EB] hover:text-[#C9A24D] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C9A24D]"
        >
          <img
            src={COMPANY_INFO.logoUrl}
            alt="Imperial Route Logo"
            className="h-10 w-10 object-cover rounded border border-[#C9A24D]/50 bg-[#050811] shrink-0"
          />
          <span>IMPERIAL ROUTE</span>
        </button>

        {/* Zone 2: 5 concise single-line navigation links */}
        <nav className="hidden md:flex items-center gap-7" aria-label="Main navigation">
          {navItems.map((item) => {
            const active = currentRoute === item.route;
            return (
              <button
                key={item.route}
                type="button"
                onClick={() => handleLink(item.route)}
                className={`text-sm font-medium transition-colors whitespace-nowrap shrink-0 py-1 border-b ${
                  active
                    ? 'text-[#C9A24D] border-[#C9A24D]'
                    : 'text-[#C8C3B8] border-transparent hover:text-[#F5F2EB] hover:border-[#C9A24D]/50'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary CTA action */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onOpenQuickBook();
            }}
            className={`hidden sm:inline-flex items-center justify-center px-4 py-2 text-xs font-semibold tracking-wide rounded-md transition-colors whitespace-nowrap shrink-0 ${
              currentRoute === 'book'
                ? 'bg-[#D8B45E] text-[#0A0A0C] ring-2 ring-[#C9A24D]/60'
                : 'bg-[#C9A24D] text-[#0A0A0C] hover:bg-[#D8B45E]'
            }`}
          >
            Book Holidays
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden p-2 text-[#F5F2EB] hover:text-[#C9A24D] transition-colors"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="md:hidden bg-[#121216] border-b border-[#C9A24D]/20 px-6 py-4 space-y-2">
          {navItems.map((item) => (
            <button
              key={item.route}
              type="button"
              onClick={() => handleLink(item.route)}
              className={`block w-full text-left py-2.5 text-sm font-medium border-b border-white/5 ${
                currentRoute === item.route ? 'text-[#C9A24D]' : 'text-[#E5E0D5]'
              }`}
            >
              {item.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => handleLink('customize')}
            className="block w-full text-left py-2.5 text-sm font-medium text-[#E5E0D5] border-b border-white/5"
          >
            Customize Your Trip
          </button>
          <button
            type="button"
            onClick={() => handleLink('about')}
            className="block w-full text-left py-2.5 text-sm font-medium text-[#E5E0D5] border-b border-white/5"
          >
            About & Contact
          </button>
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onOpenQuickBook();
            }}
            className="w-full mt-3 py-2.5 px-4 bg-[#C9A24D] text-[#0A0A0C] text-sm font-semibold rounded-md"
          >
            Book Holidays
          </button>
        </div>
      )}
    </header>
  );
};
