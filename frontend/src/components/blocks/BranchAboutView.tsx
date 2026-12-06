import React from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Clock,
  Mail,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  Star,
} from 'lucide-react';
import { RichDocument } from '@/components/ui/RichDocument';
import { mediaSource, videoEmbedUrl } from '@/lib/api/content-body';
import { channelUrl } from '@/lib/contacts/channelUrl';
import type { BranchEnglishContent, BranchItem, ContactChannelItem } from '@/types/bmsolar-api';

function pickText(primary?: string, fallback?: string): string {
  if (primary && primary.trim().length > 0) return primary;
  return fallback || '';
}

function parseHoursTextMap(text?: string): Record<string, string> | undefined {
  if (!text?.trim()) return undefined;
  const map: Record<string, string> = {};
  text.split('|').forEach((part) => {
    const idx = part.indexOf(':');
    if (idx > 0) {
      const k = part.slice(0, idx).trim();
      const v = part.slice(idx + 1).trim();
      if (k && v) map[k] = v;
    }
  });
  return Object.keys(map).length > 0 ? map : undefined;
}

/**
 * Builds a live preview BranchItem from Admin CRUD form state using the exact same
 * bi-directional VI <-> EN fallback logic as the Go backend public endpoint.
 */
export function buildBranchPreview(
  branch: BranchItem,
  englishDraft: BranchEnglishContent | null | undefined,
  hoursText: string,
  locale: 'vi' | 'en'
): BranchItem {
  const en = englishDraft || {};
  const isEn = locale === 'en';
  const name = isEn ? pickText(en.name, branch.name) : pickText(branch.name, en.name);
  const provinceName = isEn
    ? pickText(en.provinceName, branch.provinceName)
    : pickText(branch.provinceName, en.provinceName);
  const streetAddress = isEn
    ? pickText(en.streetAddress, branch.streetAddress)
    : pickText(branch.streetAddress, en.streetAddress);
  const aboutSummary = isEn
    ? pickText(en.aboutSummary, branch.aboutSummary)
    : pickText(branch.aboutSummary, en.aboutSummary);
  const aboutContent = isEn
    ? pickText(en.aboutContent, branch.aboutContent)
    : pickText(branch.aboutContent, en.aboutContent);

  const channels: ContactChannelItem[] = [];
  if (branch.phone?.trim()) {
    channels.push({
      id: 'preview-phone',
      type: 'phone',
      label: `Hotline ${name}`,
      target: branch.phone.trim(),
      formatted: branch.phone.trim(),
      sortOrder: 1,
      enabled: true,
    });
  }
  if (branch.zalo?.trim()) {
    const z = branch.zalo.trim();
    channels.push({
      id: 'preview-zalo',
      type: 'zalo',
      label: `Zalo ${name}`,
      target: z.startsWith('http') ? z : `https://zalo.me/${z.replace(/[^0-9]/g, '')}`,
      formatted: z,
      sortOrder: 2,
      enabled: true,
    });
  }
  if (branch.email?.trim()) {
    channels.push({
      id: 'preview-email',
      type: 'email',
      label: `Email ${name}`,
      target: branch.email.trim(),
      formatted: branch.email.trim(),
      sortOrder: 3,
      enabled: true,
    });
  }

  return {
    ...branch,
    name: name || (isEn ? 'Branch Name' : 'Tên chi nhánh'),
    provinceName,
    streetAddress: streetAddress || (isEn ? 'Branch street address...' : 'Địa chỉ chi nhánh...'),
    aboutSummary,
    aboutContent,
    hours: parseHoursTextMap(hoursText) || branch.hours,
    channels: channels.length > 0 ? channels : branch.channels || [],
  };
}

interface BranchAboutViewProps {
  branch: BranchItem;
  english: boolean;
  /** When true, renders inside Admin live preview without navigating away on back link */
  preview?: boolean;
}

/**
 * Single source-of-truth Branch About layout shared 100% identically between
 * the public /gioi-thieu/[slug] page and the Admin CRUD live preview.
 */
export function BranchAboutView({ branch, english, preview = false }: BranchAboutViewProps) {
  const ui = (vi: string, en: string) => (english ? en : vi);

  const phone = branch.channels?.find((c) => c.type === 'phone' && c.enabled !== false);
  const zalo = branch.channels?.find((c) => c.type === 'zalo' && c.enabled !== false);
  const email = branch.channels?.find((c) => c.type === 'email' && c.enabled !== false);
  const image = mediaSource(branch.imageUrl);
  const video = mediaSource(branch.videoUrl);
  const videoEmbed = video ? videoEmbedUrl(video) : undefined;
  const mapsUrl = branch.streetAddress
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(branch.streetAddress)}`
    : undefined;
  const hoursEntries = branch.hours ? Object.entries(branch.hours) : [];
  const mainAboutHref = english ? '/gioi-thieu?lang=en' : '/gioi-thieu';

  return (
    <div className="solar-branch-detail-content">
      {/* Breadcrumb & Back Link */}
      <nav
        className="solar-branch-breadcrumb"
        aria-label={ui('Điều hướng trang', 'Breadcrumb')}
      >
        {preview ? (
          <span className="solar-branch-back-link">
            <ArrowLeft size={15} aria-hidden="true" />
            <span>{ui('Quay lại Giới thiệu BM SOLAR', 'Back to About BM SOLAR')}</span>
          </span>
        ) : (
          <Link href={mainAboutHref} className="solar-branch-back-link">
            <ArrowLeft size={15} aria-hidden="true" />
            <span>{ui('Quay lại Giới thiệu BM SOLAR', 'Back to About BM SOLAR')}</span>
          </Link>
        )}
      </nav>

      {/* Branch Hero Info Card (uses <section>, NEVER <header>, to avoid .solar-site header > div collision) */}
      <section className="solar-branch-detail-header" aria-label={branch.name}>
        <div className="solar-branch-detail-info">
          <div className="solar-branch-about-badges">
            {branch.provinceName && (
              <span className="solar-branch-province-tag">
                <MapPin size={13} aria-hidden="true" />
                {branch.provinceName}
              </span>
            )}
            {branch.isHeadquarters && (
              <span className="solar-branch-hq-tag">
                <Star size={12} aria-hidden="true" />
                {ui('Trụ sở chính', 'Headquarters')}
              </span>
            )}
          </div>

          <h1 className="solar-branch-detail-title">{branch.name}</h1>

          {branch.streetAddress && (
            <p className="solar-branch-detail-address">
              <MapPin size={16} aria-hidden="true" className="shrink-0 text-[#ff6b19] mt-0.5" />
              <span>{branch.streetAddress}</span>
            </p>
          )}

          {branch.aboutSummary && (
            <p className="solar-branch-detail-summary">{branch.aboutSummary}</p>
          )}

          <div className="solar-branch-detail-pills">
            {phone && (
              <a
                href={preview ? '#preview' : channelUrl(phone)}
                onClick={preview ? (e) => e.preventDefault() : undefined}
                className="solar-branch-pill-cta"
              >
                <Phone size={14} aria-hidden="true" />
                <span>{phone.formatted || phone.target}</span>
              </a>
            )}
            {zalo && (
              <a
                href={preview ? '#preview' : channelUrl(zalo)}
                target={preview ? undefined : '_blank'}
                rel={preview ? undefined : 'noopener noreferrer'}
                onClick={preview ? (e) => e.preventDefault() : undefined}
                className="solar-branch-pill-outline"
              >
                <MessageCircle size={14} aria-hidden="true" />
                <span>Zalo</span>
              </a>
            )}
            {email && (
              <a
                href={preview ? '#preview' : channelUrl(email)}
                onClick={preview ? (e) => e.preventDefault() : undefined}
                className="solar-branch-pill-outline"
              >
                <Mail size={14} aria-hidden="true" />
                <span>{email.target}</span>
              </a>
            )}
            {mapsUrl && (
              <a
                href={preview ? '#preview' : mapsUrl}
                target={preview ? undefined : '_blank'}
                rel={preview ? undefined : 'noopener noreferrer'}
                onClick={preview ? (e) => e.preventDefault() : undefined}
                className="solar-branch-pill-outline"
              >
                <Navigation size={14} aria-hidden="true" />
                <span>{ui('Chỉ đường Google Maps', 'Google Maps Directions')}</span>
              </a>
            )}
          </div>

          {hoursEntries.length > 0 && (
            <div className="solar-branch-detail-hours">
              <Clock size={14} aria-hidden="true" className="shrink-0 text-[#0d4ea6] mt-0.5" />
              <div className="solar-branch-hours-list">
                {hoursEntries.map(([day, time]) => (
                  <span key={day}>
                    <strong>{day}:</strong> {time}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {(video || image) && (
          <div className="solar-branch-detail-media">
            {video ? (
              videoEmbed ? (
                <iframe
                  src={videoEmbed}
                  title={branch.name}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  loading="lazy"
                />
              ) : (
                <video
                  controls
                  playsInline
                  preload="metadata"
                  src={video}
                  poster={image}
                  aria-label={branch.name}
                />
              )
            ) : (
              image && <img src={image} alt={branch.name} width={720} height={440} />
            )}
          </div>
        )}
      </section>

      {/* Dedicated Branch About Article */}
      <article className="solar-about-word-single solar-branch-detail-article" aria-label={branch.name}>
        {branch.aboutContent?.trim() ? (
          <RichDocument value={branch.aboutContent} className="solar-word-fullwidth" />
        ) : (
          <div className="solar-word-fullwidth">
            <h2>{ui('Giới thiệu chi nhánh', 'About this branch')}</h2>
            <p>
              {ui(
                `${branch.name} tại ${branch.streetAddress} là đơn vị trực thuộc hệ thống BM SOLAR, cung cấp tư vấn giải pháp điện mặt trời, khảo sát thực địa, lắp đặt trọn gói và hỗ trợ bảo hành chính hãng cho khách hàng khu vực.`,
                `${branch.name} at ${branch.streetAddress} is an official BM SOLAR office providing rooftop solar consultation, site surveys, turnkey EPC installation, and direct manufacturer warranty support.`
              )}
            </p>
          </div>
        )}
      </article>
    </div>
  );
}
