import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import {
  DOMESTIC_REGIONS,
  INTERNATIONAL_COUNTRIES,
} from '../data/catalog';
import {
  AgentPackageRate,
  PackageCategory,
  PackageScope,
  TravelPackage,
} from '../types/travel';
import { PackageCard } from './PackageCard';

interface CatalogueViewProps {
  mode: 'domestic' | 'international' | 'collections' | 'gallery';
  packages: TravelPackage[];
  agentRates: Record<string, AgentPackageRate>;
  initialRegionFilter?: string;
  initialCategoryFilter?: PackageCategory | 'All';
  initialSearch?: string;
  onViewPackage: (pkg: TravelPackage) => void;
  onBookPackage: (pkg: TravelPackage) => void;
}

export const CatalogueView: React.FC<CatalogueViewProps> = ({
  mode,
  packages,
  agentRates,
  initialRegionFilter = 'All',
  initialCategoryFilter = 'All',
  initialSearch = '',
  onViewPackage,
  onBookPackage,
}) => {
  const [searchTerm, setSearchTerm] = useState(initialSearch);
  const [selectedRegion, setSelectedRegion] = useState(initialRegionFilter);
  const [selectedCategory, setSelectedCategory] = useState<string>(initialCategoryFilter);
  const [scopeFilter, setScopeFilter] = useState<'all' | PackageScope>(
    mode === 'domestic' ? 'domestic' : mode === 'international' ? 'international' : 'all'
  );

  const directoryEntries =
    mode === 'domestic'
      ? DOMESTIC_REGIONS
      : mode === 'international'
      ? INTERNATIONAL_COUNTRIES
      : [...DOMESTIC_REGIONS.slice(0, 6), ...INTERNATIONAL_COUNTRIES.slice(0, 6)];

  const filteredPackages = useMemo(() => {
    return packages.filter((pkg) => {
      if (mode === 'domestic' && pkg.scope !== 'domestic') return false;
      if (mode === 'international' && pkg.scope !== 'international') return false;
      if (mode === 'collections' && scopeFilter !== 'all' && pkg.scope !== scopeFilter) return false;
      if (selectedRegion !== 'All') {
        const regLower = selectedRegion.toLowerCase();
        const matchesRegion =
          pkg.region.toLowerCase().includes(regLower) ||
          pkg.destination.toLowerCase().includes(regLower) ||
          pkg.title.toLowerCase().includes(regLower);
        if (!matchesRegion) return false;
      }
      if (selectedCategory !== 'All' && pkg.category !== selectedCategory) return false;
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        const matchesSearch =
          pkg.title.toLowerCase().includes(q) ||
          pkg.destination.toLowerCase().includes(q) ||
          pkg.region.toLowerCase().includes(q) ||
          pkg.category.toLowerCase().includes(q);
        if (!matchesSearch) return false;
      }
      return true;
    });
  }, [packages, mode, scopeFilter, selectedRegion, selectedCategory, searchTerm]);

  const categories = [
    'All',
    'Honeymoon',
    'Family',
    'Group Tours',
    'Luxury',
    'Adventure',
    'Weekend Getaways',
  ];

  if (mode === 'gallery') {
    return (
      <section className="max-w-7xl mx-auto px-6 py-16">
        <div className="mb-10">
          <p className="text-xs text-[#C9A24D] font-medium mb-1">Visual Portfolio</p>
          <h1 className="font-display text-4xl md:text-5xl font-semibold text-[#F5F2EB]">
            Destination Gallery
          </h1>
          <p className="text-sm text-[#9E9A90] mt-2">
            Scenes across Imperial Route&apos;s signature domestic and global circuits.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {packages.slice(0, 9).map((pkg) => (
            <div
              key={pkg.id}
              onClick={() => onViewPackage(pkg)}
              className="group cursor-pointer bg-[#121216] border border-white/10 hover:border-[#C9A24D]/50 rounded-lg overflow-hidden"
            >
              <div className="aspect-[4/3] overflow-hidden">
                <img
                  src={pkg.imageUrl}
                  alt={pkg.destination}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
              </div>
              <div className="p-4 flex items-center justify-between text-xs">
                <span className="font-semibold text-[#F5F2EB]">{pkg.destination}</span>
                <span className="text-[#C9A24D]">{pkg.durationLabel}</span>
              </div>
            </div>
          ))}
        </div>
      </section>
    );
  }

  return (
    <section className="max-w-7xl mx-auto px-6 py-14 space-y-12">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-white/10 pb-8">
        <div>
          <p className="text-xs text-[#C9A24D] font-medium mb-1">
            {mode === 'domestic'
              ? 'India Destination Catalogue'
              : mode === 'international'
              ? 'Worldwide Destination Catalogue'
              : 'Curated Holiday Collections'}
          </p>
          <h1 className="font-display text-4xl md:text-5xl font-semibold text-[#F5F2EB]">
            {mode === 'domestic'
              ? 'Domestic Tours Across India'
              : mode === 'international'
              ? 'International Holidays'
              : 'Holiday Collections'}
          </h1>
          <p className="text-sm text-[#9E9A90] mt-2 max-w-2xl">
            {mode === 'domestic'
              ? 'Organized across 16 Indian holiday states and union territories with customizable stays and private transport.'
              : mode === 'international'
              ? 'Explore 20 international countries with curated land arrangements, visa guidance, and Indian rupee tariffs.'
              : 'Filter by Honeymoon, Family, Group Tours, Luxury Holidays, Adventure, or Weekend Getaways.'}
          </p>
        </div>

        {/* Search Input */}
        <div className="relative w-full lg:w-80">
          <Search className="w-4 h-4 text-[#8E8A80] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search destination or package..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-[#121216] border border-white/15 rounded-md text-sm text-[#F5F2EB] focus:border-[#C9A24D] focus:outline-none"
          />
        </div>
      </div>

      {/* Category Filter Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1.5 bg-[#121216] p-1 rounded-lg border border-white/10">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                selectedCategory === cat
                  ? 'bg-[#C9A24D] text-[#0A0A0C]'
                  : 'text-[#B8B3A8] hover:text-[#F5F2EB]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {mode === 'collections' && (
          <div className="flex items-center gap-1 bg-[#121216] p-1 rounded-lg border border-white/10">
            {(['all', 'domestic', 'international'] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setScopeFilter(s)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize ${
                  scopeFilter === s
                    ? 'bg-white/10 text-[#F5F2EB]'
                    : 'text-[#9E9A90] hover:text-[#F5F2EB]'
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Packages Grid */}
      {filteredPackages.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 md:gap-8">
          {filteredPackages.map((pkg) => (
            <PackageCard
              key={pkg.id}
              pkg={pkg}
              b2bRate={agentRates[pkg.id]}
              onViewDetails={onViewPackage}
              onBookOrEnquire={onBookPackage}
            />
          ))}
        </div>
      ) : (
        <div className="bg-[#121216] border border-white/10 rounded-lg p-10 text-center space-y-3">
          <p className="font-display text-2xl text-[#F5F2EB]">
            No Matching Packages for Current Filter
          </p>
          <p className="text-sm text-[#9E9A90]">
            Reset your filters or request a bespoke itinerary for {selectedRegion !== 'All' ? selectedRegion : searchTerm || 'your chosen destination'}.
          </p>
          <button
            type="button"
            onClick={() => {
              setSelectedRegion('All');
              setSelectedCategory('All');
              setSearchTerm('');
            }}
            className="px-5 py-2 bg-[#C9A24D] text-[#0A0A0C] text-xs font-semibold rounded-md"
          >
            Reset All Filters
          </button>
        </div>
      )}

      {/* Complete State-Wise / Country-Wise Destination Matrix */}
      <div className="pt-8 border-t border-white/10">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
          <div>
            <p className="text-xs text-[#C9A24D] font-medium mb-1">Complete Directory</p>
            <h2 className="font-display text-3xl font-semibold text-[#F5F2EB]">
              {mode === 'domestic'
                ? '16 Indian Holiday Regions'
                : mode === 'international'
                ? '20 International Countries'
                : 'Featured Regions & Countries'}
            </h2>
          </div>
          {selectedRegion !== 'All' && (
            <button
              type="button"
              onClick={() => setSelectedRegion('All')}
              className="text-xs text-[#C9A24D] hover:underline"
            >
              Show All Regions
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {directoryEntries.map((entry) => {
            const isSelected = selectedRegion === entry.region;
            return (
              <button
                key={entry.region}
                type="button"
                onClick={() =>
                  setSelectedRegion(isSelected ? 'All' : entry.region)
                }
                className={`p-4 text-left rounded-lg border transition-colors ${
                  isSelected
                    ? 'bg-[#C9A24D]/10 border-[#C9A24D]'
                    : 'bg-[#121216] border-white/10 hover:border-[#C9A24D]/40'
                }`}
              >
                <h3 className="font-display text-xl font-semibold text-[#F5F2EB]">
                  {entry.region}
                </h3>
                <p className="text-xs text-[#9E9A90] mt-1.5 leading-relaxed">
                  {entry.destinations.join(' · ')}
                </p>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
};
