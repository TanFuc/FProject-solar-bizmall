'use client';

import React from 'react';
import { ExternalLink, MessageSquareQuote } from 'lucide-react';
import { useBranch } from '@/lib/contacts/branchContext';
import { safeExternalConsultUrl } from '@/lib/utils/product-pricing';

export function ProductQuoteButton({
  productName,
  label,
  consultUrl,
}: {
  productName: string;
  label: string;
  consultUrl?: string | null;
}) {
  const { openConsultationModal } = useBranch();
  const externalHref = safeExternalConsultUrl(consultUrl);

  if (externalHref) {
    return (
      <a
        href={externalHref}
        target="_blank"
        rel="noopener noreferrer"
        className="solar-orange-button no-underline"
      >
        <MessageSquareQuote size={18} aria-hidden="true" />
        <span>{label}</span>
        <ExternalLink size={15} aria-hidden="true" />
      </a>
    );
  }

  return (
    <button
      type="button"
      onClick={() => openConsultationModal(`Yêu cầu báo giá thiết bị: ${productName}`)}
      className="solar-orange-button"
    >
      <MessageSquareQuote size={18} aria-hidden="true" />
      <span>{label}</span>
    </button>
  );
}
