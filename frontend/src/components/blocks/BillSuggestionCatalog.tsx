'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  BarChart3,
  BatteryCharging,
  CheckCircle2,
  ListChecks,
  Plus,
  Minus,
  ShieldCheck,
  Sun,
  TrendingUp,
  Zap,
} from 'lucide-react';
import { useBranch } from '@/lib/contacts/branchContext';
import { SolutionPriceTierProducts, type PriceTierBrandRef } from './SolutionPriceTierProducts';
import { defaultTierForBillTier } from '@/lib/utils/solution-price-tiers';

import type { EnglishContent, ProductCard } from '@/types/bmsolar-api';

export interface TurnkeyPackageItem {
  english?: EnglishContent | null;
  id: string;
  slug: string;
  billTier: string;
  billLabel: string;
  systemType: 'on_grid' | 'hybrid' | string;
  badgeLabel: string;
  title: string;
  priceVnd: number;
  capacityLabel: string;
  dailyYield: string;
  monthlySavings: string;
  paybackYears: string;
  lifespan: string;
  legalNote: string;
  configDetailsJson: string;
  monthlyYieldJson: string;
  paybackCurveJson: string;
  certNote: string;
  sortOrder: number;
  status: string;
}

interface PaybackPoint {
  year: string;
  value: number;
}

const BILL_TIERS = [
  { key: 'duoi-1-trieu', label: 'Dưới 1 triệu', enLabel: 'Under 1M VND' },
  { key: '1-2-trieu', label: '1 - 2 triệu', enLabel: '1 - 2M VND' },
  { key: '2-3-trieu', label: '2 - 3 triệu', enLabel: '2 - 3M VND' },
  { key: '3-5-trieu', label: '3 - 5 triệu', enLabel: '3 - 5M VND' },
  { key: '5-8-trieu', label: '5 - 8 triệu', enLabel: '5 - 8M VND' },
  { key: '8-10-trieu', label: '8 - 10 triệu', enLabel: '8 - 10M VND' },
  { key: '10-20-trieu', label: '10 - 20 triệu', enLabel: '10 - 20M VND' },
];

const MONTHS_VI = ['T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'T8', 'T9', 'T10', 'T11', 'T12'];
const MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatVnd(amount: number): string {
  return new Intl.NumberFormat('vi-VN').format(amount) + 'đ';
}

function safeParseArray<T>(raw: string): T[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

export function BillSuggestionCatalog({
  packages,
  products = [],
  brands = [],
  english = false,
}: {
  packages: TurnkeyPackageItem[];
  products?: ProductCard[];
  brands?: PriceTierBrandRef[];
  english?: boolean;
}) {
  const { openConsultationModal } = useBranch();
  const ui = (vi: string, en: string) => (english ? en : vi);

  const availableTiers = useMemo(() => {
    const present = new Set(packages.map((p) => p.billTier));
    return BILL_TIERS.filter((t) => present.has(t.key));
  }, [packages]);

  const [selectedTier, setSelectedTier] = useState<string>(
    availableTiers.find((t) => t.key === '3-5-trieu')?.key ||
      availableTiers[0]?.key ||
      '3-5-trieu'
  );
  const [openPanels, setOpenPanels] = useState<Record<string, string | null>>({});

  const tierPackages = useMemo(
    () => packages.filter((p) => p.billTier === selectedTier),
    [packages, selectedTier]
  );

  const activeBillMeta = useMemo(
    () => availableTiers.find((t) => t.key === selectedTier),
    [availableTiers, selectedTier]
  );

  const matchedProductPriceTier = useMemo(
    () => defaultTierForBillTier(selectedTier),
    [selectedTier]
  );

  if (!packages.length || !availableTiers.length) return null;

  const firstPkg = tierPackages[0];
  const lastPkg = tierPackages[tierPackages.length - 1];

  const togglePanel = (pkgId: string, panelKey: string) => {
    setOpenPanels((prev) => ({
      ...prev,
      [pkgId]: prev[pkgId] === panelKey ? null : panelKey,
    }));
  };

  return (
    <section id="goi-y-hoa-don" className="solar-bill-advisor" aria-labelledby="solar-bill-advisor-title">
      <div className="solar-bill-advisor-head">
        <h2 id="solar-bill-advisor-title">
          {ui('Chi phí lắp điện mặt trời phù hợp với hóa đơn điện', 'Turnkey Solar Packages by Monthly Electricity Bill')}
        </h2>
        <p>
          {ui(
            'Chọn mức hóa đơn điện hàng tháng của gia đình — hệ thống gợi ý công suất, sản lượng và trọn bộ giải pháp phù hợp.',
            'Select your monthly electricity bill to view recommended system capacity, solar yield, and turnkey packages.'
          )}
        </p>
      </div>

      {/* STEP 1: Electricity Bill Tier Selector */}
      <div className="solar-bill-step-title">
        <span className="solar-bill-step-num">1</span>
        <h3>{ui('CHỌN MỨC HÓA ĐƠN ĐIỆN / THÁNG', 'SELECT MONTHLY ELECTRICITY BILL')}</h3>
      </div>

      <div className="solar-bill-tier-row" role="tablist" aria-label={ui('Mức hóa đơn điện', 'Electricity bill tiers')}>
        {availableTiers.map((tier) => {
          const isActive = tier.key === selectedTier;
          return (
            <button
              key={tier.key}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setSelectedTier(tier.key)}
              className={`solar-bill-tier-btn${isActive ? ' is-active' : ''}`}
            >
              <strong>{english ? tier.enLabel : tier.label}</strong>
              <span>{ui('Đ / THÁNG', 'VND / MO')}</span>
            </button>
          );
        })}
      </div>

      {/* KPI Strip for Selected Tier */}
      {firstPkg && (
        <div className="solar-bill-kpi-bar">
          <div className="solar-bill-kpi-item is-primary">
            <span className="solar-bill-kpi-label">{ui('CÔNG SUẤT GỢI Ý', 'RECOMMENDED CAPACITY')}</span>
            <strong className="tabular-nums">{firstPkg.capacityLabel}</strong>
          </div>
          <div className="solar-bill-kpi-item">
            <Sun size={18} className="text-[#ff6b19]" aria-hidden="true" />
            <div>
              <strong className="tabular-nums">
                ~{firstPkg.dailyYield}
                {lastPkg && lastPkg.dailyYield !== firstPkg.dailyYield ? ` – ${lastPkg.dailyYield}` : ''}
              </strong>
              <span>{ui('Sản lượng mặt trời / ngày', 'Daily solar generation')}</span>
            </div>
          </div>
          <div className="solar-bill-kpi-item">
            <Zap size={18} className="text-[#0d4ea6]" aria-hidden="true" />
            <div>
              <strong className="tabular-nums">
                {firstPkg.monthlySavings}
                {lastPkg && lastPkg.monthlySavings !== firstPkg.monthlySavings ? ` – ${lastPkg.monthlySavings}` : ''}
              </strong>
              <span>{ui('Tiết kiệm mỗi tháng', 'Monthly savings')}</span>
            </div>
          </div>
          <div className="solar-bill-kpi-item">
            <TrendingUp size={18} className="text-emerald-600" aria-hidden="true" />
            <div>
              <strong className="tabular-nums">{firstPkg.paybackYears}</strong>
              <span>{ui('Thời gian hoàn vốn', 'Payback period')}</span>
            </div>
          </div>
          <div className="solar-bill-kpi-item">
            <ShieldCheck size={18} className="text-[#0d4ea6]" aria-hidden="true" />
            <div>
              <strong>{firstPkg.lifespan}</strong>
              <span>{ui('Tuổi thọ hệ thống', 'System lifespan')}</span>
            </div>
          </div>
        </div>
      )}

      {/* STEP 2: Package Solution Cards */}
      <div className="solar-bill-step-title mt-7">
        <span className="solar-bill-step-num">2</span>
        <h3>
          {ui('CHỌN BỘ GIẢI PHÁP PHÙ HỢP', 'CHOOSE YOUR SOLUTION PACKAGE')}
          <small>{ui('· nhấn từng mục (+) để xem cấu hình & biểu đồ chi tiết', '· expand sections (+) for full specs & charts')}</small>
        </h3>
      </div>

      <div className="solar-bill-cards-grid">
        {tierPackages.map((pkg) => {
          const isHybrid = pkg.systemType === 'hybrid';
          const activePanel = openPanels[pkg.id] ?? null;
          const details = safeParseArray<string>(pkg.configDetailsJson);
          const monthlyYield = safeParseArray<number>(pkg.monthlyYieldJson);
          const paybackCurve = safeParseArray<PaybackPoint>(pkg.paybackCurveJson);
          const maxMonth = Math.max(1, ...monthlyYield);
          const maxPayback = Math.max(1, ...paybackCurve.map((p) => p.value));

          return (
            <article
              key={pkg.id}
              className={`solar-bill-pkg-card${isHybrid ? ' is-hybrid' : ' is-ongrid'}`}
            >
              <div className="solar-bill-pkg-top">
                <div className="solar-bill-pkg-badges">
                  <span className={`solar-bill-pkg-type${isHybrid ? ' is-hybrid' : ''}`}>
                    {isHybrid ? <BatteryCharging size={14} aria-hidden="true" /> : <Sun size={14} aria-hidden="true" />}
                    {pkg.badgeLabel}
                  </span>
                  <span className="solar-bill-pkg-tier-tag">{pkg.billLabel}</span>
                </div>
                <div className="solar-bill-pkg-price tabular-nums">{formatVnd(pkg.priceVnd)}</div>
                {pkg.legalNote && <p className="solar-bill-pkg-legal">{pkg.legalNote}</p>}
                <h4>{pkg.title}</h4>
              </div>

              <div className="solar-bill-pkg-stats">
                <div>
                  <span>{ui('Sản lượng / ngày', 'Daily yield')}</span>
                  <strong className="tabular-nums">{pkg.dailyYield}</strong>
                </div>
                <div>
                  <span>{ui('Tiết kiệm / tháng', 'Monthly savings')}</span>
                  <strong className="tabular-nums text-[#ff6b19]">{pkg.monthlySavings}</strong>
                </div>
                <div>
                  <span>{ui('Hoàn vốn dự kiến', 'Est. payback')}</span>
                  <strong className="tabular-nums">{pkg.paybackYears}</strong>
                </div>
              </div>

              {/* Interactive Accordion Buttons */}
              <div className="solar-bill-accordions">
                {/* 1. Cấu hình chi tiết hệ */}
                <div className="solar-bill-acc-item">
                  <button
                    type="button"
                    aria-expanded={activePanel === 'config'}
                    onClick={() => togglePanel(pkg.id, 'config')}
                    className="solar-bill-acc-trigger"
                  >
                    <span className="inline-flex items-center gap-2">
                      <ListChecks size={15} className="text-[#0d4ea6]" aria-hidden="true" />
                      {ui('Cấu hình chi tiết hệ', 'Detailed system configuration')}
                    </span>
                    {activePanel === 'config' ? <Minus size={15} /> : <Plus size={15} />}
                  </button>
                  {activePanel === 'config' && (
                    <ul className="solar-bill-acc-body solar-bill-config-list">
                      {details.map((line, i) => (
                        <li key={i}>
                          <CheckCircle2 size={14} aria-hidden="true" />
                          <span>{line}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* 2. Sản lượng tạo ra & Biểu đồ năng lượng */}
                {monthlyYield.length > 0 && (
                  <div className="solar-bill-acc-item">
                    <button
                      type="button"
                      aria-expanded={activePanel === 'yield'}
                      onClick={() => togglePanel(pkg.id, 'yield')}
                      className="solar-bill-acc-trigger"
                    >
                      <span className="inline-flex items-center gap-2">
                        <BarChart3 size={15} className="text-[#ff6b19]" aria-hidden="true" />
                        {ui('Biểu đồ năng lượng & Sản lượng tạo ra (12 tháng)', '12-Month Solar Yield Chart')}
                      </span>
                      {activePanel === 'yield' ? <Minus size={15} /> : <Plus size={15} />}
                    </button>
                    {activePanel === 'yield' && (
                      <div className="solar-bill-acc-body">
                        <div className="solar-mini-chart" aria-label={ui('Biểu đồ sản lượng điện theo tháng (kWh)', 'Monthly solar kWh chart')}>
                          {monthlyYield.slice(0, 12).map((val, idx) => (
                            <div key={idx} className="solar-mini-bar-col" title={`${(english ? MONTHS_EN : MONTHS_VI)[idx]}: ${val} kWh`}>
                              <span className="solar-mini-bar-val">{val}</span>
                              <div className="solar-mini-bar-track">
                                <div
                                  className="solar-mini-bar-fill"
                                  style={{ height: `${Math.max(12, Math.round((val / maxMonth) * 100))}%` }}
                                />
                              </div>
                              <span className="solar-mini-bar-lbl">{(english ? MONTHS_EN : MONTHS_VI)[idx]}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* 3. Biểu đồ khả năng hoàn vốn */}
                {paybackCurve.length > 0 && (
                  <div className="solar-bill-acc-item">
                    <button
                      type="button"
                      aria-expanded={activePanel === 'roi'}
                      onClick={() => togglePanel(pkg.id, 'roi')}
                      className="solar-bill-acc-trigger"
                    >
                      <span className="inline-flex items-center gap-2">
                        <TrendingUp size={15} className="text-emerald-600" aria-hidden="true" />
                        {ui('Biểu đồ khả năng hoàn vốn (Triệu VNĐ)', '25-Year Cumulative ROI Curve')}
                      </span>
                      {activePanel === 'roi' ? <Minus size={15} /> : <Plus size={15} />}
                    </button>
                    {activePanel === 'roi' && (
                      <div className="solar-bill-acc-body space-y-2">
                        {paybackCurve.map((pt) => (
                          <div key={pt.year} className="solar-roi-bar-row">
                            <span className="solar-roi-year">{pt.year}</span>
                            <div className="solar-roi-track">
                              <div
                                className="solar-roi-fill"
                                style={{ width: `${Math.max(10, Math.round((pt.value / maxPayback) * 100))}%` }}
                              />
                            </div>
                            <strong className="solar-roi-num tabular-nums">{pt.value} tr</strong>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* 4. Chứng chỉ hành nghề */}
                {pkg.certNote && (
                  <div className="solar-bill-acc-item">
                    <button
                      type="button"
                      aria-expanded={activePanel === 'cert'}
                      onClick={() => togglePanel(pkg.id, 'cert')}
                      className="solar-bill-acc-trigger"
                    >
                      <span className="inline-flex items-center gap-2">
                        <Award size={15} className="text-[#0d4ea6]" aria-hidden="true" />
                        {ui('Chứng chỉ hành nghề & Cam kết thi công', 'Certifications & EPC Warranty')}
                      </span>
                      {activePanel === 'cert' ? <Minus size={15} /> : <Plus size={15} />}
                    </button>
                    {activePanel === 'cert' && (
                      <div className="solar-bill-acc-body text-xs text-slate-600 leading-relaxed">
                        {pkg.certNote}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="solar-bill-pkg-footer">
                <button
                  type="button"
                  onClick={() =>
                    openConsultationModal(
                      `Gói ${pkg.title} (${formatVnd(pkg.priceVnd)} · Hóa đơn ${pkg.billLabel})`
                    )
                  }
                  className="solar-bill-pkg-cta"
                >
                  <span>{ui('Nhận khảo sát 3D & Báo giá chi tiết', 'Request 3D Survey & Quote')}</span>
                  <ArrowRight size={15} aria-hidden="true" />
                </button>
              </div>
            </article>
          );
        })}
      </div>
      {/* STEP 3: Recommended Products matched to selected Bill Tier's budget range (with Category & Brand filters) */}
      {products.length > 0 && (
        <div className="mt-7">
          <div className="solar-bill-step-title">
            <span className="solar-bill-step-num">3</span>
            <h3>
              {ui('ĐỀ XUẤT THIẾT BỊ TRONG TẦM GIÁ ĐÃ CHỌN', 'RECOMMENDED EQUIPMENT IN SELECTED BUDGET')}
              <small>
                {ui('· lọc theo loại thiết bị, hãng và khung giá', '· filter by category, brand & price tier')}
              </small>
            </h3>
          </div>
          <SolutionPriceTierProducts
            products={products}
            brands={brands}
            english={english}
            externalTierKey={matchedProductPriceTier}
            syncContextLabel={
              activeBillMeta
                ? ui(
                    `hóa đơn ${activeBillMeta.label} đ/tháng`,
                    `${activeBillMeta.enLabel} monthly bill`
                  )
                : undefined
            }
            embedded
            sectionId="san-pham-theo-hoa-don"
          />
        </div>
      )}
    </section>
  );
}
