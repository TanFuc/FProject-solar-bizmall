'use client';

import Link from 'next/link';
import { useState } from 'react';
import {
  ArrowRight,
  Calculator,
  CheckCircle2,
  Phone,
  ShieldCheck,
  Sun,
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
  }).format(amount);
}

function formatShortMillions(amount: number, english: boolean) {
  const m = amount / 1_000_000;
  const formatted = new Intl.NumberFormat(english ? 'en-US' : 'vi-VN', {
    maximumFractionDigits: m >= 10 ? 0 : 1,
  }).format(m);
  return english ? `${formatted}M VND` : `${formatted} triệu`;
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
  const initialCost = quoteVnd && quoteVnd > 0 ? quoteVnd : 138000000;
  const initialMonthly =
    monthlySavingsVnd && monthlySavingsVnd > 0
      ? monthlySavingsVnd
      : Math.round(initialCost / 45);

  const [investment, setInvestment] = useState(String(initialCost));
  const [monthly, setMonthly] = useState(String(initialMonthly));
  const [dayRatio, setDayRatio] = useState(75);

  const cost = Number(investment);
  const rawSavings = Number(monthly);
  // Effective utilization factor based on daytime usage ratio (20%–95%)
  const utilizationFactor = 0.7 + (dayRatio / 100) * 0.3;
  const effectiveMonthly = rawSavings > 0 ? Math.round(rawSavings * utilizationFactor) : 0;

  const ui = (vi: string, en: string) => (english ? en : vi);
  const years =
    cost > 0 && effectiveMonthly > 0 && Number.isFinite(cost) && Number.isFinite(effectiveMonthly)
      ? cost / effectiveMonthly / 12
      : null;
  const annualRoi = years && years > 0 ? (100 / years) : null;
  const savings20Years =
    effectiveMonthly > 0 && Number.isFinite(effectiveMonthly)
      ? effectiveMonthly * 12 * 20
      : null;

  const details = [service, configuration, option, capacity].filter(Boolean).join(' · ');
  const href = '/lien-he?' + new URLSearchParams({ nhuCau: details }).toString() + '#tu-van';

  return (
    <section id="cau-hinh" className="solar-installation-estimate solar-estimate-balanced" aria-labelledby="cau-hinh-heading">
      {/* Left 50%: Configuration & Indicative Estimate */}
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
            {capacity || option}
          </span>
        </div>

        <dl className="solar-estimate-metrics">
          <div>
            <dt>{ui('Nhóm dịch vụ', 'Service')}</dt>
            <dd>{service}</dd>
          </div>
          <div>
            <dt>{ui('Phương án', 'Configuration')}</dt>
            <dd>{configuration}</dd>
          </div>
          <div>
            <dt>{ui('Mức đã chọn', 'Selected range')}</dt>
            <dd>{option}</dd>
          </div>
          {capacity && (
            <div>
              <dt>{ui('Công suất gợi ý', 'Recommended capacity')}</dt>
              <dd className="tabular-nums">{capacity}</dd>
            </div>
          )}
          {roofArea && (
            <div>
              <dt>{ui('Diện tích mái cần thiết', 'Estimated roof area')}</dt>
              <dd className="tabular-nums">{roofArea}</dd>
            </div>
          )}
          <div className="solar-estimate-price-cell">
            <dt>{ui('Đầu tư trọn gói tham khảo', 'Indicative turnkey investment')}</dt>
            <dd className="tabular-nums">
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
            <ArrowRight size={17} aria-hidden="true" />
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

      {/* Right 50%: Interactive ROI Calculator with Dual Range Sliders */}
      <aside className="solar-estimate-calculator" aria-label={ui('Công cụ ước tính hoàn vốn', 'Payback calculator')}>
        <div className="solar-calc-head">
          <span className="solar-calc-icon" aria-hidden="true">
            <Calculator size={20} />
          </span>
          <div>
            <h3>{ui('Ước tính thời gian hoàn vốn (ROI)', 'Simple payback estimate (ROI)')}</h3>
            <p>{ui('Kéo thanh trượt để điều chỉnh chi phí đầu tư, mức tiết kiệm và tỷ lệ dùng điện ban ngày.', 'Drag the sliders to adjust investment, monthly savings, and daytime usage ratio.')}</p>
          </div>
        </div>

        <div className="solar-calc-fields">
          {/* Slider 1: Estimated Investment */}
          <div className="solar-calc-slider-group">
            <div className="solar-calc-slider-top">
              <label htmlFor="roi-investment">{ui('Chi phí đầu tư dự kiến (VNĐ)', 'Estimated investment (VND)')}</label>
              <strong className="tabular-nums">{cost > 0 ? formatShortMillions(cost, english) : '—'}</strong>
            </div>
            <input
              type="range"
              min={40000000}
              max={600000000}
              step={5000000}
              value={Math.min(600000000, Math.max(40000000, cost || 138000000))}
              onChange={(event) => setInvestment(event.target.value)}
              className="solar-range-slider"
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
            <div className="solar-calc-slider-top">
              <label htmlFor="roi-monthly">{ui('Tiết kiệm tiền điện mỗi tháng (VNĐ)', 'Monthly electricity savings (VND)')}</label>
              <strong className="tabular-nums">{rawSavings > 0 ? formatShortMillions(rawSavings, english) : '—'}</strong>
            </div>
            <input
              type="range"
              min={1000000}
              max={30000000}
              step={500000}
              value={Math.min(30000000, Math.max(1000000, rawSavings || 3200000))}
              onChange={(event) => setMonthly(event.target.value)}
              className="solar-range-slider"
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

          {/* Slider 3: Daytime Self-Consumption Ratio (%) */}
          <div className="solar-calc-slider-group">
            <div className="solar-calc-slider-top">
              <label htmlFor="roi-day-ratio" className="inline-flex items-center gap-1.5">
                <Sun size={14} className="text-[#ff6b19]" aria-hidden="true" />
                <span>{ui('Tỷ lệ dùng điện ban ngày (%)', 'Daytime self-consumption (%)')}</span>
              </label>
              <strong className="tabular-nums">{dayRatio}%</strong>
            </div>
            <input
              id="roi-day-ratio"
              type="range"
              min={20}
              max={95}
              step={5}
              value={dayRatio}
              onChange={(event) => setDayRatio(Number(event.target.value))}
              className="solar-range-slider"
            />
            <div className="solar-range-marks" aria-hidden="true">
              <span>20% ({ui('Dùng tối nhiều', 'Night heavy')})</span>
              <span>60%</span>
              <span>95% ({ui('Dùng ban ngày', 'Day heavy')})</span>
            </div>
          </div>
        </div>

        <div className="solar-calc-results" role="status">
          <div className="solar-calc-result-main">
            <span>{ui('Thời gian hoàn vốn dự kiến', 'Estimated payback')}</span>
            <strong className="tabular-nums">
              {years === null
                ? ui('— năm', '— years')
                : new Intl.NumberFormat(english ? 'en-US' : 'vi-VN', { maximumFractionDigits: 1 }).format(years) +
                  ui(' năm', ' years')}
            </strong>
          </div>
          <div>
            <span>{ui('Tỷ suất sinh lời / năm', 'Annual ROI')}</span>
            <strong className="tabular-nums">
              {annualRoi === null
                ? '—'
                : `${new Intl.NumberFormat(english ? 'en-US' : 'vi-VN', { maximumFractionDigits: 1 }).format(annualRoi)}%/năm`}
            </strong>
          </div>
          {savings20Years !== null && (
            <div className="solar-calc-result-wide">
              <span>{ui('Lợi ích tích lũy 20 năm (sau hiệu suất tự dùng)', '20-year cumulative benefit')}</span>
              <strong className="tabular-nums">{formatVnd(savings20Years, english)}</strong>
            </div>
          )}
        </div>

        <small>
          {ui(
            'Hoàn vốn ước tính dựa trên mức đầu tư, tiền điện tiết kiệm và hệ số tự dùng ban ngày. Số liệu chính xác được mô phỏng 3D theo bức xạ mái thực tế.',
            'Estimated payback accounts for investment, monthly savings, and daytime self-consumption. Exact yield is modeled via 3D roof irradiance simulation.'
          )}
        </small>
      </aside>
    </section>
  );
}
