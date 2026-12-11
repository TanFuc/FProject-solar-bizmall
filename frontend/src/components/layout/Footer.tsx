'use client';

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Phone, Mail, MapPin, ArrowUpRight, Star, MessageCircle } from 'lucide-react';
import { SiteShellData } from '@/types/bmsolar-api';
import { useBranch } from '@/lib/contacts/branchContext';
import { useTranslation } from '@/lib/i18n';
import { channelUrl } from '@/lib/contacts/channelUrl';
import { normalizePublicHref } from '@/lib/utils/routes';

interface Props {
  brand?: SiteShellData['brand'];
  footerData: SiteShellData['footer'];
  branches: SiteShellData['utilityBar']['branches'];
}

export function Footer({ brand, footerData, branches }: Props) {
  const { isEnglish } = useTranslation();
  const { activeHotline, activeZalo, activeBranch } = useBranch();
  const email = activeBranch?.channels.find((channel) => channel.type === 'email');
  const logoUrl = brand?.logo?.url || '/images/logo-footer.png';
  const logoAlt = brand?.logo?.alt || brand?.name || 'BM SOLAR';
  const socialChannels = footerData.socialLinks?.filter((channel) =>
    ['facebook', 'youtube'].includes(channel.type)
  );

  const navGroups = footerData.groups ?? [];

  return (
    <footer className="solar-footer">
      <div className="solar-footer-inner">
        {/* Top Row: Brand & Direct Channels + Balanced Navigation Columns */}
        <div className="solar-footer-top">
          <div className="solar-footer-brand">
            <div className="solar-footer-brand-info">
              <div className="solar-footer-brand-head">
                <Link
                  href="/"
                  className="solar-footer-logo-link focus-visible:ring-2 focus-visible:ring-accent-orange"
                  aria-label={brand?.name || 'BM SOLAR'}
                >
                  <Image
                    src={logoUrl}
                    alt={logoAlt}
                    width={180}
                    height={56}
                    className="solar-footer-logo-img"
                  />
                  <span className="sr-only">{brand?.name || 'BM SOLAR'}</span>
                </Link>
                {socialChannels && socialChannels.length > 0 && (
                  <div className="flex items-center gap-2">
                    {socialChannels.map((channel) => (
                      <a
                        key={channel.id}
                        href={channelUrl(channel)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="solar-footer-pill-ghost"
                      >
                        {channel.label}
                        <ArrowUpRight size={11} aria-hidden="true" />
                      </a>
                    ))}
                  </div>
                )}
              </div>

              <p className="solar-footer-tagline">
                {isEnglish
                  ? 'Tier-1 solar EPC contractor & energy storage solutions for residential, commercial, and industrial roofs.'
                  : 'Tổng thầu EPC điện mặt trời & giải pháp lưu trữ năng lượng Tier-1 cho hộ gia đình, doanh nghiệp và nhà xưởng.'}
              </p>
            </div>

            {/* Compact Direct Contact Pills */}
            <div className="solar-footer-channels">
              {activeHotline && (
                <a href={channelUrl(activeHotline)} className="solar-footer-pill-cta">
                  <Phone size={13} aria-hidden="true" />
                  <span>{activeHotline.formatted || activeHotline.target}</span>
                </a>
              )}
              {activeZalo && (
                <a
                  href={channelUrl(activeZalo)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="solar-footer-pill-ghost"
                >
                  <MessageCircle size={13} className="text-[#ff8c47] shrink-0" aria-hidden="true" />
                  <span>Zalo</span>
                </a>
              )}
              {email && (
                <a href={channelUrl(email)} className="solar-footer-pill-ghost">
                  <Mail size={13} className="text-[#ff8c47] shrink-0" aria-hidden="true" />
                  <span className="truncate">{email.target}</span>
                </a>
              )}
            </div>
          </div>

          {/* Footer Navigation Groups */}
          {navGroups.length > 0 && (
            <nav
              aria-label={isEnglish ? 'Footer navigation' : 'Điều hướng chân trang'}
              className="solar-footer-nav"
              data-group-count={navGroups.length}
            >
              {navGroups.map((group) => (
                <div key={group.title} className="solar-footer-group">
                  <h4 className="solar-footer-group-title">{group.title}</h4>
                  <ul className="solar-footer-group-list">
                    {group.links.map((link, index) => (
                      <li key={`${link.url}:${index}`}>
                        <Link href={normalizePublicHref(link.url)} className="solar-footer-link">
                          {link.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </nav>
          )}
        </div>

        {/* Middle Row: Compact Horizontal Branch Strip */}
        {branches.length > 0 && (
          <div className="solar-footer-branches">
            <div className="solar-footer-branches-grid">
              {branches.map((branch) => {
                const isSelected = activeBranch?.id === branch.id;
                return (
                  <Link
                    key={branch.id}
                    href="/lien-he#chi-nhanh"
                    title={`${branch.name} — ${branch.streetAddress}`}
                    className={`solar-footer-branch-card${isSelected ? ' is-active' : ''}`}
                  >
                    <MapPin size={14} className="shrink-0 text-[#ff8c47] mt-0.5" aria-hidden="true" />
                    <div className="min-w-0 flex-1">
                      <span className="solar-footer-branch-name">
                        {branch.isHeadquarters && (
                          <Star size={11} className="text-[#ff8c47] shrink-0" aria-hidden="true" />
                        )}
                        <span className="truncate">{branch.name}</span>
                      </span>
                      <p className="solar-footer-branch-addr">{branch.streetAddress}</p>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        )}

        {/* Bottom Legal Row */}
        <div className="solar-footer-bottom">
          <p className="solar-footer-legal">
            {footerData.legalText || '© 2026 BM SOLAR. Tất cả quyền được bảo lưu.'}
          </p>
          <div className="solar-footer-bottom-links">
            <Link href="/gia-lap-tron-goi">
              {isEnglish ? 'Turnkey Pricing' : 'Giá lắp trọn gói'}
            </Link>
            <Link href="/lien-he#tu-van">
              {isEnglish ? 'Request Survey' : 'Khảo sát miễn phí'}
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
