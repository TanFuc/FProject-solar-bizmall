'use client';
import {channelUrl} from '@/lib/contacts/channelUrl';

import type { ReactNode } from 'react';
import { useBranch } from '@/lib/contacts/branchContext';
import { useTranslation } from '@/lib/i18n';
import { LanguageSwitcher } from '@/components/ui/LanguageSwitcher';
import { Phone, Mail, Star } from 'lucide-react';

export function TopBar({ children }: { children: ReactNode }) {
  const { branches, activeBranch, setActiveBranchSlug, activeHotline } = useBranch();
  const { isEnglish } = useTranslation();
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
      aria-label={isEnglish ? 'Branches, search and contact' : 'Chi nhánh, tìm kiếm và liên hệ'}
      className="solar-utility-bar"
    >
      <div className="solar-utility-inner">
        <div className="solar-utility-branches">
          <span className="solar-utility-network">{branchLabel}</span>
          <div className="solar-utility-branch-buttons" role="group" aria-label={branchLabel}>
            {branches.map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => setActiveBranchSlug(b.slug)}
                title={b.name}
                aria-pressed={activeBranch?.slug === b.slug}
              >
                {b.isHeadquarters && <Star size={12} aria-hidden="true" />}
                {b.provinceName || b.name}
              </button>
            ))}
          </div>
          {!!branches.length && <select className="solar-utility-branch-select" aria-label={branchLabel}
            value={activeBranch?.slug ?? branches[0]?.slug ?? ''} onChange={event => setActiveBranchSlug(event.currentTarget.value)}>
            {branches.map(branch => <option key={branch.id} value={branch.slug}>{branch.provinceName || branch.name}</option>)}
          </select>}
        </div>

        {children}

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
