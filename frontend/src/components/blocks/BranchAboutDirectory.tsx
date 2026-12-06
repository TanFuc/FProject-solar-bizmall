'use client';

import React, { useMemo, useState } from 'react';
import { ArrowUpRight, Building2, MapPin, Navigation, Phone, Star } from 'lucide-react';
import { DraggableStrip } from '@/components/ui/DraggableStrip';
import { mediaSource } from '@/lib/api/content-body';
import { channelUrl } from '@/lib/contacts/channelUrl';
import { removeVietnameseDiacritics } from '@/lib/seo/hashtagPipeline';
import type { BranchItem } from '@/types/bmsolar-api';

function regionKey(value: string) {
  return removeVietnameseDiacritics(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

interface Props {
  branches: BranchItem[];
  english: boolean;
  excludeSlug?: string;
  heading?: string;
  subtitle?: string;
}

export function BranchAboutDirectory({
  branches,
  english,
  excludeSlug,
  heading,
  subtitle,
}: Props) {
  const [selectedRegion, setSelectedRegion] = useState<string>('');
  const ui = (vi: string, en: string) => (english ? en : vi);

  const activeBranches = useMemo(
    () => branches.filter((b) => b.isActive && (!excludeSlug || b.slug !== excludeSlug)),
    [branches, excludeSlug]
  );

  const regions = useMemo(() => {
    const map = new Map<string, string>();
    for (const branch of activeBranches) {
      if (branch.provinceName?.trim()) {
        map.set(regionKey(branch.provinceName), branch.provinceName.trim());
      }
    }
    return [...map.entries()];
  }, [activeBranches]);

  const shown = useMemo(() => {
    if (!selectedRegion) return activeBranches;
    return activeBranches.filter((b) => regionKey(b.provinceName || '') === selectedRegion);
  }, [activeBranches, selectedRegion]);

  if (!activeBranches.length) return null;

  return (
    <section
      id="he-thong-chi-nhanh"
      className="solar-branch-about-directory"
      aria-labelledby="branch-about-directory-heading"
    >
      <div className="solar-branch-about-head">
        <div className="solar-branch-about-title-group">
          <span className="solar-branch-about-eyebrow">
            <Building2 size={14} aria-hidden="true" />
            {ui('Hệ thống chi nhánh toàn quốc', 'Nationwide Branch Network')}
          </span>
          <h2 id="branch-about-directory-heading">
            {heading || ui('Hệ thống chi nhánh BM SOLAR', 'BM SOLAR Branch Offices')}
          </h2>
          <p>
            {subtitle ||
              ui(
                'Chọn chi nhánh để mở tab mới xem bài giới thiệu chi tiết, năng lực triển khai và thông tin liên hệ từng khu vực.',
                'Select any branch to open its dedicated introduction page in a new tab with local capabilities and contact details.'
              )}
          </p>
        </div>
      </div>

      {regions.length > 1 && (
        <DraggableStrip
          className="solar-branch-region-tabs"
          role="tablist"
          aria-label={ui('Lọc chi nhánh theo tỉnh thành', 'Filter branches by province')}
        >
          <button
            type="button"
            role="tab"
            aria-selected={!selectedRegion}
            onClick={() => setSelectedRegion('')}
            className={`solar-branch-region-pill${!selectedRegion ? ' is-active' : ''}`}
          >
            {ui('Tất cả địa điểm', 'All locations')}
          </button>
          {regions.map(([key, name]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={selectedRegion === key}
              onClick={() => setSelectedRegion(key)}
              className={`solar-branch-region-pill${selectedRegion === key ? ' is-active' : ''}`}
            >
              {name}
            </button>
          ))}
        </DraggableStrip>
      )}

      <div className="solar-branch-about-grid">
        {shown.map((branch) => {
          const aboutHref = `/gioi-thieu/${encodeURIComponent(branch.slug)}${english ? '?lang=en' : ''}`;
          const image = mediaSource(branch.imageUrl);
          const phone = branch.channels?.find((c) => c.type === 'phone' && c.enabled);
          const mapsUrl = branch.streetAddress
            ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(branch.streetAddress)}`
            : undefined;

          return (
            <article key={branch.id} className="solar-branch-about-card">
              {image && (
                <a
                  href={aboutHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="solar-branch-about-media"
                  aria-label={branch.name}
                >
                  <img src={image} alt={branch.name} width={640} height={360} loading="lazy" />
                </a>
              )}

              <div className="solar-branch-about-body">
                <div className="solar-branch-about-badges">
                  {branch.provinceName && (
                    <span className="solar-branch-province-tag">
                      <MapPin size={13} aria-hidden="true" />
                      {branch.provinceName}
                    </span>
                  )}
                  {branch.isHeadquarters && (
                    <span className="solar-branch-hq-tag">
                      <Star size={12} aria-hidden="true" />
                      {ui('Trụ sở chính', 'Headquarters')}
                    </span>
                  )}
                </div>

                <h3>
                  <a
                    href={aboutHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="solar-branch-about-name-link"
                  >
                    <span>{branch.name}</span>
                    <ArrowUpRight size={17} aria-hidden="true" className="shrink-0" />
                  </a>
                </h3>

                <p className="solar-branch-about-address">{branch.streetAddress}</p>

                {branch.aboutSummary && (
                  <p className="solar-branch-about-summary">{branch.aboutSummary}</p>
                )}

                <div className="solar-branch-about-actions">
                  <a
                    href={aboutHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="solar-branch-cta-primary"
                  >
                    <span>{ui('Xem bài giới thiệu', 'View branch profile')}</span>
                    <ArrowUpRight size={15} aria-hidden="true" />
                  </a>

                  <div className="solar-branch-cta-secondary">
                    {phone && (
                      <a href={channelUrl(phone)} className="solar-branch-link-util">
                        <Phone size={14} aria-hidden="true" />
                        <span>{phone.formatted || phone.target}</span>
                      </a>
                    )}
                    {mapsUrl && (
                      <a
                        href={mapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="solar-branch-link-util"
                      >
                        <Navigation size={14} aria-hidden="true" />
                        <span>{ui('Chỉ đường', 'Directions')}</span>
                      </a>
                    )}
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
