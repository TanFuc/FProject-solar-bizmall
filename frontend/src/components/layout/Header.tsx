'use client';

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { NavigationItemTree } from '@/types/bmsolar-api';
import { useBranch } from '@/lib/contacts/branchContext';
import { useTranslation } from '@/lib/i18n';
import { HeaderMenu } from './HeaderMenu';
import { Menu } from 'lucide-react';
import { MobileDrawer } from './MobileDrawer';
import { useMobileDrawerState } from './mobileDrawerState';
import { RouteProgressBar } from '@/components/ui/RouteProgressBar';
import { TopBar } from './TopBar';

interface HeaderProps {
  brand?: import('@/types/bmsolar-api').SiteShellData['brand'];
  navigation: NavigationItemTree[];
}

export function Header({ navigation, brand }: HeaderProps) {
  const { isOpen: isDrawerOpen, open: openDrawer, close: closeDrawer } = useMobileDrawerState();
  const { openConsultationModal } = useBranch();
  const { isEnglish } = useTranslation();
  const pathname = usePathname();
  const menu = navigation
    .filter(item => item.visibility !== 'hidden')
    .map(item => {
      const ref = item.targetRef ?? '';
      // Direct link for Turnkey Solutions — navigate straight to /gia-lap-tron-goi without mega-menu dropdown
      const normalized =
        ref === '/gia-lap-tron-goi' || ref === '/giai-phap'
          ? { ...item, targetRef: '/gia-lap-tron-goi', children: [] }
          : item;
      if (isEnglish) return normalized;
      if (ref === '/san-pham' && (normalized.label === 'Nhóm sản phẩm' || normalized.label === 'Sản phẩm')) {
        return { ...normalized, label: 'Thiết bị' };
      }
      if (ref === '/dia-diem' && normalized.label === 'Địa điểm') {
        return { ...normalized, label: 'Hệ thống' };
      }
      if (ref === '/tin-tuc' && normalized.label === 'Tin tức') {
        return { ...normalized, label: 'Tin tức sự kiện' };
      }
      return normalized;
    });

  return (
    <>
      <header className="solar-main-header sticky top-0 z-40 bg-white/95 border-b border-slate-100">
        {/* Global Route Navigation Progress Indicator */}
        <RouteProgressBar />
        <TopBar />

        <div className="solar-header-row w-full max-w-[1660px] mx-auto px-4 sm:px-6 lg:px-8 flex items-center gap-4">
          {/* Brand Logo: Clean transparent logo from CMS without white box or duplicate text */}
          <Link
            href="/"
            className="flex items-center gap-3 shrink-0 py-2 group focus-visible:ring-2 focus-visible:ring-brand-primary rounded-md"
            aria-label={brand?.name || 'BM SOLAR'}
          >
            <Image
              src={brand?.logo?.url || "/images/logo.png"}
              alt={brand?.name || 'BM SOLAR'}
              width={160}
              height={48}
              className="h-9 md:h-11 w-auto object-contain transition-transform duration-200 group-hover:scale-[1.02]"
              priority
            />
            {/* Screen-reader only fallback to avoid visual duplicate text alongside the logo image */}
            <span className="sr-only">{brand?.name || 'BM SOLAR'}</span>
          </Link>

          <HeaderMenu items={menu} equipment={navigation.find(item => item.targetRef === '/gia-thiet-bi')} pathname={pathname} english={isEnglish} />

          {/* Right Action: Orange CTA Pill & Mobile Menu Toggle */}
          <div className="ml-auto flex shrink-0 items-center gap-2">
            {/* Orange Consultation Pill CTA */}
            <button
              onClick={() => openConsultationModal('Yêu cầu tư vấn từ Header')}
              className="solar-header-consultation hidden sm:inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-200 text-sm font-bold"
            >
              <span>{isEnglish ? 'Request Quote' : 'Yêu cầu tư vấn'}</span>
              <span className="text-base font-normal leading-none">+</span>
            </button>

            {/* Mobile Hamburger Menu Toggle */}
            <button
              type="button"
              onClick={openDrawer}
              className="grid size-11 place-items-center xl:hidden rounded-lg text-ink hover:text-brand-primary hover:bg-surface focus-visible:ring-2 focus-visible:ring-brand-primary transition-colors"
              aria-label="Mở menu điều hướng"
              aria-expanded={isDrawerOpen}
            >
              <Menu className="w-6 h-6" />
            </button>
          </div>
        </div>
      </header>

      {/* Slide-over Mobile Navigation Drawer */}
      <MobileDrawer
        isOpen={isDrawerOpen}
        onClose={closeDrawer}
        navigation={menu}
        equipment={navigation.find(item => item.targetRef === '/gia-thiet-bi')}
      />
    </>
  );
}
