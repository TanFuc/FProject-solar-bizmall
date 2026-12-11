'use client';
import { useTranslation } from '@/lib/i18n';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, Building2, Factory, House } from 'lucide-react';
import { DraggableStrip } from '@/components/ui/DraggableStrip';
import { AudienceItem } from '@/types/bmsolar-api';

const icons = { household: House, business: Building2, industrial: Factory };
const audienceHrefMap: Record<string, string> = {
  household: '/gia-lap-tron-goi/ho-gia-dinh',
  business: '/gia-lap-tron-goi/doanh-nghiep',
  industrial: '/gia-lap-tron-goi/nha-xuong',
};

export function SolutionShowcase({ audiences, title }: { audiences?: AudienceItem[]; title?: string }) {
  const { t } = useTranslation();
  if (!audiences?.length) return null;
  const visible = audiences.filter(a => a.enabled);
  if (!visible.length) return null;
  return (
    <section className="solar-solutions" id="giai-phap">
      <div className="solar-section-heading">
        <h2>{title || t('solutions.title')}</h2>
        <Link href="/gia-lap-tron-goi" aria-label="Xem tất cả giải pháp">
          <ArrowRight />
        </Link>
      </div>
      <DraggableStrip className="solar-audience-grid solar-audience-rail" aria-label={title || t('solutions.title')}>
        {visible.map(audience => {
          const Icon = icons[audience.code];
          return (
            <Link
              key={audience.id}
              href={audienceHrefMap[audience.code] || '/gia-lap-tron-goi'}
              draggable={false}
              className="solar-audience-card"
            >
              {audience.imageUrl && (
                <Image
                  src={audience.imageUrl}
                  alt=""
                  fill
                  draggable={false}
                  sizes="(max-width: 640px) 84vw, (max-width: 1024px) 48vw, 33vw"
                  className="object-cover pointer-events-none"
                />
              )}
              <div className="solar-audience-caption">
                <Icon aria-hidden="true" />
                <div>
                  <h3>{audience.label}</h3>
                  <p>{audience.description}</p>
                </div>
                <ArrowRight className="solar-round-arrow" aria-hidden="true" />
              </div>
            </Link>
          );
        })}
      </DraggableStrip>
    </section>
  );
}
