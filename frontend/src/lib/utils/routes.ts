/**
 * Route resolution utility for BM SOLAR web platform.
 * Normalizes internal route keys (e.g. 'about', 'solutions', 'san-pham') into canonical Next.js application routes.
 */

export function isExternalHref(ref?: string | null): boolean {
  if (!ref) return false;
  return /^https?:\/\//i.test(ref.trim());
}

/**
 * Normalizes legacy `/giai-phap` public links (including CMS/DB footer links and hero CTAs)
 * into canonical `/gia-lap-tron-goi` turnkey pricing routes.
 */
export function normalizePublicHref(ref?: string | null): string {
  if (!ref) return '';
  const clean = ref.trim();
  if (!clean) return '';
  if (
    clean.startsWith('http://') ||
    clean.startsWith('https://') ||
    clean.startsWith('tel:') ||
    clean.startsWith('mailto:') ||
    clean.startsWith('#')
  ) {
    return clean;
  }

  const [rawPath = '', hash = ''] = clean.split('#');
  const path = rawPath.replace(/\/+$/, '') || '/';
  const lowerHash = hash.toLowerCase();

  if (path === '/giai-phap' || path === '/solutions') {
    if (lowerHash === 'household' || lowerHash === 'ho-gia-dinh') return '/gia-lap-tron-goi/ho-gia-dinh';
    if (lowerHash === 'business' || lowerHash === 'doanh-nghiep') return '/gia-lap-tron-goi/doanh-nghiep';
    if (lowerHash === 'industrial' || lowerHash === 'nha-xuong' || lowerHash === 'nha-xuong-cong-nghiep') {
      return '/gia-lap-tron-goi/nha-xuong';
    }
    return '/gia-lap-tron-goi';
  }

  if (path === '/giai-phap/ho-gia-dinh' || path === '/solutions/ho-gia-dinh') {
    return hash ? `/gia-lap-tron-goi/ho-gia-dinh#${hash}` : '/gia-lap-tron-goi/ho-gia-dinh';
  }
  if (path === '/giai-phap/doanh-nghiep' || path === '/solutions/doanh-nghiep') {
    return hash ? `/gia-lap-tron-goi/doanh-nghiep#${hash}` : '/gia-lap-tron-goi/doanh-nghiep';
  }
  if (
    path === '/giai-phap/nha-xuong' ||
    path === '/giai-phap/nha-xuong-cong-nghiep' ||
    path === '/solutions/nha-xuong' ||
    path === '/solutions/nha-xuong-cong-nghiep'
  ) {
    return hash ? `/gia-lap-tron-goi/nha-xuong#${hash}` : '/gia-lap-tron-goi/nha-xuong';
  }

  return clean;
}

export function resolveInternalRoute(ref?: string | null): string {
  if (!ref) return '/';
  const clean = ref.trim();

  // External URLs or protocol schemes
  if (
    clean.startsWith('http://') ||
    clean.startsWith('https://') ||
    clean.startsWith('tel:') ||
    clean.startsWith('mailto:') ||
    clean.startsWith('#')
  ) {
    return clean;
  }

  // Strip leading and trailing slashes for clean matching
  const normalized = clean.replace(/^\/+/, '').replace(/\/+$/, '');

  switch (normalized) {
    case '':
    case 'home':
    case 'trang-chu':
      return '/';

    case 'about':
    case 'gioi-thieu':
      return '/gioi-thieu';

    case 'solutions':
    case 'giai-phap':
      return '/giai-phap';

    case 'products':
    case 'san-pham':
      return '/san-pham';

    case 'projects':
    case 'du-an':
      return '/du-an';

    case 'news':
    case 'tin-tuc':
      return '/tin-tuc';

    case 'contact':
    case 'lien-he':
      return '/lien-he';

    case 'admin':
      return '/admin';

    default:
      if (normalized.startsWith('solutions/')) return `/giai-phap/${normalized.slice(10)}`;
      if (normalized.startsWith('products/')) return `/san-pham/${normalized.slice(9)}`;
      if (normalized.startsWith('projects/')) return `/du-an/${normalized.slice(9)}`;
      if (normalized.startsWith('news/')) return `/tin-tuc/${normalized.slice(5)}`;
      return `/${normalized}`;
  }
}

