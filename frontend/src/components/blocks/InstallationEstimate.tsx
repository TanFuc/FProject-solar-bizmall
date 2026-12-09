'use client';

import Link from 'next/link';
import { useState } from 'react';
import {
  ArrowRight,
  Calculator,
  CheckCircle2,
  Phone,
  ShieldCheck,
  SlidersHorizontal,
  TrendingUp,
  Wrench,
  Zap,
} from 'lucide-react';
import { useBranch } from '@/lib/contacts/branchContext';
import { channelUrl } from '@/lib/contacts/channelUrl';

const STANDARD_SCOPE = [
  {
    vi: 'Tấm pin N-type TOPCon / ABC Tier-1 chính hãng (CO/CQ, bảo hành hiệu suất 25–30 năm)',
    en: 'Tier-1 N-type TOPCon / ABC solar panels (CO/CQ, 25–30 yr performance warranty)',
  },
  {
    vi: 'Biến tần Hòa lưới / Hybrid chuẩn IP65–IP66, chống sét lan truyền Type II & giám sát App',
    en: 'IP65–IP66 On-Grid / Hybrid inverter with Type II SPD and cloud app monitoring',
  },
  {
    vi: 'Hệ khung nhôm định hình Anodized AL6005-T5, kẹp Inox 304 chuyên dụng theo từng loại mái',
    en: 'Anodized AL6005-T5 aluminum racking rails & SS304 clamps tailored to roof type',
  },
  {
    vi: 'Tủ điện bảo vệ AC/DC (Schneider/ABB), cáp DC Solar TÜV EN50618 & tiếp địa chuẩn < 4Ω',
    en: 'AC/DC protection panel (Schneider/ABB), TÜV EN50618 DC solar cables & < 4Ω earthing',
  },
];

function formatVnd(amount: number, english: boolean) {
  return new Intl.NumberFormat(english ? 'en-US' : 'vi-VN', {
    style: 'currency',
    currency: 'VND',
    maximumFractionDigits: 0,
  })
    .format(amount)
    .replace(/\s+/g, '\u00A0');
}

function keepUnitsTogether(value: string) {
  return value
    .replace(/(\d)\s+(kWp|kWh|kW|m²|m2|LFP|Pha|pha|năm|years|₫|VND|triệu)/g, '$1\u00A0$2')
    .replace(/\b(kWp|kWh)\s+(LFP)/g, '$1\u00A0$2');
}

export function InstallationEstimate({
  service,
  option,
  configuration,
  capacity,
  note,
  quoteVnd,
  monthlySavingsVnd,
  roofArea,
  equipment,
  english,
}: {
  service: string;
  option: string;
  configuration: string;
  capacity?: string;
  note?: string;
  quoteVnd?: number;
  monthlySavingsVnd?: number;
  roofArea?: string;
  equipment: { label: string; href: string }[];
  english: boolean;
}) {
  const { activeHotline, openConsultationModal } = useBranch();
  const defaultCost = quoteVnd && quoteVnd > 0 ? quoteVnd : 138000000;
  const defaultMonthly =
    monthlySavingsVnd && monthlySavingsVnd > 0
      ? monthlySavingsVnd
      : Math.round(defaultCost / 45);

  const [investment, setInvestment] = useState(String(defaultCost));
  const [monthly, setMonthly] = useState(String(defaultMonthly));
  const [daytimeRatio, setDaytimeRatio] = useState(75);

  const cost = Number(investment);
  const baseSavings = Number(monthly);
  // Effective monthly savings adjusts with daytime self-consumption ratio (baseline at 75%)
  const efficiencyFactor = 0.72 + (daytimeRatio / 100) * 0.37;
  const effectiveMonthlySavings =
    baseSavings > 0 && Number.isFinite(baseSavings) ? Math.round(baseSavings * efficiencyFactor) : 0;

  const ui = (vi: string, en: string) => (english ? en : vi);
  const years =
    cost > 0 && effectiveMonthlySavings > 0 && Number.isFinite(cost)
      ? cost / effectiveMonthlySavings / 12
      : null;
  const annualYieldPercent =
    cost > 0 && effectiveMonthlySavings > 0
      ? ((effectiveMonthlySavings * 12) / cost) * 100
      : null;
  const savings20Years =
    effectiveMonthlySavings > 0 ? effectiveMonthlySavings * 12 * 20 : null;

  const details = [service, configuration, option, capacity].filter(Boolean).join(' · ');
  const href = '/lien-he?' + new URLSearchParams({ nhuCau: details }).toString() + '#tu-van';

  const investmentSliderVal = Math.min(500000000, Math.max(30000000, Number.isFinite(cost) && cost > 0 ? cost : defaultCost));
  const monthlySliderVal = Math.min(30000000, Math.max(1000000, Number.isFinite(baseSavings) && baseSavings > 0 ? baseSavings : defaultMonthly));

  return (
    <section id="cau-hinh" className="solar-installation-estimate" aria-labelledby="cau-hinh-heading">
      <div className="solar-estimate-summary">
        <div className="solar-estimate-header">
          <div>
            <h2 id="cau-hinh-heading">{ui('Cấu hình lắp đặt & Dự toán tham khảo', 'Indicative configuration & estimate')}</h2>
            <p className="solar-estimate-subtitle">
              {note || ui('Chi phí lắp đặt thực tế được chốt sau khi kỹ sư BM SOLAR khảo sát 3D hiện trạng mái và phụ tải.', 'Final installed cost is confirmed after BM SOLAR engineers complete a 3D roof and load survey.')}
            </p>
          </div>
          <span className="solar-estimate-pill">
            <Zap size={16} aria-hidden="true" />
            {keepUnitsTogether(capacity || option)}
          </span>
        </div>

        <dl className="solar-estimate-metrics">
          <div className="solar-estimate-metric solar-estimate-metric-service">
            <dt>{ui('Nhóm dịch vụ', 'Service')}</dt>
            <dd className="solar-estimate-nowrap">{service}</dd>
          </div>
          <div className="solar-estimate-metric solar-estimate-metric-config">
            <dt>{ui('Phương án', 'Configuration')}</dt>
            <dd>{keepUnitsTogether(configuration)}</dd>
          </div>
          <div className="solar-estimate-metric solar-estimate-metric-wide">
            <dt>{ui('Mức đã chọn', 'Selected range')}</dt>
            <dd>{keepUnitsTogether(option)}</dd>
          </div>
          {capacity && (
            <div className={`solar-estimate-metric solar-estimate-metric-capacity${roofArea ? '' : ' solar-estimate-metric-wide'}`}>
              <dt>{ui('Công suất gợi ý', 'Recommended capacity')}</dt>
              <dd className="tabular-nums solar-estimate-nowrap">{keepUnitsTogether(capacity)}</dd>
            </div>
          )}
          {roofArea && (
            <div className={`solar-estimate-metric solar-estimate-metric-roof${capacity ? '' : ' solar-estimate-metric-wide'}`}>
              <dt>{ui('Diện tích mái cần thiết', 'Estimated roof area')}</dt>
              <dd className="tabular-nums solar-estimate-nowrap">{keepUnitsTogether(roofArea)}</dd>
            </div>
          )}
          <div className="solar-estimate-metric solar-estimate-price-cell">
            <dt>{ui('Đầu tư trọn gói tham khảo', 'Indicative turnkey investment')}</dt>
            <dd className="tabular-nums solar-estimate-nowrap">
              {quoteVnd && quoteVnd > 0 ? formatVnd(quoteVnd, english) : ui('Báo giá sau khảo sát', 'Quoted after site survey')}
            </dd>
          </div>
        </dl>

        <div className="solar-estimate-scope">
          <h3>
            <Wrench size={17} aria-hidden="true" />
            {ui('Hạng mục vật tư & khung hãng tiêu chuẩn đi kèm', 'Included hardware & racking standards')}
          </h3>
          <ul>
            {STANDARD_SCOPE.map(item => (
              <li key={item.vi}>
                <CheckCircle2 size={16} aria-hidden="true" />
                <span>{english ? item.en : item.vi}</span>
              </li>
            ))}
          </ul>
        </div>

        {!!equipment.length && (
          <div className="solar-estimate-equipment">
            <h3>
              <ShieldCheck size={17} aria-hidden="true" />
              {ui('Đối chiếu danh mục thiết bị chính hãng', 'Compare certified equipment categories')}
            </h3>
            <ul>
              {equipment.map(item => (
                <li key={item.href}>
                  <Link href={item.href}>
                    {item.label}
                    <ArrowRight size={14} aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="solar-estimate-cta-row">
          <Link href={href} className="solar-estimate-quote">
            {ui('Yêu cầu khảo sát 3D & Báo giá chi tiết', 'Request 3D survey & detailed quote')}
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
          <button
            type="button"
            className="solar-estimate-quick-modal"
            onClick={() => openConsultationModal(details)}
          >
            {ui('Tư vấn nhanh ngay', 'Quick consultation')}
          </button>
          {activeHotline && (
            <a href={channelUrl(activeHotline)} className="solar-estimate-phone">
              <Phone size={15} aria-hidden="true" />
              {activeHotline.formatted || activeHotline.target}
            </a>
          )}
        </div>
      </div>

      <aside className="solar-estimate-calculator" aria-label={ui('Công cụ ước tính hoàn vốn', 'Payback calculator')}>
        <div className="solar-calc-head">
          <span className="solar-calc-head-icon" aria-hidden="true">
            <Calculator size={20} />
          </span>
          <div>
            <h3>{ui('Ước tính thời gian hoàn vốn (ROI)', 'Simple payback estimate (ROI)')}</h3>
            <p>{ui('Kéo thanh trượt để mô phỏng chi phí, hóa đơn điện và tỷ lệ dùng ban ngày.', 'Drag sliders to simulate investment, monthly bill, and daytime self-consumption.')}</p>
          </div>
        </div>

        <div className="solar-calc-fields">
          {/* Slider 1: Estimated Investment */}
          <div className="solar-calc-slider-group">
            <div className="solar-calc-slider-label">
              <label htmlFor="roi-investment">{ui('Chi phí đầu tư dự kiến (VNĐ)', 'Estimated investment (VND)')}</label>
              <strong className="tabular-nums">{cost > 0 ? formatVnd(cost, english) : '—'}</strong>
            </div>
            <input
              type="range"
              min={30000000}
              max={500000000}
              step={5000000}
              value={investmentSliderVal}
              onChange={(event) => setInvestment(event.target.value)}
              className="solar-calc-range"
              aria-label={ui('Thanh kéo chi phí đầu tư', 'Investment slider')}
            />
            <input
              id="roi-investment"
              type="number"
              min="1"
              step="1000000"
              inputMode="numeric"
              placeholder="138000000"
              value={investment}
              onChange={(event) => setInvestment(event.target.value)}
            />
          </div>

          {/* Slider 2: Monthly Electricity Savings */}
          <div className="solar-calc-slider-group">
            <div className="solar-calc-slider-label">
              <label htmlFor="roi-monthly">{ui('Hóa đơn / Tiết kiệm điện mỗi tháng (VNĐ)', 'Monthly electricity savings (VND)')}</label>
              <strong className="tabular-nums">{baseSavings > 0 ? formatVnd(baseSavings, english) : '—'}</strong>
            </div>
            <input
              type="range"
              min={1000000}
              max={30000000}
              step={500000}
              value={monthlySliderVal}
              onChange={(event) => setMonthly(event.target.value)}
              className="solar-calc-range"
              aria-label={ui('Thanh kéo tiết kiệm điện hàng tháng', 'Monthly savings slider')}
            />
            <input
              id="roi-monthly"
              type="number"
              min="1"
              step="100000"
              inputMode="numeric"
              placeholder="3200000"
              value={monthly}
              onChange={(event) => setMonthly(event.target.value)}
            />
          </div>

          {/* Slider 3: Daytime Usage Ratio (%) */}
          <div className="solar-calc-slider-group">
            <div className="solar-calc-slider-label">
              <label htmlFor="roi-daytime">
                <SlidersHorizontal size={14} className="inline mr-1.5 text-[#ff6b19]" aria-hidden="true" />
                {ui('Tỷ lệ dùng điện ban ngày (%)', 'Daytime electricity usage (%)')}
              </label>
              <strong className="tabular-nums text-[#ff6b19]">{daytimeRatio}%</strong>
            </div>
            <input
              id="roi-daytime"
              type="range"
              min={20}
              max={95}
              step={5}
              value={daytimeRatio}
              onChange={(event) => setDaytimeRatio(Number(event.target.value))}
              className="solar-calc-range is-accent"
            />
            <div className="solar-calc-range-scale">
              <span>20% ({ui('Dùng đêm nhiều', 'Night heavy')})</span>
              <span>60%</span>
              <span>95% ({ui('Ban ngày', 'Daytime')})</span>
            </div>
          </div>
        </div>

        <div className="solar-calc-results" role="status">
          <div className="solar-calc-result-highlight">
            <span>{ui('Thời gian hoàn vốn dự kiến', 'Estimated payback')}</span>
            <strong className="tabular-nums">
              {years === null
                ? ui('—\u00A0năm', '—\u00A0years')
                : new Intl.NumberFormat(english ? 'en-US' : 'vi-VN', { maximumFractionDigits: 1 }).format(years) +
                  ui('\u00A0năm', '\u00A0years')}
            </strong>
          </div>
          <div>
            <span>{ui('Lợi ích tích lũy 20 năm', '20-year cumulative savings')}</span>
            <strong className="tabular-nums">
              {savings20Years !== null ? formatVnd(savings20Years, english) : '—'}
            </strong>
          </div>
          <div>
            <span>
              <TrendingUp size={13} className="inline mr-1 text-emerald-600" aria-hidden="true" />
              {ui('Tỷ suất sinh lời / năm', 'Annual ROI yield')}
            </span>
            <strong className="tabular-nums text-emerald-700">
              {annualYieldPercent !== null ? `${annualYieldPercent.toFixed(1)}%/năm` : '—'}
            </strong>
          </div>
        </div>

        <small>
          {ui(
            'Số liệu mô phỏng tham khảo dựa trên mức đầu tư, hóa đơn điện và tỷ lệ tự dùng ban ngày. Sản lượng thực tế được kỹ sư BM SOLAR tính toán chi tiết bằng phần mềm PVsyst sau khi khảo sát mái.',
            'Indicative simulation based on investment, monthly savings, and daytime self-consumption ratio. Exact yield is modeled in PVsyst after site survey.'
          )}
        </small>
      </aside>
    </section>
  );
}
