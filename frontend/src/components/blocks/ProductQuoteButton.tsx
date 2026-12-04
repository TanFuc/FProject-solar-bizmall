'use client';

import React from 'react';
import { MessageSquareQuote } from 'lucide-react';
import { useBranch } from '@/lib/contacts/branchContext';

export function ProductQuoteButton({
  productName,
  label,
}: {
  productName: string;
  label: string;
}) {
  const { openConsultationModal } = useBranch();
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
