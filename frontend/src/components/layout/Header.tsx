'use client';

import React, { useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { NavigationItemTree } from '@/types/bmsolar-api';
import { useBranch } from '@/lib/contacts/branchContext';
import { useTranslation } from '@/lib/i18n';
import { resolveInternalRoute } from '@/lib/utils/routes';
import { Menu, ChevronDown, Search, ArrowRight, X, LayoutGrid } from 'lucide-react';
import { ProductSearchForm } from '@/components/ui/ProductSearchForm';
import { MobileDrawer } from './MobileDrawer';
import { useMobileDrawerState } from './mobileDrawerState';
import { RouteProgressBar } from '@/components/ui/RouteProgressBar';

interface HeaderProps {
  brand?: import('@/types/bmsolar-api').SiteShellData['brand'];
  navigation: NavigationItemTree[];
}

export function Header({ navigation, brand }: HeaderProps) {
  const { isOpen: isDrawerOpen, open: openDrawer, close: closeDrawer } = useMobileDrawerState();
  const searchDialog = useRef<HTMLDialogElement>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const searchTrigger = useRef<HTMLButtonElement>(null);
  const { openConsultationModal } = useBranch();
  const { isEnglish } = useTranslation();
  const pathname = usePathname();


  const isLinkActive = (item: NavigationItemTree) => {
    const route = resolveInternalRoute(item.targetRef);
    if (route === '/' && (pathname === '/' || pathname === '/en')) return true;
    if (route !== '/' && pathname.startsWith(route)) return true;
    return false;
  };

  return (
    <>
      <dialog ref={searchDialog} className="product-search-dialog" aria-labelledby="solar-search-heading"
        onClose={() => { setSearchOpen(false); searchTrigger.current?.focus(); }}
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
          <ProductSearchForm english={isEnglish} id="solar-search-query" suggestions={searchOpen}
            onNavigate={() => searchDialog.current?.close()} />
          <p className="product-search-tip">
            {isEnglish ? 'For a more precise result, enter the model number exactly as printed on the device.' : 'Để tìm chính xác hơn, nhập mã model như trên tem thiết bị.'}
          </p>
          <Link href={isEnglish ? '/san-pham?lang=en' : '/san-pham'} className="product-search-catalog" onClick={() => searchDialog.current?.close()}>
            <LayoutGrid size={17} aria-hidden="true" />
            {isEnglish ? 'Browse all products' : 'Xem toàn bộ sản phẩm'}
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>
      </dialog>

      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-100 shadow-xs transition-all relative">
        {/* Global Route Navigation Progress Indicator */}
        <RouteProgressBar />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
          {/* Brand Logo: Clean transparent logo from CMS without white box or duplicate text */}
          <Link
            href="/"
            className="flex items-center gap-3 shrink-0 py-2 group focus-visible:ring-2 focus-visible:ring-brand-primary rounded-md"
            aria-label={brand?.name || 'BM SOLAR'}
          >
            <Image
              src="/images/logo.png"
              alt={brand?.name || 'BM SOLAR'}
              width={160}
              height={48}
              className="h-9 md:h-11 w-auto object-contain transition-transform duration-200 group-hover:scale-[1.02]"
              priority
            />
            {/* Screen-reader only fallback to avoid visual duplicate text alongside the logo image */}
            <span className="sr-only">{brand?.name || 'BM SOLAR'}</span>
          </Link>

          {/* Desktop Navigation Menu */}
          <nav className="hidden lg:flex items-center gap-1 xl:gap-2">
            {navigation.map((item) => {
              const active = isLinkActive(item);
              const href = resolveInternalRoute(item.targetRef);

              return (
                <div key={item.id} className="relative group">
                  <Link
                    href={href}
                    className={`px-3.5 xl:px-4 py-2.5 text-[16px] xl:text-[17px] font-bold tracking-tight rounded-lg transition-colors flex items-center gap-1.5 relative ${active
                      ? 'text-accent-orange font-extrabold after:absolute after:bottom-0 after:left-3 after:right-3 after:h-[2.5px] after:bg-accent-orange'
                      : 'text-ink hover:text-brand-primary'
                      }`}
                  >
                    <span>{item.label}</span>
                    {item.children && item.children.length > 0 && (
                      <ChevronDown className="w-4 h-4 text-slate-400 group-hover:text-brand-primary transition-transform group-hover:rotate-180" />
                    )}
                  </Link>

                  {/* Submenu Dropdown */}
                  {item.children && item.children.length > 0 && (
                    <div className="absolute top-full left-0 pt-2 w-80 sm:w-96 opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto transition-all duration-200 z-50">
                      <div className="bg-white rounded-2xl shadow-xl border border-slate-100 p-2.5 space-y-1">
                        {item.children.map((sub) => {
                          const subHref = resolveInternalRoute(sub.targetRef);
                          const isSubActive = pathname === subHref;

                          return (
                            <Link
                              key={sub.id}
                              href={subHref}
                              className={`group/sub block px-3.5 py-2.5 rounded-xl transition-all ${
                                isSubActive
                                  ? 'bg-orange-50/70 border border-orange-200/60'
                                  : 'hover:bg-slate-50'
                              }`}
                            >
                              <div className="flex items-center justify-between">
                                <span
                                  className={`text-xs sm:text-sm font-bold ${
                                    isSubActive
                                      ? 'text-[#FF6B19]'
                                      : 'text-slate-900 group-hover/sub:text-brand-primary'
                                  }`}
                                >
                                  {sub.label}
                                </span>
                                <ArrowRight className="w-3.5 h-3.5 text-[#FF6B19] opacity-0 group-hover/sub:opacity-100 transition-opacity" />
                              </div>
                              {sub.description && (
                                <p className="text-[11px] text-slate-500 line-clamp-2 mt-0.5 leading-relaxed font-normal">
                                  {sub.description}
                                </p>
                              )}
                            </Link>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </nav>

          {/* Right Action: Search icon & Orange CTA Pill */}
          <div className="flex items-center gap-3">
            {/* Search Button */}
            <button
              type="button"
              ref={searchTrigger}
              aria-haspopup="dialog"
              onClick={() => {
                searchDialog.current?.showModal();
                setSearchOpen(true);
                searchDialog.current?.querySelector<HTMLInputElement>("input[type=search]")?.focus();
              }}
              className="p-2.5 rounded-full text-slate-600 hover:text-brand-primary hover:bg-slate-100 transition-colors focus-visible:ring-2 focus-visible:ring-brand-primary"
              aria-label={isEnglish ? "Search products" : "Tìm kiếm sản phẩm"}
            >
              <Search className="w-4 h-4" />
            </button>

            {/* Orange Consultation Pill CTA */}
            <button
              onClick={() => openConsultationModal('Yêu cầu tư vấn từ Header')}
              className="hidden sm:inline-flex items-center gap-2 px-5 sm:px-6 py-2.5 rounded-full bg-gradient-to-r from-accent-orange to-amber-500 hover:from-amber-500 hover:to-accent-orange text-white text-xs sm:text-sm font-extrabold tracking-wide shadow-md shadow-accent-orange/25 active:scale-95 transition-all"
            >
              <span>{isEnglish ? 'Request Quote' : 'Yêu cầu tư vấn'}</span>
              <span className="text-base font-normal leading-none">+</span>
            </button>

            {/* Mobile Hamburger Menu Toggle */}
            <button
              type="button"
              onClick={openDrawer}
              className="lg:hidden p-2 rounded-lg text-ink hover:text-brand-primary hover:bg-surface focus:outline-none focus:ring-2 focus:ring-brand-primary transition-colors"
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
