'use client';

import Link from 'next/link';
import { useState } from 'react';
import {
  ArrowRight,
  Calculator,
  CheckCircle2,
  Phone,
  ShieldCheck,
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
  const [investment, setInvestment] = useState(quoteVnd && quoteVnd > 0 ? String(quoteVnd) : '');
  const [monthly, setMonthly] = useState(
    monthlySavingsVnd && monthlySavingsVnd > 0
      ? String(monthlySavingsVnd)
      : quoteVnd && quoteVnd > 0
        ? String(Math.round(quoteVnd / 48))
        : ''
  );

  const cost = Number(investment);
  const savings = Number(monthly);
  const ui = (vi: string, en: string) => (english ? en : vi);
  const years =
    cost > 0 && savings > 0 && Number.isFinite(cost) && Number.isFinite(savings)
      ? cost / savings / 12
      : null;
  const savings20Years = savings > 0 && Number.isFinite(savings) ? savings * 12 * 20 : null;
  const details = [service, configuration, option, capacity].filter(Boolean).join(' · ');
  const href = '/lien-he?' + new URLSearchParams({ nhuCau: details }).toString() + '#tu-van';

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
            <Zap size={15} aria-hidden="true" />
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
            <Wrench size={16} aria-hidden="true" />
            {ui('Hạng mục vật tư & khung hãng tiêu chuẩn đi kèm', 'Included hardware & racking standards')}
          </h3>
          <ul>
            {STANDARD_SCOPE.map(item => (
              <li key={item.vi}>
                <CheckCircle2 size={15} aria-hidden="true" />
                <span>{english ? item.en : item.vi}</span>
              </li>
            ))}
          </ul>
        </div>

        {!!equipment.length && (
          <div className="solar-estimate-equipment">
            <h3>
              <ShieldCheck size={16} aria-hidden="true" />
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
          <Calculator size={18} aria-hidden="true" />
          <h3>{ui('Ước tính thời gian hoàn vốn (ROI)', 'Simple payback estimate (ROI)')}</h3>
        </div>
        <div className="solar-calc-fields">
          <label>
            <span>{ui('Chi phí đầu tư dự kiến (VNĐ)', 'Estimated investment (VND)')}</span>
            <input
              type="number"
              min="1"
              step="1000000"
              inputMode="numeric"
              placeholder="138000000"
              value={investment}
              onChange={event => setInvestment(event.target.value)}
            />
          </label>
          <label>
            <span>{ui('Tiết kiệm tiền điện mỗi tháng (VNĐ)', 'Monthly electricity savings (VND)')}</span>
            <input
              type="number"
              min="1"
              step="100000"
              inputMode="numeric"
              placeholder="3200000"
              value={monthly}
              onChange={event => setMonthly(event.target.value)}
            />
          </label>
        </div>

        <div className="solar-calc-results" role="status">
          <div>
            <span>{ui('Thời gian hoàn vốn dự kiến', 'Estimated payback')}</span>
            <strong className="tabular-nums">
              {years === null
                ? ui('— năm', '— years')
                : new Intl.NumberFormat(english ? 'en-US' : 'vi-VN', { maximumFractionDigits: 1 }).format(years) +
                  ui(' năm', ' years')}
            </strong>
          </div>
          {savings20Years !== null && (
            <div>
              <span>{ui('Lợi ích tích lũy 20 năm', '20-year cumulative savings')}</span>
              <strong className="tabular-nums">{formatVnd(savings20Years, english)}</strong>
            </div>
          )}
        </div>

        <small>
          {ui(
            'Hoàn vốn giản đơn = chi phí đầu tư ÷ (tiết kiệm ròng/tháng × 12). Số liệu thực tế phụ thuộc bức xạ mặt trời tại khu vực lắp đặt.',
            'Simple payback = investment ÷ (monthly net savings × 12). Actual yield depends on site irradiance and roof orientation.'
          )}
        </small>
      </aside>
    </section>
  );
}
