import { ContentSuggestions } from '@/components/blocks/ContentSuggestions';
import { labelsForLocale } from '@/lib/api/localized-page';
import { CmsJourney, CmsProcess } from '@/components/blocks/CmsSections';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowRight, ExternalLink, MapPin, Search, RotateCcw } from 'lucide-react';
import { getProjects, getProjectTypes, getProvinces, getSiteShell } from '@/lib/api/client';
import { isExternalHref } from '@/lib/utils/routes';
import { getPageVisuals } from '@/lib/api/visuals';
import { visualMetadata } from '@/lib/api/visual-metadata';
import { PageHero, SectionHeading } from '@/components/layout/PageHero';
import { JsonLd } from '@/components/seo/JsonLd';
import { getBreadcrumbSchema, getWebPageSchema } from '@/lib/seo/structuredData';
import { VisualImage } from '@/components/ui/VisualImage';
import { AutoSubmitSelect } from '@/components/ui/AutoSubmitSelect';
import { Pagination } from '@/components/ui/Pagination';
import { CatalogPendingIndicator } from '@/components/ui/CatalogPendingIndicator';

import type { Metadata } from 'next';

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const resolved = (await searchParams) || {};
  const hasFilter = Boolean(
    resolved.type ||
    resolved.region ||
    resolved.q ||
    (resolved.page && Number(resolved.page) > 1)
  );
  return visualMetadata('projects', '/du-an', { noIndex: hasFilter });
}

interface Props {
  searchParams?: Promise<{
    type?: string;
    region?: string;
    q?: string;
    page?: string;
  }>;
}

export default async function ProjectsPage({ searchParams }: Props) {
  const shell = await getSiteShell().catch(() => null);
  const externalProjectsNav = shell?.navigation.find(
    (item) =>
      item.visibility !== 'hidden' &&
      item.targetKind === 'externalUrl' &&
      isExternalHref(item.externalUrl) &&
      /dự\s*án|projects?/i.test(item.label)
  );
  if (externalProjectsNav?.externalUrl) {
    redirect(externalProjectsNav.externalUrl);
  }

  const resolvedSearchParams = (await searchParams) || {};
  const page = Math.max(1, Number(resolvedSearchParams.page) || 1);
  const visuals = await getPageVisuals('projects');
  const [listing, sourceTypes, sourceProvinces, translate] = await Promise.all([
    getProjects({ locale: visuals.page.locale,
      page,
      pageSize: 9,
      type: resolvedSearchParams.type,
      province: resolvedSearchParams.region,
      search: resolvedSearchParams.q,
    }),
    getProjectTypes(),
    getProvinces(),
    labelsForLocale(visuals.page.locale),
  ]);

  const types = sourceTypes.map(item => ({ ...item, label: translate(item.label) }));
  const provinces = sourceProvinces.map(item => ({ ...item, label: translate(item.label) }));
  const copy = visuals.copy;
  const ui = (vi: string, en: string) => visuals.page.locale === "en-US" ? en : vi;


  const typeHref = (type?: string) => {
    const query = new URLSearchParams();
    if (type) query.set('type', type);
    if (resolvedSearchParams.region) query.set('region', resolvedSearchParams.region);
    if (resolvedSearchParams.q) query.set('q', resolvedSearchParams.q);
    const qs = query.toString();
    return qs ? `/du-an?${qs}` : '/du-an';
  };

  const hasActiveFilters = Boolean(resolvedSearchParams.type || resolvedSearchParams.region || resolvedSearchParams.q);

  const jsonLd = [
    getWebPageSchema({
      type: 'CollectionPage',
      name: ui('Dự án điện mặt trời tiêu biểu BM SOLAR', 'BM SOLAR Featured Solar Projects'),
      description: visuals.page.seo?.metaDescription || visuals.hero?.subtitle,
      path: '/du-an',
      locale: visuals.page.locale,
    }),
    getBreadcrumbSchema([
      { name: ui('Trang chủ', 'Home'), url: '/' },
      { name: ui('Dự án', 'Projects'), url: '/du-an' },
    ]),
  ];

  return (
    <div className="solar-page solar-page-du-an">
      <JsonLd data={jsonLd} />
      <PageHero visuals={visuals} />

      <section className="solar-container solar-page-section">
        <SectionHeading
          eyebrow={copy.sectionEyebrow}
          title={copy.sectionTitle}
          link="/lien-he"
          label={copy.sectionLink}
        />

        {/* Filter Tabs with client transition & scroll=false */}
        <div className="solar-filter-tabs">
          <Link
            href={typeHref()}
            scroll={false}
            aria-current={!resolvedSearchParams.type ? 'page' : undefined}
            className="transition-colors"
          >
            {ui("Tất cả", "All")}
          </Link>
          {types.map((type) => (
            <Link
              key={type.value}
              href={typeHref(type.value)}
              scroll={false}
              aria-current={resolvedSearchParams.type === type.value ? 'page' : undefined}
              className="transition-colors"
            >
              {type.label}
            </Link>
          ))}
        </div>

        {/* Filter form with AutoSubmitSelect */}
        <div className="space-y-4">
          <form action="/du-an" className="solar-project-filter">
            <AutoSubmitSelect
              name="type"
              value={resolvedSearchParams.type || ''}
              label={ui("Loại dự án", "Project type")}
              options={[{ value: '', label: ui("Loại dự án: Tất cả", "Project type: All") }, ...types]}
            />
            <AutoSubmitSelect
              name="region"
              value={resolvedSearchParams.region || ''}
              label={ui("Khu vực", "Region")}
              options={[{ value: '', label: ui("Khu vực: Tất cả", "Region: All") }, ...provinces]}
            />
            <div>
              <input
                type="search"
                name="q"
                defaultValue={resolvedSearchParams.q}
                placeholder={ui("Tìm dự án theo tên…", "Search projects by name…")}
                aria-label={ui("Tìm dự án theo tên", "Search projects by name")}
              />
              <button aria-label={ui("Tìm dự án", "Search projects")} type="submit">
                <Search size={17} />
              </button>
            </div>
          </form>

          <div className="flex items-center justify-between">
            <CatalogPendingIndicator />
            {hasActiveFilters && (
              <Link
                href="/du-an"
                scroll={false}
                className="inline-flex items-center gap-1.5 text-xs text-ink-muted hover:text-accent-orange font-medium transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {ui("Xóa tất cả bộ lọc", "Clear all filters")}
              </Link>
            )}
          </div>
        </div>

        {copy.imageNote && <p className="solar-image-note">{copy.imageNote}</p>}

        {/* Project Tiles Gallery */}
        <div className="solar-project-gallery">
          {listing.data.map((project) => {
            const customUrl = (project.externalUrl || '').trim();
            const isExt = isExternalHref(customUrl);
            const targetHref = customUrl || `/du-an/${project.slug}`;
            const tileContent = (
              <>
                <VisualImage
                  src={project.coverMediaUrl}
                  alt={project.title}
                  fill
                  sizes="(max-width:767px) 100vw, 33vw"
                  className="object-cover transition-transform duration-300 group-hover:scale-105"
                />
                <div>
                  <p>{project.projectType?.name && translate(project.projectType.name)}</p>
                  <h3>{project.title}</h3>
                  <span>
                    <MapPin size={13} />
                    {project.province?.name && translate(project.province.name)}
                  </span>
                </div>
                {isExt ? (
                  <ExternalLink
                    className="solar-round-arrow transition-transform group-hover:translate-x-1"
                    aria-hidden="true"
                  />
                ) : (
                  <ArrowRight
                    className="solar-round-arrow transition-transform group-hover:translate-x-1"
                    aria-hidden="true"
                  />
                )}
              </>
            );
            const tileClass =
              'solar-project-tile group transition-all duration-200 hover:-translate-y-1 hover:shadow-xl focus-visible:ring-2 focus-visible:ring-brand-primary';

            if (isExt) {
              return (
                <a
                  key={project.id}
                  href={targetHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={tileClass}
                >
                  {tileContent}
                </a>
              );
            }
            return (
              <Link key={project.id} href={targetHref} className={tileClass}>
                {tileContent}
              </Link>
            );
          })}
        </div>

        {/* Recoverable Empty State */}
        {!listing.data.length && (
          <div className="solar-empty flex flex-col items-center justify-center py-12 px-4 rounded-xl bg-surface border border-slate-200 text-center my-6" role="status">
            <p className="text-base font-semibold text-ink mb-1">
              {ui("Chưa có dự án phù hợp với bộ lọc đã chọn.", "No projects match the selected filters.")}
            </p>
            <p className="text-xs text-ink-muted mb-4 max-w-sm">
              {ui("Quý khách vui lòng thử tìm kiếm với điều kiện khác hoặc xóa bộ lọc để xem các dự án tiêu biểu khác của BM SOLAR.", "Try another search or clear the filters to see more BM SOLAR projects.")}
            </p>
            <Link
              href="/du-an"
              scroll={false}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-brand-primary hover:bg-brand-dark text-white text-xs font-semibold shadow-sm transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {ui("Xem tất cả dự án", "View all projects")}
            </Link>
          </div>
        )}

        <Pagination
          path="/du-an"
          page={page}
          totalPages={listing.meta.totalPages}
          params={resolvedSearchParams}
        />
      </section>

      <CmsProcess copy={copy} />
      <CmsJourney copy={copy} mediaUrl={visuals.media.factory} />
      <ContentSuggestions kind="projects" />
    </div>
  );
}
