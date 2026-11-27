import React, { useState } from 'react';
import { ArrowRight, MapPin } from 'lucide-react';
import { formatInr } from '../data/catalog';
import { AgentPackageRate, TravelPackage } from '../types/travel';

interface PackageCardProps {
  pkg: TravelPackage;
  b2bRate?: AgentPackageRate | null;
  onViewDetails: (pkg: TravelPackage) => void;
  onBookOrEnquire: (pkg: TravelPackage) => void;
}

export const PackageCard: React.FC<PackageCardProps> = ({
  pkg,
  b2bRate,
  onViewDetails,
  onBookOrEnquire,
}) => {
  const [imgError, setImgError] = useState(false);

  const hasVerifiedPrice =
    pkg.priceDisplayMode === 'fixed' && pkg.startingPriceInr > 0;

  return (
    <article className="group bg-[#121216] border border-white/10 hover:border-[#C9A24D]/50 rounded-lg overflow-hidden transition-all duration-200 flex flex-col">
      {/* 4:3 Editorial Media */}
      <div
        onClick={() => onViewDetails(pkg)}
        className="relative aspect-[4/3] w-full bg-[#18181D] overflow-hidden cursor-pointer"
      >
        {!imgError ? (
          <img
            src={pkg.imageUrl}
            alt={`${pkg.title} — ${pkg.destination}`}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#18181D] to-[#0E0E11] p-6 text-center">
            <MapPin className="w-7 h-7 text-[#C9A24D] mb-2" />
            <span className="font-display text-lg text-[#F5F2EB]">{pkg.title}</span>
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
        <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between text-xs text-[#E5E0D5]">
          <span className="font-medium tracking-wide">{pkg.region}</span>
          <span className="tabular-nums text-[#C9A24D] font-medium">
            {pkg.durationLabel}
          </span>
        </div>
      </div>

      {/* Card Content — Zero-Pill Unboxed Metadata */}
      <div className="p-5 flex-1 flex flex-col justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs text-[#9E9A90] mb-1.5">
            <span>{pkg.category}</span>
            <span aria-hidden="true">·</span>
            <span>{pkg.hotelCategory}</span>
            <span aria-hidden="true">·</span>
            <span>{pkg.availability}</span>
          </div>

          <h3
            onClick={() => onViewDetails(pkg)}
            className="font-display text-2xl font-semibold text-[#F5F2EB] group-hover:text-[#C9A24D] transition-colors cursor-pointer leading-snug"
          >
            {pkg.title}
          </h3>
          <p className="text-xs text-[#9E9A90] mt-1 truncate">{pkg.destination}</p>
          <p className="text-sm text-[#B8B3A8] mt-3 line-clamp-2 leading-relaxed">
            {pkg.summary}
          </p>
        </div>

        <div className="pt-4 border-t border-white/10 space-y-3">
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <p className="text-xs text-[#8E8A80]">
                {hasVerifiedPrice ? 'Starting B2C Rate' : 'Tariff Status'}
              </p>
              <p className="text-base font-semibold text-[#F5F2EB] tabular-nums">
                {hasVerifiedPrice ? `${formatInr(pkg.startingPriceInr)} / guest` : 'Enquire Now'}
              </p>
            </div>

            {b2bRate && b2bRate.b2bRateInr > 0 && (
              <div className="text-right">
                <p className="text-xs text-[#C9A24D]">B2B Net Rate</p>
                <p className="text-sm font-semibold text-[#C9A24D] tabular-nums font-mono">
                  {formatInr(b2bRate.b2bRateInr)}
                </p>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => onViewDetails(pkg)}
              className="flex-1 py-2 px-3 border border-white/15 hover:border-[#C9A24D]/60 text-xs font-medium text-[#F5F2EB] rounded-md transition-colors whitespace-nowrap"
            >
              View Details
            </button>
            <button
              type="button"
              onClick={() => onBookOrEnquire(pkg)}
              className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 bg-[#C9A24D] hover:bg-[#D8B45E] text-[#0A0A0C] text-xs font-semibold rounded-md transition-colors whitespace-nowrap"
            >
              <span>{hasVerifiedPrice ? 'Book Now' : 'Enquire'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </article>
  );
};
