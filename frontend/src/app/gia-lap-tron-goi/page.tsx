import { PricingPage, pricingMetadata } from '@/components/blocks/PricingPage';

const pageKey = 'gia-lap-tron-goi';
export const generateMetadata = () => pricingMetadata(pageKey);
export default async function InstallationPricing({
  searchParams,
}: {
  searchParams: Promise<{ phuongAn?: string | string[]; combo?: string | string[] }>;
}) {
  const { phuongAn, combo } = await searchParams;
  return (
    <PricingPage
      pageKey={pageKey}
      optionId={typeof phuongAn === 'string' ? phuongAn : undefined}
      comboId={typeof combo === 'string' ? combo : undefined}
    />
  );
}
