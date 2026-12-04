'use client';

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Phone, Mail, MapPin, ArrowUpRight, Star, MessageCircle } from 'lucide-react';
import { SiteShellData } from '@/types/bmsolar-api';
import { useBranch } from '@/lib/contacts/branchContext';
import { useTranslation } from '@/lib/i18n';
import { channelUrl } from '@/lib/contacts/channelUrl';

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

  return (
    <footer className="solar-footer text-white border-t border-white/10 bg-[#082b52]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-5">
        {/* Top Row: Brand & Direct Channels + 3 Balanced Navigation Columns */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-6 lg:gap-8 pb-6">
          <div className="lg:col-span-5 space-y-3">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <Link
                href="/"
                className="inline-flex items-center group focus-visible:ring-2 focus-visible:ring-accent-orange rounded-md"
                aria-label={brand?.name || 'BM SOLAR'}
              >
                <Image
                  src={logoUrl}
                  alt={logoAlt}
                  width={210}
                  height={64}
                  className="h-14 sm:h-16 w-auto object-contain drop-shadow-[0_2px_12px_rgba(255,255,255,0.18)] transition-transform duration-200 group-hover:scale-[1.03]"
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
                      className="inline-flex items-center gap-1 rounded-md border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-white/80 hover:border-white/35 hover:text-white transition-colors"
                    >
                      {channel.label}
                      <ArrowUpRight size={11} aria-hidden="true" />
                    </a>
                  ))}
                </div>
              )}
            </div>

            <p className="text-xs text-white/70 leading-relaxed max-w-md">
              {isEnglish
                ? 'Tier-1 solar EPC contractor & energy storage solutions for residential, commercial, and industrial roofs.'
                : 'Tổng thầu EPC điện mặt trời & giải pháp lưu trữ năng lượng Tier-1 cho hộ gia đình, doanh nghiệp và nhà xưởng.'}
            </p>

            {/* Compact Direct Contact Pills */}
            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              {activeHotline && (
                <a
                  href={channelUrl(activeHotline)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#ff6b19] hover:bg-[#e85a0c] px-3 py-1.5 text-xs font-bold text-white transition-colors"
                >
                  <Phone size={13} aria-hidden="true" />
                  {activeHotline.formatted || activeHotline.target}
                </a>
              )}
              {activeZalo && (
                <a
                  href={channelUrl(activeZalo)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/5 hover:bg-white/15 px-3 py-1.5 text-xs font-semibold text-white transition-colors"
                >
                  <MessageCircle size={13} className="text-[#ff8c47]" aria-hidden="true" />
                  Zalo
                </a>
              )}
              {email && (
                <a
                  href={channelUrl(email)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 px-3 py-1.5 text-xs text-white/85 hover:text-white transition-colors"
                >
                  <Mail size={13} className="text-[#ff8c47]" aria-hidden="true" />
                  {email.target}
                </a>
              )}
            </div>
          </div>

          {/* Footer Navigation Groups */}
          <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-6">
            {footerData.groups?.map((group) => (
              <div key={group.title} className="space-y-2.5">
                <h4 className="text-xs font-bold uppercase tracking-wider text-white">
                  {group.title}
                </h4>
                <ul className="space-y-1.5 text-xs text-white/70">
                  {group.links.map((link, index) => (
                    <li key={`${link.url}:${index}`}>
                      <Link
                        href={link.url}
                        className="inline-block hover:text-[#ff8c47] transition-colors"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        {/* Middle Row: Compact Horizontal Branch Strip */}
        {branches.length > 0 && (
          <div className="border-y border-white/10 py-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {branches.map((branch) => {
                const isSelected = activeBranch?.id === branch.id;
                return (
                  <Link
                    key={branch.id}
                    href="/lien-he#chi-nhanh"
                    title={`${branch.name} — ${branch.streetAddress}`}
                    className={`flex items-start gap-2 rounded-lg px-2.5 py-2 transition-colors group ${
                      isSelected
                        ? 'bg-white/10 border border-white/20'
                        : 'bg-white/[0.03] border border-transparent hover:bg-white/[0.07] hover:border-white/15'
                    }`}
                  >
                    <MapPin size={14} className="shrink-0 text-[#ff8c47] mt-0.5" aria-hidden="true" />
                    <div className="min-w-0">
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-white group-hover:text-[#ff8c47] transition-colors">
                        {branch.isHeadquarters && (
                          <Star size={11} className="text-[#ff8c47] shrink-0" aria-hidden="true" />
                        )}
                        <span className="truncate">{branch.name}</span>
                      </span>
                      <p className="text-[11px] text-white/55 truncate">{branch.streetAddress}</p>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        )}

        {/* Bottom Legal Row */}
        <div className="pt-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-white/60">
          <p>{footerData.legalText || '© 2026 BM SOLAR. Tất cả quyền được bảo lưu.'}</p>
          <div className="flex items-center gap-4">
            <Link href="/gia-lap-tron-goi" className="hover:text-white transition-colors">
              {isEnglish ? 'Turnkey Pricing' : 'Giá lắp trọn gói'}
            </Link>
            <Link href="/lien-he#tu-van" className="hover:text-white transition-colors">
              {isEnglish ? 'Request Survey' : 'Khảo sát miễn phí'}
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
