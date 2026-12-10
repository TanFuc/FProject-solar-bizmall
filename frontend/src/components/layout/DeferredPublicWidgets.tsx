'use client';

import dynamic from 'next/dynamic';

const SolarAssistantWidget = dynamic(
  () => import('./SolarAssistantWidget').then((m) => m.SolarAssistantWidget),
  { ssr: false }
);

const ConsultationModal = dynamic(
  () => import('./ConsultationModal').then((m) => m.ConsultationModal),
  { ssr: false }
);

/**
 * Non-critical floating public widgets deferred out of the initial SSR + critical hydration path.
 */
export function DeferredPublicWidgets() {
  return (
    <>
      <SolarAssistantWidget />
      <ConsultationModal />
    </>
  );
}
