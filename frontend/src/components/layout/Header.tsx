'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { NavigationItemTree } from '@/types/bmsolar-api';
import { useBranch } from '@/lib/contacts/branchContext';
import { useTranslation } from '@/lib/i18n';
import { HeaderMenu } from './HeaderMenu';
import { Menu, Search } from 'lucide-react';
import { ProductSearchForm, type SearchPreview } from '@/components/ui/ProductSearchForm';
import { MobileDrawer } from './MobileDrawer';
import { useMobileDrawerState } from './mobileDrawerState';
import { RouteProgressBar } from '@/components/ui/RouteProgressBar';
import { TopBar } from './TopBar';
import { equipmentBrandSuggestions } from '@/lib/utils/equipment-directory';

interface HeaderProps {
  searchPreview?: SearchPreview;
  brand?: import('@/types/bmsolar-api').SiteShellData['brand'];
  navigation: NavigationItemTree[];
}

export function Header({ navigation, brand, searchPreview }: HeaderProps) {
  const { isOpen: isDrawerOpen, open: openDrawer, close: closeDrawer } = useMobileDrawerState();
  const searchInput = useRef<HTMLDivElement>(null);
  const [searchExpanded, setSearchExpanded] = useState(false);
  const { openConsultationModal } = useBranch();
  const { isEnglish } = useTranslation();
  const pathname = usePathname();
  const menu = navigation
    .filter(item => item.visibility !== 'hidden')
    .map(item => {
      if (isEnglish) return item;
      const ref = item.targetRef ?? '';
      if (ref === '/san-pham' && (item.label === 'Nhóm sản phẩm' || item.label === 'Sản phẩm')) {
        return { ...item, label: 'Thiết bị' };
      }
      if (ref === '/dia-diem' && item.label === 'Địa điểm') {
        return { ...item, label: 'Hệ thống' };
      }
      if (ref === '/tin-tuc' && item.label === 'Tin tức') {
        return { ...item, label: 'Tin tức sự kiện' };
      }
      return item;
    });
  const searchCategories = [...new Map(navigation.flatMap(group => group.children ?? []).flatMap(item => {
    if (!item.targetRef?.startsWith('/san-pham?')) return [];
    const slug = new URLSearchParams(item.targetRef.split('?')[1]).get('category');
    return slug ? [[slug, { slug, label: item.label, image: item.imageUrl }] as const] : [];
  })).values()];

  const focusSearch = useCallback(() => {
    searchInput.current?.querySelector<HTMLInputElement>('input[type=search]')?.focus();
    setSearchExpanded(true);
  }, []);

  useEffect(() => {
    const shortcut = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'k' || event.repeat) return;
      event.preventDefault();
      focusSearch();
    };
    window.addEventListener('keydown', shortcut);
    return () => window.removeEventListener('keydown', shortcut);
  }, [focusSearch]);

  return (
    <>
      <header className="solar-main-header sticky top-0 z-40 bg-white/95 border-b border-slate-100">
        {/* Global Route Navigation Progress Indicator */}
        <RouteProgressBar />
        <TopBar>
          <div ref={searchInput} className="solar-header-search-form"
            onFocus={() => setSearchExpanded(true)}
            onClick={event => { if (event.target instanceof HTMLInputElement) setSearchExpanded(true); }}
            onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setSearchExpanded(false); }}
            onKeyDown={event => {
              if (event.key !== 'Escape' || !searchExpanded) return;
              event.preventDefault();
              searchInput.current?.querySelector<HTMLInputElement>('input[type=search]')?.focus();
              setSearchExpanded(false);
            }}>
            <ProductSearchForm english={isEnglish} id="solar-inline-search" compact
              suggestions={searchExpanded} initialPreview={searchPreview} categories={searchCategories}
              brands={equipmentBrandSuggestions(navigation)}
              onNavigate={() => setSearchExpanded(false)} />
          </div>
        </TopBar>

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

          {/* Right Action: Search icon & Orange CTA Pill */}
          <div className="ml-auto flex shrink-0 items-center gap-2">
            <button
              type="button"
              aria-controls="solar-inline-search"
              onClick={focusSearch}
              className="grid size-11 place-items-center rounded-full text-slate-600 hover:text-brand-primary hover:bg-slate-100 transition-colors focus-visible:ring-2 focus-visible:ring-brand-primary"
              aria-label={isEnglish ? "Search products" : "Tìm kiếm sản phẩm"}
            >
              <Search className="w-4 h-4" />
            </button>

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
