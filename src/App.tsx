/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { User, onAuthStateChanged } from 'firebase/auth';
import { Mail } from 'lucide-react';
import { BookingModal } from './components/BookingModal';
import { BookHolidayView } from './components/BookHolidayView';
import { WhatsAppIcon } from './components/BrandIcons';
import { CatalogueView } from './components/CatalogueView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Footer } from './components/Footer';
import { HomeView } from './components/HomeView';
import { Navbar } from './components/Navbar';
import { PackageDetailView } from './components/PackageDetailView';
import { PortalView } from './components/PortalView';
import { ServicesAndInfoView } from './components/ServicesAndInfoView';
import {
  COMPANY_INFO,
  DEFAULT_MANAGED_DESTINATIONS,
  SAMPLE_PACKAGES,
  TRAVEL_GUIDES,
} from './data/catalog';
import { auth } from './lib/firebase';
import {
  fetchActiveDestinations,
  fetchAgentRateForPackage,
  fetchAllAgentRatesAdmin,
  fetchPublishedBlogs,
  fetchPublishedPackages,
  fetchPublishedReviews,
  getUserProfile,
  isAdminEmail,
} from './services/travelService';
import {
  AgentPackageRate,
  AppRoute,
  BookHolidayContext,
  ManagedDestination,
  PackageCategory,
  ReviewRecord,
  TravelGuide,
  TravelPackage,
  UserProfile,
} from './types/travel';

export default function App() {
  const [route, setRoute] = useState<AppRoute>('home');
  const [legalTab, setLegalTab] = useState<string>('privacy');
  const [portalTab, setPortalTab] = useState<'customer' | 'agent' | 'admin'>('customer');

  const [destinations, setDestinations] = useState<ManagedDestination[]>(
    DEFAULT_MANAGED_DESTINATIONS
  );
  const [packages, setPackages] = useState<TravelPackage[]>(SAMPLE_PACKAGES);
  const [agentRates, setAgentRates] = useState<Record<string, AgentPackageRate>>({});
  const [reviews, setReviews] = useState<ReviewRecord[]>([]);
  const [guides, setGuides] = useState<TravelGuide[]>(TRAVEL_GUIDES);

  const [selectedPackage, setSelectedPackage] = useState<TravelPackage | null>(null);
  const [bookingPackage, setBookingPackage] = useState<TravelPackage | null>(null);
  const [bookingContext, setBookingContext] = useState<BookHolidayContext | undefined>(
    undefined
  );
  const [bookInitialDest, setBookInitialDest] = useState<string>('');

  const [catalogueRegion, setCatalogueRegion] = useState<string>('All');
  const [catalogueCategory, setCatalogueCategory] = useState<PackageCategory | 'All'>('All');
  const [catalogueSearch, setCatalogueSearch] = useState<string>('');

  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);

  const loadPublicContent = useCallback(async () => {
    const [dests, pkgs, revs, blgs] = await Promise.all([
      fetchActiveDestinations(),
      fetchPublishedPackages(),
      fetchPublishedReviews(),
      fetchPublishedBlogs(),
    ]);
    setDestinations(dests);
    setPackages(pkgs);
    setReviews(revs);
    setGuides(blgs);
  }, []);

  useEffect(() => {
    loadPublicContent();
  }, [loadPublicContent]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) {
        setUserProfile(null);
        setAgentRates({});
        return;
      }
      try {
        const profile = await getUserProfile(user.uid);
        setUserProfile(profile);

        if (isAdminEmail(user.email)) {
          const allRates = await fetchAllAgentRatesAdmin();
          setAgentRates(allRates);
        } else if (profile?.role === 'agent' && profile?.agentStatus === 'approved') {
          // Fetch confidential B2B rates strictly for approved B2B agents
          const entries = await Promise.all(
            packages.map(async (pkg) => {
              const rate = await fetchAgentRateForPackage(pkg.id);
              return rate ? ([pkg.id, rate] as const) : null;
            })
          );
          const map: Record<string, AgentPackageRate> = {};
          entries.forEach((item) => {
            if (item) map[item[0]] = item[1];
          });
          setAgentRates(map);
        } else {
          setAgentRates({});
        }
      } catch {
        setAgentRates({});
      }
    });
    return () => unsub();
  }, [packages]);

  const handleNavigate = (nextRoute: AppRoute, subTab?: string) => {
    if (nextRoute === 'legal' && subTab) {
      setLegalTab(subTab);
    }
    if (nextRoute === 'portal' && (subTab === 'customer' || subTab === 'agent' || subTab === 'admin')) {
      setPortalTab(subTab);
    }
    if (nextRoute === 'book') {
      setBookInitialDest(subTab || '');
    }
    if (nextRoute === 'domestic' || nextRoute === 'international' || nextRoute === 'collections') {
      setCatalogueRegion('All');
      setCatalogueCategory('All');
      setCatalogueSearch('');
    }
    setRoute(nextRoute);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSearchFromHome = (criteria: {
    destination: string;
    category: string;
    budget: string;
  }) => {
    setCatalogueSearch(criteria.destination);
    setCatalogueCategory(
      criteria.category === 'All' ? 'All' : (criteria.category as PackageCategory)
    );
    setCatalogueRegion('All');
    setRoute('collections');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectCategory = (category: PackageCategory) => {
    setCatalogueCategory(category);
    setCatalogueRegion('All');
    setCatalogueSearch('');
    setRoute('collections');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectDestination = (name: string, scope: 'domestic' | 'international') => {
    setCatalogueRegion(name);
    setCatalogueCategory('All');
    setCatalogueSearch('');
    setRoute(scope);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleViewPackage = (pkg: TravelPackage) => {
    setSelectedPackage(pkg);
    setRoute('package-detail');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleQuickBook = () => {
    setBookInitialDest('');
    setRoute('book');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openBookingForPackage = (pkg: TravelPackage, context?: BookHolidayContext) => {
    setBookingContext(context);
    setBookingPackage(pkg);
  };

  return (
    <ErrorBoundary>
      <div className="min-h-screen flex flex-col bg-[#0A0A0C] text-[#F5F2EB]">
        <Navbar
          currentRoute={route}
          onNavigate={(r) => handleNavigate(r)}
          onOpenQuickBook={handleQuickBook}
          userProfile={userProfile}
        />

        <main className="flex-1">
          {route === 'home' && (
            <HomeView
              packages={packages}
              agentRates={agentRates}
              reviews={reviews}
              guides={guides}
              onNavigate={handleNavigate}
              onSearchPackages={handleSearchFromHome}
              onSelectCategory={handleSelectCategory}
              onSelectDestination={handleSelectDestination}
              onViewPackage={handleViewPackage}
              onBookPackage={(pkg) => openBookingForPackage(pkg)}
            />
          )}

          {route === 'book' && (
            <BookHolidayView
              key={`book-${bookInitialDest}`}
              destinations={destinations}
              packages={packages}
              agentRates={agentRates}
              initialDestination={bookInitialDest}
              onViewPackage={handleViewPackage}
              onBookPackage={openBookingForPackage}
            />
          )}

          {(route === 'domestic' ||
            route === 'international' ||
            route === 'collections' ||
            route === 'gallery') && (
            <CatalogueView
              key={`${route}-${catalogueRegion}-${catalogueCategory}-${catalogueSearch}`}
              mode={route}
              packages={packages}
              agentRates={agentRates}
              initialRegionFilter={catalogueRegion}
              initialCategoryFilter={catalogueCategory}
              initialSearch={catalogueSearch}
              onViewPackage={handleViewPackage}
              onBookPackage={(pkg) => openBookingForPackage(pkg)}
            />
          )}

          {route === 'package-detail' && selectedPackage && (
            <PackageDetailView
              pkg={selectedPackage}
              b2bRate={agentRates[selectedPackage.id]}
              onBack={() =>
                handleNavigate(
                  selectedPackage.scope === 'domestic' ? 'domestic' : 'international'
                )
              }
              onBookOrEnquire={(pkg) => openBookingForPackage(pkg)}
            />
          )}

          {(route === 'customize' ||
            route === 'services' ||
            route === 'about' ||
            route === 'contact' ||
            route === 'blog' ||
            route === 'faq' ||
            route === 'legal') && (
            <ServicesAndInfoView
              route={route}
              legalKey={legalTab}
              guides={guides}
            />
          )}

          {route === 'portal' && (
            <PortalView
              firebaseUser={
                firebaseUser
                  ? {
                      uid: firebaseUser.uid,
                      email: firebaseUser.email,
                      displayName: firebaseUser.displayName,
                      emailVerified: firebaseUser.emailVerified,
                    }
                  : null
              }
              userProfile={userProfile}
              initialPortalType={portalTab}
              packages={packages}
              agentRates={agentRates}
              onProfileUpdated={(p) => setUserProfile(p)}
              onPackagesChanged={loadPublicContent}
              onDestinationsChanged={loadPublicContent}
              onBookPackage={(pkg) => openBookingForPackage(pkg)}
            />
          )}
        </main>

        <Footer onNavigate={handleNavigate} />

        {/* Floating Quick Contact Icons (WhatsApp & Email) */}
        <div className="fixed bottom-5 right-5 z-40 flex flex-col gap-2.5 no-print">
          <a
            href={COMPANY_INFO.mailtoLink}
            aria-label="Send email to Imperial Route"
            title={`Email: ${COMPANY_INFO.email}`}
            className="w-11 h-11 rounded-full bg-[#121216] border border-[#C9A24D]/60 text-[#C9A24D] hover:bg-[#C9A24D] hover:text-[#0A0A0C] shadow-lg flex items-center justify-center transition-colors"
          >
            <Mail className="w-5 h-5" />
          </a>
          <a
            href={COMPANY_INFO.whatsappLink}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Chat with Imperial Route on WhatsApp"
            title={`WhatsApp: ${COMPANY_INFO.whatsappNumber}`}
            className="w-12 h-12 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white border border-emerald-400/50 shadow-xl flex items-center justify-center transition-colors"
          >
            <WhatsAppIcon className="w-6 h-6" />
          </a>
        </div>

        {bookingPackage && (
          <BookingModal
            pkg={bookingPackage}
            b2bRate={agentRates[bookingPackage.id]}
            userProfile={userProfile}
            initialContext={bookingContext}
            onRequireAuth={() => {
              setBookingPackage(null);
              setBookingContext(undefined);
              handleNavigate('portal', 'customer');
            }}
            onClose={() => {
              setBookingPackage(null);
              setBookingContext(undefined);
            }}
            onBookingCompleted={() => {
              // Refresh or navigate cleanly if desired
            }}
          />
        )}
      </div>
    </ErrorBoundary>
  );
}
