import { pageHasPublishedEnglish } from './localized-page';
import { getPageVisuals } from './visuals';
import { getSiteShell } from './client';
import { constructMetadata } from '@/lib/seo/metadata';

interface PageSeoPreset {
  vi: { title: string; description: string; keywords: string[] };
  en: { title: string; description: string; keywords: string[] };
}

const CORE_PAGE_SEO_PRESETS: Record<string, PageSeoPreset> = {
  home: {
    vi: {
      title: 'BM SOLAR — Tổng Thầu EPC Điện Mặt Trời & Pin Lưu Trữ BESS Tier-1',
      description:
        'BM SOLAR cung cấp giải pháp lắp đặt điện mặt trời mái nhà hòa lưới & lưu trữ pin BESS trọn gói cho hộ gia đình, doanh nghiệp và nhà xưởng toàn quốc.',
      keywords: ['BM SOLAR', 'điện mặt trời mái nhà', 'tổng thầu EPC điện mặt trời', 'pin lưu trữ BESS'],
    },
    en: {
      title: 'BM SOLAR — Tier-1 Solar EPC & BESS Energy Storage Contractor',
      description:
        'Turnkey rooftop solar and BESS energy storage EPC solutions for homes, commercial buildings, and industrial factories across Vietnam.',
      keywords: ['BM SOLAR', 'Solar EPC Vietnam', 'BESS energy storage', 'rooftop solar'],
    },
  },
  about: {
    vi: {
      title: 'Giới Thiệu BM SOLAR — Tổng Thầu EPC Điện Mặt Trời Chính Hãng',
      description:
        'Tìm hiểu năng lực tổng thầu EPC điện mặt trời BM SOLAR: 100% thiết bị Tier-1 CO/CQ, bảo hành 25–30 năm, 4 chi nhánh TP.HCM, Gia Lai, Đà Nẵng, Hà Nội.',
      keywords: ['giới thiệu BM SOLAR', 'tổng thầu EPC điện mặt trời', 'năng lực thi công điện mặt trời'],
    },
    en: {
      title: 'About BM SOLAR — Certified Tier-1 Solar EPC Contractor',
      description:
        'Discover BM SOLAR EPC capabilities: genuine Tier-1 equipment with CO/CQ, 25–30 year linear warranty, and 4 nationwide engineering branches.',
      keywords: ['About BM SOLAR', 'Solar EPC contractor Vietnam', 'Tier-1 solar partner'],
    },
  },
  products: {
    vi: {
      title: 'Thiết Bị Điện Mặt Trời Chính Hãng — Tấm Pin, Inverter & Pin BESS | BM SOLAR',
      description:
        'Danh mục thiết bị điện mặt trời nhập khẩu chính ngạch CO/CQ: tấm pin AIKO, Panasonic, Trina, JA Solar; biến tần Huawei, Deye, Solis, Sigenergy; pin lưu trữ BYD, Dyness.',
      keywords: ['thiết bị điện mặt trời', 'tấm pin mặt trời', 'biến tần hybrid', 'pin lưu trữ lithium'],
    },
    en: {
      title: 'Certified Solar Equipment — Panels, Hybrid Inverters & BESS | BM SOLAR',
      description:
        'Genuine Tier-1 solar panels, hybrid inverters, and lithium BESS storage from Huawei, AIKO, BYD, Deye, Panasonic, Sigenergy, Solis, and Victron Energy.',
      keywords: ['solar equipment Vietnam', 'solar panels', 'hybrid inverter', 'lithium battery BESS'],
    },
  },
  solutions: {
    vi: {
      title: 'Giải Pháp Điện Mặt Trời Gia Đình, Doanh Nghiệp & Nhà Xưởng — BM SOLAR',
      description:
        'Giải pháp điện mặt trời hòa lưới bám tải, Hybrid lưu trữ 24/7 và ESCO thuê mái tiết kiệm 15–80% hóa đơn điện hàng tháng cho mọi quy mô công trình.',
      keywords: ['giải pháp điện mặt trời', 'điện mặt trời hộ gia đình', 'điện mặt trời nhà xưởng', 'ESCO thuê mái'],
    },
    en: {
      title: 'Rooftop Solar Solutions for Homes, Businesses & Factories — BM SOLAR',
      description:
        'Tailored on-grid, hybrid 24/7 backup, and zero-CAPEX ESCO solar solutions engineered to cut electricity bills across residential and industrial sites.',
      keywords: ['solar solutions Vietnam', 'residential solar', 'commercial C&I solar', 'industrial rooftop solar'],
    },
  },
  projects: {
    vi: {
      title: 'Dự Án Điện Mặt Trời Tiêu Biểu Đã Thi Công — BM SOLAR',
      description:
        'Khám phá các công trình điện mặt trời hộ gia đình, biệt thự, văn phòng và nhà xưởng công suất lớn do đội ngũ kỹ sư BM SOLAR thiết kế và thi công.',
      keywords: ['dự án điện mặt trời', 'công trình điện mặt trời BM SOLAR', 'thi công điện mặt trời áp mái'],
    },
    en: {
      title: 'Featured Solar EPC Installations & Case Studies — BM SOLAR',
      description:
        'Browse completed residential, commercial, and MWp-scale industrial solar installations engineered and commissioned by BM SOLAR.',
      keywords: ['solar projects Vietnam', 'EPC solar installations', 'rooftop solar case studies'],
    },
  },
  news: {
    vi: {
      title: 'Tin Tức Sự Kiện & Kiến Thức Điện Mặt Trời — BM SOLAR',
      description:
        'Cập nhật tin tức ngành năng lượng tái tạo, chính sách điện mặt trời mái nhà, kinh nghiệm chọn tấm pin – biến tần và tối ưu hiệu suất hoàn vốn.',
      keywords: ['tin tức sự kiện điện mặt trời', 'kiến thức điện mặt trời', 'chính sách điện mặt trời mái nhà'],
    },
    en: {
      title: 'Solar News, Events & Engineering Insights — BM SOLAR',
      description:
        'Stay informed on Vietnam solar policy, BESS storage technology, Tier-1 equipment reviews, and solar ROI optimization guides.',
      keywords: ['solar news Vietnam', 'renewable energy insights', 'BESS guides'],
    },
  },
  contact: {
    vi: {
      title: 'Liên Hệ Khảo Sát 3D & Báo Giá Điện Mặt Trời Miễn Phí — BM SOLAR',
      description:
        'Liên hệ ngay đội ngũ kỹ sư BM SOLAR tại TP.HCM, Gia Lai, Đà Nẵng, Hà Nội để nhận khảo sát mái 3D, mô phỏng sản lượng PVsyst và báo giá trọn gói miễn phí.',
      keywords: ['liên hệ BM SOLAR', 'báo giá điện mặt trời', 'khảo sát điện mặt trời miễn phí'],
    },
    en: {
      title: 'Contact BM SOLAR — Free 3D Roof Survey & Turnkey Solar Quote',
      description:
        'Reach BM SOLAR engineering offices in HCMC, Gia Lai, Da Nang, and Hanoi for a complimentary 3D roof survey, PVsyst simulation, and turnkey quotation.',
      keywords: ['contact BM SOLAR', 'solar quote Vietnam', 'free roof solar survey'],
    },
  },
};

export async function visualMetadata(
  key: string,
  path: string,
  options?: { noIndex?: boolean }
) {
  const visual = await getPageVisuals(key);
  const locale = visual.page.locale;
  const preset = CORE_PAGE_SEO_PRESETS[key]?.[locale === 'en-US' ? 'en' : 'vi'];

  const rawTitle = (visual.page.seo?.metaTitle || '').trim();
  const pageTitle = (visual.page.title || '').trim();
  // Use custom admin SEO title if substantial; otherwise upgrade short generic page titles to rich SEO tab titles
  const resolvedTitle =
    rawTitle.length >= 20
      ? rawTitle
      : preset?.title || (pageTitle.length >= 20 ? pageTitle : `${pageTitle} — BM SOLAR`);

  const resolvedDescription =
    visual.page.seo?.metaDescription?.trim() ||
    visual.hero?.subtitle?.trim() ||
    preset?.description ||
    '';

  const resolvedKeywords = [
    ...(visual.page.seo?.keywords ?? []),
    ...(preset?.keywords ?? []),
  ];

  let brandLogoUrl: string | undefined;
  try {
    brandLogoUrl = (await getSiteShell(locale))?.brand?.logo?.url || undefined;
  } catch {}

  return constructMetadata({
    title: resolvedTitle,
    description: resolvedDescription,
    canonicalPath: path,
    contentLocale: locale,
    englishAvailable: visual.page.hasEnglish ?? await pageHasPublishedEnglish(key),
    ogImage: visual.page.seo?.ogImageUrl || visual.hero?.desktopMediaUrl,
    brandLogoUrl,
    keywords: resolvedKeywords,
    noIndex: options?.noIndex,
  });
}
