'use client';

import { useState } from 'react';
import { ArrowUpRight, Clock, Mail, MapPin, MessageCircle, Phone, Star } from 'lucide-react';
import type { BranchItem, ContactChannelItem } from '@/types/bmsolar-api';

interface Props {
  title: string;
  branches: BranchItem[];
  english: boolean;
}

function channelHref(channel: ContactChannelItem): string {
  if (channel.actionUrl) return channel.actionUrl;
  if (channel.type === 'phone') return `tel:${channel.target.replace(/[^+\d]/g, '')}`;
  if (channel.type === 'email') return `mailto:${channel.target}`;
  return channel.target;
}

function resolveBranchChannels(branch: BranchItem): ContactChannelItem[] {
  if (branch.channels && branch.channels.length > 0) {
    return branch.channels.filter((c) => ['phone', 'email', 'zalo'].includes(c.type));
  }
  const list: ContactChannelItem[] = [];
  if (branch.phone) {
    list.push({
      id: `p_${branch.id}`,
      type: 'phone',
      label: 'Hotline',
      target: branch.phone,
      formatted: branch.phone,
      sortOrder: 1,
      enabled: true,
    });
  }
  if (branch.email) {
    list.push({
      id: `e_${branch.id}`,
      type: 'email',
      label: 'Email',
      target: branch.email,
      formatted: branch.email,
      sortOrder: 2,
      enabled: true,
    });
  }
  return list;
}

export function ContactBranchPanel({ title, branches, english }: Props) {
  const defaultBranch = branches.find((b) => b.isHeadquarters) ?? branches[0];
  const [selectedId, setSelectedId] = useState<string>(defaultBranch?.id ?? '');

  const active = branches.find((b) => b.id === selectedId) ?? branches[0];
  if (!active) return null;
  const channels = resolveBranchChannels(active);
  const mapEmbed =
    active.mapEmbedUrl ||
    `https://maps.google.com/maps?q=${encodeURIComponent(active.streetAddress)}&output=embed`;
  const mapDirections = active.mapEmbedUrl
    ? active.mapEmbedUrl.replace('&output=embed', '')
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(active.streetAddress)}`;
  const hoursEntries = active.hours ? Object.entries(active.hours) : [];

  return (
    <div id="chi-nhanh" className="solar-branch-panel">
      <div className="solar-branch-panel-head">
        <h2>{title}</h2>
        <span className="solar-branch-count">
          {branches.length} {english ? 'offices' : 'chi nhánh'}
        </span>
      </div>

      {/* Compact Branch Selector Tabs */}
      <div className="solar-branch-tabs" role="tablist" aria-label={title}>
        {branches.map((branch) => {
          const isSelected = branch.id === active.id;
          return (
            <button
              key={branch.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setSelectedId(branch.id)}
              className={`solar-branch-tab${isSelected ? ' is-active' : ''}`}
            >
              {branch.isHeadquarters && <Star size={12} aria-hidden="true" />}
              <span>{branch.name}</span>
            </button>
          );
        })}
      </div>

      {/* Active Branch Detail Card */}
      <article className="solar-branch-detail" role="tabpanel">
        <div className="solar-branch-detail-top">
          <div className="solar-branch-detail-title">
            <span className="solar-branch-pin" aria-hidden="true">
              <MapPin size={17} />
            </span>
            <div>
              <div className="solar-branch-name-row">
                <h3>{active.name}</h3>
                {active.isHeadquarters && (
                  <span className="solar-branch-hq-badge">
                    {english ? 'Head office' : 'Trụ sở chính'}
                  </span>
                )}
              </div>
              {active.provinceName && (
                <span className="solar-branch-province">{active.provinceName}</span>
              )}
            </div>
          </div>

          <a
            className="solar-branch-directions"
            href={mapDirections}
            target="_blank"
            rel="noopener noreferrer"
          >
            <span>{english ? 'Directions' : 'Chỉ đường'}</span>
            <ArrowUpRight size={14} aria-hidden="true" />
          </a>
        </div>

        <p className="solar-branch-address">{active.streetAddress}</p>

        {channels.length > 0 && (
          <div className="solar-branch-channels">
            {channels.map((channel) => {
              const isExternal = channel.type === 'zalo';
              const isPhone = channel.type === 'phone';
              return (
                <a
                  key={channel.id}
                  href={channelHref(channel)}
                  target={isExternal ? '_blank' : undefined}
                  rel={isExternal ? 'noopener noreferrer' : undefined}
                  className={`solar-branch-channel-pill${isPhone ? ' is-primary' : ''}`}
                >
                  {isPhone ? (
                    <Phone size={13} aria-hidden="true" />
                  ) : channel.type === 'zalo' ? (
                    <MessageCircle size={13} aria-hidden="true" />
                  ) : (
                    <Mail size={13} aria-hidden="true" />
                  )}
                  <span>{channel.formatted || channel.target}</span>
                </a>
              );
            })}
          </div>
        )}

        {hoursEntries.length > 0 && (
          <div className="solar-branch-hours">
            <Clock size={13} aria-hidden="true" />
            <div>
              {hoursEntries.map(([day, hours]) => (
                <span key={day}>
                  <strong>{day}:</strong> {hours}
                </span>
              ))}
            </div>
          </div>
        )}
      </article>

      {/* Live Map for the Selected Branch */}
      <iframe
        key={active.id}
        className="solar-branch-map"
        title={active.name}
        loading="lazy"
        referrerPolicy="no-referrer"
        src={mapEmbed}
      />
    </div>
  );
}
