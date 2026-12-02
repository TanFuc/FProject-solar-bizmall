import { PricingPage, pricingMetadata } from '@/components/blocks/PricingPage';

const pageKey = 'gia-thiet-bi';
export const generateMetadata = () => pricingMetadata(pageKey);
export default function EquipmentPricing() {
  return <PricingPage pageKey={pageKey} productSearch />;
}
