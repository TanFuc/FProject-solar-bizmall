import { PricingPage, pricingMetadata } from '@/components/blocks/PricingPage';

const pageKey = 'gia-lap-tron-goi';
export const generateMetadata = () => pricingMetadata(pageKey);
export default function InstallationPricing() {
  return <PricingPage pageKey={pageKey} />;
}
