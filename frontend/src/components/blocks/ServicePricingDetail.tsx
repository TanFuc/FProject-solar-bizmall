'use client';

import Link from 'next/link';
import { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Phone,
  ShieldCheck,
  TrendingDown,
  Zap,
} from 'lucide-react';
import type { TurnkeyServicePageData } from '@/lib/data/turnkey-services';
import { useBranch } from '@/lib/contacts/branchContext';
import { channelUrl } from '@/lib/contacts/channelUrl';

export function ServicePricingDetail({
  service,
  english = false,
}: {
  service: TurnkeyServicePageData;
  english?: boolean;
}) {
  const [activeTierId, setActiveTierId] = useState(service.tiers[0]?.id ?? '');
  const { activeHotline, openConsultationModal } = useBranch();
  const activeTier = service.tiers.find(t => t.id === activeTierId) ?? service.tiers[0];
  const ui = (vi: string, en: string) => (english ? en : vi);

  if (!activeTier) return null;

  return (
    <section id="vns-gy" className="solar-service-detail-selector">
      <div className="solar-service-tier-bar">
        <h2>{service.tierHeading}</h2>
        <div className="solar-service-tier-pills" role="tablist" aria-label={service.tierHeading}>
          {service.tiers.map(tier => {
            const isActive = tier.id === activeTier.id;
            return (
              <button
                key={tier.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveTierId(tier.id)}
                className={isActive ? 'is-active' : undefined}
              >
                <strong>{tier.label}</strong>
                {tier.sublabel && <small>{tier.sublabel}</small>}
              </button>
            );
          })}
        </div>
      </div>

      <div className="solar-service-packages-grid">
        {activeTier.packages.map(pkg => {
          const isHighlight = pkg.systemType === 'hybrid' || pkg.systemType === 'esco';
          const consultSummary = `${service.shortLabel} · ${pkg.name} (${pkg.capacity})`;
          const consultHref =
            '/lien-he?' + new URLSearchParams({ nhuCau: consultSummary }).toString() + '#tu-van';

          return (
            <article
              key={pkg.id}
              className={`solar-service-pkg-card${isHighlight ? ' is-featured' : ''}`}
            >
              <div className="solar-service-pkg-head">
                <span className={`solar-service-pkg-badge${isHighlight ? ' is-emerald' : ''}`}>
                  {pkg.badge}
                </span>
                <h3>{pkg.name}</h3>
                <div className="solar-service-pkg-price tabular-nums">{pkg.priceText}</div>
              </div>

              <dl className="solar-service-pkg-stats">
                <div>
                  <dt>
                    <Zap size={14} aria-hidden="true" />
                    {ui('Công suất', 'Capacity')}
                  </dt>
                  <dd className="tabular-nums">{pkg.capacity}</dd>
                </div>
                <div>
                  <dt>
                    <TrendingDown size={14} aria-hidden="true" />
                    {ui('Tiết kiệm dự kiến', 'Est. savings')}
                  </dt>
                  <dd className="tabular-nums">{pkg.monthlySavings}</dd>
                </div>
                <div>
                  <dt>
                    <Clock size={14} aria-hidden="true" />
                    {ui('Hoàn vốn', 'Payback')}
                  </dt>
                  <dd className="tabular-nums">{pkg.payback}</dd>
                </div>
                <div>
                  <dt>
                    <ShieldCheck size={14} aria-hidden="true" />
                    {ui('Diện tích / Quy mô', 'Area / Scale')}
                  </dt>
                  <dd className="tabular-nums">{pkg.roofArea}</dd>
                </div>
              </dl>

              <ul className="solar-service-pkg-highlights">
                {pkg.highlights.map(line => (
                  <li key={line}>
                    <CheckCircle2 size={15} aria-hidden="true" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>

              <div className="solar-service-pkg-actions">
                <Link href={consultHref} className="solar-service-pkg-primary">
                  {ui('Nhận báo giá gói này', 'Get quote for this plan')}
                  <ArrowRight size={15} aria-hidden="true" />
                </Link>
                <button
                  type="button"
                  className="solar-service-pkg-secondary"
                  onClick={() => openConsultationModal(consultSummary)}
                >
                  {ui('Tư vấn nhanh', 'Quick chat')}
                </button>
              </div>
            </article>
          );
        })}
      </div>

      <div className="solar-service-checklist-box">
        <div>
          <h3>{service.checklistTitle}</h3>
          <ul>
            {service.checklist.map(item => (
              <li key={item}>
                <CheckCircle2 size={16} aria-hidden="true" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
        {activeHotline && (
          <a href={channelUrl(activeHotline)} className="solar-service-hotline-card">
            <Phone size={20} aria-hidden="true" />
            <span>
              <small>{ui('Kỹ sư khảo sát trực tiếp', 'Direct engineering hotline')}</small>
              <strong className="tabular-nums">{activeHotline.formatted || activeHotline.target}</strong>
            </span>
          </a>
        )}
      </div>
    </section>
  );
}
