import { ContentSuggestions } from '@/components/blocks/ContentSuggestions';
import { localizeSiteShell } from '@/lib/i18n/site-shell';
import { CmsJourney } from '@/components/blocks/CmsSections';
import { MapPin, Phone, Mail, ArrowUpRight } from 'lucide-react';
import { getSiteShell } from '@/lib/api/client';
import { getPageVisuals } from '@/lib/api/visuals';
import { visualMetadata } from '@/lib/api/visual-metadata';
import { PageHero, SectionHeading } from '@/components/layout/PageHero';
import { ConsultationFormBlock } from '@/components/blocks/ConsultationFormBlock';
import { ContactBranchPanel } from '@/components/blocks/ContactBranchPanel';
import { JsonLd } from '@/components/seo/JsonLd';
import { getBreadcrumbSchema, getFaqSchema, getLocalBusinessSchema, getWebPageSchema } from '@/lib/seo/structuredData';
import type { ContactChannelItem } from '@/types/bmsolar-api';

export async function generateMetadata() {
  return visualMetadata('contact', '/lien-he');
}

function action(channel: ContactChannelItem) {
  if (channel.actionUrl) return channel.actionUrl;
  if (channel.type === 'phone') return 'tel:' + channel.target.replace(/[^+\d]/g, '');
  if (channel.type === 'email') return 'mailto:' + channel.target;
  return channel.target;
}

export default async function ContactPage({ searchParams }: { searchParams: Promise<{ nhuCau?: string | string[] }> }) {
  const { nhuCau } = await searchParams;
  const initialMessage = typeof nhuCau === 'string' ? nhuCau.slice(0, 330) : undefined;
  const visuals = await getPageVisuals('contact');
  const rawShell = await getSiteShell(visuals.page.locale);
  const shell = visuals.page.locale === 'en-US' ? localizeSiteShell(rawShell) : rawShell;
  const copy = visuals.copy;
  const english = visuals.page.locale === 'en-US';

  const branches = shell.utilityBar.branches.filter((branch) => branch.isActive);
  const channels = branches[0]?.channels || [];

  const faqItems = [1, 2, 3, 4].flatMap((index) => {
    const question = copy[`faq${index}q`];
    const answer = copy[`faq${index}a`];
    return question && answer ? [{ question, answer }] : [];
  });
  const faqSchema = getFaqSchema(faqItems);
  const jsonLd: Record<string, unknown>[] = [
    getWebPageSchema({
      type: 'ContactPage',
      name: english ? 'Contact BM SOLAR' : 'Liên hệ khảo sát & báo giá BM SOLAR',
      description: visuals.page.seo?.metaDescription || visuals.hero?.subtitle,
      path: '/lien-he',
      locale: visuals.page.locale,
    }),
    getBreadcrumbSchema([
      { name: english ? 'Home' : 'Trang chủ', url: '/' },
      { name: english ? 'Contact' : 'Liên hệ', url: '/lien-he' },
    ]),
    ...branches.map((branch) => getLocalBusinessSchema(branch) as unknown as Record<string, unknown>),
    ...(faqSchema ? [faqSchema as unknown as Record<string, unknown>] : []),
  ];

  return (
    <div className="solar-page solar-page-lien-he">
      <JsonLd data={jsonLd} />
      <PageHero visuals={visuals} />
      <section className="solar-container solar-page-section">
        <SectionHeading eyebrow={copy.sectionEyebrow} title={copy.sectionTitle} />
        <div className="solar-contact-actions">
          {channels
            .filter((channel) => ['phone', 'email'].includes(channel.type))
            .map((channel) => (
              <a key={channel.id} href={action(channel)}>
                {channel.type === 'phone' ? <Phone /> : <Mail />}
                <div>
                  <span>{channel.label}</span>
                  <strong>{channel.formatted || channel.target}</strong>
                </div>
                <ArrowUpRight size={18} />
              </a>
            ))}
          {branches[0] && (
            <a href="#chi-nhanh">
              <MapPin />
              <div>
                <span>{copy.branchTitle}</span>
                <strong>{branches[0].name}</strong>
              </div>
              <ArrowUpRight size={18} />
            </a>
          )}
        </div>

        <div className="solar-contact-columns">
          <ConsultationFormBlock
            key={initialMessage}
            initialMessage={initialMessage}
            variant="contact"
            headline={copy.formTitle}
            subheading={copy.formSubtitle}
            consentLabel={copy.consent}
            source="Liên hệ tư vấn"
          />
          <ContactBranchPanel
            title={copy.branchTitle || (english ? 'BM SOLAR Branches' : 'Hệ thống chi nhánh BM SOLAR')}
            branches={branches}
            english={english}
          />
        </div>
      </section>

      <section className="solar-contact-faq">
        <div className="solar-container">
          <SectionHeading eyebrow={copy.faqEyebrow} title={copy.faqTitle} />
          {[1, 2, 3, 4].map(
            (index) =>
              copy[`faq${index}q`] && (
                <details key={index}>
                  <summary>{copy[`faq${index}q`]}</summary>
                  <p>{copy[`faq${index}a`]}</p>
                </details>
              )
          )}
        </div>
      </section>
      <CmsJourney copy={copy} mediaUrl={visuals.media.factory} />
      <ContentSuggestions />
    </div>
  );
}
