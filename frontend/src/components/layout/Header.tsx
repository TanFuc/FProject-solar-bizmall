'use client';

import React, { useRef } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { NavigationItemTree } from '@/types/bmsolar-api';
import { useBranch } from '@/lib/contacts/branchContext';
import { useTranslation } from '@/lib/i18n';
import { HeaderMenu } from './HeaderMenu';
import { Menu, Search, X } from 'lucide-react';
import { ProductSearchForm, type SearchPreview } from '@/components/ui/ProductSearchForm';
import { MobileDrawer } from './MobileDrawer';
import { useMobileDrawerState } from './mobileDrawerState';
import { RouteProgressBar } from '@/components/ui/RouteProgressBar';

interface HeaderProps {
  searchPreview?: SearchPreview;
  brand?: import('@/types/bmsolar-api').SiteShellData['brand'];
  navigation: NavigationItemTree[];
}

export function Header({ navigation, brand, searchPreview }: HeaderProps) {
  const { isOpen: isDrawerOpen, open: openDrawer, close: closeDrawer } = useMobileDrawerState();
  const searchDialog = useRef<HTMLDialogElement>(null);
  const searchTrigger = useRef<HTMLButtonElement>(null);
  const { openConsultationModal } = useBranch();
  const { isEnglish } = useTranslation();
  const pathname = usePathname();
  const searchCategories = [...new Map(navigation.flatMap(group => group.children ?? []).flatMap(item => {
    if (!item.targetRef?.startsWith('/san-pham?')) return [];
    const slug = new URLSearchParams(item.targetRef.split('?')[1]).get('category');
    return slug ? [[slug, { slug, label: item.label, image: item.imageUrl }] as const] : [];
  })).values()];


  return (
    <>
      <dialog ref={searchDialog} className="product-search-dialog" aria-labelledby="solar-search-heading"
        onClose={() => searchTrigger.current?.focus()}
        onClick={event => { if (event.target === event.currentTarget) {
          const box = event.currentTarget.getBoundingClientRect();
          if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) event.currentTarget.close();
        } }}>
        <div className="product-search-heading">
          <span className="product-search-emblem"><Search size={23} aria-hidden="true" /></span>
          <div className="min-w-0 flex-1">
            <h2 id="solar-search-heading" className="text-xl font-extrabold sm:text-2xl">{isEnglish ? 'Search products' : 'Tìm kiếm sản phẩm'}</h2>
            <p className="mt-1 text-sm text-slate-600">{isEnglish ? 'Search by product name or model number.' : 'Tra cứu theo tên sản phẩm hoặc mã model.'}</p>
          </div>
          <button type="button" className="product-search-close grid size-10 shrink-0 place-items-center rounded-full bg-white text-slate-700 hover:bg-slate-100"
            aria-label={isEnglish ? 'Close search' : 'Đóng tìm kiếm'} onClick={() => searchDialog.current?.close()}><X size={19} aria-hidden="true" /></button>
        </div>
        <div className="product-search-body">
          <ProductSearchForm english={isEnglish} id="solar-search-query" suggestions categories={searchCategories} initialPreview={searchPreview}
            onNavigate={() => searchDialog.current?.close()} />
        </div>
      </dialog>

      <header className="solar-main-header sticky top-0 z-40 bg-white/95 border-b border-slate-100">
        {/* Global Route Navigation Progress Indicator */}
        <RouteProgressBar />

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

          <HeaderMenu items={navigation} pathname={pathname} english={isEnglish} />

          {/* Right Action: Search icon & Orange CTA Pill */}
          <div className="ml-auto flex shrink-0 items-center gap-2">
            {/* Search Button */}
            <button
              type="button"
              ref={searchTrigger}
              aria-haspopup="dialog"
              onClick={() => {
                searchDialog.current?.showModal();
                searchDialog.current?.querySelector<HTMLInputElement>("input[type=search]")?.focus();
              }}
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
        navigation={navigation}
      />
    </>
  );
}
