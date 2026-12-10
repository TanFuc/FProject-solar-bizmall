export type ContentLocale = "vi-VN" | "en-US";

export interface EnglishContent {
  benefitsText?: string;
  equipmentText?: string;
  processText?: string;
  title?: string;
  summary?: string;
  body?: string;
  subtitle?: string;
  capacity?: string;
  savings?: string;
  roi?: string;
  warranty?: string;
  origin?: string;
  revenue?: string;
  markets?: string;
  dailyYield?: string;
  lifespan?: string;
  legalNote?: string;
  certNote?: string;
  badgeLabel?: string;
  configDetails?: string;
}

// ==================== COMMON ====================
export interface ApiResponse<T> {
  data: T;
}

export interface PaginatedResponse<T, F = Record<string, unknown>> {
  data: T[];
  meta: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
  filters?: F;
}

export interface ApiError {
  error: {
    code: string;
    message: string;
    details?: Array<{ field?: string; issue: string }>;
    requestId: string;
  };
}

// ==================== SITE SHELL & CHANNELS ====================
export interface BrandConfig {
  name: string;
  logo: {
    url: string;
    alt: string;
  };
}

export interface ContactChannelItem {
  id: string;
  type: 'phone' | 'zalo' | 'email' | 'facebook' | 'youtube' | 'messenger' | 'hotline' | string;
  label: string;
  target: string;
  actionUrl?: string; // e.g. "tel:+84932456789" or "https://zalo.me/..."
  formatted?: string;
  sortOrder: number;
  enabled?: boolean;
  icon?: string;
  accentColor?: string;
  branchId?: string | null;
  metadata?: Record<string, unknown>;
}

export interface BranchEnglishContent {
  name?: string;
  provinceName?: string;
  streetAddress?: string;
  aboutSummary?: string;
  aboutContent?: string;
}

export interface BranchItem {
  id: string;
  code: string;
  slug: string;
  name: string;
  isHeadquarters?: boolean;
  provinceName?: string;
  streetAddress: string;
  phone?: string;
  email?: string;
  zalo?: string;
  hours?: Record<string, string>;
  hoursJson?: string;
  mapEmbedUrl?: string;
  imageUrl?: string;
  aboutSummary?: string;
  aboutContent?: string;
  englishJson?: string;
  english?: BranchEnglishContent | null;
  sortOrder?: number;
  videoUrl?: string;
  geoLat?: number;
  geoLng?: number;
  isActive: boolean;
  channels: ContactChannelItem[];
}

export interface NavigationItemTree {
  imageUrl?: string;
  priceText?: string;
  quoteVnd?: number;
  id: string;
  label: string;
  description?: string;
  targetKind: 'internalRoute' | 'externalUrl' | 'contactChannel' | 'leadForm';
  targetRef?: string;
  externalUrl?: string;
  visibility: 'all' | 'desktopOnly' | 'mobileOnly' | 'hidden';
  children?: NavigationItemTree[];
}

export interface MobileActionBarItem {
  key: string;
  label: string;
  icon: string;
  target: {
    kind: 'internalRoute' | 'contactChannel' | 'leadForm' | 'menu';
    routeKey?: string;
    channelType?: 'phone' | 'zalo';
  };
}

export interface ThemeTokens {
  primary: string; // "#0D4EA6"
  navy: string;    // "#0D2E63"
  accent: string;  // "#FF6B19"
  fonts: string;
  radius: string;
}

export interface SiteShellData {
  englishLabels?: Record<string, string>;
  brand: BrandConfig;
  utilityBar: {
    visible: boolean;
    showHotline: boolean;
    showEmail: boolean;
    announcement?: string;
    branches: BranchItem[];
  };
  navigation: NavigationItemTree[];
  footer: {
    groups?:Array<{title:string;links:Array<{label:string;url:string}>}>;
    socialLinks?:ContactChannelItem[];
    companyName?: string;
    taxCode?: string;
    address?: string;
    hotline?: string;
    email?: string;
    legalText?: string;
  };
  globalChannels: {
    channels: ContactChannelItem[];
  };
  socialDock?: ContactChannelItem[];
  mobileActions: MobileActionBarItem[];
  theme: ThemeTokens;
}

// ==================== SOLUTIONS ====================
export interface DetailedSolution {
  documentJson?: string;
  english?: EnglishContent | null;
  hasEnglish?: boolean;
  id?: string;
  slug: string;
  title: string;
  subtitle: string;
  audienceCode: 'household' | 'business' | 'industrial';
  capacityRange: string;
  heroImage: string;
  monthlySavings: string;
  roiYears: string;
  warrantyPeriod: string;
  overview: string;
  benefits: Array<{ title: string; desc: string }>;
  equipmentList: Array<{ name: string; brand: string; warranty: string }>;
  processSteps: Array<{ step: number; title: string; desc: string }>;
  recommendedProductSlugs?: string[];
  relatedProjectSlugs?: string[];
  status?: string;
  sortOrder?: number;
}

// ==================== CATALOG & PRODUCTS ====================
export interface ProductCategoryItem {
  english?: EnglishContent | null;
  id: string;
  slug: string;
  name: string;
  description?: string;
  sortOrder: number;
  status: string;
  imageUrl?: string;
}

export interface BrandItem {
  english?: EnglishContent | null;
  id: string;
  slug: string;
  name: string;
  description?: string;
}

export interface AudienceItem {
  id: string;
  code: 'household' | 'business' | 'industrial';
  label: string;
  description?: string;
  enabled: boolean;
  capacityRange?: string;
  imageUrl?: string;
}

export interface ProductCard {
  mediaIds?: string[];
  specificationJson?: string;
  tabsJson?: string;
  description?: string;
  english?: EnglishContent | null;
  hasEnglish?: boolean;
  coverMediaId?: string | null;
  brandName?: string;
  brandIds?: string[];
  brands?: Array<{ id: string; slug: string; name: string }>;
  productBrands?: Array<{ productId?: string; brandId: string; sortOrder?: number; brand?: { id: string; slug: string; name: string } }>;
  id: string;
  sku: string;
  slug: string;
  name: string;
  summary: string;
  status: string;
  coverMediaUrl?: string;
  capacityW?: number;
  warrantyYears?: number;
  tier?: string;
  priceEstimate?: string;
  priceMin?: number | null;
  priceMax?: number | null;
  originalPrice?: number | null;
  salePrice?: number | null;
  discountPercent?: number;
  consultUrl?: string | null;
  category?: {
    id?: string;
    name: string;
    slug: string;
  };
  brand?: {
    id: string;
    name: string;
    slug: string;
  };
}

export interface ProductDetail extends ProductCard {
  documentJson?: string;
  description: string;
  specsParsed?: Record<string, string>;
  media: Array<{
    id: string;
    mediaUrl: string;
    altText?: string;
    sortOrder: number;
  }>;
  audiences: Array<{
    code: string;
    label: string;
  }>;
}

// ==================== PROJECTS ====================
export interface ProjectItem {
  bodyJson?: string;
  externalUrl?: string | null;
  english?: EnglishContent | null;
  hasEnglish?: boolean;
  coverMediaId?: string | null;
  id: string;
  slug: string;
  title: string;
  summary: string;
  coverMediaUrl?: string;
  status?: string;
  completedAt?: string;
  capacityKwp?: number;
  projectType?: {
    id?: string;
    name: string;
    slug: string;
  };
  province?: {
    id?: string;
    name: string;
    code: string;
  };
}

// ==================== EDITORIAL ====================
export interface ArticleItem {
  english?: EnglishContent | null;
  hasEnglish?: boolean;
  coverMediaId?: string | null;
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  coverMediaUrl?: string;
  status?: string;
  publishedAt?: string;
  bodyJson?: string;
  category?: string;
  readTimeMinutes?: number;
}

// ==================== LEADS ====================
export interface CreateLeadPayload {
  name: string;
  phone: string;
  email?: string;
  branchId?: string;
  audienceId?: string;
  productId?: string;
  projectId?: string;
  message: string;
  sourcePage: string;
  privacyConsent: boolean;
  privacyPolicyVersion: string;
  honeypot?: string;
}

// ==================== CMS PAGE & BLOCKS ====================
export type CMSBlockType =
  | 'heroCarousel'
  | 'categoryShowcase'
  | 'audienceShowcase'
  | 'featureHighlights'
  | 'featuredProducts'
  | 'projectShowcase'
  | 'projectGallery'
  | 'productGrid'
  | 'articleFeed'
  | 'solutionGrid'
  | 'socialGrid'
  | 'richText'
  | 'ctaBanner'
  | 'newsSection'
  | 'leadForm'
  | 'faq'
  | 'cta';

export interface CMSBlock<T = Record<string, unknown>> {
  id: string;
  type: CMSBlockType;
  version: number;
  enabled: boolean;
  sortOrder: number;
  visibility: 'all' | 'desktopOnly' | 'mobileOnly';
  data: T;
}

export interface CMSPageData {
  locale: "vi-VN" | "en-US";
  id: string;
  slug: string;
  title: string;
  publishedAt: string;
  revision: number;
  seo: {
    metaTitle?: string;
    metaDescription?: string;
    canonicalUrl?: string;
    ogImageUrl?: string;
    keywords?: string[];
  };
  blocks: CMSBlock[];
}

// ==================== SEO & TAXONOMY ====================
export type SeoResourceType = 'product' | 'post' | 'page' | 'project' | 'solution';

export interface SeoSuggestInput {
  resourceType: SeoResourceType;
  resourceId: string;
  locale: 'vi-VN';
}

export interface SeoSuggestion {
  primaryKeyword: string;
  secondaryKeywords: string[];
  tagSuggestions: string[];
  socialHashtags: string[];
  slugSuggestion: string;
  metaTitleSuggestion?: string;
  metaDescriptionSuggestion?: string;
  warnings?: string[];
}

export interface SeoMetadataUpdate {
  socialHashtags?: string[];
  keywords?: string[];
  primaryKeyword?: string;
  metaTitle?: string;
  metaDescription?: string;
  canonicalPath?: string;
  robots?: string;
}


