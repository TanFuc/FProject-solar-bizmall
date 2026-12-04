'use client';
import {channelUrl} from '@/lib/contacts/channelUrl';

import { useEffect, useState, type ReactNode } from 'react';
import { useBranch } from '@/lib/contacts/branchContext';
import { useTranslation } from '@/lib/i18n';
import { LanguageSwitcher } from '@/components/ui/LanguageSwitcher';
import { Phone, Mail, MapPin, ChevronDown, Sun } from 'lucide-react';

const TICKER_MESSAGES_VI = [
  'BM SOLAR · Tổng thầu EPC Điện Mặt Trời Chuẩn Tier-1 · Bảo hành hiệu suất 25–30 năm',
  'Khảo sát 3D & Dự toán hoàn vốn ROI miễn phí toàn quốc · Thiết bị chính hãng đủ CO/CQ',
  'Đồng hành Nghị định 58/2025 · Giải pháp Hòa lưới, Hybrid & BESS cho gia đình & nhà xưởng',
];

const TICKER_MESSAGES_EN = [
  'BM SOLAR · Certified Tier-1 Solar EPC Contractor · 25–30 Year Linear Performance Warranty',
  'Free 3D Roof Survey & ROI Forecast Nationwide · 100% Genuine CO/CQ Equipment',
  'On-Grid, Hybrid & Industrial BESS Energy Storage Solutions Across Vietnam',
];

export function TopBar({ children }: { children?: ReactNode }) {
  const { branches, activeBranch, setActiveBranchSlug, activeHotline } = useBranch();
  const { isEnglish } = useTranslation();
  const [tickerIndex, setTickerIndex] = useState(0);
  const messages = isEnglish ? TICKER_MESSAGES_EN : TICKER_MESSAGES_VI;

  useEffect(() => {
    const timer = window.setInterval(() => {
      setTickerIndex((prev) => (prev + 1) % messages.length);
    }, 4800);
    return () => window.clearInterval(timer);
  }, [messages.length]);

  const branchLabel = isEnglish ? 'BM SOLAR branches' : 'Hệ thống BM SOLAR';
  const email =
    (activeBranch?.channels || []).find((channel) => channel.type === 'email') ||
    (activeBranch?.email
      ? {
          id: `email_${activeBranch.id}`,
          type: 'email',
          label: 'Email',
          target: activeBranch.email,
          formatted: activeBranch.email,
          sortOrder: 1,
        }
      : null);

  return (
    <aside
      aria-label={isEnglish ? 'Branches and contact' : 'Chi nhánh và liên hệ'}
      className="solar-utility-bar"
    >
      <div className="solar-utility-inner">
        <div className="solar-utility-branches">
          <span className="solar-utility-network">{branchLabel}</span>
          {!!branches.length && (
            <div className="solar-utility-branch-picker">
              <MapPin size={14} className="solar-utility-branch-pin" aria-hidden="true" />
              <select
                className="solar-utility-branch-select"
                aria-label={branchLabel}
                value={activeBranch?.slug ?? branches[0]?.slug ?? ''}
                onChange={event => setActiveBranchSlug(event.currentTarget.value)}
              >
                {branches.map(branch => (
                  <option key={branch.id} value={branch.slug}>
                    {branch.provinceName || branch.name}
                  </option>
                ))}
              </select>
              <ChevronDown size={14} className="solar-utility-branch-caret" aria-hidden="true" />
            </div>
          )}
        </div>

        {children ? (
          children
        ) : (
          <div className="solar-utility-ticker" aria-live="polite">
            <span className="solar-utility-ticker-dot" aria-hidden="true">
              <Sun size={12} />
            </span>
            <span key={tickerIndex} className="solar-utility-ticker-text">
              {messages[tickerIndex]}
            </span>
          </div>
        )}

        <div className="solar-utility-contacts">
          {activeHotline && (
            <a
              href={channelUrl(activeHotline)}
              aria-label={activeHotline.formatted || activeHotline.target}
            >
              <Phone size={15} aria-hidden="true" />
              <span>{activeHotline.formatted || activeHotline.target}</span>
            </a>
          )}

          {email && <a
            href={channelUrl(email)}
            aria-label={email.target}
          >
            <Mail size={15} aria-hidden="true" />
            <span>{email.target}</span>
          </a>}

          <LanguageSwitcher variant="topbar" className="solar-utility-language" />
        </div>
      </div>
    </aside>
  );
}
