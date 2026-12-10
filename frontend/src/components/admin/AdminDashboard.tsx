'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { AdminLoadingScreen, AdminPanelSkeleton } from '@/components/admin/AdminLoadingScreen';
import { ProductSpecifications } from './ProductSpecifications';
import { ProductPriceDisplay } from '@/components/ui/ProductPriceDisplay';
import { BrandLogoBadge } from '@/components/ui/BrandLogoBadge';
import {
  computeDiscountPercent,
  formatVnd,
  parsePriceInput,
  safeExternalConsultUrl,
  validateConsultUrl,
  validateProductPricing,
} from '@/lib/utils/product-pricing';
import { productMediaSource } from '@/lib/api/public-adapters';
import {
  SOLUTION_PRICE_TIERS,
  matchSolutionPriceTiers,
  productMatchesPriceTier,
} from '@/lib/utils/solution-price-tiers';
import { AdminContentNavigation } from '@/components/admin/AdminContentNavigation';
import { AdminDataToolbar } from '@/components/admin/AdminDataToolbar';
import { AdminPaginationBar, useAdminPagination } from '@/components/admin/AdminPaginationBar';
import { AdminStatusVaultTabs, type AdminPublishVaultMode } from '@/components/admin/AdminStatusVaultTabs';
import { ProjectsModeSettingsBar } from '@/components/admin/ProjectsModeSettingsBar';
import { generateVietnameseSlug } from '@/lib/admin/data-io';
import Image from 'next/image';
import { hasDocumentContent, replaceDocument } from '@/lib/api/content-body';

const MediaManager = dynamic(() => import('@/components/admin/MediaManager'), {
  ssr: false,
  loading: () => <AdminPanelSkeleton label="Đang tải trình quản lý Ảnh & Nội dung…" />,
});
const HomeBannerEditor = dynamic(
  () => import('@/components/admin/HomeBannerEditor').then((m) => m.HomeBannerEditor),
  {
    ssr: false,
    loading: () => <AdminPanelSkeleton label="Đang tải trình cấu hình Banner trang chủ…" />,
  }
);
const AccountEditor = dynamic(
  () => import('@/components/admin/AccountEditor').then((m) => m.AccountEditor),
  {
    ssr: false,
    loading: () => <AdminPanelSkeleton label="Đang tải thông tin tài khoản quản trị…" />,
  }
);
const NavigationEditor = dynamic(
  () => import('@/components/admin/NavigationEditor').then((m) => m.NavigationEditor),
  {
    ssr: false,
    loading: () => <AdminPanelSkeleton label="Đang tải trình chỉnh sửa Menu đầu trang…" />,
  }
);
const KeywordResearch = dynamic(
  () => import('@/components/admin/KeywordResearch').then((m) => m.KeywordResearch),
  {
    ssr: false,
    loading: () => <AdminPanelSkeleton label="Đang tải hệ thống SEO & Index toàn trang…" />,
  }
);
const AssistantConfigManager = dynamic(
  () => import('@/components/admin/AssistantConfigManager').then((m) => m.AssistantConfigManager),
  {
    ssr: false,
    loading: () => <AdminPanelSkeleton label="Đang tải cấu hình Trợ lý AI BM SOLAR…" />,
  }
);
const BrandAndPackageManager = dynamic(
  () => import('@/components/admin/BrandAndPackageManager').then((m) => m.BrandAndPackageManager),
  {
    ssr: false,
    loading: () => <AdminPanelSkeleton label="Đang tải phân hệ Danh mục, Thương hiệu & Gói trọn gói…" />,
  }
);
const AdminMediaVault = dynamic(
  () => import('@/components/admin/AdminMediaVault').then((m) => m.AdminMediaVault),
  {
    ssr: false,
    loading: () => <AdminPanelSkeleton label="Đang tải Kho Ảnh & Lấy Link…" />,
  }
);
const RichContentEditor = dynamic(
  () => import('@/components/admin/RichContentEditor').then((m) => m.RichContentEditor),
  {
    ssr: false,
    loading: () => <AdminPanelSkeleton label="Đang tải trình soạn thảo nội dung…" />,
  }
);

function shouldIgnoreRowClick(e: React.MouseEvent): boolean {
  const target = e.target;
  if (
    target instanceof HTMLElement &&
    target.closest('button, a, input, select, textarea, label, [role="button"]')
  ) {
    return true;
  }
  const selectedText = typeof window !== 'undefined' ? window.getSelection()?.toString() : '';
  return Boolean(selectedText && selectedText.trim().length > 0);
}
import { AdminContentLanguages, AdminLocaleTabs, type AdminEditLocale } from '@/components/admin/AdminContentLanguages';
import { BranchAboutView, buildBranchPreview } from '@/components/blocks/BranchAboutView';
import { ImageUploadField } from '@/components/admin/ImageUploadField';
import { BranchHoursEditor, hoursTextToRecord } from '@/components/admin/BranchHoursEditor';
import { VideoUploadField } from '@/components/admin/VideoUploadField';
import { QuickSeoActions } from '@/components/admin/QuickSeoActions';
import {
  Users,
  Package,
  Layers,
  FileText,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  LogOut,
  Search,
  Filter,
  Phone,
  Mail,
  MapPin,
  Calendar,
  Zap,
  ShieldCheck,
  TrendingUp,
  ExternalLink,
  ChevronRight,
  Database,
  Lock,
  Plus,
  Trash2,
  Edit3,
  Save,
  X,
  Eye,
  EyeOff,
  Compass,
  PhoneCall,
  MessageCircle,
  Check,
  Globe,
  Tag,
  Clock,
  Sparkles,
  Building2,
  FileEdit,
  Sliders,
  CheckSquare,
  Square,
  RotateCcw,
  Star,
  Award,
  FolderTree,
} from 'lucide-react';
import {
  fallbackProducts,
  fallbackProjects,
  fallbackArticles,
  fallbackSolutions,
  fallbackBranches,
} from '@/lib/api/mockData';
import {
  DetailedSolution,
  ContactChannelItem,
  ProductCard,
  ProjectItem,
  ArticleItem,
  BranchItem,
} from '@/types/bmsolar-api';
import {
  API_BASE_URL,
  fetchAdminSolutions,
  createAdminSolution,
  updateAdminSolution,
  deleteAdminSolution,
  fetchAdminContactChannels,
  createAdminContactChannel,
  updateAdminContactChannel,
  deleteAdminContactChannel,
  bulkAdminContactChannels,
  fetchAdminBranches,
  createAdminBranch,
  updateAdminBranch,
  deleteAdminBranch,
  bulkAdminBranches,
  fetchAdminProducts,
  createAdminProduct,
  updateAdminProduct,
  deleteAdminProduct,
  togglePublishAdminProduct,
  fetchAdminProjects,
  createAdminProject,
  updateAdminProject,
  deleteAdminProject,
  togglePublishAdminProject,
  fetchAdminArticles,
  createAdminArticle,
  updateAdminArticle,
  deleteAdminArticle,
  togglePublishAdminArticle,
} from '@/lib/api/client';

export interface LeadItem {
  id: string;
  fullName: string;
  phone: string;
  address: string;
  roofType?: string;
  monthlyElectricityCost?: string;
  branch?: string;
  branchId?: string;
  notes?: string;
  status: 'new' | 'contacted' | 'surveying' | 'quoted' | 'won' | 'lost';
  createdAt: string;
}

const INITIAL_MOCK_LEADS: LeadItem[] = [
  {
    id: 'lead_001',
    fullName: 'Nguyễn Văn Hùng',
    phone: '0912 345 678',
    address: 'Phường Ghềnh Ráng, TP. Quy Nhơn, Bình Định',
    roofType: 'Mái ngói',
    monthlyElectricityCost: '3.500.000 VNĐ / tháng',
    branch: 'Trụ sở chính — TP. Quy Nhơn',
    branchId: 'br_qn_01',
    notes: 'Khách yêu cầu khảo sát 3D vào cuối tuần, quan tâm biến tần Deye Hybrid 8kW + Pin Lithium 10kWh.',
    status: 'new',
    createdAt: '2026-11-07 07:15',
  },
  {
    id: 'lead_002',
    fullName: 'Trần Thị Mai',
    phone: '0988 765 432',
    address: 'Đường Quang Trung, Phường 11, Gò Vấp, TP.HCM',
    roofType: 'Mái tôn',
    monthlyElectricityCost: '5.200.000 VNĐ / tháng',
    branch: 'Chi nhánh TP.HCM — Gò Vấp',
    branchId: 'br_hcm_02',
    notes: 'Nhà phố 3 tầng, hóa đơn điện cao vào mùa nóng, cần phương án hòa lưới bám tải Zero-Export.',
    status: 'surveying',
    createdAt: '2026-11-06 14:30',
  },
  {
    id: 'lead_003',
    fullName: 'Công ty Cổ phần Thủy sản An Phát (Anh Tuấn)',
    phone: '0903 112 233',
    address: 'KCN Nhơn Hội, TP. Quy Nhơn, Bình Định',
    roofType: 'Mái tôn nhà xưởng 2.500m²',
    monthlyElectricityCost: '85.000.000 VNĐ / tháng',
    branch: 'Trụ sở chính — TP. Quy Nhơn',
    branchId: 'br_qn_01',
    notes: 'Dự án áp mái nhà xưởng công suất dự kiến 350kWp, cần hồ sơ PCCC và thỏa thuận đấu nối PC Bình Định.',
    status: 'quoted',
    createdAt: '2026-11-05 09:45',
  },
  {
    id: 'lead_004',
    fullName: 'Lê Hoàng Long',
    phone: '0934 889 900',
    address: 'Biệt thự KDC Him Lam, Phường Tân Hưng, Quận 7, TP.HCM',
    roofType: 'Mái bằng bê tông',
    monthlyElectricityCost: '9.000.000 VNĐ / tháng',
    branch: 'Chi nhánh TP.HCM — Gò Vấp',
    branchId: 'br_hcm_02',
    notes: 'Biệt thự sân vườn, muốn lắp giàn khung nhôm thẩm mỹ cao + hệ lưu trữ chống cúp điện.',
    status: 'won',
    createdAt: '2026-11-04 16:20',
  },
  {
    id: 'lead_005',
    fullName: 'Phạm Minh Đức',
    phone: '0977 123 999',
    address: 'Đường Nguyễn Thái Học, TP. Quy Nhơn',
    roofType: 'Mái ngói',
    monthlyElectricityCost: '2.100.000 VNĐ / tháng',
    branch: 'Trụ sở chính — TP. Quy Nhơn',
    branchId: 'br_qn_01',
    notes: 'Đã tư vấn gói 5kWp cơ bản, khách đang trao đổi với gia đình.',
    status: 'contacted',
    createdAt: '2026-11-03 11:10',
  },
];

const INITIAL_FALLBACK_CHANNELS: ContactChannelItem[] = [
  {
    id: 'ch_phone',
    type: 'phone',
    label: 'Hotline 24/7',
    target: '1900 036 089',
    icon: 'phone',
    accentColor: '#10B981',
    sortOrder: 1,
    enabled: true,
  },
  {
    id: 'ch_zalo',
    type: 'zalo',
    label: 'Zalo Báo Giá',
    target: '0905123456',
    icon: 'zalo',
    accentColor: '#0068FF',
    sortOrder: 2,
    enabled: true,
  },
  {
    id: 'ch_facebook',
    type: 'facebook',
    label: 'Facebook Fanpage',
    target: 'https://facebook.com/bmsolar.vietnam',
    icon: 'facebook',
    accentColor: '#1877F2',
    sortOrder: 3,
    enabled: true,
  },
  {
    id: 'ch_youtube',
    type: 'youtube',
    label: 'YouTube BM SOLAR',
    target: 'https://youtube.com/@bmsolar',
    icon: 'youtube',
    accentColor: '#FF0000',
    sortOrder: 4,
    enabled: true,
  },
  {
    id: 'ch_messenger',
    type: 'messenger',
    label: 'Chat Messenger',
    target: 'https://m.me/bmsolar.vietnam',
    icon: 'messenger',
    accentColor: '#00B2FF',
    sortOrder: 5,
    enabled: true,
  },
  {
    id: 'ch_email',
    type: 'email',
    label: 'Email B2B & Dự Án',
    target: 'info@bmsolar.vn',
    icon: 'email',
    accentColor: '#F59E0B',
    sortOrder: 6,
    enabled: true,
  },
];

const TAB_TITLES: Record<string, string> = {
  dashboard: 'Tổng Quan & KPIs',
  leads: 'Quản Lý Leads Tư Vấn',
  solutions: 'Quản Lý Giải Pháp',
  branches: 'Quản Lý Chi Nhánh',
  social: 'Dãy Social & Hotline',
  products: 'Danh Mục Thiết Bị',
  projects: 'Dự Án Công Trình',
  articles: 'Tin Tức & Cẩm Nang',
  settings: 'CMS Cache & Trạng Thái',
};

export default function AdminDashboard({ section }: { section?: "about" | "media" | "vault" | "banner" | "account" | "seo" | "navigation" | "assistant" | "categories" | "brands" | "packages" }) {
  const [checkingSession, setCheckingSession] = useState(true);
  const [syncingData, setSyncingData] = useState(false);
  const bgLoadTimersRef = useRef<number[]>([]);
  const [token, setToken] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [accountEmail, setAccountEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState('');

  const [activeTab, setActiveTab] = useState<
    'dashboard' | 'leads' | 'solutions' | 'branches' | 'social' | 'products' | 'projects' | 'articles' | 'settings'
  >('dashboard');
  function selectTab(tab: typeof activeTab) {
    if (section) {
      window.location.assign('/admin?tab=' + tab);
      return;
    }
    setActiveTab(tab);
  }

  useEffect(() => {
    const tab = new URLSearchParams(window.location.search).get('tab');
    if (tab && Object.hasOwn(TAB_TITLES, tab)) setActiveTab(tab as typeof activeTab);
  }, []);

  const [revalidateStatus, setRevalidateStatus] = useState<string | null>(null);
  const [isRevalidating, setIsRevalidating] = useState(false);

  // 1. LEADS STATE
  const [leads, setLeads] = useState<LeadItem[]>(INITIAL_MOCK_LEADS);
  const [searchLead, setSearchLead] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [branchFilter, setBranchFilter] = useState('all');
  const [editingLead, setEditingLead] = useState<LeadItem | null>(null);
  const [isNewLead, setIsNewLead] = useState(false);

  // 2. SOLUTIONS STATE
  const [solutions, setSolutions] = useState<DetailedSolution[]>(fallbackSolutions);
  const [loadingSolutions, setLoadingSolutions] = useState(false);
  const [editingSolution, setEditingSolution] = useState<DetailedSolution | null>(null);
  const [isNewSolution, setIsNewSolution] = useState(false);
  const [solutionBenefitsText, setSolutionBenefitsText] = useState('');
  const [solutionEquipmentText, setSolutionEquipmentText] = useState('');
  const [solutionProcessText, setSolutionProcessText] = useState('');
  const [savingSolution, setSavingSolution] = useState(false);

  // 3. BRANCHES STATE (CRUD + BULK)
  const [branches, setBranches] = useState<BranchItem[]>(fallbackBranches);
  const [searchBranch, setSearchBranch] = useState('');
  const [branchStatusFilter, setBranchStatusFilter] = useState('all');
  const [branchTypeFilter, setBranchTypeFilter] = useState<'all' | 'hq' | 'branch'>('all');
  const [editingBranch, setEditingBranch] = useState<BranchItem | null>(null);
  const [isNewBranch, setIsNewBranch] = useState(false);
  const [savingBranch, setSavingBranch] = useState(false);
  const [selectedBranchIds, setSelectedBranchIds] = useState<string[]>([]);
  const [branchHoursText, setBranchHoursText] = useState('T2-T7: 07:30 - 18:00 | CN: Trực hotline 24/7');
  const [branchEditLocale, setBranchEditLocale] = useState<AdminEditLocale>('vi');
  const [branchModalView, setBranchModalView] = useState<'edit' | 'preview'>('edit');
  const [branchEnglish, setBranchEnglish] = useState<{
    name?: string;
    provinceName?: string;
    streetAddress?: string;
    aboutSummary?: string;
    aboutContent?: string;
  }>({});

  // 4. CONTACT CHANNELS STATE (FLOATING DOCK + BULK API)
  const [channels, setChannels] = useState<ContactChannelItem[]>(INITIAL_FALLBACK_CHANNELS);
  const [channelViewScope, setChannelViewScope] = useState<'global' | 'branch' | 'all'>('global');
  const [editingChannel, setEditingChannel] = useState<ContactChannelItem | null>(null);
  const [isNewChannel, setIsNewChannel] = useState(false);
  const [savingChannel, setSavingChannel] = useState(false);
  const [selectedChannelIds, setSelectedChannelIds] = useState<string[]>([]);
  const [isBulkOperating, setIsBulkOperating] = useState(false);

  // 5. PRODUCTS STATE
  const [products, setProducts] = useState<ProductCard[]>(fallbackProducts);
  const [productsSubTab, setProductsSubTab] = useState<'products' | 'brands' | 'categories'>('products');
  const [catalogCategories, setCatalogCategories] = useState<Array<{ id: string; slug: string; name: string }>>([]);
  const [catalogBrands, setCatalogBrands] = useState<
    Array<{ id: string; slug: string; name: string; isActive?: boolean; showOnHome?: boolean; homePriority?: number }>
  >([]);
  const [productBrandFilter, setProductBrandFilter] = useState('all');
  const [productPriceTierFilter, setProductPriceTierFilter] = useState('all');
  const [productSort, setProductSort] = useState<'default' | 'name_asc' | 'name_desc' | 'price_asc' | 'price_desc'>('default');
  const [searchChannel, setSearchChannel] = useState('');
  const [channelTypeFilter, setChannelTypeFilter] = useState('all');
  const [channelEnabledFilter, setChannelEnabledFilter] = useState<'all' | 'enabled' | 'disabled'>('all');
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([]);
  const [selectedLeadIds, setSelectedLeadIds] = useState<string[]>([]);
  const [selectedSolutionIds, setSelectedSolutionIds] = useState<string[]>([]);
  const [searchSolution, setSearchSolution] = useState('');
  const [solutionAudienceFilter, setSolutionAudienceFilter] = useState('all');
  const [solutionStatusFilter, setSolutionStatusFilter] = useState<AdminPublishVaultMode>('published');
  const [selectedProjectIds, setSelectedProjectIds] = useState<string[]>([]);
  const [selectedArticleIds, setSelectedArticleIds] = useState<string[]>([]);
  const [projectStatusFilter, setProjectStatusFilter] = useState<AdminPublishVaultMode>('published');
  const [articleStatusFilter, setArticleStatusFilter] = useState<AdminPublishVaultMode>('published');
  const [showQuickBrand, setShowQuickBrand] = useState(false);
  const [quickBrandName, setQuickBrandName] = useState('');
  const [quickBrandOrigin, setQuickBrandOrigin] = useState('');
  const [quickBrandLogoUrl, setQuickBrandLogoUrl] = useState('');
  const [quickBrandLogoId, setQuickBrandLogoId] = useState<string | undefined>(undefined);
  const [savingQuickBrand, setSavingQuickBrand] = useState(false);
  const [quickBrandError, setQuickBrandError] = useState('');
  const [showQuickCategory, setShowQuickCategory] = useState(false);
  const [quickCategoryName, setQuickCategoryName] = useState('');
  const [quickCategorySlug, setQuickCategorySlug] = useState('');
  const [quickCategoryDesc, setQuickCategoryDesc] = useState('');
  const [savingQuickCategory, setSavingQuickCategory] = useState(false);
  const [quickCategoryError, setQuickCategoryError] = useState('');
  const [globalQuickCreate, setGlobalQuickCreate] = useState<'category' | 'brand' | null>(null);
  const [activeProductTabEditor, setActiveProductTabEditor] = useState<'overview' | 'certificates' | 'policy' | 'documents'>('overview');
  const [searchProduct, setSearchProduct] = useState('');
  const [productCategoryFilter, setProductCategoryFilter] = useState('all');
  const [productStatusFilter, setProductStatusFilter] = useState<AdminPublishVaultMode>('published');
  const [editingProduct, setEditingProduct] = useState<ProductCard | null>(null);
  const [isNewProduct, setIsNewProduct] = useState(false);
  const [savingProduct, setSavingProduct] = useState(false);

  // 6. PROJECTS STATE
  const [projects, setProjects] = useState<ProjectItem[]>(fallbackProjects);
  const [searchProject, setSearchProject] = useState('');
  const [projectTypeFilter, setProjectTypeFilter] = useState('all');
  const [editingProject, setEditingProject] = useState<ProjectItem | null>(null);
  const [projectUseExternalUrl, setProjectUseExternalUrl] = useState(false);
  const [isNewProject, setIsNewProject] = useState(false);
  const [savingProject, setSavingProject] = useState(false);

  // 7. ARTICLES STATE
  const [articles, setArticles] = useState<ArticleItem[]>(fallbackArticles);
  const [searchArticle, setSearchArticle] = useState('');
  const [articleCategoryFilter, setArticleCategoryFilter] = useState('all');
  const [editingArticle, setEditingArticle] = useState<ArticleItem | null>(null);
  const [isNewArticle, setIsNewArticle] = useState(false);
  const [savingArticle, setSavingArticle] = useState(false);

  // Global channels (floating dock buttons on website)
  const globalChannels = useMemo(() => {
    return channels.filter((c) => !c.branchId);
  }, [channels]);

  // Branch channels
  const branchChannels = useMemo(() => {
    return channels.filter((c) => Boolean(c.branchId));
  }, [channels]);

  // Count of enabled global dock buttons
  const enabledGlobalCount = useMemo(() => {
    return globalChannels.filter((c) => c.enabled).length;
  }, [globalChannels]);

  // Total enabled count
  const totalEnabledChannels = useMemo(() => {
    return channels.filter((c) => c.enabled).length;
  }, [channels]);

  // Auto Re-Login & Token Refresh helpers
  const forceReLogin = async (): Promise<string> => {
    const res = await fetch(API_BASE_URL + '/admin/auth/refresh', { method: 'POST', credentials: 'include' });
    if (!res.ok) throw new Error('Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại.');
    const json = await res.json();
    const accessToken = json.data?.accessToken;
    if (typeof accessToken !== 'string') throw new Error('Phiên đăng nhập không hợp lệ.');
    localStorage.setItem('bmsolar_admin_token', accessToken);
    setToken(accessToken);
    return accessToken;
  };

  const ensureValidToken = async (): Promise<string> => {
    const curToken = token || (typeof window !== 'undefined' ? localStorage.getItem('bmsolar_admin_token') : null);
    if (!curToken?.startsWith('ey')) {
      return await forceReLogin();
    }
    return curToken;
  };

  const notifyDockUpdated = () => {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('bmsolar:channels-updated'));
      try {
        localStorage.setItem('bmsolar_dock_version', Date.now().toString());
      } catch {}
    }
  };

  useEffect(() => {
    let active = true;
    async function restoreSession() {
      try {
        const saved = localStorage.getItem('bmsolar_admin_token');
        const profile = saved ? await fetch(API_BASE_URL + '/admin/auth/me', {
          headers: { Authorization: 'Bearer ' + saved }, cache: 'no-store',
        }) : undefined;
        if (!active) return;
        const access = profile?.ok && saved ? saved : await forceReLogin();
        if (!active) return;
        if (profile?.ok) {
          try {
            const meJson = await profile.json();
            const meEmail = meJson?.data?.email;
            if (typeof meEmail === 'string' && meEmail) setAccountEmail(meEmail);
          } catch {}
        }
        setToken(access);
        if (!section) {
          const urlTab = new URLSearchParams(window.location.search).get('tab');
          const initialTab =
            urlTab && Object.hasOwn(TAB_TITLES, urlTab)
              ? (urlTab as typeof activeTab)
              : 'dashboard';
          void loadAllAdminData(access, initialTab);
        }
      } catch {
        if (active) localStorage.removeItem('bmsolar_admin_token');
      } finally {
        if (active) setCheckingSession(false);
      }
    }
    void restoreSession();
    return () => {
      active = false;
      bgLoadTimersRef.current.forEach((id) => window.clearTimeout(id));
      bgLoadTimersRef.current = [];
    };
  }, [section]);

  const loadAllAdminData = async (jwtToken?: string, priorityTab?: typeof activeTab) => {
    // Clear any previously queued background fetches
    bgLoadTimersRef.current.forEach((id) => window.clearTimeout(id));
    bgLoadTimersRef.current = [];
    setSyncingData(true);

    const targetTab = priorityTab || activeTab;
    const loaders = {
      leads: () => fetchLiveLeads(jwtToken),
      solutions: () => fetchSolutionsList(jwtToken),
      social: () => fetchChannelsList(jwtToken),
      branches: () => fetchBranchesList(jwtToken),
      products: () => fetchProductsList(jwtToken),
      projects: () => fetchProjectsList(jwtToken),
      articles: () => fetchArticlesList(jwtToken),
    };
    type LoaderKey = keyof typeof loaders;
    const allKeys = Object.keys(loaders) as LoaderKey[];

    // Prioritize the active tab immediately so it renders fast without hitting backend rate-limit bursts
    const primaryKeys: LoaderKey[] =
      targetTab === 'dashboard'
        ? ['leads', 'products', 'solutions']
        : targetTab in loaders
          ? [targetTab as LoaderKey]
          : ['leads'];

    await Promise.allSettled(primaryKeys.map((k) => loaders[k]()));

    const remainingKeys = allKeys.filter((k) => !primaryKeys.includes(k));
    if (remainingKeys.length === 0) {
      setSyncingData(false);
      return;
    }

    // Stagger remaining background tabs in two gentle batches so badge counts & tabs stay fresh
    const mid = Math.ceil(remainingKeys.length / 2);
    const batch1 = remainingKeys.slice(0, mid);
    const batch2 = remainingKeys.slice(mid);

    const t1 = window.setTimeout(() => {
      void Promise.allSettled(batch1.map((k) => loaders[k]())).finally(() => {
        if (batch2.length === 0) setSyncingData(false);
      });
    }, 160);
    bgLoadTimersRef.current.push(t1);

    if (batch2.length > 0) {
      const t2 = window.setTimeout(() => {
        void Promise.allSettled(batch2.map((k) => loaders[k]())).finally(() => {
          setSyncingData(false);
        });
      }, 360);
      bgLoadTimersRef.current.push(t2);
    }
  };

  const fetchBranchesList = async (jwtToken?: string) => {
    try {
      const tok = jwtToken || token || (await ensureValidToken());
      const res = await fetchAdminBranches(tok);
      if (res && Array.isArray(res.data)) {
        setBranches(res.data);
      }
    } catch {
      try {
        const pub = await fetch(API_BASE_URL + '/public/branches');
        if (pub.ok) {
          const json = await pub.json();
          if (json && Array.isArray(json.data)) {
            setBranches(json.data);
          }
        }
      } catch {}
    }
  };

  const fetchSolutionsList = async (jwtToken?: string) => {
    setLoadingSolutions(true);
    try {
      const tok = jwtToken || token || (await ensureValidToken());
      const res = await fetchAdminSolutions(tok);
      if (res && Array.isArray(res.data)) {
        setSolutions(res.data);
      }
    } catch {
      try {
        const pub = await fetch(API_BASE_URL + '/public/solutions');
        if (pub.ok) {
          const json = await pub.json();
          if (json && Array.isArray(json.data)) {
            setSolutions(json.data);
          }
        }
      } catch {}
    } finally {
      setLoadingSolutions(false);
    }
  };

  const fetchChannelsList = async (jwtToken?: string) => {
    try {
      const tok = jwtToken || token || (await ensureValidToken());
      const res = await fetchAdminContactChannels(tok);
      if (res && Array.isArray(res.data)) {
        setChannels(res.data);
      }
    } catch {
      try {
        const pub = await fetch(API_BASE_URL + '/public/contact-channels');
        if (pub.ok) {
          const json = await pub.json();
          if (json && Array.isArray(json.data)) {
            setChannels(json.data);
          }
        }
      } catch {}
    }
  };

  const fetchProductsList = async (jwtToken?: string) => {
    try {
      const tok = jwtToken || token || (await ensureValidToken());
      const [res, catRes, brandRes] = await Promise.all([
        fetchAdminProducts(tok),
        fetch(API_BASE_URL + '/admin/product-categories', {
          headers: { Authorization: `Bearer ${tok}` },
        }).catch(() => null),
        fetch(API_BASE_URL + '/admin/brands', {
          headers: { Authorization: `Bearer ${tok}` },
        }).catch(() => null),
      ]);
      if (res && Array.isArray(res.data)) {
        setProducts(res.data);
      }
      if (catRes && catRes.ok) {
        const catJson = await catRes.json();
        if (Array.isArray(catJson.data)) setCatalogCategories(catJson.data);
      }
      if (brandRes && brandRes.ok) {
        const brandJson = await brandRes.json();
        if (Array.isArray(brandJson.data)) setCatalogBrands(brandJson.data);
      }
    } catch {
      try {
        const pub = await fetch(API_BASE_URL + '/public/products?pageSize=100');
        if (pub.ok) {
          const json = await pub.json();
          if (json && Array.isArray(json.data)) {
            setProducts(json.data);
          }
        }
      } catch {}
    }
  };

  const fetchProjectsList = async (jwtToken?: string) => {
    try {
      const tok = jwtToken || token || (await ensureValidToken());
      const res = await fetchAdminProjects(tok);
      if (res && Array.isArray(res.data)) {
        setProjects(res.data);
      }
    } catch {
      try {
        const pub = await fetch(API_BASE_URL + '/public/projects?pageSize=100');
        if (pub.ok) {
          const json = await pub.json();
          if (json && Array.isArray(json.data)) {
            setProjects(json.data);
          }
        }
      } catch {}
    }
  };

  const fetchArticlesList = async (jwtToken?: string) => {
    try {
      const tok = jwtToken || token || (await ensureValidToken());
      const res = await fetchAdminArticles(tok);
      if (res && Array.isArray(res.data)) {
        setArticles(res.data);
      }
    } catch {
      try {
        const pub = await fetch(API_BASE_URL + '/public/articles?pageSize=100');
        if (pub.ok) {
          const json = await pub.json();
          if (json && Array.isArray(json.data)) {
            setArticles(json.data);
          }
        }
      } catch {}
    }
  };

  const fetchLiveLeads = async (jwtToken?: string) => {
    try {
      const tok = jwtToken || token || (await ensureValidToken());
      const allItems: any[] = [];
      for (let page = 1; page <= 25; page++) {
        const res = await fetch(`${API_BASE_URL}/admin/leads?page=${page}&pageSize=200`, {
          headers: { Authorization: `Bearer ${tok}` },
          cache: 'no-store',
        });
        if (!res.ok) break;
        const json = await res.json();
        const rows = Array.isArray(json?.data)
          ? json.data
          : Array.isArray(json?.data?.items)
            ? json.data.items
            : [];
        allItems.push(...rows);
        const totalPages = typeof json?.meta?.totalPages === 'number' ? json.meta.totalPages : 1;
        if (page >= totalPages || rows.length === 0) break;
      }
      const mapped: LeadItem[] = allItems.map((item: any, idx: number) => ({
        id: item.id || `lead_api_${idx}`,
        fullName: item.fullName || item.name || 'Khách hàng',
        phone: item.phone || '',
        address: item.address || 'Chưa cập nhật',
        roofType: item.roofType || 'Mái tôn',
        monthlyElectricityCost: item.monthlyCost || item.monthlyElectricityCost || 'Theo khảo sát',
        branch: item.branchName || 'Toàn quốc',
        branchId: item.branchId,
        notes: item.notes || '',
        status: item.status || 'new',
        createdAt: item.createdAt ? new Date(item.createdAt).toLocaleString('vi-VN') : 'Vừa xong',
      }));
      setLeads(mapped);
    } catch {}
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginLoading(true);
    setLoginError('');

    try {
      const res = await fetch(API_BASE_URL + '/admin/auth/login', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const json = await res.json();
      const accessToken = json.data?.accessToken;
      if (!res.ok || typeof accessToken !== 'string') {
        setLoginError(json.error?.message || 'Không thể đăng nhập quản trị.');
        return;
      }
      localStorage.setItem('bmsolar_admin_token', accessToken);
      setToken(accessToken);
      setAccountEmail(
        typeof json.data?.user?.email === 'string' && json.data.user.email
          ? json.data.user.email
          : email.trim()
      );
      setPassword('');
      if (!section) loadAllAdminData(accessToken);
    } catch {
      setLoginError('Không thể kết nối đến máy chủ backend.');
    } finally {
      setLoginLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('bmsolar_admin_token');
    setToken(null);
    setEmail('');
    setPassword('');
    setAccountEmail('');
  };

  const triggerRevalidate = async () => {
    setIsRevalidating(true);
    setRevalidateStatus('Đang gửi lệnh revalidate toàn bộ trang Next.js...');
    try {
      const res = await fetch('/api/cms/revalidate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer ' + await ensureValidToken(),
        },
        body: JSON.stringify({
          eventType: 'SITE_SHELL_UPDATED',
          canonicalPath: '/',
        }),
      });
      if (res.ok) {
        setRevalidateStatus('✅ Toàn bộ bộ nhớ đệm (Cache Next.js SSG) đã được làm mới thành công!');
      } else {
        setRevalidateStatus('⚠️ Revalidate hoàn tất với mã phản hồi: ' + res.status);
      }
    } catch {
      setRevalidateStatus('Không thể làm mới bộ nhớ đệm.');
    } finally {
      setIsRevalidating(false);
    }
  };

  // ---------------- Handlers for Leads ----------------
  const handleStatusChange = async (leadId: string, newStatus: LeadItem['status']) => {
    setLeads((prev) =>
      prev.map((item) => (item.id === leadId ? { ...item, status: newStatus } : item))
    );
    if (token && token.startsWith('ey')) {
      try {
        await fetch(`${API_BASE_URL}/admin/leads/${leadId}/status`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ status: newStatus }),
        });
      } catch (err) {
        console.warn('Update lead status API offline', err);
      }
    }
  };

  const handleDeleteLead = (id: string) => {
    if (!window.confirm('Bạn có chắc chắn muốn xóa yêu cầu tư vấn này?')) return;
    setLeads((prev) => prev.filter((l) => l.id !== id));
    setRevalidateStatus('✅ Đã xóa thông tin khách hàng khỏi danh sách');
  };

  const handleOpenAddLead = () => {
    setIsNewLead(true);
    setEditingLead({
      id: `lead_${Date.now()}`,
      fullName: '',
      phone: '',
      address: '',
      roofType: 'Mái ngói',
      monthlyElectricityCost: '3.000.000 VNĐ / tháng',
      branch: 'Trụ sở chính — TP. Quy Nhơn',
      branchId: 'br_qn_01',
      notes: 'Khách gọi hotline trực tiếp, cần tư vấn hệ thống áp mái gia đình.',
      status: 'new',
      createdAt: new Date().toLocaleString('vi-VN'),
    });
  };

  const handleOpenEditLead = (lead: LeadItem) => {
    setIsNewLead(false);
    setEditingLead({ ...lead });
  };

  const handleSaveLead = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingLead) return;
    if (isNewLead) {
      setLeads((prev) => [editingLead, ...prev]);
      setRevalidateStatus(`✅ Đã thêm mới khách hàng "${editingLead.fullName}" thành công!`);
    } else {
      setLeads((prev) => prev.map((l) => (l.id === editingLead.id ? editingLead : l)));
      setRevalidateStatus(`✅ Đã cập nhật thông tin khách hàng "${editingLead.fullName}"!`);
    }
    setEditingLead(null);
  };

  // ---------------- Handlers for Branches (CRUD + Bulk) ----------------
  const handleOpenAddBranch = () => {
    setIsNewBranch(true);
    setBranchEditLocale('vi');
    setBranchModalView('edit');
    setBranchEnglish({});
    setBranchHoursText('T2-T7: 07:30 - 18:00 | CN: Trực hotline 24/7');
    setEditingBranch({
      id: `br_${Date.now()}`,
      code: 'NEW-BR',
      slug: 'chi-nhanh-moi',
      name: 'Chi Nhánh Mới BM SOLAR',
      isHeadquarters: false,
      provinceName: 'TP. Hồ Chí Minh',
      streetAddress: '',
      phone: '0901 234 567',
      email: 'chinhanh@bmsolar.vn',
      zalo: '0901234567',
      mapEmbedUrl: '',
      imageUrl: '',
      aboutSummary: '',
      aboutContent: '',
      englishJson: '',
      hours: { 'T2 - T7': '07:30 - 18:00', 'Chủ Nhật': 'Trực hotline 24/7' },
      hoursJson: JSON.stringify({ 'T2 - T7': '07:30 - 18:00', 'Chủ Nhật': 'Trực hotline 24/7' }),
      isActive: true,
      sortOrder: branches.length + 1,
      channels: [],
    });
  };

  const handleOpenEditBranch = (branch: BranchItem) => {
    setIsNewBranch(false);
    setBranchEditLocale('vi');
    setBranchModalView('edit');
    if (branch.english && typeof branch.english === 'object') {
      setBranchEnglish({ ...branch.english });
    } else if (branch.englishJson) {
      try {
        const parsedEn = JSON.parse(branch.englishJson);
        setBranchEnglish(parsedEn && typeof parsedEn === 'object' ? parsedEn : {});
      } catch {
        setBranchEnglish({});
      }
    } else {
      setBranchEnglish({});
    }
    if (branch.hours && typeof branch.hours === 'object') {
      setBranchHoursText(
        Object.entries(branch.hours)
          .map(([k, v]) => `${k}: ${v}`)
          .join(' | ')
      );
    } else if (branch.hoursJson) {
      try {
        const parsed = JSON.parse(branch.hoursJson);
        setBranchHoursText(
          Object.entries(parsed)
            .map(([k, v]) => `${k}: ${v}`)
            .join(' | ')
        );
      } catch {
        setBranchHoursText(branch.hoursJson);
      }
    } else {
      setBranchHoursText('T2-T7: 07:30 - 18:00 | CN: Trực hotline 24/7');
    }
    setEditingBranch({ ...branch });
  };

  const handleToggleBranchActive = async (branch: BranchItem) => {
    const updated = { ...branch, isActive: !branch.isActive };
    const originalBranches = [...branches];
    setBranches((prev) => prev.map((b) => (b.id === branch.id ? updated : b)));
    try {
      let authToken = await ensureValidToken();
      let res;
      try {
        res = await updateAdminBranch(branch.id, updated, authToken);
      } catch (err: any) {
        if (err.message?.includes('401')) {
          authToken = await forceReLogin();
          res = await updateAdminBranch(branch.id, updated, authToken);
        } else {
          throw err;
        }
      }
      const finalBranch = res?.data || updated;
      setBranches((prev) => prev.map((b) => (b.id === finalBranch.id ? finalBranch : b)));
      setRevalidateStatus(`✅ Đã ${updated.isActive ? 'mở cửa hoạt động' : 'tạm dừng'} chi nhánh "${updated.name}"`);
      notifyDockUpdated();
    } catch (err: any) {
      setBranches(originalBranches);
      setRevalidateStatus(`❌ Không thể cập nhật chi nhánh: ${err.message || 'Lỗi kết nối'}`);
    }
  };

  const handleDeleteBranch = async (id: string) => {
    if (!window.confirm('Bạn có chắc chắn muốn xóa chi nhánh này và toàn bộ kênh liên hệ trực thuộc?')) return;
    const originalBranches = [...branches];
    setBranches((prev) => prev.filter((b) => b.id !== id));
    try {
      let authToken = await ensureValidToken();
      try {
        await deleteAdminBranch(id, authToken);
      } catch (err: any) {
        if (err.message?.includes('401')) {
          authToken = await forceReLogin();
          await deleteAdminBranch(id, authToken);
        } else {
          throw err;
        }
      }
      setRevalidateStatus('✅ Đã xóa chi nhánh và kênh trực thuộc thành công');
      fetchChannelsList(authToken);
      notifyDockUpdated();
    } catch (err: any) {
      setBranches(originalBranches);
      setRevalidateStatus(`❌ Lỗi xóa chi nhánh: ${err.message || 'Lỗi máy chủ'}`);
    }
  };

  const handleSaveBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBranch) return;
    setSavingBranch(true);

    const hoursMap = hoursTextToRecord(branchHoursText);

    const hasBranchEn = Object.values(branchEnglish).some(
      (v) => typeof v === 'string' && v.trim().length > 0
    );
    const payload: BranchItem = {
      ...editingBranch,
      hours: Object.keys(hoursMap).length > 0 ? hoursMap : undefined,
      hoursJson: JSON.stringify(hoursMap),
      englishJson: hasBranchEn ? JSON.stringify(branchEnglish) : '',
    };

    const originalBranches = [...branches];
    try {
      let authToken = await ensureValidToken();
      if (isNewBranch) {
        let res;
        try {
          res = await createAdminBranch(payload, authToken);
        } catch (err: any) {
          if (err.message?.includes('401')) {
            authToken = await forceReLogin();
            res = await createAdminBranch(payload, authToken);
          } else {
            throw err;
          }
        }
        const created = res?.data || payload;
        setBranches((prev) => [...prev.filter((b) => b.id !== created.id), created]);
        setRevalidateStatus(`✅ Đã thêm ${created.isHeadquarters ? 'Trụ sở chính' : 'Chi nhánh'} "${created.name}" thành công!`);
      } else {
        let res;
        try {
          res = await updateAdminBranch(payload.id, payload, authToken);
        } catch (err: any) {
          if (err.message?.includes('401')) {
            authToken = await forceReLogin();
            res = await updateAdminBranch(payload.id, payload, authToken);
          } else {
            throw err;
          }
        }
        const updated = res?.data || payload;
        setBranches((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
        setRevalidateStatus(`✅ Đã cập nhật chi nhánh "${updated.name}" thành công!`);
      }
      setEditingBranch(null);
      // Refresh channels so newly created branch phone/email channels are synced
      fetchChannelsList(authToken);
      notifyDockUpdated();
    } catch (err: any) {
      setBranches(originalBranches);
      setRevalidateStatus(`❌ Lỗi lưu chi nhánh: ${err.message || 'Lỗi máy chủ'}`);
    } finally {
      setSavingBranch(false);
    }
  };

  // Bulk Actions for Branches
  const handleBulkBranchAction = async (action: 'activate' | 'deactivate' | 'delete') => {
    if (selectedBranchIds.length === 0) return;
    if (action === 'delete' && !window.confirm(`Bạn có chắc muốn xóa ${selectedBranchIds.length} chi nhánh đã chọn?`)) {
      return;
    }
    const originalBranches = [...branches];
    try {
      let authToken = await ensureValidToken();
      const idsToAct = [...selectedBranchIds];
      if (action === 'activate' || action === 'deactivate') {
        const isActive = action === 'activate';
        let res;
        try {
          res = await bulkAdminBranches({ action: 'set_active', ids: idsToAct, isActive }, authToken);
        } catch (err: any) {
          if (err.message?.includes('401')) {
            authToken = await forceReLogin();
            res = await bulkAdminBranches({ action: 'set_active', ids: idsToAct, isActive }, authToken);
          } else {
            throw err;
          }
        }
        if (res?.data && Array.isArray(res.data)) {
          setBranches(res.data);
        } else {
          setBranches((prev) =>
            prev.map((b) => (idsToAct.includes(b.id) ? { ...b, isActive } : b))
          );
        }
        setRevalidateStatus(`✅ Đã ${isActive ? 'kích hoạt' : 'tạm dừng'} ${idsToAct.length} chi nhánh thành công!`);
      } else if (action === 'delete') {
        let res;
        try {
          res = await bulkAdminBranches({ action: 'delete', ids: idsToAct }, authToken);
        } catch (err: any) {
          if (err.message?.includes('401')) {
            authToken = await forceReLogin();
            res = await bulkAdminBranches({ action: 'delete', ids: idsToAct }, authToken);
          } else {
            throw err;
          }
        }
        if (res?.data && Array.isArray(res.data)) {
          setBranches(res.data);
        } else {
          setBranches((prev) => prev.filter((b) => !idsToAct.includes(b.id)));
        }
        setRevalidateStatus(`✅ Đã xóa ${idsToAct.length} chi nhánh thành công!`);
      }
      setSelectedBranchIds([]);
    } catch (err: any) {
      setBranches(originalBranches);
      setRevalidateStatus(`❌ Lỗi thao tác chi nhánh: ${err.message || 'Lỗi kết nối'}`);
    }
  };

  // ---------------- Handlers for Contact Channels (CRUD + BULK API) ----------------
  const handleToggleChannel = async (channel: ContactChannelItem) => {
    const updated = { ...channel, enabled: !channel.enabled };
    const originalChannels = [...channels];
    setChannels((prev) => prev.map((c) => (c.id === channel.id ? updated : c)));
    try {
      let authToken = await ensureValidToken();
      try {
        await updateAdminContactChannel(channel.id, updated, authToken);
      } catch (err: any) {
        if (err.message?.includes('401')) {
          authToken = await forceReLogin();
          await updateAdminContactChannel(channel.id, updated, authToken);
        } else {
          throw err;
        }
      }
      setRevalidateStatus(`✅ Đã ${updated.enabled ? 'bật hiển thị' : 'tạm ẩn'} nút "${updated.label}"`);
      notifyDockUpdated();
    } catch (err: any) {
      setChannels(originalChannels);
      setRevalidateStatus(`❌ Không thể cập nhật kênh: ${err.message || 'Lỗi kết nối'}`);
    }
  };

  const handleDeleteChannel = async (id: string) => {
    if (!window.confirm('Bạn có chắc chắn muốn xóa nút liên hệ này?')) return;
    const originalChannels = [...channels];
    setChannels((prev) => prev.filter((c) => c.id !== id));
    try {
      let authToken = await ensureValidToken();
      try {
        await deleteAdminContactChannel(id, authToken);
      } catch (err: any) {
        if (err.message?.includes('401')) {
          authToken = await forceReLogin();
          await deleteAdminContactChannel(id, authToken);
        } else {
          throw err;
        }
      }
      setRevalidateStatus('✅ Đã xóa kênh liên hệ thành công');
      notifyDockUpdated();
    } catch (err: any) {
      setChannels(originalChannels);
      setRevalidateStatus(`❌ Lỗi xóa kênh: ${err.message || 'Lỗi máy chủ'}`);
    }
  };

  const handleOpenAddChannel = () => {
    setIsNewChannel(true);
    setEditingChannel({
      id: `ch_${Date.now()}`,
      type: 'phone',
      label: 'Nút Liên Hệ Mới',
      target: '',
      icon: 'phone',
      accentColor: '#10B981',
      sortOrder: channels.length + 1,
      enabled: true,
      branchId: channelViewScope === 'branch' ? branches[0]?.id || null : null,
    });
  };

  const handleOpenEditChannel = (ch: ContactChannelItem) => {
    setIsNewChannel(false);
    setEditingChannel({ ...ch });
  };

  const handleSaveChannel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingChannel) return;
    setSavingChannel(true);
    const originalChannels = [...channels];
    try {
      let authToken = await ensureValidToken();
      if (isNewChannel) {
        let res;
        try {
          res = await createAdminContactChannel(editingChannel, authToken);
        } catch (err: any) {
          if (err.message?.includes('401')) {
            authToken = await forceReLogin();
            res = await createAdminContactChannel(editingChannel, authToken);
          } else {
            throw err;
          }
        }
        const created = res?.data || editingChannel;
        setChannels((prev) => [...prev, created]);
        setRevalidateStatus('✅ Đã tạo kênh liên hệ mới thành công');
      } else {
        let res;
        try {
          res = await updateAdminContactChannel(editingChannel.id, editingChannel, authToken);
        } catch (err: any) {
          if (err.message?.includes('401')) {
            authToken = await forceReLogin();
            res = await updateAdminContactChannel(editingChannel.id, editingChannel, authToken);
          } else {
            throw err;
          }
        }
        const updated = res?.data || editingChannel;
        setChannels((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
        setRevalidateStatus('✅ Đã cập nhật kênh liên hệ thành công');
      }
      setEditingChannel(null);
      notifyDockUpdated();
    } catch (err: any) {
      setChannels(originalChannels);
      setRevalidateStatus(`❌ Lỗi lưu kênh: ${err.message || 'Lỗi máy chủ'}`);
    } finally {
      setSavingChannel(false);
    }
  };

  // BULK APIS FOR CONTACT CHANNELS
  const handleBulkResetDockToStandard = async () => {
    setIsBulkOperating(true);
    const originalChannels = [...channels];
    try {
      let authToken = await ensureValidToken();
      let res;
      try {
        res = await bulkAdminContactChannels({ action: 'reset_dock' }, authToken);
      } catch (err: any) {
        if (err.message?.includes('401')) {
          authToken = await forceReLogin();
          res = await bulkAdminContactChannels({ action: 'reset_dock' }, authToken);
        } else {
          throw err;
        }
      }
      if (res?.data && Array.isArray(res.data)) {
        setChannels(res.data);
      } else {
        setChannels((prev) =>
          prev.map((c) => {
            if (!c.branchId) return { ...c, enabled: true };
            return { ...c, enabled: false };
          })
        );
      }
      setRevalidateStatus('🎯 Đã khôi phục chuẩn: Chỉ bật 6 nút nổi toàn trang (Hotline, Zalo, FB, YouTube, Messenger, Email). Đã tắt các kênh chi nhánh thừa!');
      notifyDockUpdated();
    } catch (err: any) {
      setChannels(originalChannels);
      setRevalidateStatus(`❌ Lỗi khôi phục chuẩn dock: ${err.message || 'Lỗi kết nối'}`);
    } finally {
      setIsBulkOperating(false);
    }
  };

  const handleBulkToggleAllCurrent = async (enable: boolean) => {
    setIsBulkOperating(true);
    const targetIds = displayedChannels.map((c) => c.id);
    const originalChannels = [...channels];
    try {
      let authToken = await ensureValidToken();
      let res;
      try {
        res = await bulkAdminContactChannels({ action: 'set_enabled', ids: targetIds, enabled: enable }, authToken);
      } catch (err: any) {
        if (err.message?.includes('401')) {
          authToken = await forceReLogin();
          res = await bulkAdminContactChannels({ action: 'set_enabled', ids: targetIds, enabled: enable }, authToken);
        } else {
          throw err;
        }
      }
      if (res?.data && Array.isArray(res.data)) {
        setChannels(res.data);
      } else {
        setChannels((prev) =>
          prev.map((c) => (targetIds.includes(c.id) ? { ...c, enabled: enable } : c))
        );
      }
      setRevalidateStatus(`✅ Đã ${enable ? 'bật' : 'tắt'} toàn bộ ${targetIds.length} nút đang hiển thị!`);
      notifyDockUpdated();
    } catch (err: any) {
      setChannels(originalChannels);
      setRevalidateStatus(`❌ Lỗi thao tác hàng loạt: ${err.message || 'Lỗi máy chủ'}`);
    } finally {
      setIsBulkOperating(false);
    }
  };

  const handleBulkSelectedChannels = async (action: 'enable' | 'disable' | 'delete') => {
    if (selectedChannelIds.length === 0) return;
    if (action === 'delete' && !window.confirm(`Bạn có chắc muốn xóa ${selectedChannelIds.length} nút liên hệ đã chọn?`)) {
      return;
    }
    setIsBulkOperating(true);
    const originalChannels = [...channels];
    try {
      let authToken = await ensureValidToken();
      const idsToAct = [...selectedChannelIds];
      if (action === 'enable' || action === 'disable') {
        const enabled = action === 'enable';
        let res;
        try {
          res = await bulkAdminContactChannels({ action: 'set_enabled', ids: idsToAct, enabled }, authToken);
        } catch (err: any) {
          if (err.message?.includes('401')) {
            authToken = await forceReLogin();
            res = await bulkAdminContactChannels({ action: 'set_enabled', ids: idsToAct, enabled }, authToken);
          } else {
            throw err;
          }
        }
        if (res?.data && Array.isArray(res.data)) {
          setChannels(res.data);
        } else {
          setChannels((prev) =>
            prev.map((c) => (idsToAct.includes(c.id) ? { ...c, enabled } : c))
          );
        }
        setRevalidateStatus(`✅ Đã ${enabled ? 'bật' : 'tắt'} ${idsToAct.length} nút đã chọn!`);
      } else if (action === 'delete') {
        let res;
        try {
          res = await bulkAdminContactChannels({ action: 'delete', ids: idsToAct }, authToken);
        } catch (err: any) {
          if (err.message?.includes('401')) {
            authToken = await forceReLogin();
            res = await bulkAdminContactChannels({ action: 'delete', ids: idsToAct }, authToken);
          } else {
            throw err;
          }
        }
        if (res?.data && Array.isArray(res.data)) {
          setChannels(res.data);
        } else {
          setChannels((prev) => prev.filter((c) => !idsToAct.includes(c.id)));
        }
        setRevalidateStatus(`✅ Đã xóa ${idsToAct.length} nút liên hệ thành công!`);
      }
      setSelectedChannelIds([]);
      notifyDockUpdated();
    } catch (err: any) {
      setChannels(originalChannels);
      setRevalidateStatus(`❌ Lỗi thao tác nút đã chọn: ${err.message || 'Lỗi máy chủ'}`);
    } finally {
      setIsBulkOperating(false);
    }
  };

  // ---------------- Handlers for Solutions ----------------
  const handleOpenAddSolution = () => {
    setIsNewSolution(true);
    setSolutionBenefitsText('');
    setSolutionEquipmentText('');
    setSolutionProcessText('');
    setEditingSolution({
      id: `sol_${Date.now()}`,
      slug: 'giai-phap-moi',
      title: 'Giải Pháp Năng Lượng Mới',
      subtitle: 'Hệ thống điện mặt trời cao cấp đáp ứng nhu cầu sử dụng thực tế',
      audienceCode: 'household',
      capacityRange: '5kW - 20kW',
      heroImage: '/images/designs/giai-phap-card-1.png',
      monthlySavings: 'Từ 3 - 10 triệu/tháng',
      roiYears: '4 năm',
      warrantyPeriod: '25 năm hiệu suất',
      overview: 'Mô tả chi tiết giải pháp kỹ thuật và hiệu quả kinh tế...',
      benefits: [],
      equipmentList: [],
      processSteps: [],
      status: 'published',
      sortOrder: solutions.length + 1,
    });
  };

  const handleOpenEditSolution = (sol: DetailedSolution) => {
    setIsNewSolution(false);
    setEditingSolution({ ...sol });
    setSolutionBenefitsText(
      (sol.benefits || []).map((b) => `${b.title} | ${b.desc}`).join('\n')
    );
    setSolutionEquipmentText(
      (sol.equipmentList || []).map((e) => `${e.name} | ${e.brand} | ${e.warranty}`).join('\n')
    );
    setSolutionProcessText(
      (sol.processSteps || []).map((p) => `${p.step} | ${p.title} | ${p.desc}`).join('\n')
    );
  };

  const handleDeleteSolution = async (id?: string) => {
    if (!id) return;
    if (!window.confirm('Bạn có chắc chắn muốn xóa giải pháp này? Thao tác này sẽ ẩn URL khỏi website.')) return;
    const originalSolutions = [...solutions];
    setSolutions((prev) => prev.filter((s) => s.id !== id && s.slug !== id));
    try {
      let authToken = await ensureValidToken();
      try {
        await deleteAdminSolution(id, authToken);
      } catch (err: any) {
        if (err.message?.includes('401')) {
          authToken = await forceReLogin();
          await deleteAdminSolution(id, authToken);
        } else {
          throw err;
        }
      }
      setRevalidateStatus('✅ Đã xóa giải pháp thành công khỏi cơ sở dữ liệu');
      notifyDockUpdated();
      fetchSolutionsList(authToken);
    } catch (err: any) {
      setSolutions(originalSolutions);
      setRevalidateStatus(`❌ Lỗi xóa giải pháp: ${err.message || 'Lỗi máy chủ'}`);
    }
  };

  const handleSaveSolution = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSolution) return;
    if (!editingSolution.title?.trim() && !editingSolution.english?.title?.trim()) {
      setRevalidateStatus('❌ Vui lòng nhập tiêu đề giải pháp (Tiếng Việt hoặc English).');
      return;
    }
    setSavingSolution(true);

    const parsedBenefits = solutionBenefitsText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const parts = line.split('|');
        return {
          title: (parts[0] || '').trim(),
          desc: (parts[1] || '').trim(),
        };
      });

    const parsedEquipment = solutionEquipmentText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const parts = line.split('|');
        return {
          name: (parts[0] || '').trim(),
          brand: (parts[1] || '').trim(),
          warranty: (parts[2] || '').trim(),
        };
      });

    const parsedProcess = solutionProcessText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line, idx) => {
        const parts = line.split('|');
        const stepNum = parseInt((parts[0] || '').trim(), 10) || idx + 1;
        return {
          step: stepNum,
          title: (parts[1] || parts[0] || '').trim(),
          desc: (parts[2] || parts[1] || '').trim(),
        };
      });

    const payload: DetailedSolution = {
      ...editingSolution,
      benefits: parsedBenefits.length > 0 ? parsedBenefits : editingSolution.benefits,
      equipmentList: parsedEquipment.length > 0 ? parsedEquipment : editingSolution.equipmentList,
      processSteps: parsedProcess.length > 0 ? parsedProcess : editingSolution.processSteps,
    };

    const originalSolutions = [...solutions];
    try {
      let authToken = await ensureValidToken();
      if (isNewSolution) {
        let res;
        try {
          res = await createAdminSolution(payload, authToken);
        } catch (err: any) {
          if (err.message?.includes('401')) {
            authToken = await forceReLogin();
            res = await createAdminSolution(payload, authToken);
          } else {
            throw err;
          }
        }
        const created = res?.data || payload;
        setSolutions((prev) => [...prev, created]);
        setRevalidateStatus(`✅ Đã tạo mới giải pháp "${payload.title}" thành công!`);
      } else {
        const targetId = payload.id || payload.slug;
        let res;
        try {
          res = await updateAdminSolution(targetId, payload, authToken);
        } catch (err: any) {
          if (err.message?.includes('401')) {
            authToken = await forceReLogin();
            res = await updateAdminSolution(targetId, payload, authToken);
          } else {
            throw err;
          }
        }
        const updated = res?.data || payload;
        setSolutions((prev) =>
          prev.map((s) => (s.id === updated.id || s.slug === updated.slug ? updated : s))
        );
        setRevalidateStatus(`✅ Đã cập nhật giải pháp "${payload.title}" thành công!`);
      }
      setEditingSolution(null);
      notifyDockUpdated();
      fetchSolutionsList(authToken);
    } catch (err: any) {
      setSolutions(originalSolutions);
      setRevalidateStatus(`❌ Lỗi lưu giải pháp: ${err.message || 'Lỗi máy chủ'}`);
    } finally {
      setSavingSolution(false);
    }
  };

  // ---------------- Handlers for Products (CRUD) ----------------
  const handleOpenAddProduct = () => {
    setIsNewProduct(true);
    setEditingProduct({
      id: `prod_${Date.now()}`,
      sku: '',
      slug: '',
      name: '',
      summary: '',
      status: 'published',
      coverMediaUrl: '/images/designs/san-pham-1.png',
      capacityW: 550,
      warrantyYears: 12,
      tier: 'Tier 1 Bloomberg',
      priceEstimate: '',
      priceMin: null,
      priceMax: null,
      originalPrice: null,
      salePrice: null,
      consultUrl: null,
      category: catalogCategories[0] ?? {
        id: 'cat_panels',
        name: 'Tấm Pin NLMT',
        slug: 'tam-pin-nang-luong',
      },
      brand: catalogBrands[0] ?? {
        id: 'brand_cs',
        name: 'Canadian Solar',
        slug: 'canadian-solar',
      },
    });
  };

  const handleCreateQuickBrand = async () => {
    const trimmedName = quickBrandName.trim();
    if (!trimmedName) {
      setQuickBrandError('Vui lòng nhập tên hãng sản xuất.');
      return;
    }
    setSavingQuickBrand(true);
    setQuickBrandError('');
    try {
      let authToken = await ensureValidToken();
      const sendReq = (tok: string) =>
        fetch('/api/v1/admin/brands', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${tok}`,
          },
          body: JSON.stringify({
            name: trimmedName,
            origin: quickBrandOrigin.trim(),
            logoUrl: quickBrandLogoUrl.trim() || undefined,
            logoMediaId: quickBrandLogoId || undefined,
          }),
        });
      let res = await sendReq(authToken);
      if (res.status === 401) {
        authToken = await forceReLogin();
        res = await sendReq(authToken);
      }
      const json = await res.json();
      if (!res.ok || !json?.data?.id) {
        setQuickBrandError(json?.error?.message || 'Không thể tạo hãng mới.');
        return;
      }
      const created = {
        id: String(json.data.id),
        slug: String(json.data.slug || ''),
        name: String(json.data.name || trimmedName),
      };
      setCatalogBrands((prev) =>
        [...prev.filter((b) => b.id !== created.id), created].sort((a, b) => a.name.localeCompare(b.name))
      );
      setEditingProduct((curr) =>
        curr
          ? {
              ...curr,
              brand: created,
              brandName: created.name,
            }
          : curr
      );
      setQuickBrandName('');
      setQuickBrandOrigin('');
      setQuickBrandLogoUrl('');
      setQuickBrandLogoId(undefined);
      setShowQuickBrand(false);
      setGlobalQuickCreate(null);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('bmsolar-catalog-taxonomy-updated'));
      }
      setRevalidateStatus(`Đã thêm thương hiệu "${created.name}" thành công.`);
    } catch {
      setQuickBrandError('Lỗi kết nối máy chủ khi tạo hãng.');
    } finally {
      setSavingQuickBrand(false);
    }
  };

  const handleCreateQuickCategory = async () => {
    const trimmedName = quickCategoryName.trim();
    if (!trimmedName) {
      setQuickCategoryError('Vui lòng nhập tên danh mục sản phẩm.');
      return;
    }
    setSavingQuickCategory(true);
    setQuickCategoryError('');
    try {
      let authToken = await ensureValidToken();
      const sendReq = (tok: string) =>
        fetch('/api/v1/admin/product-categories', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${tok}`,
          },
          body: JSON.stringify({
            name: trimmedName,
            slug: quickCategorySlug.trim(),
            description: quickCategoryDesc.trim() || null,
            sortOrder: (catalogCategories.length + 1) * 10,
            status: 'published',
          }),
        });
      let res = await sendReq(authToken);
      if (res.status === 401) {
        authToken = await forceReLogin();
        res = await sendReq(authToken);
      }
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.data?.id) {
        setQuickCategoryError(json?.error?.message || 'Không thể tạo danh mục mới.');
        return;
      }
      const created = {
        id: String(json.data.id),
        slug: String(json.data.slug || ''),
        name: String(json.data.name || trimmedName),
      };
      setCatalogCategories((prev) => [...prev.filter((c) => c.id !== created.id), created]);
      setEditingProduct((curr) => (curr ? { ...curr, category: created } : curr));
      setQuickCategoryName('');
      setQuickCategorySlug('');
      setQuickCategoryDesc('');
      setShowQuickCategory(false);
      setGlobalQuickCreate(null);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('bmsolar-catalog-taxonomy-updated'));
      }
      setRevalidateStatus(`Đã thêm danh mục "${created.name}" thành công.`);
    } catch {
      setQuickCategoryError('Lỗi kết nối máy chủ khi tạo danh mục.');
    } finally {
      setSavingQuickCategory(false);
    }
  };

  const handleOpenEditProduct = (prod: ProductCard) => {
    setIsNewProduct(false);
    const rows: unknown = 'media' in prod ? prod.media : undefined;
    const mediaIds = Array.isArray(rows) ? rows.flatMap((row: unknown) =>
      row && typeof row === 'object' && 'mediaId' in row && typeof row.mediaId === 'string' ? [row.mediaId] : []) : prod.mediaIds;
    const brandIds = Array.from(
      new Set([
        ...(prod.brand?.id ? [prod.brand.id] : []),
        ...(Array.isArray(prod.brandIds) ? prod.brandIds : []),
        ...(Array.isArray(prod.productBrands) ? prod.productBrands.map((pb) => pb.brandId) : []),
      ].filter(Boolean))
    );
    setEditingProduct({ ...prod, mediaIds, brandIds });
  };

  const handleDeleteProduct = async (id: string) => {
    if (!window.confirm('Bạn có chắc chắn muốn xóa thiết bị này khỏi danh mục sản phẩm?')) return;
    const originalProducts = [...products];
    setProducts((prev) => prev.filter((p) => p.id !== id));
    try {
      let authToken = await ensureValidToken();
      try {
        await deleteAdminProduct(id, authToken);
      } catch (err: any) {
        if (err.message?.includes('401')) {
          authToken = await forceReLogin();
          await deleteAdminProduct(id, authToken);
        } else {
          throw err;
        }
      }
      setRevalidateStatus('✅ Đã xóa thiết bị khỏi danh mục thành công');
      notifyDockUpdated();
      fetchProductsList(authToken);
    } catch (err: any) {
      setProducts(originalProducts);
      setRevalidateStatus(`❌ Lỗi xóa thiết bị: ${err.message || 'Lỗi máy chủ'}`);
    }
  };

  const handleTogglePublishProduct = async (prod: ProductCard) => {
    const newStatus = prod.status === 'published' ? 'draft' : 'published';
    const updated = { ...prod, status: newStatus };
    const originalProducts = [...products];
    setProducts((prev) => prev.map((p) => (p.id === prod.id ? updated : p)));
    try {
      let authToken = await ensureValidToken();
      try {
        await togglePublishAdminProduct(prod.id, newStatus === 'published', authToken);
      } catch (err: any) {
        if (err.message?.includes('401')) {
          authToken = await forceReLogin();
          await togglePublishAdminProduct(prod.id, newStatus === 'published', authToken);
        } else {
          throw err;
        }
      }
      setRevalidateStatus(`✅ Đã chuyển sản phẩm "${prod.name}" sang ${newStatus === 'published' ? 'Đang bán (Published)' : 'Bản nháp (Draft)'}`);
      notifyDockUpdated();
      fetchProductsList(authToken);
    } catch (err: any) {
      setProducts(originalProducts);
      setRevalidateStatus(`❌ Lỗi chuyển trạng thái sản phẩm: ${err.message || 'Lỗi máy chủ'}`);
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;
    if (!editingProduct.name?.trim() && !editingProduct.english?.title?.trim()) {
      setRevalidateStatus('❌ Vui lòng nhập tên thiết bị (Tiếng Việt hoặc English).');
      return;
    }
    const normalizedBrandIds = Array.from(
      new Set([
        ...(editingProduct.brand?.id ? [editingProduct.brand.id] : []),
        ...(Array.isArray(editingProduct.brandIds) ? editingProduct.brandIds : []),
      ].filter(Boolean))
    );
    if (normalizedBrandIds.length === 0) {
      setRevalidateStatus('❌ Sản phẩm phải thuộc ít nhất 1 thương hiệu — hãy chọn hoặc bấm "+ Thêm hãng mới".');
      setShowQuickBrand(true);
      return;
    }
    const productPayload: ProductCard = {
      ...editingProduct,
      brandIds: normalizedBrandIds,
    };
    const pricingError = validateProductPricing({
      priceMin: editingProduct.priceMin,
      priceMax: editingProduct.priceMax,
      originalPrice: editingProduct.originalPrice,
      salePrice: editingProduct.salePrice,
    });
    if (pricingError) {
      setRevalidateStatus(`❌ ${pricingError}`);
      return;
    }
    const consultUrlError = validateConsultUrl(editingProduct.consultUrl);
    if (consultUrlError) {
      setRevalidateStatus(`❌ ${consultUrlError}`);
      return;
    }
    setSavingProduct(true);
    const originalProducts = [...products];
    try {
      let authToken = await ensureValidToken();
      if (isNewProduct) {
        let res;
        try {
          res = await createAdminProduct(productPayload, authToken);
        } catch (err: any) {
          if (err.message?.includes('401')) {
            authToken = await forceReLogin();
            res = await createAdminProduct(productPayload, authToken);
          } else {
            throw err;
          }
        }
        const created = res?.data || productPayload;
        setProducts((prev) => [created, ...prev.filter((p) => p.id !== created.id)]);
        setRevalidateStatus(`✅ Đã thêm thiết bị mới "${editingProduct.name}" thành công!`);
      } else {
        let res;
        try {
          res = await updateAdminProduct(editingProduct.id, productPayload, authToken);
        } catch (err: any) {
          if (err.message?.includes('401')) {
            authToken = await forceReLogin();
            res = await updateAdminProduct(editingProduct.id, productPayload, authToken);
          } else {
            throw err;
          }
        }
        const updated = res?.data || productPayload;
        setProducts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
        setRevalidateStatus(`✅ Đã cập nhật thiết bị "${editingProduct.name}" thành công!`);
      }
      setEditingProduct(null);
      notifyDockUpdated();
      fetchProductsList(authToken);
    } catch (err: any) {
      setProducts(originalProducts);
      setRevalidateStatus(`❌ Lỗi lưu thiết bị: ${err.message || 'Lỗi máy chủ'}`);
    } finally {
      setSavingProduct(false);
    }
  };

  // ---------------- Handlers for Projects (CRUD) ----------------
  const handleOpenAddProject = () => {
    setIsNewProject(true);
    setProjectUseExternalUrl(false);
    setEditingProject({
      id: `proj_${Date.now()}`,
      slug: 'du-an-ap-mai-moi',
      title: 'Công Trình Điện Mặt Trời Áp Mái Tiêu Biểu',
      summary: 'Hệ thống điện mặt trời tiêu chuẩn cao cấp giúp khách hàng giảm 80% hóa đơn tiền điện.',
      externalUrl: '',
      coverMediaUrl: '/images/designs/du-an-1.png',
      completedAt: '2026-03-01',
      capacityKwp: 20.0,
      projectType: {
        id: 'pt_household',
        name: 'Hộ Gia Đình & Biệt Thự',
        slug: 'ho-gia-dinh',
      },
      province: {
        id: 'prov_bd',
        name: 'Bình Định',
        code: '77',
      },
    });
  };

  const handleOpenEditProject = (proj: ProjectItem) => {
    setIsNewProject(false);
    setProjectUseExternalUrl(Boolean(proj.externalUrl && proj.externalUrl.trim()));
    setEditingProject({ ...proj });
  };

  const handleDeleteProject = async (id: string) => {
    if (!window.confirm('Bạn có chắc chắn muốn xóa công trình này khỏi danh sách dự án?')) return;
    const originalProjects = [...projects];
    setProjects((prev) => prev.filter((p) => p.id !== id));
    try {
      let authToken = await ensureValidToken();
      try {
        await deleteAdminProject(id, authToken);
      } catch (err: any) {
        if (err.message?.includes('401')) {
          authToken = await forceReLogin();
          await deleteAdminProject(id, authToken);
        } else {
          throw err;
        }
      }
      setRevalidateStatus('✅ Đã xóa dự án thành công khỏi cơ sở dữ liệu');
      notifyDockUpdated();
      fetchProjectsList(authToken);
    } catch (err: any) {
      setProjects(originalProjects);
      setRevalidateStatus(`❌ Lỗi xóa dự án: ${err.message || 'Lỗi máy chủ'}`);
    }
  };

  const handleSaveProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProject) return;
    if (!editingProject.title?.trim() && !editingProject.english?.title?.trim()) {
      setRevalidateStatus('❌ Vui lòng nhập tên dự án (Tiếng Việt hoặc English).');
      return;
    }
    const trimmedExtUrl = (editingProject.externalUrl || '').trim();
    if (projectUseExternalUrl) {
      if (
        !trimmedExtUrl ||
        (!trimmedExtUrl.startsWith('https://') &&
          !trimmedExtUrl.startsWith('http://') &&
          !trimmedExtUrl.startsWith('/'))
      ) {
        setRevalidateStatus(
          '❌ Vui lòng nhập URL chuyển hướng hợp lệ (bắt đầu bằng https://, http:// hoặc /).'
        );
        return;
      }
    }
    const projectPayload: ProjectItem = {
      ...editingProject,
      externalUrl: projectUseExternalUrl ? trimmedExtUrl : null,
      bodyJson: projectUseExternalUrl ? undefined : editingProject.bodyJson,
    };
    setSavingProject(true);
    const originalProjects = [...projects];
    try {
      let authToken = await ensureValidToken();
      if (isNewProject) {
        let res;
        try {
          res = await createAdminProject(projectPayload, authToken);
        } catch (err: any) {
          if (err.message?.includes('401')) {
            authToken = await forceReLogin();
            res = await createAdminProject(projectPayload, authToken);
          } else {
            throw err;
          }
        }
        const created = res?.data || projectPayload;
        setProjects((prev) => [created, ...prev.filter((p) => p.id !== created.id)]);
        setRevalidateStatus(`✅ Đã thêm dự án mới "${projectPayload.title}" thành công!`);
      } else {
        let res;
        try {
          res = await updateAdminProject(projectPayload.id, projectPayload, authToken);
        } catch (err: any) {
          if (err.message?.includes('401')) {
            authToken = await forceReLogin();
            res = await updateAdminProject(projectPayload.id, projectPayload, authToken);
          } else {
            throw err;
          }
        }
        const updated = res?.data || projectPayload;
        setProjects((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
        setRevalidateStatus(`✅ Đã cập nhật dự án "${projectPayload.title}" thành công!`);
      }
      setEditingProject(null);
      notifyDockUpdated();
      fetchProjectsList(authToken);
    } catch (err: any) {
      setProjects(originalProjects);
      setRevalidateStatus(`❌ Lỗi lưu dự án: ${err.message || 'Lỗi máy chủ'}`);
    } finally {
      setSavingProject(false);
    }
  };

  // ---------------- Handlers for Articles (CRUD) ----------------
  const handleOpenAddArticle = () => {
    setIsNewArticle(true);
    setEditingArticle({
      id: `art_${Date.now()}`,
      slug: 'bai-viet-cam-nang-moi',
      title: 'Cẩm Nang Tiết Kiệm Điện Mặt Trời Mới Nhất 2026',
      excerpt: 'Hướng dẫn lựa chọn công suất tấm pin và phương án hòa lưới bám tải tối ưu tài chính.',
      coverMediaUrl: '/images/designs/tin-tuc-1.png',
      publishedAt: new Date().toISOString(),
      category: 'Giải Pháp & Kỹ Thuật',
      readTimeMinutes: 5,
    });
  };

  const handleOpenEditArticle = (art: ArticleItem) => {
    setIsNewArticle(false);
    setEditingArticle({ ...art });
  };

  const handleDeleteArticle = async (id: string) => {
    if (!window.confirm('Bạn có chắc chắn muốn xóa bài viết này?')) return;
    const originalArticles = [...articles];
    setArticles((prev) => prev.filter((a) => a.id !== id));
    try {
      let authToken = await ensureValidToken();
      try {
        await deleteAdminArticle(id, authToken);
      } catch (err: any) {
        if (err.message?.includes('401')) {
          authToken = await forceReLogin();
          await deleteAdminArticle(id, authToken);
        } else {
          throw err;
        }
      }
      setRevalidateStatus('✅ Đã xóa bài viết thành công khỏi cơ sở dữ liệu');
      notifyDockUpdated();
      fetchArticlesList(authToken);
    } catch (err: any) {
      setArticles(originalArticles);
      setRevalidateStatus(`❌ Lỗi xóa bài viết: ${err.message || 'Lỗi máy chủ'}`);
    }
  };

  const handleSaveArticle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingArticle) return;
    if (!editingArticle.title?.trim() && !editingArticle.english?.title?.trim()) {
      setRevalidateStatus('❌ Vui lòng nhập tiêu đề bài viết (Tiếng Việt hoặc English).');
      return;
    }
    setSavingArticle(true);
    const originalArticles = [...articles];
    try {
      let authToken = await ensureValidToken();
      if (isNewArticle) {
        let res;
        try {
          res = await createAdminArticle(editingArticle, authToken);
        } catch (err: any) {
          if (err.message?.includes('401')) {
            authToken = await forceReLogin();
            res = await createAdminArticle(editingArticle, authToken);
          } else {
            throw err;
          }
        }
        const created = res?.data || editingArticle;
        setArticles((prev) => [created, ...prev.filter((a) => a.id !== created.id)]);
        setRevalidateStatus(`✅ Đã thêm bài viết mới "${editingArticle.title}" thành công!`);
      } else {
        let res;
        try {
          res = await updateAdminArticle(editingArticle.id, editingArticle, authToken);
        } catch (err: any) {
          if (err.message?.includes('401')) {
            authToken = await forceReLogin();
            res = await updateAdminArticle(editingArticle.id, editingArticle, authToken);
          } else {
            throw err;
          }
        }
        const updated = res?.data || editingArticle;
        setArticles((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
        setRevalidateStatus(`✅ Đã cập nhật bài viết "${editingArticle.title}" thành công!`);
      }
      setEditingArticle(null);
      notifyDockUpdated();
      fetchArticlesList(authToken);
    } catch (err: any) {
      setArticles(originalArticles);
      setRevalidateStatus(`❌ Lỗi lưu bài viết: ${err.message || 'Lỗi máy chủ'}`);
    } finally {
      setSavingArticle(false);
    }
  };

  // ---------------- Filtered Data Computations ----------------
  const filteredLeads = useMemo(() => {
    return leads.filter((l) => {
      const matchSearch =
        l.fullName.toLowerCase().includes(searchLead.toLowerCase()) ||
        l.phone.includes(searchLead) ||
        l.address.toLowerCase().includes(searchLead.toLowerCase());
      const matchStatus = statusFilter === 'all' || l.status === statusFilter;
      const matchBranch = branchFilter === 'all' || (l.branchId && l.branchId === branchFilter);
      return matchSearch && matchStatus && matchBranch;
    });
  }, [leads, searchLead, statusFilter, branchFilter]);

  const filteredBranches = useMemo(() => {
    return branches.filter((b) => {
      const q = searchBranch.toLowerCase();
      const matchSearch =
        b.name.toLowerCase().includes(q) ||
        b.code.toLowerCase().includes(q) ||
        b.streetAddress.toLowerCase().includes(q) ||
        (b.provinceName && b.provinceName.toLowerCase().includes(q)) ||
        (b.phone && b.phone.toLowerCase().includes(q)) ||
        (b.email && b.email.toLowerCase().includes(q));
      const matchStatus =
        branchStatusFilter === 'all' || (branchStatusFilter === 'active' ? b.isActive : !b.isActive);
      const matchType =
        branchTypeFilter === 'all' ||
        (branchTypeFilter === 'hq' ? b.isHeadquarters : !b.isHeadquarters);
      return matchSearch && matchStatus && matchType;
    });
  }, [branches, searchBranch, branchStatusFilter, branchTypeFilter]);

  const isDraftItem = (status?: string | null) =>
    typeof status === 'string' && status.trim().toLowerCase() === 'draft';

  const publishedSolutionsCount = useMemo(
    () => solutions.filter((s) => !isDraftItem(s.status)).length,
    [solutions]
  );
  const draftSolutionsCount = useMemo(
    () => solutions.filter((s) => isDraftItem(s.status)).length,
    [solutions]
  );

  const filteredSolutions = useMemo(() => {
    const q = searchSolution.trim().toLowerCase();
    return solutions.filter((s) => {
      const matchSearch =
        !q ||
        s.title.toLowerCase().includes(q) ||
        (s.subtitle || '').toLowerCase().includes(q) ||
        (s.capacityRange || '').toLowerCase().includes(q);
      const matchAud = solutionAudienceFilter === 'all' || s.audienceCode === solutionAudienceFilter;
      const matchStatus = solutionStatusFilter === 'draft' ? isDraftItem(s.status) : !isDraftItem(s.status);
      return matchSearch && matchAud && matchStatus;
    });
  }, [solutions, searchSolution, solutionAudienceFilter, solutionStatusFilter]);

  const publishedProductsCount = useMemo(
    () => products.filter((p) => !isDraftItem(p.status)).length,
    [products]
  );
  const draftProductsCount = useMemo(
    () => products.filter((p) => isDraftItem(p.status)).length,
    [products]
  );

  const filteredProducts = useMemo(() => {
    const list = products.filter((p) => {
      const matchSearch =
        p.name.toLowerCase().includes(searchProduct.toLowerCase()) ||
        p.sku.toLowerCase().includes(searchProduct.toLowerCase()) ||
        (p.brand?.name && p.brand.name.toLowerCase().includes(searchProduct.toLowerCase()));
      const matchCat =
        productCategoryFilter === 'all' || (p.category && p.category.slug === productCategoryFilter);
      const matchBrand =
        productBrandFilter === 'all' ||
        Boolean(
          (p.brand && (p.brand.id === productBrandFilter || p.brand.slug === productBrandFilter)) ||
            p.brandIds?.includes(productBrandFilter) ||
            p.productBrands?.some((pb) => pb.brandId === productBrandFilter)
        );
      const matchPriceTier =
        productPriceTierFilter === 'all' || productMatchesPriceTier(p, productPriceTierFilter);
      const matchStatus = productStatusFilter === 'draft' ? isDraftItem(p.status) : !isDraftItem(p.status);
      return matchSearch && matchCat && matchBrand && matchPriceTier && matchStatus;
    });
    if (productSort === 'name_asc') return [...list].sort((a, b) => a.name.localeCompare(b.name, 'vi'));
    if (productSort === 'name_desc') return [...list].sort((a, b) => b.name.localeCompare(a.name, 'vi'));
    if (productSort === 'price_asc') {
      const val = (p: ProductCard) => p.salePrice ?? p.priceMin ?? p.originalPrice ?? p.priceMax ?? Number.MAX_SAFE_INTEGER;
      return [...list].sort((a, b) => val(a) - val(b));
    }
    if (productSort === 'price_desc') {
      const val = (p: ProductCard) => p.salePrice ?? p.priceMax ?? p.priceMin ?? p.originalPrice ?? -1;
      return [...list].sort((a, b) => val(b) - val(a));
    }
    return list;
  }, [products, searchProduct, productCategoryFilter, productBrandFilter, productPriceTierFilter, productStatusFilter, productSort]);

  const hiddenBrandIdSet = useMemo(
    () => new Set(catalogBrands.filter((b) => b.isActive === false).map((b) => b.id)),
    [catalogBrands]
  );

  const publishedProjectsCount = useMemo(
    () => projects.filter((p) => !isDraftItem(p.status)).length,
    [projects]
  );
  const draftProjectsCount = useMemo(
    () => projects.filter((p) => isDraftItem(p.status)).length,
    [projects]
  );

  const filteredProjects = useMemo(() => {
    return projects.filter((p) => {
      const matchSearch =
        p.title.toLowerCase().includes(searchProject.toLowerCase()) ||
        (p.province?.name && p.province.name.toLowerCase().includes(searchProject.toLowerCase()));
      const matchType =
        projectTypeFilter === 'all' || (p.projectType && p.projectType.slug === projectTypeFilter);
      const matchStatus = projectStatusFilter === 'draft' ? isDraftItem(p.status) : !isDraftItem(p.status);
      return matchSearch && matchType && matchStatus;
    });
  }, [projects, searchProject, projectTypeFilter, projectStatusFilter]);

  const publishedArticlesCount = useMemo(
    () => articles.filter((a) => !isDraftItem(a.status)).length,
    [articles]
  );
  const draftArticlesCount = useMemo(
    () => articles.filter((a) => isDraftItem(a.status)).length,
    [articles]
  );

  const filteredArticles = useMemo(() => {
    return articles.filter((a) => {
      const matchSearch = a.title.toLowerCase().includes(searchArticle.toLowerCase());
      const matchCat = articleCategoryFilter === 'all' || a.category === articleCategoryFilter;
      const matchStatus = articleStatusFilter === 'draft' ? isDraftItem(a.status) : !isDraftItem(a.status);
      return matchSearch && matchCat && matchStatus;
    });
  }, [articles, searchArticle, articleCategoryFilter, articleStatusFilter]);

  const displayedChannels = useMemo(() => {
    const q = searchChannel.trim().toLowerCase();
    return channels.filter((c) => {
      const matchScope =
        channelViewScope === 'global'
          ? !c.branchId
          : channelViewScope === 'branch'
            ? Boolean(c.branchId)
            : true;
      const matchSearch =
        !q ||
        c.label.toLowerCase().includes(q) ||
        c.target.toLowerCase().includes(q) ||
        (c.formatted || '').toLowerCase().includes(q) ||
        c.type.toLowerCase().includes(q);
      const matchType = channelTypeFilter === 'all' || c.type === channelTypeFilter;
      const matchEnabled =
        channelEnabledFilter === 'all' ||
        (channelEnabledFilter === 'enabled' ? c.enabled : !c.enabled);
      return matchScope && matchSearch && matchType && matchEnabled;
    });
  }, [channels, channelViewScope, searchChannel, channelTypeFilter, channelEnabledFilter]);

  // Unified client pagination across all Admin list tabs
  const leadsPagination = useAdminPagination(filteredLeads, 20);
  const branchesPagination = useAdminPagination(filteredBranches, 12);
  const solutionsPagination = useAdminPagination(filteredSolutions, 12);
  const channelsPagination = useAdminPagination(displayedChannels, 20);
  const productsPagination = useAdminPagination(filteredProducts, 12);
  const projectsPagination = useAdminPagination(filteredProjects, 12);
  const articlesPagination = useAdminPagination(filteredArticles, 12);

  // Branded fullscreen loading screen while verifying Admin JWT session
  if (checkingSession) {
    return (
      <AdminLoadingScreen
        label="Đang mở trang quản trị BM SOLAR…"
        sublabel="Đang xác thực phiên đăng nhập và đồng bộ không gian làm việc"
        stageText="Đang xác thực phiên…"
      />
    );
  }

  if (!token) {
    return (
      <div className="fixed inset-0 z-50 bg-slate-900 flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
          <div className="bg-brand-primary p-6 text-center text-white relative">
            <div className="mx-auto mb-3 flex items-center justify-center">
              <Image
                src="/images/logo-footer.png"
                alt="BM SOLAR"
                width={150}
                height={45}
                className="h-10 w-auto object-contain"
              />
            </div>
            <h1 className="text-xl font-bold tracking-tight">HỆ THỐNG QUẢN TRỊ BM SOLAR</h1>
            <p className="text-xs text-white/80 mt-1">Cổng điều hành CRM, Danh mục thiết bị & CMS B2B</p>
          </div>

          <form onSubmit={handleLogin} autoComplete="off" className="p-6 space-y-4">
            {loginError && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{loginError}</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                Tài khoản Email Quản trị
              </label>
              <input
                type="email"
                name="admin_login_email"
                autoComplete="off"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary focus:border-brand-primary text-slate-800"
                placeholder="Nhập email quản trị"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                Mật khẩu (Argon2id Hash)
              </label>
              <input
                type="password"
                name="admin_login_password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary focus:border-brand-primary text-slate-800"
                placeholder="••••••••••••"
              />
            </div>

            <button
              type="submit"
              disabled={loginLoading}
              className="w-full py-3 px-4 rounded-lg bg-gradient-to-r from-brand-primary to-brand-navy text-white text-sm font-bold shadow-md hover:brightness-110 active:scale-[0.99] transition-all flex items-center justify-center gap-2"
            >
              {loginLoading ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Đang xác thực...</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4" />
                  <span>Đăng Nhập Quản Trị</span>
                </>
              )}
            </button>

            <div className="pt-2 text-center">
              <Link
                href="/"
                className="text-xs text-slate-500 hover:text-brand-primary flex items-center justify-center gap-1"
              >
                <span>← Trở về Trang chủ BM SOLAR</span>
              </Link>
            </div>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-100 flex flex-col overflow-hidden text-slate-800 font-sans">
      {/* ==================== 1. REDESIGNED SLEEK ENTERPRISE HEADER ==================== */}
      <div className="relative z-30 shrink-0">
        {/* Top 2.5px Solar Brand Accent Line */}
        <div className="h-[2.5px] w-full bg-gradient-to-r from-[#FF6B19] via-[#0D4EA6] to-[#FF6B19]" />

        <header className="h-16 bg-gradient-to-r from-[#07182E] via-[#0B1E36] to-[#0D2E63] border-b border-white/10 px-4 sm:px-6 flex items-center justify-between text-white shadow-lg shadow-black/10">
          {/* Brand & Breadcrumb */}
          <div className="flex items-center gap-4">
            <Link href="/" className="flex items-center gap-3 group" title="Về trang chủ website">
              <Image
                src="/images/logo-footer.png"
                alt="BM SOLAR"
                width={130}
                height={36}
                priority
                className="h-7 sm:h-8 w-auto object-contain transition-transform group-hover:scale-105 drop-shadow-xs"
              />
              <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#FF6B19]/15 text-[#FF914D] border border-[#FF6B19]/35 uppercase tracking-wider backdrop-blur-xs shadow-xs">
                <span className="w-1.5 h-1.5 rounded-full bg-[#FF6B19] animate-pulse" />
                Console v3.2
              </span>
            </Link>

            <div className="hidden lg:flex items-center gap-2 text-xs pl-4 border-l border-white/15">
              <span className="font-medium text-white/50">Hệ Thống</span>
              <span className="text-white/30">/</span>
              <span className="font-bold text-white bg-white/10 border border-white/15 px-3 py-1 rounded-lg backdrop-blur-xs shadow-xs">
                {section === 'vault' ? 'Kho Ảnh & Lấy Link' : section === 'categories' ? 'Danh mục sản phẩm' : section === 'brands' ? 'Thương hiệu & Logo' : section === 'packages' ? 'Gói Trọn Gói (Hóa đơn)' : section === 'assistant' ? 'Trợ lý BM SOLAR' : section === 'navigation' ? 'Menu đầu trang' : section === 'seo' ? 'SEO & Index toàn trang' : section === 'account' ? 'Tài khoản của tôi' : section === 'banner' ? 'Banner trang chủ' : section === 'about' ? 'Giới thiệu' : section === 'media' ? 'Ảnh & nội dung' : TAB_TITLES[activeTab]}
              </span>
            </div>
          </div>

          {/* Live Backend & Action Buttons */}
          <div className="flex items-center gap-2 sm:gap-2.5">
            {/* Global Quick-Create Category & Brand (available on EVERY Admin page/tab) */}
            <button
              type="button"
              onClick={() => {
                setQuickCategoryError('');
                setGlobalQuickCreate('category');
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-white border border-white/15 transition-all active:scale-95"
              title="Tạo nhanh danh mục sản phẩm từ bất kỳ đâu"
            >
              <FolderTree className="w-3.5 h-3.5 text-sky-300" />
              <span className="hidden xl:inline">+ Danh mục</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setQuickBrandError('');
                setGlobalQuickCreate('brand');
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-white border border-white/15 transition-all active:scale-95"
              title="Tạo nhanh thương hiệu / hãng sản xuất từ bất kỳ đâu"
            >
              <Award className="w-3.5 h-3.5 text-amber-300" />
              <span className="hidden xl:inline">+ Thương hiệu</span>
            </button>
            {/* Server Connection Status Pill */}
            <div className="hidden md:inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 text-white/90 text-xs font-medium backdrop-blur-xs shadow-xs">
              {syncingData ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 text-amber-300 animate-spin" />
                  <span className="text-white/85">
                    Dữ liệu <strong className="text-amber-200 font-semibold">Đang đồng bộ…</strong>
                  </span>
                </>
              ) : (
                <>
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                  </span>
                  <Database className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="text-white/80">
                    Dịch vụ dữ liệu <strong className="text-emerald-300 font-semibold">Kết nối ổn định</strong>
                  </span>
                </>
              )}
            </div>
            {/* Purge Cache Button */}
            <button
              onClick={triggerRevalidate}
              disabled={isRevalidating}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-white/90 hover:text-white border border-white/15 hover:border-white/25 transition-all shadow-xs active:scale-95 disabled:opacity-50"
              title="Làm mới bộ nhớ đệm SSG Next.js"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-[#FF914D] ${isRevalidating ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Làm Mới Cache</span>
            </button>

            {/* External Link to Website */}
            <Link
              href="/"
              target="_blank"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-[#FF6B19] to-[#FF853E] hover:from-[#ea5d0f] hover:to-[#FF6B19] text-xs font-bold text-white border border-orange-400/30 shadow-sm shadow-orange-950/30 transition-all active:scale-95"
            >
              <ExternalLink className="w-3.5 h-3.5 text-white" />
              <span className="hidden sm:inline">Xem Website</span>
            </Link>

            {/* Profile & Logout */}
            <div className="flex items-center gap-2 pl-3 border-l border-white/15">
              <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-[#0D4EA6] to-[#1E6BDB] text-white border border-white/25 flex items-center justify-center font-extrabold text-xs shadow-xs">
                AD
              </div>
              <div className="hidden xl:block text-left text-xs leading-tight">
                <p className="font-bold text-white">Admin BM SOLAR</p>
                {accountEmail && <p className="text-[10px] text-white/50">{accountEmail}</p>}
              </div>
              <button
                onClick={handleLogout}
                className="p-1.5 sm:px-2.5 sm:py-1.5 rounded-lg bg-white/5 hover:bg-red-500/20 text-white/70 hover:text-red-300 border border-white/10 hover:border-red-500/30 text-xs font-semibold transition-all flex items-center gap-1 active:scale-95"
                title="Đăng xuất khỏi bảng điều khiển"
              >
                <LogOut className="w-4 h-4 text-red-400" />
                <span className="hidden sm:inline">Thoát</span>
              </button>
            </div>
          </div>
        </header>
      </div>

      {/* ==================== 2. MAIN LAYOUT CONTAINER ==================== */}
      <div className="flex-1 flex min-h-0 flex-col overflow-hidden md:flex-row">
        {/* SIDEBAR NAVIGATION */}
        <aside className="max-h-48 w-full bg-white border-r border-slate-200 flex flex-col shrink-0 select-none shadow-xs md:max-h-none md:w-[272px]">
          <div className="p-4 border-b border-slate-100">
            <p className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Bảng Điều Hành</p>
            <p className="text-sm font-extrabold text-slate-900 mt-0.5">BMSOLAR Admin Console</p>
          </div>

          <nav className="p-3 space-y-1 flex-1 overflow-y-auto">
            <AdminContentNavigation current={section} />
            <p className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">Quản trị vận hành</p>
            {/* Dashboard */}
            <button
              onClick={() => selectTab("dashboard")}
              aria-current={!section && activeTab === "dashboard" ? "page" : undefined}
              className={`w-full min-h-[40px] flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold transition-all text-left ${
                !section && activeTab === 'dashboard'
                  ? 'bg-brand-primary text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <TrendingUp className="w-4 h-4 shrink-0" />
              <span className="min-w-0 flex-1 truncate">Tổng Quan & KPIs</span>
            </button>

            {/* Leads */}
            <button
              onClick={() => selectTab("leads")}
              aria-current={!section && activeTab === "leads" ? "page" : undefined}
              className={`w-full min-h-[40px] flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-bold transition-all text-left ${
                !section && activeTab === 'leads'
                  ? 'bg-brand-primary text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <div className="flex min-w-0 flex-1 items-center gap-2.5">
                <Users className="w-4 h-4 shrink-0" />
                <span className="truncate">Leads Tư Vấn</span>
              </div>
              <span
                className={`shrink-0 whitespace-nowrap tabular-nums px-2 py-0.5 rounded-full text-[11px] font-extrabold leading-none ${
                  !section && activeTab === 'leads'
                    ? 'bg-white text-brand-primary'
                    : 'bg-[#FF6B19] text-white shadow-xs'
                }`}
              >
                {leads.filter((l) => l.status === 'new').length} mới
              </span>
            </button>

            {/* Solutions */}
            <button
              onClick={() => selectTab("solutions")}
              aria-current={!section && activeTab === "solutions" ? "page" : undefined}
              className={`w-full min-h-[40px] flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-bold transition-all text-left ${
                !section && activeTab === 'solutions'
                  ? 'bg-brand-primary text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <div className="flex min-w-0 flex-1 items-center gap-2.5">
                <Compass className="w-4 h-4 shrink-0" />
                <span className="truncate">Quản Lý Giải Pháp</span>
              </div>
              <span
                className={`shrink-0 whitespace-nowrap tabular-nums px-2 py-0.5 rounded-full text-[11px] font-bold leading-none ${
                  !section && activeTab === 'solutions'
                    ? 'bg-white text-brand-primary'
                    : 'bg-blue-100 text-blue-800'
                }`}
              >
                {solutions.length}
              </span>
            </button>

            {/* Branches (NEW CRUD + BULK) */}
            <button
              onClick={() => selectTab("branches")}
              aria-current={!section && activeTab === "branches" ? "page" : undefined}
              className={`w-full min-h-[40px] flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-bold transition-all text-left ${
                !section && activeTab === 'branches'
                  ? 'bg-brand-primary text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <div className="flex min-w-0 flex-1 items-center gap-2.5">
                <Building2 className="w-4 h-4 shrink-0" />
                <span className="truncate">Quản Lý Chi Nhánh</span>
              </div>
              <span
                className={`shrink-0 whitespace-nowrap tabular-nums px-2 py-0.5 rounded-full text-[11px] font-bold leading-none ${
                  !section && activeTab === 'branches'
                    ? 'bg-white text-brand-primary'
                    : 'bg-indigo-100 text-indigo-800'
                }`}
              >
                {branches.length}
              </span>
            </button>

            {/* Social Dock */}
            <button
              onClick={() => selectTab("social")}
              aria-current={!section && activeTab === "social" ? "page" : undefined}
              className={`w-full min-h-[40px] flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-bold transition-all text-left ${
                !section && activeTab === 'social'
                  ? 'bg-brand-primary text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <div className="flex min-w-0 flex-1 items-center gap-2.5">
                <PhoneCall className="w-4 h-4 shrink-0" />
                <span className="truncate">Social & Hotline</span>
              </div>
              <span
                className={`shrink-0 whitespace-nowrap tabular-nums px-2 py-0.5 rounded-full text-[11px] font-bold leading-none ${
                  !section && activeTab === 'social'
                    ? 'bg-white text-brand-primary'
                    : 'bg-emerald-100 text-emerald-800'
                }`}
              >
                {enabledGlobalCount}/{globalChannels.length}
              </span>
            </button>

            {/* Products (CRUD) */}
            <button
              onClick={() => selectTab("products")}
              aria-current={!section && activeTab === "products" ? "page" : undefined}
              className={`w-full min-h-[40px] flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-bold transition-all text-left ${
                !section && activeTab === 'products'
                  ? 'bg-brand-primary text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <div className="flex min-w-0 flex-1 items-center gap-2.5">
                <Package className="w-4 h-4 shrink-0" />
                <span className="truncate">Danh Mục Thiết Bị</span>
              </div>
              <span
                className={`shrink-0 whitespace-nowrap tabular-nums px-2 py-0.5 rounded-full text-[11px] font-bold leading-none ${
                  !section && activeTab === 'products'
                    ? 'bg-white text-brand-primary'
                    : 'bg-slate-200 text-slate-800'
                }`}
              >
                {products.length}
              </span>
            </button>

            {/* Projects (CRUD) */}
            <button
              onClick={() => selectTab("projects")}
              aria-current={!section && activeTab === "projects" ? "page" : undefined}
              className={`w-full min-h-[40px] flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-bold transition-all text-left ${
                !section && activeTab === 'projects'
                  ? 'bg-brand-primary text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <div className="flex min-w-0 flex-1 items-center gap-2.5">
                <Layers className="w-4 h-4 shrink-0" />
                <span className="truncate">Dự Án Công Trình</span>
              </div>
              <span
                className={`shrink-0 whitespace-nowrap tabular-nums px-2 py-0.5 rounded-full text-[11px] font-bold leading-none ${
                  !section && activeTab === 'projects'
                    ? 'bg-white text-brand-primary'
                    : 'bg-slate-200 text-slate-800'
                }`}
              >
                {projects.length}
              </span>
            </button>

            {/* Articles (CRUD) */}
            <button
              onClick={() => selectTab("articles")}
              aria-current={!section && activeTab === "articles" ? "page" : undefined}
              className={`w-full min-h-[40px] flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-bold transition-all text-left ${
                !section && activeTab === 'articles'
                  ? 'bg-brand-primary text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <div className="flex min-w-0 flex-1 items-center gap-2.5">
                <FileText className="w-4 h-4 shrink-0" />
                <span className="truncate">Tin Tức & Cẩm Nang</span>
              </div>
              <span
                className={`shrink-0 whitespace-nowrap tabular-nums px-2 py-0.5 rounded-full text-[11px] font-bold leading-none ${
                  !section && activeTab === 'articles'
                    ? 'bg-white text-brand-primary'
                    : 'bg-slate-200 text-slate-800'
                }`}
              >
                {articles.length}
              </span>
            </button>

            {/* CMS Cache & Settings */}
            <button
              onClick={() => selectTab("settings")}
              aria-current={!section && activeTab === "settings" ? "page" : undefined}
              className={`w-full min-h-[40px] flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold transition-all text-left ${
                !section && activeTab === 'settings'
                  ? 'bg-brand-primary text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <RefreshCw className="w-4 h-4 shrink-0" />
              <span className="min-w-0 flex-1 truncate">CMS Cache & Trạng Thái</span>
            </button>
          </nav>

          <div className="p-3.5 border-t border-slate-100 bg-slate-50/80 text-[11px] text-slate-500">
            <p className="font-bold text-slate-700 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block" />
              <span>BM SOLAR Platform</span>
            </p>
            <p className="mt-0.5 text-slate-400">Phiên bản V3.2 • Full CRUD & Bulk APIs</p>
          </div>
        </aside>

        {/* CONTENT BODY */}
        <main className="min-w-0 flex-1 overflow-y-auto bg-slate-50 p-4 md:p-6">
          {section === 'vault' ? <AdminMediaVault getToken={ensureValidToken} /> : section === 'categories' ? <BrandAndPackageManager getToken={ensureValidToken} initialMode="categories" /> : section === 'brands' ? <BrandAndPackageManager getToken={ensureValidToken} initialMode="brands" /> : section === 'packages' ? <BrandAndPackageManager getToken={ensureValidToken} initialMode="packages" /> : section === 'assistant' ? <AssistantConfigManager getToken={ensureValidToken} /> : section === 'navigation' ? <NavigationEditor getToken={ensureValidToken} /> : section === 'seo' ? <KeywordResearch getToken={ensureValidToken} /> :
            section === 'account' ? <AccountEditor getToken={ensureValidToken} onSaved={profile => { setAccountEmail(profile.email); }} /> :
            section === 'banner' ? <HomeBannerEditor getToken={ensureValidToken} /> :
            section && <MediaManager key={section} aboutOnly={section === "about"} token={token} />}
          {/* Status Message Banner */}
          {revalidateStatus && (
            <div className="mb-5 p-3.5 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-900 flex items-center justify-between shadow-xs animate-in fade-in duration-200">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0" />
                <span className="font-semibold">{revalidateStatus}</span>
              </div>
              <button
                onClick={() => setRevalidateStatus(null)}
                className="text-blue-500 hover:text-blue-800 font-bold p-1"
              >
                ✕
              </button>
            </div>
          )}

          {/* ==================== TAB 1: DASHBOARD OVERVIEW ==================== */}
          {!section && activeTab === 'dashboard' && (
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-extrabold text-slate-900">Bảng Điều Khiển Tổng Quan</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Chỉ số hoạt động, yêu cầu tư vấn và tình trạng vận hành hệ thống
                </p>
              </div>

              {/* KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold text-slate-500 uppercase">Tổng Yêu Cầu Báo Giá</p>
                    <p className="text-2xl font-extrabold text-slate-900 mt-1">{leads.length}</p>
                    <p className="text-[11px] text-emerald-600 font-medium mt-1">↑ 100% tự động lưu vào CRM</p>
                  </div>
                  <div className="w-12 h-12 rounded-xl bg-brand-light text-brand-primary flex items-center justify-center">
                    <Users className="w-6 h-6" />
                  </div>
                </div>

                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold text-slate-500 uppercase">Khách Cần Gọi Ngay</p>
                    <p className="text-2xl font-extrabold text-[#FF6B19] mt-1">
                      {leads.filter((l) => l.status === 'new').length}
                    </p>
                    <p className="text-[11px] text-[#FF6B19] font-medium mt-1">Chờ liên hệ & khảo sát 3D</p>
                  </div>
                  <div className="w-12 h-12 rounded-xl bg-amber-50 text-[#FF6B19] flex items-center justify-center">
                    <Phone className="w-6 h-6" />
                  </div>
                </div>

                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold text-slate-500 uppercase">Hệ Thống Chi Nhánh</p>
                    <p className="text-2xl font-extrabold text-slate-900 mt-1">{branches.length}</p>
                    <p className="text-[11px] text-indigo-600 font-medium mt-1">Quy Nhơn & TP.HCM đang mở</p>
                  </div>
                  <div className="w-12 h-12 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                    <Building2 className="w-6 h-6" />
                  </div>
                </div>

                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold text-slate-500 uppercase">Dự Án Đã Thực Hiện</p>
                    <p className="text-2xl font-extrabold text-slate-900 mt-1">{projects.length}</p>
                    <p className="text-[11px] text-slate-400 mt-1">Bình Định, TP.HCM & Miền Nam</p>
                  </div>
                  <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                    <Layers className="w-6 h-6" />
                  </div>
                </div>
              </div>

              {/* Quick Navigation Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div
                  onClick={() => selectTab("branches")}
                  className="p-5 rounded-2xl bg-gradient-to-br from-white to-indigo-50/50 border border-indigo-100 hover:border-indigo-300 transition-all cursor-pointer shadow-xs group"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center">
                        <Building2 className="w-5 h-5 text-indigo-600" />
                      </div>
                      <div>
                        <h4 className="text-sm font-bold text-slate-900 group-hover:text-indigo-600 transition-colors">
                          Quản Lý {branches.length} Chi Nhánh
                        </h4>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Trụ sở Quy Nhơn & Chi nhánh Gò Vấp TP.HCM
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-400 group-hover:translate-x-1 transition-all" />
                  </div>
                </div>

                <div
                  onClick={() => selectTab("solutions")}
                  className="p-5 rounded-2xl bg-gradient-to-br from-white to-orange-50/50 border border-orange-100 hover:border-orange-300 transition-all cursor-pointer shadow-xs group"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-orange-100 text-brand-primary flex items-center justify-center">
                        <Compass className="w-5 h-5 text-[#FF6B19]" />
                      </div>
                      <div>
                        <h4 className="text-sm font-bold text-slate-900 group-hover:text-[#FF6B19] transition-colors">
                          Quản Lý 3 Giải Pháp ({solutions.length})
                        </h4>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Hộ gia đình • Doanh nghiệp • Nhà xưởng
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-400 group-hover:translate-x-1 transition-all" />
                  </div>
                </div>

                <div
                  onClick={() => selectTab("social")}
                  className="p-5 rounded-2xl bg-gradient-to-br from-white to-emerald-50/50 border border-emerald-100 hover:border-emerald-300 transition-all cursor-pointer shadow-xs group"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                        <PhoneCall className="w-5 h-5 text-emerald-600" />
                      </div>
                      <div>
                        <h4 className="text-sm font-bold text-slate-900 group-hover:text-emerald-600 transition-colors">
                          Social Dock ({enabledGlobalCount}/{globalChannels.length} nút nổi bật)
                        </h4>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Hotline • Zalo • Facebook • YouTube • Messenger
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-400 group-hover:translate-x-1 transition-all" />
                  </div>
                </div>
              </div>

              {/* Recent Leads Preview */}
              <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
                <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">Yêu Cầu Tư Vấn Mới Nhất</h3>
                    <p className="text-xs text-slate-500">Khách hàng vừa để lại thông tin trên website</p>
                  </div>
                  <button
                    onClick={() => selectTab("leads")}
                    className="text-xs font-bold text-brand-primary hover:underline flex items-center gap-1"
                  >
                    <span>Xem tất cả ({leads.length})</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="divide-y divide-slate-100">
                  {leads.slice(0, 3).map((lead) => (
                    <div
                      key={lead.id}
                      className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-bold text-slate-900">{lead.fullName}</p>
                          <span className="text-xs font-semibold text-brand-primary bg-brand-light px-2 py-0.5 rounded-full">
                            {lead.phone}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-1 flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-slate-400" />
                          <span>{lead.address}</span>
                          <span className="text-slate-300">•</span>
                          <span>{lead.roofType}</span>
                        </p>
                      </div>

                      <div className="flex items-center gap-3">
                        <span
                          className={`text-xs px-2.5 py-1 rounded-full font-semibold ${
                            lead.status === 'new'
                              ? 'bg-amber-100 text-amber-800'
                              : lead.status === 'won'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-blue-100 text-blue-800'
                          }`}
                        >
                          {lead.status === 'new'
                            ? 'Mới tiếp nhận'
                            : lead.status === 'won'
                            ? 'Đã chốt HĐ'
                            : lead.status === 'quoted'
                            ? 'Đã báo giá'
                            : 'Đang xử lý'}
                        </span>

                        <a
                          href={`tel:${lead.phone.replace(/\s+/g, '')}`}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1"
                        >
                          <Phone className="w-3.5 h-3.5" />
                          <span>Gọi ngay</span>
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ==================== TAB 2: LEADS CRM (FULL CRUD) ==================== */}
          {!section && activeTab === 'leads' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-extrabold text-slate-900">Quản Lý Yêu Cầu Tư Vấn & Báo Giá (CRM)</h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Dữ liệu thu thập tự động từ Form Báo Giá và tiếp nhận trực tiếp từ hotline
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => fetchLiveLeads(token || '')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 text-xs font-bold text-slate-700 shadow-xs"
                  >
                    <RefreshCw className="w-3.5 h-3.5 text-brand-primary" />
                    <span>Đồng bộ từ Backend</span>
                  </button>
                  <button
                    onClick={handleOpenAddLead}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FF6B19] hover:bg-[#ea5d0f] text-xs font-bold text-white shadow-md shadow-orange-500/20"
                  >
                    <Plus className="w-4 h-4" />
                    <span>+ Tiếp Nhận Khách Hàng Mới</span>
                  </button>
                </div>
              </div>

              {/* Filters */}
              <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row items-center gap-3">
                <div className="relative flex-1 w-full">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchLead}
                    onChange={(e) => setSearchLead(e.target.value)}
                    placeholder="Tìm theo tên khách hàng, số điện thoại, địa chỉ..."
                    className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-brand-primary"
                  />
                </div>

                <div className="flex items-center gap-2 w-full md:w-auto">
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-brand-primary"
                  >
                    <option value="all">Tất cả trạng thái</option>
                    <option value="new">Mới tiếp nhận</option>
                    <option value="contacted">Đã gọi điện</option>
                    <option value="surveying">Đang khảo sát 3D</option>
                    <option value="quoted">Đã gửi báo giá</option>
                    <option value="won">Chốt hợp đồng</option>
                    <option value="lost">Hủy tư vấn</option>
                  </select>

                  <select
                    value={branchFilter}
                    onChange={(e) => setBranchFilter(e.target.value)}
                    className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-brand-primary"
                  >
                    <option value="all">Tất cả chi nhánh</option>
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Bulk, Template, Export & Import Toolbar */}
              <AdminDataToolbar
                entity="leads"
                entityLabel="Leads Tư Vấn"
                getToken={ensureValidToken}
                allIds={filteredLeads.map((l) => l.id)}
                pageIds={leadsPagination.paginatedItems.map((l) => l.id)}
                selectedIds={selectedLeadIds}
                onSelectionChange={setSelectedLeadIds}
                bulkActions={[
                  { action: 'set_status', status: 'contacted', label: 'Đã gọi điện', tone: 'primary' },
                  { action: 'set_status', status: 'won', label: 'Chốt hợp đồng', tone: 'success' },
                  {
                    action: 'delete',
                    label: 'Xóa đã chọn',
                    tone: 'danger',
                    confirmMessage: 'Xóa {count} yêu cầu tư vấn đã chọn?',
                  },
                ]}
                onCompleted={async (msg) => {
                  if (msg) setRevalidateStatus(msg);
                  await fetchLiveLeads();
                }}
              />

              {/* Table */}
              <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                        <th className="py-3 px-3 w-10">
                          <input
                            type="checkbox"
                            aria-label="Chọn tất cả leads"
                            checked={filteredLeads.length > 0 && selectedLeadIds.length === filteredLeads.length}
                            onChange={(e) => setSelectedLeadIds(e.target.checked ? filteredLeads.map((l) => l.id) : [])}
                            className="w-4 h-4 accent-[#0D4EA6]"
                          />
                        </th>
                        <th className="py-3 px-4">Khách Hàng</th>
                        <th className="py-3 px-4">Địa Chỉ & Mái</th>
                        <th className="py-3 px-4">Tiền Điện Tháng</th>
                        <th className="py-3 px-4">Chi Nhánh</th>
                        <th className="py-3 px-4">Trạng Thái Xử Lý</th>
                        <th className="py-3 px-4 text-right">Thao Tác</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs">
                      {leadsPagination.paginatedItems.map((lead) => (
                        <tr
                          key={lead.id}
                          onClick={(e) => {
                            if (!shouldIgnoreRowClick(e)) handleOpenEditLead(lead);
                          }}
                          className="hover:bg-slate-50/80 transition-colors cursor-pointer"
                        >
                          <td className="py-3.5 px-3">
                            <input
                              type="checkbox"
                              aria-label={`Chọn lead ${lead.fullName}`}
                              checked={selectedLeadIds.includes(lead.id)}
                              onChange={(e) =>
                                setSelectedLeadIds((prev) =>
                                  e.target.checked ? [...new Set([...prev, lead.id])] : prev.filter((id) => id !== lead.id)
                                )
                              }
                              className="w-4 h-4 accent-[#0D4EA6]"
                            />
                          </td>
                          <td className="py-3.5 px-4">
                            <p className="font-bold text-slate-900">{lead.fullName}</p>
                            <a
                              href={`tel:${lead.phone.replace(/\s+/g, '')}`}
                              className="text-brand-primary font-semibold hover:underline flex items-center gap-1 mt-0.5"
                            >
                              <Phone className="w-3 h-3" />
                              <span>{lead.phone}</span>
                            </a>
                            <p className="text-[10px] text-slate-400 mt-0.5">{lead.createdAt}</p>
                          </td>

                          <td className="py-3.5 px-4 max-w-xs">
                            <p className="text-slate-700 line-clamp-1">{lead.address}</p>
                            <span className="inline-block px-2 py-0.5 rounded bg-slate-100 text-[10px] text-slate-600 mt-1 font-medium">
                              {lead.roofType || 'Chưa rõ loại mái'}
                            </span>
                          </td>

                          <td className="py-3.5 px-4 font-semibold text-slate-900">
                            {lead.monthlyElectricityCost}
                          </td>

                          <td className="py-3.5 px-4 text-slate-600 text-[11px]">{lead.branch}</td>

                          <td className="py-3.5 px-4">
                            <select
                              value={lead.status}
                              onChange={(e) => handleStatusChange(lead.id, e.target.value as any)}
                              className={`px-2.5 py-1 rounded-lg text-xs font-bold border focus:outline-none ${
                                lead.status === 'new'
                                  ? 'bg-amber-50 text-amber-800 border-amber-300'
                                  : lead.status === 'won'
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                                  : lead.status === 'quoted'
                                  ? 'bg-blue-50 text-blue-800 border-blue-300'
                                  : 'bg-slate-50 text-slate-700 border-slate-300'
                              }`}
                            >
                              <option value="new">Mới tiếp nhận</option>
                              <option value="contacted">Đã gọi điện</option>
                              <option value="surveying">Đang khảo sát 3D</option>
                              <option value="quoted">Đã gửi báo giá</option>
                              <option value="won">Chốt hợp đồng</option>
                              <option value="lost">Hủy tư vấn</option>
                            </select>
                          </td>

                          <td className="py-3.5 px-4 text-right">
                            <div className="inline-flex items-center gap-1">
                              <a
                                href={`https://zalo.me/${lead.phone.replace(/\D/g, '')}`}
                                target="_blank"
                                rel="noreferrer"
                                className="px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold text-[11px] inline-flex items-center gap-1 shadow-xs"
                                title="Chat Zalo khách hàng"
                              >
                                <span>Zalo</span>
                              </a>
                              <button
                                onClick={() => handleOpenEditLead(lead)}
                                className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100"
                                title="Chỉnh sửa thông tin"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => handleDeleteLead(lead.id)}
                                className="p-1.5 rounded-lg text-red-500 hover:bg-red-50"
                                title="Xóa lead này"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}

                      {filteredLeads.length === 0 && (
                        <tr>
                          <td colSpan={7} className="py-12 text-center text-slate-400">
                            Không tìm thấy yêu cầu tư vấn nào phù hợp với bộ lọc.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              <AdminPaginationBar
                page={leadsPagination.page}
                totalPages={leadsPagination.totalPages}
                totalItems={leadsPagination.totalItems}
                pageSize={leadsPagination.pageSize}
                startIndex={leadsPagination.startIndex}
                endIndex={leadsPagination.endIndex}
                itemLabel="yêu cầu tư vấn"
                onPageChange={leadsPagination.setPage}
                onPageSizeChange={leadsPagination.setPageSize}
              />
            </div>
          )}

          {/* ==================== TAB 3: SOLUTIONS (DEDICATED PAGES CRUD) ==================== */}
          {!section && activeTab === 'solutions' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl font-extrabold text-slate-900">Quản Lý Danh Mục Giải Pháp Năng Lượng</h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Mỗi giải pháp là một giao diện và đường dẫn chuyên biệt độc lập (/giai-phap/ho-gia-dinh,
                    /giai-phap/doanh-nghiep, /giai-phap/nha-xuong-cong-nghiep). Admin toàn quyền CRUD.
                  </p>
                </div>
                <button
                  onClick={handleOpenAddSolution}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#FF6B19] hover:bg-[#ea5d0f] text-white text-xs font-bold shadow-md shadow-orange-500/20 transition-all shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  <span>+ Thêm Giải Pháp Mới</span>
                </button>
              </div>

              <ProjectsModeSettingsBar
                getToken={ensureValidToken}
                onChanged={(msg) => setRevalidateStatus(msg)}
              />

              <AdminStatusVaultTabs
                mode={solutionStatusFilter}
                onChange={(next) => {
                  setSolutionStatusFilter(next);
                  setSelectedSolutionIds([]);
                }}
                publishedCount={publishedSolutionsCount}
                draftCount={draftSolutionsCount}
                itemLabel="giải pháp"
              />

              {/* Solutions Filter & Bulk/Import Toolbar */}
              <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row items-center gap-3">
                <div className="relative flex-1 w-full">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchSolution}
                    onChange={(e) => setSearchSolution(e.target.value)}
                    placeholder="Tìm theo tên giải pháp, công suất..."
                    className="w-full h-10 pl-9 pr-4 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-brand-primary"
                  />
                </div>
                <select
                  value={solutionAudienceFilter}
                  onChange={(e) => setSolutionAudienceFilter(e.target.value)}
                  className="h-10 px-3 rounded-xl border border-slate-200 text-xs font-medium bg-white text-slate-700"
                >
                  <option value="all">Tất cả đối tượng</option>
                  <option value="household">Hộ gia đình</option>
                  <option value="business">Doanh nghiệp</option>
                  <option value="industrial">Nhà xưởng</option>
                </select>
              </div>

              <AdminDataToolbar
                entity="solutions"
                entityLabel="Giải Pháp"
                getToken={ensureValidToken}
                allIds={filteredSolutions.map((s) => s.id).filter((id): id is string => Boolean(id))}
                pageIds={solutionsPagination.paginatedItems.map((s) => s.id).filter((id): id is string => Boolean(id))}
                selectedIds={selectedSolutionIds}
                onSelectionChange={setSelectedSolutionIds}
                bulkActions={[
                  { action: 'publish', label: 'Xuất bản', tone: 'success' },
                  { action: 'draft', label: 'Chuyển nháp', tone: 'warning' },
                  {
                    action: 'delete',
                    label: 'Xóa đã chọn',
                    tone: 'danger',
                    confirmMessage: 'Xóa {count} giải pháp đã chọn?',
                  },
                ]}
                onCompleted={async (msg) => {
                  if (msg) setRevalidateStatus(msg);
                  await fetchSolutionsList();
                }}
              />

              {loadingSolutions ? (
                <div className="py-12 text-center text-slate-400 flex items-center justify-center gap-2">
                  <RefreshCw className="w-5 h-5 animate-spin text-brand-primary" />
                  <span>Đang tải danh sách giải pháp từ Golang Backend...</span>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {solutionsPagination.paginatedItems.map((sol) => (
                    <div
                      key={sol.id || sol.slug}
                      onClick={(e) => {
                        if (!shouldIgnoreRowClick(e)) handleOpenEditSolution(sol);
                      }}
                      className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs hover:shadow-md hover:border-brand-primary/50 transition-all flex flex-col cursor-pointer"
                    >
                      {/* Hero Image & Badges */}
                      <div className="h-44 relative bg-slate-900">
                        <Image
                          src={sol.heroImage || '/images/designs/giai-phap-card-1.png'}
                          alt={sol.title}
                          fill
                          className="object-cover opacity-90"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-black/20" />

                        <div className="absolute top-3 left-3 flex items-center gap-1.5">
                          {sol.id && (
                            <input
                              type="checkbox"
                              aria-label={`Chọn giải pháp ${sol.title}`}
                              checked={selectedSolutionIds.includes(sol.id)}
                              onChange={(e) => {
                                const sid = sol.id;
                                if (!sid) return;
                                setSelectedSolutionIds((prev) =>
                                  e.target.checked ? [...new Set([...prev, sid])] : prev.filter((id) => id !== sid)
                                );
                              }}
                              className="w-4 h-4 accent-[#FF6B19] rounded bg-white"
                            />
                          )}
                          <span
                            className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wide text-white shadow-sm ${
                              sol.audienceCode === 'household'
                                ? 'bg-amber-500'
                                : sol.audienceCode === 'business'
                                ? 'bg-blue-600'
                                : 'bg-emerald-600'
                            }`}
                          >
                            {sol.audienceCode === 'household'
                              ? 'Hộ gia đình'
                              : sol.audienceCode === 'business'
                              ? 'Doanh nghiệp'
                              : 'Nhà xưởng'}
                          </span>
                        </div>

                        <div className="absolute top-3 right-3">
                          <span
                            className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold shadow-sm ${
                              sol.status === 'published' ? 'bg-emerald-500 text-white' : 'bg-slate-500 text-white'
                            }`}
                          >
                            {sol.status === 'published' ? 'Đã xuất bản' : 'Bản nháp'}
                          </span>
                        </div>

                        <div className="absolute bottom-3 left-3 right-3">
                          <code className="text-[11px] font-mono text-emerald-300 bg-slate-900/80 backdrop-blur px-2 py-0.5 rounded border border-white/10 inline-block">
                            /giai-phap/{sol.slug}
                          </code>
                        </div>
                      </div>

                      {/* Content */}
                      <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                        <div className="space-y-2">
                          <h3 className="text-base font-extrabold text-slate-900 line-clamp-1">{sol.title}</h3>
                          <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">{sol.subtitle}</p>
                        </div>

                        {/* Specs Grid */}
                        <div className="grid grid-cols-2 gap-2 p-3 rounded-xl bg-slate-50 border border-slate-100 text-[11px]">
                          <div>
                            <span className="text-slate-400 block">Quy mô công suất:</span>
                            <span className="font-bold text-slate-800">{sol.capacityRange || 'Chưa cập nhật'}</span>
                          </div>
                          <div>
                            <span className="text-slate-400 block">Tiết kiệm/tháng:</span>
                            <span className="font-bold text-emerald-600">{sol.monthlySavings || 'Theo khảo sát'}</span>
                          </div>
                          <div>
                            <span className="text-slate-400 block">Hoàn vốn:</span>
                            <span className="font-bold text-slate-800">{sol.roiYears || '4 - 5 năm'}</span>
                          </div>
                          <div>
                            <span className="text-slate-400 block">Bảo hành:</span>
                            <span className="font-bold text-slate-800">{sol.warrantyPeriod || '25 năm'}</span>
                          </div>
                        </div>

                        {/* Data Counts */}
                        <div className="flex items-center justify-between text-[11px] text-slate-400 border-t border-slate-100 pt-3">
                          <span>{sol.benefits?.length || 0} Lợi ích</span>
                          <span>•</span>
                          <span>{sol.equipmentList?.length || 0} Thiết bị</span>
                          <span>•</span>
                          <span>{sol.processSteps?.length || 0} Bước quy trình</span>
                        </div>
                        <QuickSeoActions path={`/giai-phap/${sol.slug}`} getToken={ensureValidToken} />

                        {/* Action Buttons */}
                        <div className="pt-2 flex items-center justify-between gap-2 border-t border-slate-100">
                          <Link
                            href={`/giai-phap/${sol.slug}`}
                            target="_blank"
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            <span>Xem trang</span>
                          </Link>

                          <div className="flex items-center gap-1.5">
                            <button
                              onClick={() => handleOpenEditSolution(sol)}
                              className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-brand-primary hover:bg-brand-navy text-white text-xs font-bold transition-colors shadow-xs"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span>Sửa</span>
                            </button>
                            <button
                              onClick={() => handleDeleteSolution(sol.id || sol.slug)}
                              className="p-2 rounded-lg text-red-500 hover:bg-red-50 transition-colors"
                              title="Xóa giải pháp"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <AdminPaginationBar
                page={solutionsPagination.page}
                totalPages={solutionsPagination.totalPages}
                totalItems={solutionsPagination.totalItems}
                pageSize={solutionsPagination.pageSize}
                startIndex={solutionsPagination.startIndex}
                endIndex={solutionsPagination.endIndex}
                itemLabel="giải pháp"
                onPageChange={solutionsPagination.setPage}
                onPageSizeChange={solutionsPagination.setPageSize}
              />
            </div>
          )}

          {/* ==================== TAB 4: BRANCHES (FULL CRUD + BULK API) ==================== */}
          {!section && activeTab === 'branches' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-extrabold text-slate-900">Quản Lý Trụ Sở & Chi Nhánh Toàn Quốc</h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Hệ thống văn phòng đại diện, kho bãi và trung tâm hỗ trợ kỹ thuật BM SOLAR. Đầy đủ tính năng Thêm / Sửa / Xóa / Thao tác hàng loạt.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => fetchBranchesList(token || '')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 text-xs font-bold text-slate-700 shadow-xs"
                  >
                    <RefreshCw className="w-3.5 h-3.5 text-brand-primary" />
                    <span>Đồng bộ Backend</span>
                  </button>
                  <button
                    onClick={handleOpenAddBranch}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FF6B19] hover:bg-[#ea5d0f] text-xs font-bold text-white shadow-md shadow-orange-500/20"
                  >
                    <Plus className="w-4 h-4" />
                    <span>+ Thêm Chi Nhánh Mới</span>
                  </button>
                </div>
              </div>

              {/* Filters & Bulk Bar */}
              <AdminDataToolbar
                entity="branches"
                entityLabel="Chi Nhánh"
                getToken={ensureValidToken}
                allIds={filteredBranches.map((b) => b.id)}
                pageIds={branchesPagination.paginatedItems.map((b) => b.id)}
                selectedIds={selectedBranchIds}
                onSelectionChange={setSelectedBranchIds}
                bulkActions={[
                  { action: 'activate', label: 'Mở hoạt động', tone: 'success' },
                  { action: 'deactivate', label: 'Tạm dừng', tone: 'warning' },
                  {
                    action: 'delete',
                    label: 'Xóa đã chọn',
                    tone: 'danger',
                    confirmMessage: 'Xóa {count} chi nhánh đã chọn?',
                  },
                ]}
                onCompleted={async (msg) => {
                  if (msg) setRevalidateStatus(msg);
                  await fetchBranchesList();
                }}
              />

              <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row items-center justify-between gap-3">
                <div className="relative flex-1 w-full">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchBranch}
                    onChange={(e) => setSearchBranch(e.target.value)}
                    placeholder="Tìm theo tên chi nhánh, tỉnh thành, mã code, địa chỉ, số hotline..."
                    className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-brand-primary"
                  />
                </div>

                <div className="flex items-center gap-2 w-full md:w-auto">
                  <select
                    value={branchTypeFilter}
                    onChange={(e) => setBranchTypeFilter(e.target.value as 'all' | 'hq' | 'branch')}
                    className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-brand-primary"
                  >
                    <option value="all">Tất cả phân loại</option>
                    <option value="hq">⭐ Trụ sở chính</option>
                    <option value="branch">🏢 Chi nhánh / VPĐD</option>
                  </select>

                  <select
                    value={branchStatusFilter}
                    onChange={(e) => setBranchStatusFilter(e.target.value)}
                    className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-brand-primary"
                  >
                    <option value="all">Tất cả trạng thái</option>
                    <option value="active">Đang hoạt động</option>
                    <option value="inactive">Tạm dừng</option>
                  </select>
                </div>
              </div>

              {/* Bulk Actions Bar for Branches */}
              {selectedBranchIds.length > 0 && (
                <div className="p-3 bg-indigo-50 border border-indigo-200 rounded-xl flex items-center justify-between text-xs text-indigo-900 shadow-xs animate-in fade-in">
                  <span className="font-bold flex items-center gap-2">
                    <CheckSquare className="w-4 h-4 text-indigo-600" />
                    <span>Đã chọn {selectedBranchIds.length} chi nhánh</span>
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleBulkBranchAction('activate')}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs"
                    >
                      Kích hoạt
                    </button>
                    <button
                      onClick={() => handleBulkBranchAction('deactivate')}
                      className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs"
                    >
                      Tạm dừng
                    </button>
                    <button
                      onClick={() => handleBulkBranchAction('delete')}
                      className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white font-bold text-xs"
                    >
                      Xóa hàng loạt
                    </button>
                    <button
                      onClick={() => setSelectedBranchIds([])}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-slate-600 hover:bg-slate-100 text-xs"
                    >
                      Bỏ chọn
                    </button>
                  </div>
                </div>
              )}

              {/* Branches Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {branchesPagination.paginatedItems.map((b) => (
                  <div
                    key={b.id}
                    onClick={(e) => {
                      if (!shouldIgnoreRowClick(e)) handleOpenEditBranch(b);
                    }}
                    className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs hover:shadow-md hover:border-brand-primary/50 transition-all flex flex-col justify-between cursor-pointer"
                  >
                    <div className="p-5 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2.5">
                          <input
                            type="checkbox"
                            checked={selectedBranchIds.includes(b.id)}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedBranchIds((prev) => [...prev, b.id]);
                              } else {
                                setSelectedBranchIds((prev) => prev.filter((id) => id !== b.id));
                              }
                            }}
                            className="w-4 h-4 mt-1 rounded text-brand-primary cursor-pointer"
                          />
                          <div>
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-mono text-[10px] font-extrabold uppercase px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200">
                                {b.code}
                              </span>
                              {b.isHeadquarters ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider bg-amber-500 text-slate-900 border border-amber-400 shadow-xs">
                                  <Star className="w-2.5 h-2.5 fill-slate-900" />
                                  Trụ Sở Chính
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
                                  <Building2 className="w-2.5 h-2.5" />
                                  Chi Nhánh
                                </span>
                              )}
                              {b.provinceName && (
                                <span className="text-[10px] font-semibold text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200">
                                  📍 {b.provinceName}
                                </span>
                              )}
                            </div>
                            <h3 className="text-sm font-extrabold text-slate-900 mt-1.5 leading-snug">{b.name}</h3>
                          </div>
                        </div>

                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                            b.isActive
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {b.isActive ? 'Hoạt động' : 'Tạm dừng'}
                        </span>
                      </div>

                      <div className="space-y-1.5 text-xs text-slate-600">
                        <p className="flex items-start gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                          <span className="line-clamp-2">{b.streetAddress}</span>
                        </p>

                        {(b.phone || b.email) && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 pt-1 text-[11px]">
                            {b.phone && (
                              <a
                                href={`tel:${b.phone.replace(/\s+/g, '')}`}
                                className="inline-flex items-center gap-1 text-slate-700 hover:text-brand-primary font-medium"
                              >
                                <Phone className="w-3 h-3 text-brand-primary shrink-0" />
                                <span>{b.phone}</span>
                              </a>
                            )}
                            {b.email && (
                              <a
                                href={`mailto:${b.email}`}
                                className="inline-flex items-center gap-1 text-slate-700 hover:text-brand-primary font-medium truncate"
                                title={b.email}
                              >
                                <Mail className="w-3 h-3 text-brand-primary shrink-0" />
                                <span className="truncate">{b.email}</span>
                              </a>
                            )}
                          </div>
                        )}

                        <p className="flex items-center gap-1.5 text-[11px] text-slate-500 pt-0.5">
                          <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span>
                            {b.hours
                              ? Object.entries(b.hours).map(([k, v]) => `${k}: ${v}`).join(' • ')
                              : 'T2-T7: 07:30 - 17:30'}
                          </span>
                        </p>
                      </div>

                      {/* Channels of this branch */}
                      <div className="pt-2 border-t border-slate-100">
                        <div className="flex items-center justify-between mb-1.5">
                          <p className="text-[10px] uppercase font-bold text-slate-400">Kênh liên hệ trực tiếp:</p>
                          {b.mapEmbedUrl && (
                            <a
                              href={b.mapEmbedUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="text-[10px] font-semibold text-brand-primary hover:underline inline-flex items-center gap-0.5"
                            >
                              <ExternalLink className="w-2.5 h-2.5" />
                              <span>Google Maps</span>
                            </a>
                          )}
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {channels
                            .filter((c) => c.branchId === b.id)
                            .map((ch) => (
                              <span
                                key={ch.id}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] bg-slate-100 text-slate-700 font-medium"
                              >
                                {ch.type === 'phone' ? (
                                  <Phone className="w-2.5 h-2.5 text-emerald-600" />
                                ) : ch.type === 'email' ? (
                                  <Mail className="w-2.5 h-2.5 text-blue-600" />
                                ) : (
                                  <span className="text-blue-500 font-bold">Z</span>
                                )}
                                <span>{ch.target}</span>
                              </span>
                            ))}
                          {channels.filter((c) => c.branchId === b.id).length === 0 && (
                            <span className="text-[10px] text-slate-400 italic">Dùng hotline toàn quốc ({b.phone || '0901 234 567'})</span>
                          )}
                        </div>
                        <QuickSeoActions path={`/gioi-thieu/${b.slug}`} getToken={ensureValidToken} />
                      </div>
                    </div>

                    <div className="p-3 bg-slate-50/80 border-t border-slate-100 flex items-center justify-between">
                      <button
                        onClick={() => handleToggleBranchActive(b)}
                        className={`text-xs font-semibold flex items-center gap-1 ${
                          b.isActive ? 'text-emerald-700 hover:text-emerald-800' : 'text-slate-500 hover:text-slate-800'
                        }`}
                      >
                        {b.isActive ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                        <span>{b.isActive ? 'Đang mở' : 'Đóng cửa'}</span>
                      </button>

                      <div className="flex items-center gap-1.5">
                        <a
                          href={`/gioi-thieu/${encodeURIComponent(b.slug)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-1.5 rounded-lg text-slate-500 hover:text-brand-primary hover:bg-brand-light transition-colors"
                          title="Mở trang giới thiệu chi nhánh"
                        >
                          <ExternalLink className="w-4 h-4" />
                        </a>
                        <button
                          onClick={() => handleOpenEditBranch(b)}
                          className="p-1.5 rounded-lg text-brand-primary hover:bg-brand-light transition-colors"
                          title="Chỉnh sửa chi nhánh"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDeleteBranch(b.id)}
                          className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 transition-colors"
                          title="Xóa chi nhánh"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <AdminPaginationBar
                page={branchesPagination.page}
                totalPages={branchesPagination.totalPages}
                totalItems={branchesPagination.totalItems}
                pageSize={branchesPagination.pageSize}
                startIndex={branchesPagination.startIndex}
                endIndex={branchesPagination.endIndex}
                itemLabel="chi nhánh"
                onPageChange={branchesPagination.setPage}
                onPageSizeChange={branchesPagination.setPageSize}
              />
            </div>
          )}

          {/* ==================== TAB 5: SOCIAL DOCK (FIXED 41/42 + BULK API) ==================== */}
          {!section && activeTab === 'social' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl font-extrabold text-slate-900">
                    Quản Lý Dãy Phím Tắt Social & Hotline Nổi (Floating Dock)
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Thanh dock nổi cố định mép phải website. Đang bật:{' '}
                    <strong className="text-emerald-700 font-extrabold">
                      {enabledGlobalCount} / {globalChannels.length} nút nổi toàn trang
                    </strong>{' '}
                    (Hotline, Zalo, FB, YouTube, Messenger, Email).
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {/* One-click Reset Dock Button solving the 41/42 problem! */}
                  <button
                    onClick={handleBulkResetDockToStandard}
                    disabled={isBulkOperating}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition-all"
                    title="Chỉ bật 6 nút nổi chính và tắt các kênh thừa"
                  >
                    <RotateCcw className={`w-3.5 h-3.5 ${isBulkOperating ? 'animate-spin' : ''}`} />
                    <span>Khôi Phục 6 Nút Nổi Chuẩn</span>
                  </button>

                  <button
                    onClick={handleOpenAddChannel}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#FF6B19] hover:bg-[#ea5d0f] text-white text-xs font-bold shadow-md shadow-orange-500/20 transition-all shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                    <span>+ Thêm Phím Tắt Mới</span>
                  </button>
                </div>
              </div>

              {/* Bulk, Template, Export & Import Toolbar for Contact Channels */}
              <AdminDataToolbar
                entity="contact_channels"
                entityLabel="Kênh Liên Hệ"
                getToken={ensureValidToken}
                allIds={displayedChannels.map((c) => c.id)}
                pageIds={channelsPagination.paginatedItems.map((c) => c.id)}
                selectedIds={selectedChannelIds}
                onSelectionChange={setSelectedChannelIds}
                bulkActions={[
                  { action: 'activate', label: 'Bật hiển thị', tone: 'success' },
                  { action: 'deactivate', label: 'Tạm ẩn', tone: 'warning' },
                  {
                    action: 'delete',
                    label: 'Xóa đã chọn',
                    tone: 'danger',
                    confirmMessage: 'Xóa {count} kênh liên hệ đã chọn?',
                  },
                ]}
                onCompleted={async (msg) => {
                  if (msg) setRevalidateStatus(msg);
                  await fetchChannelsList();
                  notifyDockUpdated();
                }}
              />

              {/* Channel Search & Filters */}
              <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row items-stretch md:items-center gap-2.5">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchChannel}
                    onChange={(e) => setSearchChannel(e.target.value)}
                    placeholder="Tìm theo tên kênh, số điện thoại, link Zalo/FB/Email..."
                    className="w-full h-9 pl-9 pr-3 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-brand-primary"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={channelTypeFilter}
                    onChange={(e) => setChannelTypeFilter(e.target.value)}
                    className="h-9 px-3 rounded-xl border border-slate-200 text-xs font-semibold bg-white text-slate-700"
                  >
                    <option value="all">Tất cả loại kênh</option>
                    <option value="phone">Hotline / Điện thoại</option>
                    <option value="zalo">Zalo</option>
                    <option value="facebook">Facebook</option>
                    <option value="messenger">Messenger</option>
                    <option value="youtube">YouTube</option>
                    <option value="email">Email</option>
                  </select>
                  <select
                    value={channelEnabledFilter}
                    onChange={(e) => setChannelEnabledFilter(e.target.value as 'all' | 'enabled' | 'disabled')}
                    className="h-9 px-3 rounded-xl border border-slate-200 text-xs font-semibold bg-white text-slate-700"
                  >
                    <option value="all">Mọi trạng thái</option>
                    <option value="enabled">Đang bật</option>
                    <option value="disabled">Đang tắt</option>
                  </select>
                </div>
              </div>

              {/* View Scope Toggle (Clearly resolving 41/42) */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-1.5 p-1.5 bg-slate-200/70 rounded-xl">
                  <button
                    onClick={() => {
                      setChannelViewScope('global');
                      setSelectedChannelIds([]);
                    }}
                    className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${
                      channelViewScope === 'global'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Thanh Dock Nổi Toàn Trang ({enabledGlobalCount}/{globalChannels.length} đang bật)
                  </button>
                  <button
                    onClick={() => {
                      setChannelViewScope('branch');
                      setSelectedChannelIds([]);
                    }}
                    className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${
                      channelViewScope === 'branch'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Kênh Chi Nhánh ({branchChannels.filter((c) => c.enabled).length}/{branchChannels.length})
                  </button>
                  <button
                    onClick={() => {
                      setChannelViewScope('all');
                      setSelectedChannelIds([]);
                    }}
                    className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${
                      channelViewScope === 'all'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Tất Cả Hệ Thống ({totalEnabledChannels}/{channels.length})
                  </button>
                </div>

                {/* Bulk Toggle Buttons */}
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleBulkToggleAllCurrent(true)}
                    disabled={isBulkOperating}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 shadow-xs"
                  >
                    Bật tất cả mục này
                  </button>
                  <button
                    onClick={() => handleBulkToggleAllCurrent(false)}
                    disabled={isBulkOperating}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 shadow-xs"
                  >
                    Tắt tất cả mục này
                  </button>
                </div>
              </div>

              {/* Bulk Selected Action Bar */}
              {selectedChannelIds.length > 0 && (
                <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl flex items-center justify-between text-xs text-blue-900 shadow-xs animate-in fade-in">
                  <span className="font-bold flex items-center gap-2">
                    <CheckSquare className="w-4 h-4 text-blue-600" />
                    <span>Đã chọn {selectedChannelIds.length} nút liên hệ</span>
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleBulkSelectedChannels('enable')}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs"
                    >
                      Bật hiển thị
                    </button>
                    <button
                      onClick={() => handleBulkSelectedChannels('disable')}
                      className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs"
                    >
                      Tắt hiển thị
                    </button>
                    <button
                      onClick={() => handleBulkSelectedChannels('delete')}
                      className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white font-bold text-xs"
                    >
                      Xóa hàng loạt
                    </button>
                    <button
                      onClick={() => setSelectedChannelIds([])}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-slate-600 hover:bg-slate-100 text-xs"
                    >
                      Bỏ chọn
                    </button>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Channels Table */}
                <div className="lg:col-span-2 space-y-4">
                  <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
                    <div className="p-4 border-b border-slate-100 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={
                            displayedChannels.length > 0 &&
                            selectedChannelIds.length === displayedChannels.length
                          }
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedChannelIds(displayedChannels.map((c) => c.id));
                            } else {
                              setSelectedChannelIds([]);
                            }
                          }}
                          className="w-4 h-4 rounded text-brand-primary cursor-pointer"
                        />
                        <span className="text-xs font-bold text-slate-700">
                          Danh sách nút ({displayedChannels.length} nút)
                        </span>
                      </div>
                      <span className="text-[11px] text-slate-400">
                        {channelViewScope === 'global' ? '6 nút dock nổi cố định' : 'Các kênh của hệ thống'}
                      </span>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                            <th className="py-3 px-3 w-8"></th>
                            <th className="py-3 px-4">Kênh & Nút Bấm</th>
                            <th className="py-3 px-4">Thuộc Chi Nhánh</th>
                            <th className="py-3 px-4">Địa Chỉ / Đích Đến</th>
                            <th className="py-3 px-4 text-center">Trạng Thái</th>
                            <th className="py-3 px-4 text-right">Thao Tác</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-xs">
                          {channelsPagination.paginatedItems.map((ch) => (
                            <tr
                              key={ch.id}
                              onClick={(e) => {
                                if (!shouldIgnoreRowClick(e)) handleOpenEditChannel(ch);
                              }}
                              className="hover:bg-slate-50/80 transition-colors cursor-pointer"
                            >
                              <td className="py-3.5 px-3">
                                <input
                                  type="checkbox"
                                  checked={selectedChannelIds.includes(ch.id)}
                                  onChange={(e) => {
                                    if (e.target.checked) {
                                      setSelectedChannelIds((prev) => [...prev, ch.id]);
                                    } else {
                                      setSelectedChannelIds((prev) => prev.filter((id) => id !== ch.id));
                                    }
                                  }}
                                  className="w-4 h-4 rounded text-brand-primary cursor-pointer"
                                />
                              </td>

                              <td className="py-3.5 px-4">
                                <div className="flex items-center gap-3">
                                  <div
                                    className="w-8 h-8 rounded-full flex items-center justify-center text-white shadow-xs font-bold shrink-0"
                                    style={{ backgroundColor: ch.accentColor || '#10B981' }}
                                  >
                                    {ch.type === 'phone' ? (
                                      <Phone className="w-4 h-4" />
                                    ) : ch.type === 'zalo' ? (
                                      <span className="text-[11px]">Z</span>
                                    ) : ch.type === 'facebook' ? (
                                      <span className="text-xs">f</span>
                                    ) : ch.type === 'youtube' ? (
                                      <span className="text-xs">▶</span>
                                    ) : ch.type === 'messenger' ? (
                                      <MessageCircle className="w-4 h-4" />
                                    ) : ch.type === 'email' ? (
                                      <Mail className="w-4 h-4" />
                                    ) : (
                                      <Zap className="w-4 h-4" />
                                    )}
                                  </div>
                                  <div>
                                    <p className="font-bold text-slate-900">{ch.label}</p>
                                    <p className="text-[10px] text-slate-400">Thứ tự: {ch.sortOrder}</p>
                                  </div>
                                </div>
                              </td>

                              <td className="py-3.5 px-4 text-slate-600 text-[11px]">
                                {ch.branchId ? (
                                  <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 font-semibold">
                                    {branches.find((b) => b.id === ch.branchId)?.name || ch.branchId}
                                  </span>
                                ) : (
                                  <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-bold">
                                    Thanh Dock Nổi Toàn Trang
                                  </span>
                                )}
                              </td>

                              <td className="py-3.5 px-4 max-w-xs font-mono text-[11px] text-slate-700 truncate">
                                {ch.target}
                              </td>

                              <td className="py-3.5 px-4 text-center">
                                <button
                                  onClick={() => handleToggleChannel(ch)}
                                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition-all shadow-xs ${
                                    ch.enabled
                                      ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                                      : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                                  }`}
                                >
                                  {ch.enabled ? (
                                    <>
                                      <Eye className="w-3.5 h-3.5 text-emerald-600" />
                                      <span>Đang hiển thị</span>
                                    </>
                                  ) : (
                                    <>
                                      <EyeOff className="w-3.5 h-3.5 text-slate-400" />
                                      <span>Đang ẩn</span>
                                    </>
                                  )}
                                </button>
                              </td>

                              <td className="py-3.5 px-4 text-right">
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    onClick={() => handleOpenEditChannel(ch)}
                                    className="p-1.5 rounded-lg text-brand-primary hover:bg-brand-light transition-colors"
                                    title="Chỉnh sửa nút"
                                  >
                                    <Edit3 className="w-4 h-4" />
                                  </button>
                                  <button
                                    onClick={() => handleDeleteChannel(ch.id)}
                                    className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 transition-colors"
                                    title="Xóa nút này"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <AdminPaginationBar
                    page={channelsPagination.page}
                    totalPages={channelsPagination.totalPages}
                    totalItems={channelsPagination.totalItems}
                    pageSize={channelsPagination.pageSize}
                    startIndex={channelsPagination.startIndex}
                    endIndex={channelsPagination.endIndex}
                    itemLabel="kênh liên hệ"
                    onPageChange={channelsPagination.setPage}
                    onPageSizeChange={channelsPagination.setPageSize}
                  />
                </div>

                {/* Right 1 Col: Live Dock Preview */}
                <div className="space-y-4">
                  <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5">
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                        <Zap className="w-4 h-4 text-amber-500" />
                        <span>Mô Phỏng Trực Tiếp (Live Dock)</span>
                      </h3>
                      <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                    </div>
                    <p className="text-xs text-slate-500 mb-4">
                      Giao diện mép phải website hiển thị ngay theo các nút đang được bật dưới đây:
                    </p>

                    {/* Miniature Browser Viewport */}
                    <div className="relative w-full h-[460px] bg-slate-900 rounded-xl overflow-hidden border border-slate-800 shadow-inner flex flex-col">
                      <div className="h-8 bg-slate-950 px-3 flex items-center gap-2 border-b border-slate-800 shrink-0">
                        <div className="flex items-center gap-1.5">
                          <span className="w-2.5 h-2.5 rounded-full bg-red-500/80 inline-block" />
                          <span className="w-2.5 h-2.5 rounded-full bg-amber-500/80 inline-block" />
                          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500/80 inline-block" />
                        </div>
                        <div className="flex-1 bg-slate-900 rounded px-2 py-0.5 text-[10px] text-slate-400 font-mono text-center">
                          bmsolar.vn
                        </div>
                      </div>

                      <div className="flex-1 p-4 relative overflow-hidden flex flex-col justify-between">
                        <div className="flex items-center justify-between border-b border-white/10 pb-2">
                          <span className="text-xs font-bold text-white tracking-wider">BM SOLAR</span>
                          <span className="text-[10px] text-slate-400">Trang chủ • Giải pháp</span>
                        </div>

                        <div className="space-y-2 py-8">
                          <span className="text-[10px] font-bold text-orange-400 uppercase tracking-wider block">
                            Giải pháp năng lượng xanh
                          </span>
                          <div className="text-sm font-extrabold text-white leading-tight">
                            Điện Mặt Trời Cho Mọi Nhu Cầu
                          </div>
                          <div className="w-24 h-6 rounded-full bg-[#FF6B19] text-[10px] font-bold text-white flex items-center justify-center">
                            Nhận tư vấn
                          </div>
                        </div>

                        {/* Floating Dock Mockup at Right Bottom */}
                        <div className="absolute right-3 bottom-6 flex flex-col items-end gap-2.5 z-20">
                          {globalChannels
                            .filter((c) => c.enabled)
                            .sort((a, b) => a.sortOrder - b.sortOrder)
                            .map((ch) => (
                              <div key={ch.id} className="relative group flex items-center">
                                <span className="absolute right-12 px-2 py-1 rounded bg-slate-900/90 text-[10px] font-semibold text-white whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity shadow-md pointer-events-none">
                                  {ch.label}
                                </span>

                                <div
                                  className="w-9 h-9 rounded-full flex items-center justify-center text-white shadow-lg cursor-pointer transform hover:scale-110 active:scale-95 transition-all"
                                  style={{ backgroundColor: ch.accentColor || '#10B981' }}
                                  title={ch.label}
                                >
                                  {ch.type === 'phone' ? (
                                    <Phone className="w-4 h-4" />
                                  ) : ch.type === 'zalo' ? (
                                    <span className="font-extrabold text-[11px]">Z</span>
                                  ) : ch.type === 'facebook' ? (
                                    <span className="font-extrabold text-xs">f</span>
                                  ) : ch.type === 'youtube' ? (
                                    <span className="text-xs">▶</span>
                                  ) : ch.type === 'messenger' ? (
                                    <MessageCircle className="w-4 h-4" />
                                  ) : ch.type === 'email' ? (
                                    <Mail className="w-4 h-4" />
                                  ) : (
                                    <Zap className="w-4 h-4" />
                                  )}
                                </div>
                              </div>
                            ))}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ==================== TAB 6: PRODUCTS (FULL CRUD + BRANDS PRIORITY SUB-TAB) ==================== */}
          {!section && activeTab === 'products' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-extrabold text-slate-900">Danh Mục Thiết Bị Năng Lượng Mặt Trời</h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Quản lý thiết bị, thương hiệu hiển thị trên /san-pham và thứ tự ưu tiên thương hiệu lên Trang Chủ.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setQuickCategoryError('');
                      setGlobalQuickCreate('category');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-bold shadow-xs"
                  >
                    <FolderTree className="w-3.5 h-3.5 text-brand-primary" />
                    <span>+ Danh mục</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setQuickBrandError('');
                      setGlobalQuickCreate('brand');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-bold shadow-xs"
                  >
                    <Award className="w-3.5 h-3.5 text-[#FF6B19]" />
                    <span>+ Thương hiệu</span>
                  </button>
                  <button
                    onClick={handleOpenAddProduct}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#FF6B19] hover:bg-[#ea5d0f] text-white text-xs font-bold shadow-md shadow-orange-500/20"
                  >
                    <Plus className="w-4 h-4" />
                    <span>+ Thêm Thiết Bị Mới</span>
                  </button>
                </div>
              </div>

              {/* Equipment Sub-Tabs: Products | Brands & Homepage Priority | Categories */}
              <div className="flex flex-wrap items-center gap-2 p-1.5 rounded-2xl bg-slate-100 border border-slate-200">
                <button
                  type="button"
                  onClick={() => setProductsSubTab('products')}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-extrabold transition-all ${
                    productsSubTab === 'products'
                      ? 'bg-[#0D4EA6] text-white shadow-xs'
                      : 'text-slate-600 hover:bg-white hover:text-slate-900'
                  }`}
                >
                  <Package className="w-3.5 h-3.5" />
                  <span>Danh sách Thiết bị ({products.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setProductsSubTab('brands')}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-extrabold transition-all ${
                    productsSubTab === 'brands'
                      ? 'bg-[#FF6B19] text-white shadow-xs'
                      : 'text-slate-600 hover:bg-white hover:text-slate-900'
                  }`}
                >
                  <Award className="w-3.5 h-3.5" />
                  <span>Thương hiệu &amp; Ưu tiên Trang Chủ ({catalogBrands.length})</span>
                  {catalogBrands.some((b) => b.showOnHome) && (
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold tabular-nums ${
                        productsSubTab === 'brands' ? 'bg-white/20 text-white' : 'bg-orange-100 text-[#d94e07]'
                      }`}
                    >
                      ★ {catalogBrands.filter((b) => b.showOnHome).length}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setProductsSubTab('categories')}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-extrabold transition-all ${
                    productsSubTab === 'categories'
                      ? 'bg-[#0D4EA6] text-white shadow-xs'
                      : 'text-slate-600 hover:bg-white hover:text-slate-900'
                  }`}
                >
                  <FolderTree className="w-3.5 h-3.5" />
                  <span>Danh mục thiết bị ({catalogCategories.length})</span>
                </button>
              </div>

              {productsSubTab === 'brands' ? (
                <BrandAndPackageManager
                  getToken={ensureValidToken}
                  initialMode="brands"
                  embedded
                  onChanged={async () => {
                    await fetchProductsList();
                  }}
                />
              ) : productsSubTab === 'categories' ? (
                <BrandAndPackageManager
                  getToken={ensureValidToken}
                  initialMode="categories"
                  embedded
                  onChanged={async () => {
                    await fetchProductsList();
                  }}
                />
              ) : (
                <>
              <ProjectsModeSettingsBar
                getToken={ensureValidToken}
                onChanged={(msg) => setRevalidateStatus(msg)}
              />

              <AdminStatusVaultTabs
                mode={productStatusFilter}
                onChange={(next) => {
                  setProductStatusFilter(next);
                  setSelectedProductIds([]);
                }}
                publishedCount={publishedProductsCount}
                draftCount={draftProductsCount}
                publishedLabel="Đang bán (Published)"
                draftLabel="Kho bản nháp (Draft)"
                itemLabel="thiết bị"
              />

              {/* Filters */}
              <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row items-stretch md:items-center gap-3">
                <div className="relative flex-1 w-full">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchProduct}
                    onChange={(e) => setSearchProduct(e.target.value)}
                    placeholder="Tìm theo tên thiết bị, mã SKU, hãng sản xuất..."
                    className="w-full h-10 pl-9 pr-4 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-brand-primary"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
                  <select
                    value={productCategoryFilter}
                    onChange={(e) => setProductCategoryFilter(e.target.value)}
                    className="h-10 px-3 rounded-xl border border-slate-200 text-xs font-medium bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-brand-primary"
                  >
                    <option value="all">Tất cả danh mục</option>
                    {catalogCategories.length > 0 ? (
                      catalogCategories.map((c) => (
                        <option key={c.id} value={c.slug}>{c.name}</option>
                      ))
                    ) : (
                      <>
                        <option value="tam-pin-nang-luong">Tấm Pin NLMT</option>
                        <option value="bien-tan-inverter">Inverter - Biến Tần</option>
                        <option value="pin-luu-tru-bess">Lithium - Lưu Trữ</option>
                        <option value="all-in-one-dong-bo">All In One - Đồng Bộ</option>
                        <option value="bess-luu-tru-lon">BESS - Lưu Trữ Lớn</option>
                        <option value="phu-kien-solar">Phụ Kiện Solar</option>
                      </>
                    )}
                  </select>

                  <select
                    value={productBrandFilter}
                    onChange={(e) => setProductBrandFilter(e.target.value)}
                    className="h-10 px-3 rounded-xl border border-slate-200 text-xs font-medium bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-brand-primary"
                  >
                    <option value="all">Tất cả thương hiệu</option>
                    {catalogBrands.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}{b.isActive === false ? ' (Đang ẩn)' : ''}
                      </option>
                    ))}
                  </select>

                  <select
                    value={productPriceTierFilter}
                    onChange={(e) => setProductPriceTierFilter(e.target.value)}
                    aria-label="Lọc theo khung giá giải pháp"
                    className="h-10 px-3 rounded-xl border border-slate-200 text-xs font-medium bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-brand-primary"
                  >
                    <option value="all">Tất cả khung giá giải pháp</option>
                    {SOLUTION_PRICE_TIERS.map((tier) => (
                      <option key={tier.key} value={tier.key}>
                        Khung {tier.labelVi}
                      </option>
                    ))}
                    <option value="unpriced">Chưa cài giá (Liên hệ)</option>
                  </select>

                  <select
                    value={productSort}
                    onChange={(e) => setProductSort(e.target.value as typeof productSort)}
                    aria-label="Sắp xếp thiết bị"
                    className="h-10 px-3 rounded-xl border border-slate-200 text-xs font-medium bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-brand-primary"
                  >
                    <option value="default">Sắp xếp: Mặc định</option>
                    <option value="name_asc">Tên A → Z</option>
                    <option value="name_desc">Tên Z → A</option>
                    <option value="price_asc">Giá thấp → cao</option>
                    <option value="price_desc">Giá cao → thấp</option>
                  </select>
                </div>
              </div>

              <AdminDataToolbar
                entity="products"
                entityLabel="Thiết Bị"
                getToken={ensureValidToken}
                allIds={filteredProducts.map((p) => p.id)}
                pageIds={productsPagination.paginatedItems.map((p) => p.id)}
                selectedIds={selectedProductIds}
                onSelectionChange={setSelectedProductIds}
                bulkActions={[
                  { action: 'publish', label: 'Xuất bản', tone: 'success' },
                  { action: 'draft', label: 'Chuyển nháp', tone: 'warning' },
                  {
                    action: 'delete',
                    label: 'Xóa đã chọn',
                    tone: 'danger',
                    confirmMessage: 'Bạn có chắc muốn xóa {count} thiết bị đã chọn?',
                  },
                ]}
                onCompleted={async (msg) => {
                  if (msg) setRevalidateStatus(msg);
                  await fetchProductsList();
                }}
              />

              {/* Products Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {productsPagination.paginatedItems.map((p) => (
                  <div
                    key={p.id}
                    onClick={(e) => {
                      if (!shouldIgnoreRowClick(e)) handleOpenEditProduct(p);
                    }}
                    className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs hover:shadow-md hover:border-brand-primary/50 transition-all flex flex-col justify-between cursor-pointer"
                  >
                    <div>
                      <div className="h-44 relative bg-slate-100">
                        <Image
                          src={
                            productMediaSource(p.coverMediaUrl) ||
                            'https://images.unsplash.com/photo-1509391365360-2e959784a276?auto=format&fit=crop&w=600&q=80'
                          }
                          alt={p.name}
                          fill
                          className="object-cover"
                        />
                        <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                          <input
                            type="checkbox"
                            aria-label={`Chọn thiết bị ${p.name}`}
                            checked={selectedProductIds.includes(p.id)}
                            onChange={(e) =>
                              setSelectedProductIds((prev) =>
                                e.target.checked ? [...new Set([...prev, p.id])] : prev.filter((id) => id !== p.id)
                              )
                            }
                            className="w-4 h-4 accent-[#0D4EA6] rounded bg-white shadow-xs"
                          />
                          {p.category && (
                            <span className="px-2 py-0.5 rounded bg-brand-primary text-white text-[10px] font-bold shadow-xs">
                              {p.category.name}
                            </span>
                          )}
                        </div>
                        <div className="absolute top-2.5 right-2.5 flex flex-col items-end gap-1">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-extrabold shadow-xs ${
                              p.status === 'published' ? 'bg-emerald-500 text-white' : 'bg-slate-500 text-white'
                            }`}
                          >
                            {p.status === 'published' ? 'Đang bán' : 'Bản nháp'}
                          </span>
                          {p.brand?.id && hiddenBrandIdSet.has(p.brand.id) && (
                            <span
                              className="px-2 py-0.5 rounded bg-rose-600 text-white text-[10px] font-extrabold shadow-xs"
                              title="Thương hiệu của sản phẩm này đang bị ẩn nên sản phẩm cũng đang ẩn trên website công khai"
                            >
                              Hãng đang ẩn
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="p-4 space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          {p.brand && (
                            <span className="font-extrabold text-[#FF6B19] uppercase text-[11px]">{p.brand.name}</span>
                          )}
                          <span className="font-mono text-[10px] text-slate-400">SKU: {p.sku}</span>
                        </div>

                        <h4 className="text-sm font-bold text-slate-900 line-clamp-2 leading-snug">{p.name}</h4>
                        <p className="text-xs text-slate-500 line-clamp-2">{p.summary}</p>

                        <div className="pt-2 flex items-center justify-between text-xs border-t border-slate-100">
                          <span className="text-slate-400">Công suất / BH:</span>
                          <span className="font-bold text-slate-800">
                            {p.capacityW ? `${p.capacityW}W` : 'Tiêu chuẩn'} • {p.warrantyYears ? `${p.warrantyYears} năm` : 'Chính hãng'}
                          </span>
                        </div>

                        <div className="pt-1 space-y-1.5">
                          <ProductPriceDisplay
                            priceMin={p.priceMin}
                            priceMax={p.priceMax}
                            originalPrice={p.originalPrice}
                            salePrice={p.salePrice}
                            discountPercent={p.discountPercent}
                            fallbackText={p.priceEstimate}
                            variant="compact"
                          />
                          {(() => {
                            const matchedTiers = matchSolutionPriceTiers(p);
                            return matchedTiers.length > 0 ? (
                              <div className="flex flex-wrap items-center gap-1">
                                {matchedTiers.map((tier) => (
                                  <span
                                    key={tier.key}
                                    className="inline-flex items-center px-2 py-0.5 rounded-md bg-orange-50 text-[#d94e07] border border-orange-200/70 text-[10px] font-bold"
                                    title={`Tự động gắn vào khung giá Giải pháp: ${tier.labelVi}`}
                                  >
                                    Giải pháp: {tier.shortVi}
                                  </span>
                                ))}
                              </div>
                            ) : null;
                          })()}
                          {safeExternalConsultUrl(p.consultUrl) && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-50 text-brand-primary text-[10px] font-bold">
                              <ExternalLink className="w-3 h-3" />
                              Link tư vấn ngoài (tab mới)
                            </span>
                          )}
                        </div>
                        <QuickSeoActions path={`/san-pham/${p.slug}`} getToken={ensureValidToken} />
                      </div>
                    </div>

                    <div className="p-3 bg-slate-50/80 border-t border-slate-100 flex items-center justify-between gap-1">
                      <button
                        onClick={() => handleTogglePublishProduct(p)}
                        className="text-xs font-semibold text-slate-600 hover:text-brand-primary flex items-center gap-1"
                        title="Đổi trạng thái xuất bản"
                      >
                        {p.status === 'published' ? <Eye className="w-3.5 h-3.5 text-emerald-600" /> : <EyeOff className="w-3.5 h-3.5 text-slate-400" />}
                        <span>{p.status === 'published' ? 'Ẩn' : 'Bán'}</span>
                      </button>

                      <div className="flex items-center gap-1">
                        <Link
                          href={`/san-pham/${p.slug}`}
                          target="_blank"
                          className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200 transition-colors"
                          title="Xem trang web"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </Link>
                        <button
                          onClick={() => handleOpenEditProduct(p)}
                          className="p-1.5 rounded-lg text-brand-primary hover:bg-brand-light transition-colors"
                          title="Chỉnh sửa thiết bị"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDeleteProduct(p.id)}
                          className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 transition-colors"
                          title="Xóa thiết bị này"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <AdminPaginationBar
                page={productsPagination.page}
                totalPages={productsPagination.totalPages}
                totalItems={productsPagination.totalItems}
                pageSize={productsPagination.pageSize}
                startIndex={productsPagination.startIndex}
                endIndex={productsPagination.endIndex}
                itemLabel="thiết bị"
                onPageChange={productsPagination.setPage}
                onPageSizeChange={productsPagination.setPageSize}
              />
                </>
              )}
            </div>
          )}

          {/* ==================== TAB 7: PROJECTS (FULL CRUD) ==================== */}
          {!section && activeTab === 'projects' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-extrabold text-slate-900">Dự Án Điện Mặt Trời Đã Thi Công</h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Hồ sơ năng lực công trình thực tế đồng bộ lên website. Đầy đủ tính năng Thêm / Sửa / Xóa dự án.
                  </p>
                </div>
                <button
                  onClick={handleOpenAddProject}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#FF6B19] hover:bg-[#ea5d0f] text-white text-xs font-bold shadow-md shadow-orange-500/20"
                >
                  <Plus className="w-4 h-4" />
                  <span>+ Thêm Dự Án Mới</span>
                </button>
              </div>

              <ProjectsModeSettingsBar
                getToken={ensureValidToken}
                onChanged={(msg) => setRevalidateStatus(msg)}
              />

              <AdminStatusVaultTabs
                mode={projectStatusFilter}
                onChange={(next) => {
                  setProjectStatusFilter(next);
                  setSelectedProjectIds([]);
                }}
                publishedCount={publishedProjectsCount}
                draftCount={draftProjectsCount}
                itemLabel="dự án"
              />

              {/* Filters */}
              <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row items-center gap-3">
                <div className="relative flex-1 w-full">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchProject}
                    onChange={(e) => setSearchProject(e.target.value)}
                    placeholder="Tìm theo tên dự án, tỉnh thành thi công..."
                    className="w-full h-10 pl-9 pr-4 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-brand-primary"
                  />
                </div>

                <div className="flex items-center gap-2 w-full md:w-auto">
                  <select
                    value={projectTypeFilter}
                    onChange={(e) => setProjectTypeFilter(e.target.value)}
                    className="h-10 px-3 rounded-xl border border-slate-200 text-xs font-medium bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-brand-primary"
                  >
                    <option value="all">Tất cả loại hình</option>
                    <option value="dien-mat-troi-hybrid">Điện Mặt Trời Có Lưu Trữ</option>
                    <option value="nha-xuong-cong-nghiep">Nhà Xưởng Công Nghiệp</option>
                    <option value="thuong-mai-khach-san">Thương Mại & Khách Sạn</option>
                  </select>
                </div>
              </div>

              <AdminDataToolbar
                entity="projects"
                entityLabel="Dự Án"
                getToken={ensureValidToken}
                allIds={filteredProjects.map((p) => p.id)}
                pageIds={projectsPagination.paginatedItems.map((p) => p.id)}
                selectedIds={selectedProjectIds}
                onSelectionChange={setSelectedProjectIds}
                bulkActions={[
                  { action: 'publish', label: 'Xuất bản', tone: 'success' },
                  { action: 'draft', label: 'Chuyển nháp', tone: 'warning' },
                  {
                    action: 'delete',
                    label: 'Xóa đã chọn',
                    tone: 'danger',
                    confirmMessage: 'Xóa {count} dự án đã chọn?',
                  },
                ]}
                onCompleted={async (msg) => {
                  if (msg) setRevalidateStatus(msg);
                  await fetchProjectsList();
                }}
              />

              {/* Projects Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {projectsPagination.paginatedItems.map((proj) => (
                  <div
                    key={proj.id}
                    onClick={(e) => {
                      if (!shouldIgnoreRowClick(e)) handleOpenEditProject(proj);
                    }}
                    className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs hover:shadow-md hover:border-brand-primary/50 transition-all flex flex-col justify-between cursor-pointer"
                  >
                    <div>
                      <div className="h-44 relative bg-slate-100">
                        <Image
                          src={
                            proj.coverMediaUrl ||
                            'https://images.unsplash.com/photo-1509391365360-2e959784a276?auto=format&fit=crop&w=600&q=80'
                          }
                          alt={proj.title}
                          fill
                          className="object-cover"
                        />
                        <div className="absolute top-3 left-3 flex items-center gap-1.5">
                          <input
                            type="checkbox"
                            aria-label={`Chọn dự án ${proj.title}`}
                            checked={selectedProjectIds.includes(proj.id)}
                            onChange={(e) =>
                              setSelectedProjectIds((prev) =>
                                e.target.checked ? [...new Set([...prev, proj.id])] : prev.filter((id) => id !== proj.id)
                              )
                            }
                            className="w-4 h-4 accent-[#FF6B19] rounded bg-white shadow-xs"
                          />
                          <span className="px-2.5 py-0.5 rounded-full bg-[#FF6B19] text-white text-[11px] font-extrabold shadow-sm">
                            {proj.capacityKwp} kWp
                          </span>
                          {proj.externalUrl && (
                            <span
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#0d4ea6] text-white text-[10px] font-bold shadow-sm"
                              title={`Chuyển hướng tới: ${proj.externalUrl}`}
                            >
                              <ExternalLink className="w-3 h-3" />
                              Nhảy URL
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="p-4 space-y-2">
                        <p className="text-xs font-medium text-slate-400 flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-slate-400" />
                          <span>{proj.province?.name || 'Việt Nam'}</span>
                          <span>•</span>
                          <span>{proj.completedAt || 'Hoàn thành'}</span>
                        </p>
                        <h4 className="text-sm font-bold text-slate-900 line-clamp-2 leading-snug">{proj.title}</h4>
                        {proj.externalUrl ? (
                          <p className="text-[11px] font-mono text-[#0d4ea6] bg-blue-50 border border-blue-200/80 rounded-lg px-2 py-1 truncate">
                            ↗ {proj.externalUrl}
                          </p>
                        ) : (
                          <>
                            <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">{proj.summary}</p>
                            <QuickSeoActions path={`/du-an/${proj.slug}`} getToken={ensureValidToken} />
                          </>
                        )}
                      </div>
                    </div>

                    <div className="p-3 bg-slate-50/80 border-t border-slate-100 flex items-center justify-between">
                      {proj.externalUrl ? (
                        <a
                          href={proj.externalUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs font-bold text-[#0d4ea6] hover:underline flex items-center gap-1"
                        >
                          <span>Mở URL đích</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      ) : (
                        <Link
                          href={`/du-an/${proj.slug}`}
                          target="_blank"
                          className="text-xs font-bold text-slate-600 hover:text-brand-primary flex items-center gap-1"
                        >
                          <span>Xem trang</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </Link>
                      )}

                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => handleOpenEditProject(proj)}
                          className="p-1.5 rounded-lg text-brand-primary hover:bg-brand-light transition-colors"
                          title="Chỉnh sửa dự án"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDeleteProject(proj.id)}
                          className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 transition-colors"
                          title="Xóa dự án"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <AdminPaginationBar
                page={projectsPagination.page}
                totalPages={projectsPagination.totalPages}
                totalItems={projectsPagination.totalItems}
                pageSize={projectsPagination.pageSize}
                startIndex={projectsPagination.startIndex}
                endIndex={projectsPagination.endIndex}
                itemLabel="dự án"
                onPageChange={projectsPagination.setPage}
                onPageSizeChange={projectsPagination.setPageSize}
              />
            </div>
          )}

          {/* ==================== TAB 8: ARTICLES (FULL CRUD) ==================== */}
          {!section && activeTab === 'articles' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-extrabold text-slate-900">Bài Viết & Cẩm Nang Kỹ Thuật</h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Quản lý bài viết tin tức, chính sách năng lượng và cẩm nang điện mặt trời. Hỗ trợ Thêm / Sửa / Xóa.
                  </p>
                </div>
                <button
                  onClick={handleOpenAddArticle}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#FF6B19] hover:bg-[#ea5d0f] text-white text-xs font-bold shadow-md shadow-orange-500/20"
                >
                  <Plus className="w-4 h-4" />
                  <span>+ Viết Bài Viết Mới</span>
                </button>
              </div>

              <ProjectsModeSettingsBar
                getToken={ensureValidToken}
                onChanged={(msg) => setRevalidateStatus(msg)}
              />

              <AdminStatusVaultTabs
                mode={articleStatusFilter}
                onChange={(next) => {
                  setArticleStatusFilter(next);
                  setSelectedArticleIds([]);
                }}
                publishedCount={publishedArticlesCount}
                draftCount={draftArticlesCount}
                itemLabel="bài viết"
              />

              {/* Filters */}
              <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row items-center gap-3">
                <div className="relative flex-1 w-full">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchArticle}
                    onChange={(e) => setSearchArticle(e.target.value)}
                    placeholder="Tìm theo tiêu đề bài viết..."
                    className="w-full h-10 pl-9 pr-4 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-brand-primary"
                  />
                </div>

                <div className="flex items-center gap-2 w-full md:w-auto">
                  <select
                    value={articleCategoryFilter}
                    onChange={(e) => setArticleCategoryFilter(e.target.value)}
                    className="h-10 px-3 rounded-xl border border-slate-200 text-xs font-medium bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-brand-primary"
                  >
                    <option value="all">Tất cả chuyên mục</option>
                    <option value="Chính Sách Năng Lượng">Chính Sách Năng Lượng</option>
                    <option value="Giải Pháp & Kỹ Thuật">Giải Pháp & Kỹ Thuật</option>
                    <option value="Dự Án Thực Tế">Dự Án Thực Tế</option>
                  </select>
                </div>
              </div>

              <AdminDataToolbar
                entity="articles"
                entityLabel="Bài Viết"
                getToken={ensureValidToken}
                allIds={filteredArticles.map((a) => a.id)}
                pageIds={articlesPagination.paginatedItems.map((a) => a.id)}
                selectedIds={selectedArticleIds}
                onSelectionChange={setSelectedArticleIds}
                bulkActions={[
                  { action: 'publish', label: 'Xuất bản', tone: 'success' },
                  { action: 'draft', label: 'Chuyển nháp', tone: 'warning' },
                  {
                    action: 'delete',
                    label: 'Xóa đã chọn',
                    tone: 'danger',
                    confirmMessage: 'Xóa {count} bài viết đã chọn?',
                  },
                ]}
                onCompleted={async (msg) => {
                  if (msg) setRevalidateStatus(msg);
                  await fetchArticlesList();
                }}
              />

              {/* Articles Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {articlesPagination.paginatedItems.map((art) => (
                  <div
                    key={art.id}
                    onClick={(e) => {
                      if (!shouldIgnoreRowClick(e)) handleOpenEditArticle(art);
                    }}
                    className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs hover:shadow-md hover:border-brand-primary/50 transition-all flex flex-col justify-between cursor-pointer"
                  >
                    <div>
                      <div className="h-44 relative bg-slate-100">
                        <Image
                          src={
                            art.coverMediaUrl ||
                            'https://images.unsplash.com/photo-1509391365360-2e959784a276?auto=format&fit=crop&w=600&q=80'
                          }
                          alt={art.title}
                          fill
                          className="object-cover"
                        />
                        <div className="absolute top-3 left-3 flex items-center gap-1.5">
                          <input
                            type="checkbox"
                            aria-label={`Chọn bài viết ${art.title}`}
                            checked={selectedArticleIds.includes(art.id)}
                            onChange={(e) =>
                              setSelectedArticleIds((prev) =>
                                e.target.checked ? [...new Set([...prev, art.id])] : prev.filter((id) => id !== art.id)
                              )
                            }
                            className="w-4 h-4 accent-[#0D4EA6] rounded bg-white shadow-xs"
                          />
                          {art.category && (
                            <span className="text-[10px] font-bold text-brand-primary uppercase bg-white/90 backdrop-blur px-2.5 py-1 rounded-md shadow-xs">
                              {art.category}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="p-4 space-y-2">
                        <h4 className="text-sm font-bold text-slate-900 line-clamp-2 leading-snug">{art.title}</h4>
                        <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">{art.excerpt}</p>
                        <p className="text-[11px] text-slate-400 flex items-center gap-1 pt-1">
                          <Clock className="w-3.5 h-3.5" />
                          <span>{art.readTimeMinutes || 5} phút đọc</span>
                        </p>
                        <QuickSeoActions path={`/tin-tuc/${art.slug}`} getToken={ensureValidToken} />
                      </div>
                    </div>

                    <div className="p-3 bg-slate-50/80 border-t border-slate-100 flex items-center justify-between">
                      <Link
                        href={`/tin-tuc/${art.slug}`}
                        target="_blank"
                        className="text-xs font-bold text-slate-600 hover:text-brand-primary flex items-center gap-1"
                      >
                        <span>Đọc bài</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </Link>

                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => handleOpenEditArticle(art)}
                          className="p-1.5 rounded-lg text-brand-primary hover:bg-brand-light transition-colors"
                          title="Chỉnh sửa bài viết"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDeleteArticle(art.id)}
                          className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 transition-colors"
                          title="Xóa bài viết"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <AdminPaginationBar
                page={articlesPagination.page}
                totalPages={articlesPagination.totalPages}
                totalItems={articlesPagination.totalItems}
                pageSize={articlesPagination.pageSize}
                startIndex={articlesPagination.startIndex}
                endIndex={articlesPagination.endIndex}
                itemLabel="bài viết"
                onPageChange={articlesPagination.setPage}
                onPageSizeChange={articlesPagination.setPageSize}
              />
            </div>
          )}

          {/* ==================== TAB 9: SETTINGS & CACHE ==================== */}
          {!section && activeTab === 'settings' && (
            <div className="max-w-2xl bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-6">
              <div>
                <h2 className="text-xl font-extrabold text-slate-900">Cấu Hình Vận Hành & Làm Mới Bộ Nhớ Đệm</h2>
                <p className="text-xs text-slate-500 mt-0.5">Quản lý đồng bộ giữa CMS Backend và Next.js Cache</p>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700">Webhook Revalidate URL</span>
                  <code className="text-xs bg-white px-2 py-1 rounded border border-slate-200 text-brand-primary font-mono">
                    POST /api/cms/revalidate
                  </code>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700">Trạng Thái Kết Nối Backend Golang</span>
                  <span className="text-xs font-bold text-emerald-600 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Hoạt động (Port 3001)</span>
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700">Cơ Chế Phân Quyền</span>
                  <span className="text-xs text-slate-600 font-medium">HMAC-SHA256 & Bearer Token</span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700">Số lượng bản ghi quản lý</span>
                  <span className="text-xs font-bold text-slate-800">
                    {branches.length} Chi nhánh • {products.length} Sản phẩm • {projects.length} Dự án • {articles.length} Bài viết • {solutions.length} Giải pháp
                  </span>
                </div>
              </div>

              <div className="pt-2">
                <button
                  onClick={triggerRevalidate}
                  disabled={isRevalidating}
                  className="py-3 px-6 rounded-xl bg-brand-primary hover:bg-brand-navy text-white text-xs font-bold shadow-md transition-all flex items-center gap-2"
                >
                  <RefreshCw className={`w-4 h-4 ${isRevalidating ? 'animate-spin' : ''}`} />
                  <span>Kích Hoạt Làm Mới Toàn Bộ Cache Ngay (Purge Cache)</span>
                </button>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* ==================== MODALS FOR FULL CRUD ==================== */}

      {/* 1. BRANCH MODAL (NEW) */}
      {editingBranch && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-4xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
            <div className="p-5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3 bg-slate-50">
              <div className="flex items-center gap-2">
                <Building2 className="w-5 h-5 text-indigo-600" />
                <h3 className="text-base font-extrabold text-slate-900">
                  {isNewBranch ? 'Thêm Chi Nhánh / Trụ Sở Mới' : `Chỉnh Sửa Chi Nhánh: ${editingBranch.name}`}
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <div className="inline-flex rounded-xl bg-slate-200/80 p-0.5" role="tablist" aria-label="Chế độ soạn thảo hoặc xem trước chi nhánh">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={branchModalView === 'edit'}
                    onClick={() => setBranchModalView('edit')}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-all ${
                      branchModalView === 'edit'
                        ? 'bg-white text-brand-primary shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Soạn thảo</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={branchModalView === 'preview'}
                    onClick={() => setBranchModalView('preview')}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-all ${
                      branchModalView === 'preview'
                        ? 'bg-white text-[#FF6B19] shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Xem trước trang web</span>
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingBranch(null)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-700"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <form onSubmit={event => {
              if (event.currentTarget.querySelector('[data-image-upload="pending"]')) event.preventDefault();
              else void handleSaveBranch(event);
            }} className="p-6 space-y-4 overflow-y-auto flex-1">
              {branchModalView === 'preview' ? (
                <div className="space-y-4">
                  <AdminLocaleTabs
                    locale={branchEditLocale}
                    onChange={setBranchEditLocale}
                    hasVi={Boolean(editingBranch.name.trim() || editingBranch.aboutContent?.trim())}
                    hasEn={Object.values(branchEnglish).some((v) => typeof v === 'string' && v.trim().length > 0)}
                  />
                  <div className="solar-branch-preview-frame">
                    <BranchAboutView
                      branch={buildBranchPreview(editingBranch, branchEnglish, branchHoursText, branchEditLocale)}
                      english={branchEditLocale === 'en'}
                      preview
                    />
                  </div>
                </div>
              ) : (
              <>
              {/* Headquarters Toggle */}
              <div className="p-3.5 rounded-2xl bg-amber-50/80 border border-amber-200 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-amber-500 text-slate-900 flex items-center justify-center font-bold shadow-xs">
                    <Star className="w-4 h-4 fill-slate-900" />
                  </div>
                  <div>
                    <span className="text-xs font-black uppercase text-slate-900 block">Trụ Sở Chính Toàn Quốc</span>
                    <span className="text-[11px] text-slate-500">
                      Hiển thị ưu tiên hàng đầu trên TopBar, chân trang Footer và biểu mẫu báo giá
                    </span>
                  </div>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editingBranch.isHeadquarters || false}
                    onChange={(e) => setEditingBranch({ ...editingBranch, isHeadquarters: e.target.checked })}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-amber-500"></div>
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Mã Chi Nhánh (Code)</label>
                  <input
                    type="text"
                    required
                    value={editingBranch.code}
                    onChange={(e) => setEditingBranch({ ...editingBranch, code: e.target.value })}
                    placeholder="HCM-GV, BDI-QN, DNG-HC..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-600 font-mono uppercase"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Slug URL (/gioi-thieu/…)</label>
                  <input
                    type="text"
                    required
                    value={editingBranch.slug}
                    onChange={(e) => setEditingBranch({ ...editingBranch, slug: e.target.value })}
                    placeholder="go-vap, quy-nhon, da-nang"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-600 font-mono"
                  />
                </div>
              </div>

              {/* Compact Bilingual VI / EN Switcher for Text & Branch About Article */}
              <AdminLocaleTabs
                locale={branchEditLocale}
                onChange={setBranchEditLocale}
                hasVi={Boolean(editingBranch.name.trim() || editingBranch.aboutContent?.trim())}
                hasEn={Object.values(branchEnglish).some((v) => typeof v === 'string' && v.trim().length > 0)}
              />

              {branchEditLocale === 'vi' ? (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Tên Chi Nhánh / Văn Phòng (VI)</label>
                      <input
                        type="text"
                        required
                        value={editingBranch.name}
                        onChange={(e) => setEditingBranch({ ...editingBranch, name: e.target.value })}
                        placeholder="Ví dụ: Trụ Sở Chính — TP. Hồ Chí Minh"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-600"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Khu Vực / Tỉnh Thành (VI)</label>
                      <input
                        type="text"
                        value={editingBranch.provinceName || ''}
                        onChange={(e) => setEditingBranch({ ...editingBranch, provinceName: e.target.value })}
                        placeholder="TP. Hồ Chí Minh, Gia Lai, Đà Nẵng, Hà Nội..."
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-600"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Địa Chỉ Chi Tiết (VI)</label>
                    <input
                      type="text"
                      required
                      value={editingBranch.streetAddress}
                      onChange={(e) => setEditingBranch({ ...editingBranch, streetAddress: e.target.value })}
                      placeholder="01 Lê Duẩn, P. Lý Thường Kiệt, TP. Quy Nhơn, Bình Định"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-600"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Mô Tả Ngắn Chi Nhánh (VI — Thẻ & SEO)</label>
                    <textarea
                      rows={2}
                      value={editingBranch.aboutSummary || ''}
                      onChange={(e) => setEditingBranch({ ...editingBranch, aboutSummary: e.target.value })}
                      placeholder="Tóm tắt năng lực kỹ thuật, khu vực phục vụ và dịch vụ trọng tâm..."
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-600"
                    />
                  </div>

                  <RichContentEditor
                    key={`dash-branch-vi-${editingBranch.id}`}
                    label="Bài Giới Thiệu Riêng Của Chi Nhánh (Tiếng Việt — Word Editor)"
                    value={editingBranch.aboutContent}
                    getToken={ensureValidToken}
                    documentLayout
                    onChange={(doc) =>
                      setEditingBranch((current) =>
                        current
                          ? { ...current, aboutContent: hasDocumentContent(doc) ? JSON.stringify(doc) : '' }
                          : current
                      )
                    }
                  />
                </div>
              ) : (
                <div lang="en" className="space-y-3 rounded-2xl border border-orange-200/80 bg-orange-50/20 p-4">
                  <p className="text-xs text-slate-600">
                    <strong>English Edition:</strong> Shared fields (code, slug, contacts, photos, map) are reused automatically. Leave blank to fall back to Vietnamese.
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Branch Name (EN)</label>
                      <input
                        type="text"
                        value={branchEnglish.name || ''}
                        onChange={(e) => setBranchEnglish({ ...branchEnglish, name: e.target.value })}
                        placeholder={editingBranch.name}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-600"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Province / City (EN)</label>
                      <input
                        type="text"
                        value={branchEnglish.provinceName || ''}
                        onChange={(e) => setBranchEnglish({ ...branchEnglish, provinceName: e.target.value })}
                        placeholder={editingBranch.provinceName || ''}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-600"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Street Address (EN)</label>
                    <input
                      type="text"
                      value={branchEnglish.streetAddress || ''}
                      onChange={(e) => setBranchEnglish({ ...branchEnglish, streetAddress: e.target.value })}
                      placeholder={editingBranch.streetAddress}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-600"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Short Summary (EN — Card & SEO)</label>
                    <textarea
                      rows={2}
                      value={branchEnglish.aboutSummary || ''}
                      onChange={(e) => setBranchEnglish({ ...branchEnglish, aboutSummary: e.target.value })}
                      placeholder={editingBranch.aboutSummary || ''}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-600"
                    />
                  </div>

                  <RichContentEditor
                    key={`dash-branch-en-${editingBranch.id}`}
                    label="Branch Introduction Article (English — Word Editor)"
                    value={branchEnglish.aboutContent}
                    getToken={ensureValidToken}
                    documentLayout
                    onChange={(doc) =>
                      setBranchEnglish((current) => ({
                        ...current,
                        aboutContent: hasDocumentContent(doc) ? JSON.stringify(doc) : '',
                      }))
                    }
                  />
                </div>
              )}

              {/* Direct Branch Contacts */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 bg-slate-50 rounded-xl border border-slate-200">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">Hotline / SĐT Chi Nhánh</label>
                  <input
                    type="text"
                    value={editingBranch.phone || ''}
                    onChange={(e) => setEditingBranch({ ...editingBranch, phone: e.target.value })}
                    placeholder="0901 234 567"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-600 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">Email Chi Nhánh</label>
                  <input
                    type="email"
                    value={editingBranch.email || ''}
                    onChange={(e) => setEditingBranch({ ...editingBranch, email: e.target.value })}
                    placeholder="chinhanh@bmsolar.vn"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-600 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">Zalo Tư Vấn Chi Nhánh</label>
                  <input
                    type="text"
                    value={editingBranch.zalo || ''}
                    onChange={(e) => setEditingBranch({ ...editingBranch, zalo: e.target.value })}
                    placeholder="0901234567"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-600 font-mono"
                  />
                </div>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Link Google Maps (Embed hoặc URL)</label>
                  <input
                    type="text"
                    value={editingBranch.mapEmbedUrl || ''}
                    onChange={(e) => setEditingBranch({ ...editingBranch, mapEmbedUrl: e.target.value })}
                    placeholder="https://maps.google.com/..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-600 font-mono"
                  />
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-start">
                  <ImageUploadField
                    label="Ảnh showroom / văn phòng"
                    value={editingBranch.imageUrl}
                    getToken={ensureValidToken}
                    onUpload={({ url }) => setEditingBranch((current) => current && ({ ...current, imageUrl: url }))}
                    onUrlChange={(url) => setEditingBranch((current) => current && ({ ...current, imageUrl: url }))}
                  />
                  <VideoUploadField
                    label="Video trung tâm / cửa hàng"
                    value={editingBranch.videoUrl ?? ''}
                    getToken={ensureValidToken}
                    onChange={(url) => setEditingBranch((current) => current && ({ ...current, videoUrl: url }))}
                  />
                </div>
              </div>

              <BranchHoursEditor value={branchHoursText} onChange={setBranchHoursText} />

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Trạng Thái Hoạt Động</label>
                  <select
                    value={editingBranch.isActive ? 'true' : 'false'}
                    onChange={(e) => setEditingBranch({ ...editingBranch, isActive: e.target.value === 'true' })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-600 bg-white"
                  >
                    <option value="true">Đang hoạt động (Mở cửa)</option>
                    <option value="false">Tạm dừng (Đóng cửa)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Thứ Tự Hiển Thị</label>
                  <input
                    type="number"
                    value={editingBranch.sortOrder || 1}
                    onChange={(e) => setEditingBranch({ ...editingBranch, sortOrder: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-600"
                  />
                </div>
              </div>
              </>
              )}

              <div className="pt-4 flex items-center justify-end gap-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingBranch(null)}
                  className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 text-xs font-bold"
                >
                  Hủy Bỏ
                </button>
                <button
                  type="submit"
                  disabled={savingBranch}
                  className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-md transition-all flex items-center gap-1.5"
                >
                  {savingBranch ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  <span>Lưu Chi Nhánh</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 2. LEAD MODAL */}
      {editingLead && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5 text-brand-primary" />
                <h3 className="text-base font-extrabold text-slate-900">
                  {isNewLead ? 'Tiếp Nhận Khách Hàng Mới' : `Cập Nhật Lead: ${editingLead.fullName}`}
                </h3>
              </div>
              <button
                onClick={() => setEditingLead(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveLead} className="p-6 space-y-4 overflow-y-auto max-h-[75vh]">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Họ và Tên Khách Hàng</label>
                <input
                  type="text"
                  required
                  value={editingLead.fullName}
                  onChange={(e) => setEditingLead({ ...editingLead, fullName: e.target.value })}
                  placeholder="Ví dụ: Nguyễn Văn Hùng"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Số Điện Thoại</label>
                <input
                  type="text"
                  required
                  value={editingLead.phone}
                  onChange={(e) => setEditingLead({ ...editingLead, phone: e.target.value })}
                  placeholder="0912 345 678"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Địa Chỉ Lắp Đặt</label>
                <input
                  type="text"
                  value={editingLead.address}
                  onChange={(e) => setEditingLead({ ...editingLead, address: e.target.value })}
                  placeholder="Địa chỉ nhà / công trình"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Loại Mái</label>
                  <input
                    type="text"
                    value={editingLead.roofType || ''}
                    onChange={(e) => setEditingLead({ ...editingLead, roofType: e.target.value })}
                    placeholder="Mái ngói, Mái tôn, Bằng..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Tiền Điện/Tháng</label>
                  <input
                    type="text"
                    value={editingLead.monthlyElectricityCost || ''}
                    onChange={(e) => setEditingLead({ ...editingLead, monthlyElectricityCost: e.target.value })}
                    placeholder="3.500.000 VNĐ"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Chi Nhánh Phụ Trách</label>
                  <select
                    value={editingLead.branchId || branches[0]?.id || 'br_qn_01'}
                    onChange={(e) =>
                      setEditingLead({
                        ...editingLead,
                        branchId: e.target.value,
                        branch: branches.find((b) => b.id === e.target.value)?.name || 'Trụ sở chính',
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary bg-white"
                  >
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Trạng Thái Xử Lý</label>
                  <select
                    value={editingLead.status}
                    onChange={(e) => setEditingLead({ ...editingLead, status: e.target.value as any })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary bg-white"
                  >
                    <option value="new">Mới tiếp nhận</option>
                    <option value="contacted">Đã gọi điện</option>
                    <option value="surveying">Đang khảo sát 3D</option>
                    <option value="quoted">Đã gửi báo giá</option>
                    <option value="won">Chốt hợp đồng</option>
                    <option value="lost">Hủy tư vấn</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Ghi Chú Tư Vấn</label>
                <textarea
                  rows={3}
                  value={editingLead.notes || ''}
                  onChange={(e) => setEditingLead({ ...editingLead, notes: e.target.value })}
                  placeholder="Ghi chú chi tiết nhu cầu khách hàng..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary"
                />
              </div>

              <div className="pt-4 flex items-center justify-end gap-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingLead(null)}
                  className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 text-xs font-bold"
                >
                  Hủy Bỏ
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-brand-primary hover:bg-brand-navy text-white text-xs font-bold shadow-md transition-all flex items-center gap-1.5"
                >
                  <Save className="w-4 h-4" />
                  <span>Lưu Khách Hàng</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 3. PRODUCT MODAL */}
      {editingProduct && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-5xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <div className="flex items-center gap-2">
                <Package className="w-5 h-5 text-brand-primary" />
                <h3 className="text-base font-extrabold text-slate-900">
                  {isNewProduct ? 'Thêm Thiết Bị Mới Vào Danh Mục' : `Chỉnh Sửa Thiết Bị: ${editingProduct.name}`}
                </h3>
              </div>
              <button
                onClick={() => setEditingProduct(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={event => {
              if (event.currentTarget.querySelector('[data-image-upload="pending"]')) event.preventDefault();
              else if (event.currentTarget.querySelector("[data-invalid-specifications]")) event.preventDefault();
              else void handleSaveProduct(event);
            }} className="p-6 space-y-4 overflow-y-auto max-h-[75vh]">
              {/* Language-specific text content (Compact VI / EN Switcher) */}
              <AdminContentLanguages
                value={editingProduct.english}
                getToken={ensureValidToken}
                fields={["title", "summary", "body"]}
                hasVi={Boolean(editingProduct.name?.trim() || editingProduct.summary?.trim() || editingProduct.description?.trim())}
                onChange={(english) =>
                  setEditingProduct((current) => {
                    if (!current) return current;
                    const nextSlug =
                      (isNewProduct || !current.slug) && !current.name?.trim() && english.title?.trim()
                        ? generateVietnameseSlug(english.title)
                        : current.slug;
                    return { ...current, slug: nextSlug, english };
                  })
                }
              >
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Tên Thiết Bị (Tiếng Việt) {!editingProduct.english?.title?.trim() && '*'}
                  </label>
                  <input
                    type="text"
                    required={!editingProduct.english?.title?.trim()}
                    value={editingProduct.name}
                    onChange={(e) => {
                      const nextName = e.target.value;
                      setEditingProduct({
                        ...editingProduct,
                        name: nextName,
                        slug:
                          isNewProduct || !editingProduct.slug
                            ? generateVietnameseSlug(nextName || editingProduct.english?.title || '')
                            : editingProduct.slug,
                      });
                    }}
                    placeholder="Ví dụ: Tấm Pin Canadian Solar 550W Mono HiKu6"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Mô Tả Tóm Tắt (Tiếng Việt)</label>
                  <textarea
                    rows={3}
                    value={editingProduct.summary || ''}
                    onChange={(e) => setEditingProduct({ ...editingProduct, summary: e.target.value })}
                    placeholder="Tóm tắt tính năng kỹ thuật và ưu điểm nổi bật..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary"
                  />
                </div>

                {/* 4 Admin-CRUDable Word-like Product Detail Tabs: Tổng quan | Chứng chỉ | Chính sách | Tài liệu */}
                {(() => {
                  let parsedTabs: { overview?: string; certificates?: string; policy?: string; documents?: string } = {};
                  try {
                    if (editingProduct.tabsJson) parsedTabs = JSON.parse(editingProduct.tabsJson);
                  } catch {}
                  const updateTabDoc = (
                    field: 'overview' | 'certificates' | 'policy' | 'documents',
                    doc: unknown
                  ) => {
                    const next = { ...parsedTabs, [field]: JSON.stringify(doc) };
                    setEditingProduct((current) => current && ({ ...current, tabsJson: JSON.stringify(next) }));
                  };
                  const tabDefs: Array<{ key: 'overview' | 'certificates' | 'policy' | 'documents'; label: string }> = [
                    { key: 'overview', label: '1. Tổng quan' },
                    { key: 'certificates', label: '2. Chứng chỉ' },
                    { key: 'policy', label: '3. Chính sách' },
                    { key: 'documents', label: '4. Tài liệu' },
                  ];
                  return (
                    <div className="rounded-2xl border border-blue-200 bg-blue-50/40 p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h4 className="text-xs font-extrabold uppercase text-[#0D2E63]">
                            4 Ô Nội Dung Chi Tiết Thiết Bị (Trình soạn thảo Word)
                          </h4>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            Trình bày tiêu đề, danh sách, bảng ý, chèn ảnh minh họa như Word cho từng mục. Để trống sẽ hiển thị mẫu chuẩn BM SOLAR.
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 border-b border-blue-200/80 pb-2.5">
                        {tabDefs.map((tab) => {
                          const isActive = activeProductTabEditor === tab.key;
                          return (
                            <button
                              key={tab.key}
                              type="button"
                              onClick={() => setActiveProductTabEditor(tab.key)}
                              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors ${
                                isActive
                                  ? 'bg-[#0D4EA6] text-white shadow-xs'
                                  : 'bg-white text-slate-700 border border-slate-200 hover:bg-blue-50'
                              }`}
                            >
                              {tab.label}
                            </button>
                          );
                        })}
                      </div>
                      <RichContentEditor
                        key={`${editingProduct.id}-${activeProductTabEditor}`}
                        label={`Nội dung mục: ${tabDefs.find((t) => t.key === activeProductTabEditor)?.label || ''}`}
                        value={parsedTabs[activeProductTabEditor] || ''}
                        getToken={ensureValidToken}
                        documentLayout
                        onChange={(document) => updateTabDoc(activeProductTabEditor, document)}
                      />
                    </div>
                  );
                })()}

                <RichContentEditor
                  label="Mô tả chi tiết sản phẩm (Tiếng Việt)"
                  value={editingProduct.description}
                  getToken={ensureValidToken}
                  documentLayout
                  onChange={(document) =>
                    setEditingProduct((current) => current && ({ ...current, description: JSON.stringify(document) }))
                  }
                />
              </AdminContentLanguages>

              {/* Shared Product Fields (SKU, Slug, Category, Brand, Pricing, Consult URL, Images, Specifications) */}
              <div className="pt-2 border-t border-slate-200/80 space-y-4">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                  Thông tin dùng chung (SKU, Slug, Danh mục, Hãng, Giá, Ảnh &amp; Thông số kỹ thuật)
                </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Mã SKU <span className="text-[10px] font-semibold normal-case text-slate-400">(Để trống để tự sinh)</span>
                  </label>
                  <input
                    type="text"
                    value={editingProduct.sku}
                    onChange={(e) => setEditingProduct({ ...editingProduct, sku: e.target.value })}
                    placeholder="Tự sinh nếu để trống (hoặc nhập thủ công)"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary"
                  />
                </div>
                <div>
                  <label className="flex items-center justify-between gap-1 text-xs font-bold text-slate-700 uppercase mb-1">
                    <span>Đường Dẫn Slug URL</span>
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold normal-case text-slate-500">
                      <Lock className="w-3 h-3" />
                      Tự sinh theo tên (khóa chỉnh sửa)
                    </span>
                  </label>
                  <input
                    type="text"
                    readOnly
                    tabIndex={-1}
                    value={editingProduct.slug || generateVietnameseSlug(editingProduct.name || editingProduct.english?.title || '')}
                    placeholder="Tự động tạo theo tên thiết bị..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-100 text-slate-600 text-sm font-mono cursor-not-allowed select-all"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <label className="block text-xs font-bold text-slate-700 uppercase">Danh Mục Thiết Bị</label>
                    <button
                      type="button"
                      onClick={() => {
                        setShowQuickCategory((v) => !v);
                        setQuickCategoryError('');
                      }}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-50 hover:bg-blue-100 text-brand-primary text-[11px] font-bold transition-colors"
                    >
                      <Plus className="w-3 h-3" />
                      <span>{showQuickCategory ? 'Đóng' : 'Thêm danh mục mới'}</span>
                    </button>
                  </div>
                  <select
                    value={editingProduct.category?.id || editingProduct.category?.slug || ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      const found = catalogCategories.find((c) => c.id === val || c.slug === val);
                      if (found) {
                        setEditingProduct({
                          ...editingProduct,
                          category: { id: found.id, slug: found.slug, name: found.name },
                        });
                      } else {
                        setEditingProduct({
                          ...editingProduct,
                          category: { slug: val, name: val },
                        });
                      }
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary bg-white"
                  >
                    {catalogCategories.length > 0 ? (
                      catalogCategories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))
                    ) : (
                      <>
                        <option value="tam-pin-nang-luong">Tấm Pin NLMT</option>
                        <option value="bien-tan-inverter">Inverter - Biến Tần</option>
                        <option value="pin-luu-tru-bess">Lithium - Lưu Trữ</option>
                        <option value="all-in-one-dong-bo">All In One - Đồng Bộ</option>
                        <option value="bess-luu-tru-lon">BESS - Lưu Trữ Lớn</option>
                        <option value="phu-kien-solar">Phụ Kiện Solar</option>
                      </>
                    )}
                  </select>
                </div>
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <label className="block text-xs font-bold text-slate-700 uppercase">Hãng Sản Xuất (Brand) *</label>
                    <button
                      type="button"
                      onClick={() => {
                        setShowQuickBrand((v) => !v);
                        setQuickBrandError('');
                      }}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-orange-50 hover:bg-orange-100 text-[#FF6B19] text-[11px] font-bold transition-colors"
                    >
                      <Plus className="w-3 h-3" />
                      <span>{showQuickBrand ? 'Đóng' : 'Thêm hãng mới'}</span>
                    </button>
                  </div>
                  <select
                    required
                    value={editingProduct.brand?.id || ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      const found = catalogBrands.find((b) => b.id === val);
                      const prevExtra = (editingProduct.brandIds || []).filter((id) => id !== editingProduct.brand?.id && id !== val);
                      setEditingProduct({
                        ...editingProduct,
                        brand: found ? { id: found.id, name: found.name, slug: found.slug } : undefined,
                        brandName: found?.name || '',
                        brandIds: found ? [found.id, ...prevExtra] : prevExtra,
                      });
                    }}
                    className={`w-full px-3 py-2 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary bg-white ${
                      !editingProduct.brand?.id ? 'border-amber-400 bg-amber-50/30' : 'border-slate-300'
                    }`}
                  >
                    <option value="">-- Bắt buộc chọn thương hiệu chính --</option>
                    {catalogBrands.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}{b.isActive === false ? ' (Đang ẩn)' : ''}
                      </option>
                    ))}
                  </select>
                  {!editingProduct.brand?.id && (
                    <p className="mt-1 text-[11px] font-semibold text-amber-700">
                      Phải có ít nhất 1 thương hiệu trước khi lưu sản phẩm. Nếu chưa có trong danh sách, bấm <strong>+ Thêm hãng mới</strong>.
                    </p>
                  )}

                  {/* Multi-Brand Selector (1 or more brands per product) */}
                  {catalogBrands.length > 1 && (
                    <div className="mt-2.5 p-2.5 rounded-xl border border-slate-200 bg-slate-50/80 space-y-1.5">
                      <span className="block text-[11px] font-bold text-slate-600">
                        Thương hiệu kết hợp thêm (tùy chọn — chọn nhiều hãng cho Combo / Hệ đồng bộ):
                      </span>
                      <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                        {catalogBrands
                          .filter((b) => b.id !== editingProduct.brand?.id)
                          .map((b) => {
                            const selected = (editingProduct.brandIds || []).includes(b.id);
                            return (
                              <button
                                key={b.id}
                                type="button"
                                onClick={() => {
                                  const primaryId = editingProduct.brand?.id;
                                  const current = new Set(editingProduct.brandIds || []);
                                  if (primaryId) current.add(primaryId);
                                  if (selected) current.delete(b.id);
                                  else current.add(b.id);
                                  const ordered = primaryId
                                    ? [primaryId, ...Array.from(current).filter((id) => id !== primaryId)]
                                    : Array.from(current);
                                  setEditingProduct({ ...editingProduct, brandIds: ordered });
                                }}
                                className={`px-2 py-0.5 rounded-lg border text-[11px] font-bold transition-colors ${
                                  selected
                                    ? 'bg-[#0D4EA6] border-[#0D4EA6] text-white'
                                    : 'bg-white border-slate-200 text-slate-600 hover:border-[#0D4EA6] hover:text-[#0D4EA6]'
                                }`}
                              >
                                {selected ? '✓ ' : '+ '}
                                {b.name}
                              </button>
                            );
                          })}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {showQuickCategory && (
                <div className="p-3.5 rounded-xl border border-blue-200 bg-blue-50/50 space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-extrabold text-slate-800">Thêm nhanh Danh Mục Thiết Bị</p>
                    <span className="text-[11px] text-slate-500">Lưu trực tiếp vào DB &amp; tự động chọn</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">Tên danh mục *</label>
                      <input
                        type="text"
                        value={quickCategoryName}
                        onChange={(e) => setQuickCategoryName(e.target.value)}
                        placeholder="VD: Bộ tối ưu công suất (Optimizer)..."
                        className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-brand-primary"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">Slug URL (tùy chọn)</label>
                      <input
                        type="text"
                        value={quickCategorySlug}
                        onChange={(e) => setQuickCategorySlug(e.target.value)}
                        placeholder="Tự tạo theo tên nếu để trống"
                        className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-mono focus:outline-none focus:ring-2 focus:ring-brand-primary"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Mô tả ngắn (tùy chọn)</label>
                    <input
                      type="text"
                      value={quickCategoryDesc}
                      onChange={(e) => setQuickCategoryDesc(e.target.value)}
                      placeholder="Mô tả ngắn về nhóm thiết bị này..."
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-brand-primary"
                    />
                  </div>
                  {quickCategoryError && <p className="text-xs font-semibold text-red-600">{quickCategoryError}</p>}
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowQuickCategory(false)}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-600 hover:bg-slate-50"
                    >
                      Hủy
                    </button>
                    <button
                      type="button"
                      disabled={savingQuickCategory}
                      onClick={handleCreateQuickCategory}
                      className="px-3.5 py-1.5 rounded-lg bg-brand-primary hover:bg-brand-navy text-white text-xs font-bold disabled:opacity-60"
                    >
                      {savingQuickCategory ? 'Đang lưu...' : 'Tạo & Chọn Danh Mục'}
                    </button>
                  </div>
                </div>
              )}

              {showQuickBrand && (
                <div className="p-3.5 rounded-xl border border-orange-200 bg-orange-50/50 space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-extrabold text-slate-800">Thêm nhanh Hãng Sản Xuất (Brand)</p>
                    <span className="text-[11px] text-slate-500">Lưu trực tiếp vào DB & tự động chọn</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">Tên thương hiệu *</label>
                      <input
                        type="text"
                        value={quickBrandName}
                        onChange={(e) => setQuickBrandName(e.target.value)}
                        placeholder="VD: SMA Solar, Fronius, GoodWe..."
                        className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-brand-primary"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">Xuất xứ</label>
                      <input
                        type="text"
                        value={quickBrandOrigin}
                        onChange={(e) => setQuickBrandOrigin(e.target.value)}
                        placeholder="VD: Đức, Nhật Bản, Hà Lan..."
                        className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-brand-primary"
                      />
                    </div>
                  </div>
                  <ImageUploadField
                    label="Logo hãng (tùy chọn — để trống sẽ tự tạo biểu trưng chữ)"
                    value={quickBrandLogoUrl}
                    assetId={quickBrandLogoId}
                    getToken={ensureValidToken}
                    onUpload={({ id, url }) => {
                      setQuickBrandLogoId(id);
                      setQuickBrandLogoUrl(url);
                    }}
                  />
                  {!quickBrandLogoUrl && quickBrandName.trim() && (
                    <div className="flex items-center justify-between gap-3 rounded-xl border border-blue-200/80 bg-blue-50/40 px-3 py-2">
                      <span className="text-[11px] font-semibold text-slate-600">
                        Biểu trưng chữ tự động:
                      </span>
                      <div className="rounded-lg border border-slate-200 bg-white px-3 py-1.5">
                        <BrandLogoBadge name={quickBrandName} size="sm" />
                      </div>
                    </div>
                  )}
                  {quickBrandError && <p className="text-xs font-semibold text-red-600">{quickBrandError}</p>}
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowQuickBrand(false)}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-600 hover:bg-slate-50"
                    >
                      Hủy
                    </button>
                    <button
                      type="button"
                      disabled={savingQuickBrand}
                      onClick={handleCreateQuickBrand}
                      className="px-3.5 py-1.5 rounded-lg bg-[#FF6B19] hover:bg-[#e55a0c] text-white text-xs font-bold disabled:opacity-60"
                    >
                      {savingQuickBrand ? 'Đang lưu...' : 'Tạo & Chọn Hãng'}
                    </button>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Công Suất (W)</label>
                  <input
                    type="number"
                    value={editingProduct.capacityW || ''}
                    onChange={(e) => setEditingProduct({ ...editingProduct, capacityW: Number(e.target.value) })}
                    placeholder="550"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Bảo Hành (Năm)</label>
                  <input
                    type="number"
                    value={editingProduct.warrantyYears || ''}
                    onChange={(e) => setEditingProduct({ ...editingProduct, warrantyYears: Number(e.target.value) })}
                    placeholder="25"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Trạng Thái</label>
                  <select
                    value={editingProduct.status || 'published'}
                    onChange={(e) => setEditingProduct({ ...editingProduct, status: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary bg-white"
                  >
                    <option value="published">Đang bán (Published)</option>
                    <option value="draft">Bản nháp (Draft)</option>
                  </select>
                </div>
              </div>

              {/* Product Pricing Section: Min - Max Range, Original Price, Sale Price & Auto Discount % */}
              {(() => {
                const liveDiscount = computeDiscountPercent({
                  priceMin: editingProduct.priceMin,
                  priceMax: editingProduct.priceMax,
                  originalPrice: editingProduct.originalPrice,
                  salePrice: editingProduct.salePrice,
                });
                const pricingValidationError = validateProductPricing({
                  priceMin: editingProduct.priceMin,
                  priceMax: editingProduct.priceMax,
                  originalPrice: editingProduct.originalPrice,
                  salePrice: editingProduct.salePrice,
                });
                const hasAnyPrice = Boolean(
                  editingProduct.priceMin ||
                    editingProduct.priceMax ||
                    editingProduct.originalPrice ||
                    editingProduct.salePrice
                );
                return (
                  <div
                    className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3"
                    data-invalid-pricing={pricingValidationError ? 'true' : undefined}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-extrabold text-slate-800 uppercase">
                          Giá Sản Phẩm &amp; Khuyến Mãi (VNĐ)
                        </p>
                        <p className="text-[11px] text-slate-500">
                          Nhập mức giá thấp đến cao (hiển thị cách nhau bằng dấu &quot;-&quot;). Có thể thêm giá gốc và giá giảm để tự động tính %.
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {liveDiscount > 0 && (
                          <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-red-600 text-white text-xs font-extrabold tabular-nums">
                            Tự tính giảm -{liveDiscount}%
                          </span>
                        )}
                        {hasAnyPrice && (
                          <button
                            type="button"
                            onClick={() =>
                              setEditingProduct({
                                ...editingProduct,
                                priceMin: null,
                                priceMax: null,
                                originalPrice: null,
                                salePrice: null,
                              })
                            }
                            className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-[11px] font-bold text-slate-600 hover:bg-slate-100"
                          >
                            Xóa giá
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Row 1: Min Price - Max Price */}
                    <div>
                      <span className="block text-[11px] font-bold text-slate-700 uppercase mb-1.5">
                        Khoảng giá hiển thị (Từ mức thấp — đến mức cao)
                      </span>
                      <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] items-center gap-2">
                        <div>
                          <label className="sr-only" htmlFor="admin-product-price-min">
                            Giá thấp nhất (VNĐ)
                          </label>
                          <input
                            id="admin-product-price-min"
                            type="text"
                            inputMode="numeric"
                            value={editingProduct.priceMin ? editingProduct.priceMin.toLocaleString('vi-VN') : ''}
                            onChange={(e) =>
                              setEditingProduct({
                                ...editingProduct,
                                priceMin: parsePriceInput(e.target.value) ?? null,
                              })
                            }
                            placeholder="Giá thấp nhất (VD: 12.000.000)"
                            className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-semibold tabular-nums focus:outline-none focus:ring-2 focus:ring-brand-primary"
                          />
                          {editingProduct.priceMin ? (
                            <span className="block mt-0.5 text-[11px] text-slate-500 tabular-nums">
                              Từ: {formatVnd(editingProduct.priceMin)}
                            </span>
                          ) : null}
                        </div>

                        <span className="hidden sm:inline-flex items-center justify-center w-6 h-6 rounded-full bg-slate-200 text-slate-700 font-black text-sm">
                          -
                        </span>

                        <div>
                          <label className="sr-only" htmlFor="admin-product-price-max">
                            Giá cao nhất (VNĐ)
                          </label>
                          <input
                            id="admin-product-price-max"
                            type="text"
                            inputMode="numeric"
                            value={editingProduct.priceMax ? editingProduct.priceMax.toLocaleString('vi-VN') : ''}
                            onChange={(e) =>
                              setEditingProduct({
                                ...editingProduct,
                                priceMax: parsePriceInput(e.target.value) ?? null,
                              })
                            }
                            placeholder="Giá cao nhất (VD: 18.000.000)"
                            className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-semibold tabular-nums focus:outline-none focus:ring-2 focus:ring-brand-primary"
                          />
                          {editingProduct.priceMax ? (
                            <span className="block mt-0.5 text-[11px] text-slate-500 tabular-nums">
                              Đến: {formatVnd(editingProduct.priceMax)}
                            </span>
                          ) : null}
                        </div>
                      </div>
                    </div>

                    {/* Row 2: Original Price & Sale Price (optional) */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                      <div>
                        <label
                          htmlFor="admin-product-original-price"
                          className="block text-[11px] font-bold text-slate-700 uppercase mb-1"
                        >
                          Giá Gốc (nếu có — VNĐ)
                        </label>
                        <input
                          id="admin-product-original-price"
                          type="text"
                          inputMode="numeric"
                          value={
                            editingProduct.originalPrice ? editingProduct.originalPrice.toLocaleString('vi-VN') : ''
                          }
                          onChange={(e) =>
                            setEditingProduct({
                              ...editingProduct,
                              originalPrice: parsePriceInput(e.target.value) ?? null,
                            })
                          }
                          placeholder="VD: 20.000.000"
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-semibold tabular-nums focus:outline-none focus:ring-2 focus:ring-brand-primary"
                        />
                        {editingProduct.originalPrice ? (
                          <span className="block mt-0.5 text-[11px] text-slate-500 tabular-nums">
                            Giá gốc: {formatVnd(editingProduct.originalPrice)}
                          </span>
                        ) : null}
                      </div>

                      <div>
                        <label
                          htmlFor="admin-product-sale-price"
                          className="block text-[11px] font-bold text-slate-700 uppercase mb-1"
                        >
                          Giá Giảm (nếu có — VNĐ)
                        </label>
                        <input
                          id="admin-product-sale-price"
                          type="text"
                          inputMode="numeric"
                          value={editingProduct.salePrice ? editingProduct.salePrice.toLocaleString('vi-VN') : ''}
                          onChange={(e) =>
                            setEditingProduct({
                              ...editingProduct,
                              salePrice: parsePriceInput(e.target.value) ?? null,
                            })
                          }
                          placeholder="VD: 15.000.000"
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-semibold tabular-nums focus:outline-none focus:ring-2 focus:ring-brand-primary"
                        />
                        {editingProduct.salePrice ? (
                          <span className="block mt-0.5 text-[11px] text-emerald-700 font-semibold tabular-nums">
                            Giá giảm: {formatVnd(editingProduct.salePrice)}
                            {liveDiscount > 0 ? ` (-${liveDiscount}%)` : ''}
                          </span>
                        ) : null}
                      </div>
                    </div>

                    {pricingValidationError && (
                      <p role="alert" className="text-xs font-bold text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                        {pricingValidationError}
                      </p>
                    )}

                    {/* Live Customer Preview */}
                    <div className="rounded-xl border border-slate-200 bg-white p-3">
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                        Xem trước hiển thị giá trên website
                      </span>
                      <ProductPriceDisplay
                        priceMin={editingProduct.priceMin}
                        priceMax={editingProduct.priceMax}
                        originalPrice={editingProduct.originalPrice}
                        salePrice={editingProduct.salePrice}
                        variant="detail"
                      />
                    </div>

                    {/* Auto-Matched Solution Price Tier Preview */}
                    {(() => {
                      const autoTiers = matchSolutionPriceTiers({
                        priceMin: editingProduct.priceMin,
                        priceMax: editingProduct.priceMax,
                        originalPrice: editingProduct.originalPrice,
                        salePrice: editingProduct.salePrice,
                      });
                      return (
                        <div
                          className={`rounded-xl border p-3 text-xs space-y-1.5 ${
                            autoTiers.length > 0
                              ? 'border-emerald-200 bg-emerald-50/70 text-emerald-900'
                              : 'border-slate-200 bg-slate-100/70 text-slate-600'
                          }`}
                        >
                          <span className="block text-[10px] font-extrabold uppercase tracking-wider">
                            Tự động đồng bộ vào khung giá Giải pháp (/giai-phap &amp; /gia-lap-tron-goi)
                          </span>
                          {autoTiers.length > 0 ? (
                            <>
                              <div className="flex flex-wrap items-center gap-1.5">
                                {autoTiers.map((tier) => (
                                  <span
                                    key={tier.key}
                                    className="inline-flex items-center px-2.5 py-1 rounded-full bg-emerald-600 text-white text-[11px] font-extrabold"
                                  >
                                    ✓ {tier.labelVi}
                                  </span>
                                ))}
                              </div>
                              <p className="text-[11px] text-emerald-800">
                                Khi khách chọn khung giá tương ứng trong trang <strong>Giải pháp</strong>, sản phẩm này sẽ tự động hiển thị mà không cần gắn thủ công.
                              </p>
                            </>
                          ) : (
                            <p className="text-[11px]">
                              Chưa cài giá số (VNĐ). Nhập <strong>Giá thấp nhất / Giá cao nhất / Giá ưu đãi</strong> ở trên để hệ thống tự động đưa sản phẩm vào đúng khung giá Giải pháp.
                            </p>
                          )}
                        </div>
                      );
                    })()}
                  </div>
                );
              })()}

              {/* External Consultation / Order Link */}
              {(() => {
                const consultErr = validateConsultUrl(editingProduct.consultUrl);
                const validConsultHref = safeExternalConsultUrl(editingProduct.consultUrl);
                return (
                  <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label
                        htmlFor="admin-product-consult-url"
                        className="text-xs font-extrabold text-slate-800 uppercase"
                      >
                        Đường Link Tư Vấn / Đặt Hàng Ngoài Website (Tùy chọn)
                      </label>
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                          validConsultHref
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {validConsultHref ? (
                          <>
                            <ExternalLink className="w-3 h-3" />
                            <span>Chuyển sang tab mới (không hiện form)</span>
                          </>
                        ) : (
                          <span>Mặc định: Hiện form báo giá</span>
                        )}
                      </span>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        id="admin-product-consult-url"
                        type="url"
                        value={editingProduct.consultUrl || ''}
                        onChange={(e) =>
                          setEditingProduct({
                            ...editingProduct,
                            consultUrl: e.target.value,
                          })
                        }
                        placeholder="https://zalo.me/... hoặc https://website-tu-van.vn/san-pham"
                        className="flex-1 px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary"
                      />
                      {validConsultHref && (
                        <a
                          href={validConsultHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-brand-primary/30 bg-white text-xs font-bold text-brand-primary hover:bg-blue-50 shrink-0"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>Mở thử</span>
                        </a>
                      )}
                      {editingProduct.consultUrl && (
                        <button
                          type="button"
                          onClick={() => setEditingProduct({ ...editingProduct, consultUrl: null })}
                          className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-600 hover:bg-slate-100 shrink-0"
                        >
                          Xóa link
                        </button>
                      )}
                    </div>

                    <p className="text-[11px] text-slate-500">
                      Nếu có nhập link hợp lệ (<code>https://...</code>), khách bấm <strong>Yêu cầu báo giá / Đặt hàng</strong> sẽ tự động mở link này ở <strong>tab mới</strong> và không hiển thị form. Nếu để trống, website sẽ hiển thị form báo giá bình thường.
                    </p>

                    {consultErr && (
                      <p role="alert" className="text-xs font-bold text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                        {consultErr}
                      </p>
                    )}
                  </div>
                );
              })()}

              <div className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/60 p-4">
                <ImageUploadField
                  label="Ảnh đại diện chính sản phẩm"
                  value={editingProduct.coverMediaUrl}
                  assetId={editingProduct.coverMediaId}
                  getToken={ensureValidToken}
                  storefrontPreview
                  recommendedHint="Khuyến nghị 1200×900px (4:3) · tự động tối ưu WebP"
                  onUpload={({ id, url }) =>
                    setEditingProduct((current) => current && ({ ...current, coverMediaUrl: url, coverMediaId: id }))
                  }
                  onUrlChange={(url) =>
                    setEditingProduct((current) => current && ({ ...current, coverMediaUrl: url }))
                  }
                />
                <fieldset className="mt-3 grid gap-3 pt-3 border-t border-slate-200">
                  <legend className="text-xs font-extrabold uppercase text-slate-700">
                    Thư viện ảnh kèm theo (hiển thị dưới ảnh chính để khách click xem & phóng to)
                  </legend>
                  {(editingProduct.mediaIds ?? []).map((assetId, index) => (
                    <div key={assetId} className="flex items-start gap-2 rounded-xl bg-white border border-slate-200 p-2.5">
                      <div className="min-w-0 flex-1">
                        <ImageUploadField
                          label={`Ảnh thư viện #${index + 1}`}
                          assetId={assetId}
                          getToken={ensureValidToken}
                          onUpload={({ id }) =>
                            setEditingProduct(
                              (current) =>
                                current && {
                                  ...current,
                                  mediaIds: [...new Set(current.mediaIds?.map((item) => (item === assetId ? id : item)))],
                                }
                            )
                          }
                        />
                      </div>
                      <button
                        type="button"
                        className="min-h-10 px-2.5 rounded-lg text-xs font-bold text-red-700 hover:bg-red-50"
                        onClick={() =>
                          setEditingProduct(
                            (current) =>
                              current && {
                                ...current,
                                mediaIds: current.mediaIds?.filter((item) => item !== assetId),
                              }
                          )
                        }
                      >
                        Gỡ ảnh
                      </button>
                    </div>
                  ))}
                  {(editingProduct.mediaIds?.length ?? 0) < 12 && (
                    <ImageUploadField
                      key={editingProduct.mediaIds?.length ?? 0}
                      label="Thêm ảnh mới vào thư viện sản phẩm"
                      getToken={ensureValidToken}
                      recommendedHint="Tối đa 12 ảnh · tự chuẩn hóa kích thước"
                      onUpload={({ id }) =>
                        setEditingProduct(
                          (current) =>
                            current && {
                              ...current,
                              mediaIds: [...new Set([...(current.mediaIds ?? []), id])],
                            }
                        )
                      }
                    />
                  )}
                </fieldset>
              </div>

              <ProductSpecifications
                key={editingProduct.id}
                value={editingProduct.specificationJson}
                onChange={(specificationJson) =>
                  setEditingProduct((current) => current && ({ ...current, specificationJson }))
                }
              />
              </div>

              <div className="pt-4 flex items-center justify-end gap-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingProduct(null)}
                  className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 text-xs font-bold"
                >
                  Hủy Bỏ
                </button>
                <button
                  type="submit"
                  disabled={savingProduct}
                  className="px-5 py-2.5 rounded-xl bg-brand-primary hover:bg-brand-navy text-white text-xs font-bold shadow-md transition-all flex items-center gap-1.5"
                >
                  {savingProduct ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  <span>Lưu Thiết Bị</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 4. PROJECT MODAL */}
      {editingProject && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-5xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <div className="flex items-center gap-2">
                <Layers className="w-5 h-5 text-brand-primary" />
                <h3 className="text-base font-extrabold text-slate-900">
                  {isNewProject ? 'Thêm Dự Án Mới' : `Chỉnh Sửa Dự Án: ${editingProject.title}`}
                </h3>
              </div>
              <button
                onClick={() => setEditingProject(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={event => {
              if (event.currentTarget.querySelector('[data-image-upload="pending"]')) event.preventDefault();
              else void handleSaveProject(event);
            }} className="p-6 space-y-4 overflow-y-auto max-h-[75vh]">
              {/* Per-project redirect mode toggle */}
              <div className={`rounded-xl border p-3.5 space-y-3 ${projectUseExternalUrl ? 'border-blue-300 bg-blue-50/60' : 'border-slate-200 bg-slate-50/70'}`}>
                <label className="flex items-start gap-2.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={projectUseExternalUrl}
                    onChange={(e) => {
                      const next = e.target.checked;
                      setProjectUseExternalUrl(next);
                      if (!next) {
                        setEditingProject((current) => current && { ...current, externalUrl: '' });
                      }
                    }}
                    className="mt-0.5 h-4 w-4 accent-[#0d4ea6] rounded"
                  />
                  <span className="text-xs">
                    <strong className="block text-slate-900">
                      Nhảy sang URL / website khác (thay vì hiển thị bài viết chi tiết)
                    </strong>
                    <span className="text-slate-600">
                      Khi tích bật, khách bấm vào dự án này sẽ nhảy thẳng tới đường dẫn bên dưới; phần bài viết chi tiết sẽ bị khóa và không hiển thị.
                    </span>
                  </span>
                </label>

                {projectUseExternalUrl && (
                  <div className="space-y-1.5 pt-1">
                    <label className="block text-xs font-bold text-[#0d2e63] uppercase">
                      Đường dẫn chuyển hướng (URL đích) *
                    </label>
                    <input
                      type="text"
                      required
                      value={editingProject.externalUrl || ''}
                      onChange={(e) =>
                        setEditingProject({ ...editingProject, externalUrl: e.target.value })
                      }
                      placeholder="https://bizmallgroup.com/du-an-chi-tiet hoặc /giai-phap/nha-xuong"
                      className="w-full px-3 py-2 rounded-xl border border-blue-300 bg-white text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#0d4ea6]"
                    />
                    <p className="text-[11px] text-blue-800">
                      Bắt đầu bằng <code>https://</code>, <code>http://</code> (mở tab mới) hoặc <code>/</code> (nhảy trang nội bộ).
                    </p>
                  </div>
                )}
              </div>

              {/* Language-specific text content (Compact VI / EN Switcher) */}
              <AdminContentLanguages
                value={editingProject.english}
                getToken={ensureValidToken}
                fields={projectUseExternalUrl ? ["title", "summary"] : ["title", "summary", "body"]}
                hasVi={Boolean(editingProject.title?.trim() || editingProject.summary?.trim())}
                onChange={(english) => setEditingProject((current) => current && ({ ...current, english }))}
              >
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Tên Dự Án Công Trình (Tiếng Việt) {!editingProject.english?.title?.trim() && '*'}
                  </label>
                  <input
                    type="text"
                    required={!editingProject.english?.title?.trim()}
                    value={editingProject.title}
                    onChange={(e) => setEditingProject({ ...editingProject, title: e.target.value })}
                    placeholder="Ví dụ: Hệ Thống Điện Mặt Trời Biệt Thự Biển Quy Nhơn 15kWp"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Mô Tả Ngắn Hiển Thị Trên Thẻ (Tiếng Việt)
                  </label>
                  <textarea
                    rows={projectUseExternalUrl ? 2 : 3}
                    value={editingProject.summary || ''}
                    onChange={(e) => setEditingProject({ ...editingProject, summary: e.target.value })}
                    placeholder="Lắp đặt áp mái ngói cao cấp sử dụng 28 tấm pin Canadian 550W cùng hệ thống Inverter Deye..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary"
                  />
                </div>
                {projectUseExternalUrl ? (
                  <div className="rounded-xl border border-dashed border-slate-300 bg-slate-100/80 p-3.5 text-xs text-slate-600 flex items-start gap-2.5">
                    <Lock className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold text-slate-700">
                        Bài viết chi tiết đang bị khóa (Chế độ nhảy URL đang bật)
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        Dự án này sẽ không hiển thị bài viết chi tiết trên website. Bỏ tích ô &quot;Nhảy sang URL / website khác&quot; phía trên nếu bạn muốn soạn bài viết chi tiết.
                      </p>
                    </div>
                  </div>
                ) : (
                  <RichContentEditor
                    label="Nội dung dự án (Tiếng Việt)"
                    value={editingProject.bodyJson}
                    getToken={ensureValidToken}
                    documentLayout
                    onChange={(document) =>
                      setEditingProject((current) => current && ({ ...current, bodyJson: replaceDocument(current.bodyJson, document) }))
                    }
                  />
                )}
              </AdminContentLanguages>

              {/* Shared Project Fields */}
              <div className="pt-2 border-t border-slate-200/80 space-y-4">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                  Thông tin dùng chung (Slug, Công suất, Loại hình, Tỉnh/TP, Ảnh đại diện)
                </p>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Slug URL</label>
                    <input
                      type="text"
                      required
                      value={editingProject.slug}
                      onChange={(e) => setEditingProject({ ...editingProject, slug: e.target.value })}
                      placeholder="biet-thu-bien-quy-nhon-15kwp"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Công Suất (kWp)</label>
                    <input
                      type="number"
                      step="0.1"
                      required
                      value={editingProject.capacityKwp || ''}
                      onChange={(e) => setEditingProject({ ...editingProject, capacityKwp: Number(e.target.value) })}
                      placeholder="15.4"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Loại Hình Dự Án</label>
                    <select
                      value={editingProject.projectType?.slug || 'dien-mat-troi-hybrid'}
                      onChange={(e) => {
                        const slug = e.target.value;
                        const typeNames: Record<string, string> = {
                          'dien-mat-troi-hybrid': 'Điện Mặt Trời Có Lưu Trữ',
                          'nha-xuong-cong-nghiep': 'Nhà Xưởng Công Nghiệp',
                          'thuong-mai-khach-san': 'Thương Mại & Khách Sạn',
                        };
                        setEditingProject({
                          ...editingProject,
                          projectType: { slug, name: typeNames[slug] || 'Khác' },
                        });
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary bg-white"
                    >
                      <option value="dien-mat-troi-hybrid">Điện Mặt Trời Có Lưu Trữ</option>
                      <option value="nha-xuong-cong-nghiep">Nhà Xưởng Công Nghiệp</option>
                      <option value="thuong-mai-khach-san">Thương Mại & Khách Sạn</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Tỉnh / Thành Phố</label>
                    <input
                      type="text"
                      value={editingProject.province?.name || 'Bình Định'}
                      onChange={(e) =>
                        setEditingProject({
                          ...editingProject,
                          province: { id: `prov_${Date.now()}`, name: e.target.value, code: '77' },
                        })
                      }
                      placeholder="Bình Định, TP.HCM, Gia Lai..."
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Thời Gian Hoàn Thành</label>
                    <input
                      type="text"
                      value={editingProject.completedAt || ''}
                      onChange={(e) => setEditingProject({ ...editingProject, completedAt: e.target.value })}
                      placeholder="2026-02-15"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary"
                    />
                  </div>
                  <div>
                    <ImageUploadField
                      label="Ảnh đại diện dự án (dùng chung VI/EN)"
                      value={editingProject.coverMediaUrl}
                      assetId={editingProject.coverMediaId}
                      getToken={ensureValidToken}
                      onUpload={({ id, url }) =>
                        setEditingProject((current) => current && ({ ...current, coverMediaUrl: url, coverMediaId: id }))
                      }
                    />
                  </div>
                </div>
              </div>

              <div className="pt-4 flex items-center justify-end gap-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingProject(null)}
                  className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 text-xs font-bold"
                >
                  Hủy Bỏ
                </button>
                <button
                  type="submit"
                  disabled={savingProject}
                  className="px-5 py-2.5 rounded-xl bg-brand-primary hover:bg-brand-navy text-white text-xs font-bold shadow-md transition-all flex items-center gap-1.5"
                >
                  {savingProject ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  <span>Lưu Dự Án</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 5. ARTICLE MODAL */}
      {editingArticle && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-5xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <div className="flex items-center gap-2">
                <FileText className="w-5 h-5 text-brand-primary" />
                <h3 className="text-base font-extrabold text-slate-900">
                  {isNewArticle ? 'Viết Bài Viết Mới' : `Chỉnh Sửa Bài Viết: ${editingArticle.title}`}
                </h3>
              </div>
              <button
                onClick={() => setEditingArticle(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={event => {
              if (event.currentTarget.querySelector('[data-image-upload="pending"]')) event.preventDefault();
              else void handleSaveArticle(event);
            }} className="p-6 space-y-4 overflow-y-auto max-h-[75vh]">
              {/* Language-specific text content (Compact VI / EN Switcher) */}
              <AdminContentLanguages
                value={editingArticle.english}
                getToken={ensureValidToken}
                fields={["title", "summary", "body"]}
                hasVi={Boolean(editingArticle.title?.trim() || editingArticle.excerpt?.trim())}
                onChange={(english) => setEditingArticle((current) => current && ({ ...current, english }))}
              >
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Tiêu Đề Bài Viết (Tiếng Việt) {!editingArticle.english?.title?.trim() && '*'}
                  </label>
                  <input
                    type="text"
                    required={!editingArticle.english?.title?.trim()}
                    value={editingArticle.title}
                    onChange={(e) => setEditingArticle({ ...editingArticle, title: e.target.value })}
                    placeholder="Quy Định & Cơ Chế Khuyến Khích Điện Mặt Trời Tự Sản Tự Tiêu 2026"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Tóm Tắt Mở Đầu (Excerpt — Tiếng Việt)
                  </label>
                  <textarea
                    rows={3}
                    value={editingArticle.excerpt || ''}
                    onChange={(e) => setEditingArticle({ ...editingArticle, excerpt: e.target.value })}
                    placeholder="Mô tả ngắn gọn nội dung bài viết..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary"
                  />
                </div>
                <RichContentEditor
                  label="Nội dung bài viết (Tiếng Việt)"
                  value={editingArticle.bodyJson}
                  getToken={ensureValidToken}
                  documentLayout
                  onChange={(document) =>
                    setEditingArticle((current) => current && ({ ...current, bodyJson: replaceDocument(current.bodyJson, document) }))
                  }
                />
              </AdminContentLanguages>

              {/* Shared Article Fields */}
              <div className="pt-2 border-t border-slate-200/80 space-y-4">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                  Thông tin dùng chung (Slug, Chuyên mục, Thời gian đọc, Ảnh bìa)
                </p>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Slug URL</label>
                    <input
                      type="text"
                      required
                      value={editingArticle.slug}
                      onChange={(e) => setEditingArticle({ ...editingArticle, slug: e.target.value })}
                      placeholder="chinh-sach-dien-mat-troi-moi-nhat"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Chuyên Mục</label>
                    <select
                      value={editingArticle.category || 'Chính Sách Năng Lượng'}
                      onChange={(e) => setEditingArticle({ ...editingArticle, category: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary bg-white"
                    >
                      <option value="Chính Sách Năng Lượng">Chính Sách Năng Lượng</option>
                      <option value="Giải Pháp & Kỹ Thuật">Giải Pháp & Kỹ Thuật</option>
                      <option value="Dự Án Thực Tế">Dự Án Thực Tế</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Thời Gian Đọc (Phút)</label>
                    <input
                      type="number"
                      value={editingArticle.readTimeMinutes || 5}
                      onChange={(e) => setEditingArticle({ ...editingArticle, readTimeMinutes: Number(e.target.value) })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary"
                    />
                  </div>
                  <div>
                    <ImageUploadField
                      label="Ảnh bìa bài viết (dùng chung VI/EN)"
                      value={editingArticle.coverMediaUrl}
                      assetId={editingArticle.coverMediaId}
                      getToken={ensureValidToken}
                      onUpload={({ id, url }) =>
                        setEditingArticle((current) => current && ({ ...current, coverMediaUrl: url, coverMediaId: id }))
                      }
                    />
                  </div>
                </div>
              </div>

              <div className="pt-4 flex items-center justify-end gap-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingArticle(null)}
                  className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 text-xs font-bold"
                >
                  Hủy Bỏ
                </button>
                <button
                  type="submit"
                  disabled={savingArticle}
                  className="px-5 py-2.5 rounded-xl bg-brand-primary hover:bg-brand-navy text-white text-xs font-bold shadow-md transition-all flex items-center gap-1.5"
                >
                  {savingArticle ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  <span>Lưu Bài Viết</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 6. SOLUTION MODAL */}
      {editingSolution && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-4xl max-h-[90vh] bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
              <div className="flex items-center gap-2">
                <Compass className="w-5 h-5 text-[#FF6B19]" />
                <h3 className="text-base font-extrabold text-slate-900">
                  {isNewSolution ? 'Thêm Giải Pháp Mới' : `Chỉnh Sửa Giải Pháp: ${editingSolution.title}`}
                </h3>
              </div>
              <button
                onClick={() => setEditingSolution(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={event => {
              if (event.currentTarget.querySelector('[data-image-upload="pending"]')) event.preventDefault();
              else void handleSaveSolution(event);
            }} className="p-6 space-y-6 overflow-y-auto flex-1">
              {/* Shared Solution Fields */}
              <div className="space-y-4">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                  Thông tin dùng chung (Slug, Đối tượng, Trạng thái, Ảnh giải pháp)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                      Slug URL (Đường dẫn riêng biệt)
                    </label>
                    <input
                      type="text"
                      required
                      value={editingSolution.slug}
                      onChange={(e) => setEditingSolution({ ...editingSolution, slug: e.target.value })}
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#FF6B19]"
                      placeholder="ho-gia-dinh"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                      Đối Tượng Khách Hàng
                    </label>
                    <select
                      value={editingSolution.audienceCode}
                      onChange={(e) =>
                        setEditingSolution({ ...editingSolution, audienceCode: e.target.value as any })
                      }
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#FF6B19] bg-white"
                    >
                      <option value="household">Hộ gia đình</option>
                      <option value="business">Doanh nghiệp</option>
                      <option value="industrial">Nhà xưởng & Công nghiệp</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                      Trạng Thái
                    </label>
                    <select
                      value={editingSolution.status || 'published'}
                      onChange={(e) => setEditingSolution({ ...editingSolution, status: e.target.value })}
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#FF6B19] bg-white"
                    >
                      <option value="published">Đã xuất bản (Live)</option>
                      <option value="draft">Bản nháp (Draft)</option>
                    </select>
                  </div>
                </div>

                <div>
                  <ImageUploadField
                    label="Ảnh giải pháp (dùng chung VI/EN)"
                    value={editingSolution.heroImage}
                    getToken={ensureValidToken}
                    onUpload={({ url }) => setEditingSolution((current) => current && ({ ...current, heroImage: url }))}
                    onUrlChange={(url) => setEditingSolution((current) => current && ({ ...current, heroImage: url }))}
                  />
                </div>
              </div>

              {/* Language-specific text content (Compact VI / EN Switcher) */}
              <AdminContentLanguages
                value={editingSolution.english}
                getToken={ensureValidToken}
                fields={["title", "subtitle", "body", "capacity", "savings", "roi", "warranty", "benefitsText", "equipmentText", "processText"]}
                hasVi={Boolean(editingSolution.title?.trim() || editingSolution.subtitle?.trim())}
                onChange={(english) => setEditingSolution((current) => current && ({ ...current, english }))}
              >
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                      Tiêu Đề Giải Pháp (Tiếng Việt) {!editingSolution.english?.title?.trim() && '*'}
                    </label>
                    <input
                      type="text"
                      required={!editingSolution.english?.title?.trim()}
                      value={editingSolution.title}
                      onChange={(e) => setEditingSolution({ ...editingSolution, title: e.target.value })}
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#FF6B19]"
                      placeholder="Điện mặt trời hộ gia đình..."
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                      Dải Công Suất (Tiếng Việt)
                    </label>
                    <input
                      type="text"
                      value={editingSolution.capacityRange}
                      onChange={(e) => setEditingSolution({ ...editingSolution, capacityRange: e.target.value })}
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#FF6B19]"
                      placeholder="3kW - 10kW"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Mô Tả Phụ (Subtitle — Tiếng Việt)
                  </label>
                  <input
                    type="text"
                    required={!editingSolution.english?.title?.trim() && !editingSolution.english?.subtitle?.trim()}
                    value={editingSolution.subtitle}
                    onChange={(e) => setEditingSolution({ ...editingSolution, subtitle: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#FF6B19]"
                    placeholder="Hệ thống điện mặt trời áp mái 3kW - 10kW tiết kiệm hóa đơn tiền điện..."
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                      Tiết Kiệm / Tháng
                    </label>
                    <input
                      type="text"
                      value={editingSolution.monthlySavings}
                      onChange={(e) => setEditingSolution({ ...editingSolution, monthlySavings: e.target.value })}
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#FF6B19]"
                      placeholder="Từ 2.000.000đ - 5.000.000đ/tháng"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                      Thời Gian Hoàn Vốn
                    </label>
                    <input
                      type="text"
                      value={editingSolution.roiYears}
                      onChange={(e) => setEditingSolution({ ...editingSolution, roiYears: e.target.value })}
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#FF6B19]"
                      placeholder="3 - 4 năm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                      Chính Sách Bảo Hành
                    </label>
                    <input
                      type="text"
                      value={editingSolution.warrantyPeriod}
                      onChange={(e) => setEditingSolution({ ...editingSolution, warrantyPeriod: e.target.value })}
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#FF6B19]"
                      placeholder="25 năm hiệu suất"
                    />
                  </div>
                </div>

                <div>
                  <RichContentEditor
                    label="Tổng quan kỹ thuật (Tiếng Việt)"
                    value={editingSolution.overview}
                    getToken={ensureValidToken}
                    documentLayout
                    onChange={(document) =>
                      setEditingSolution((current) => current && ({ ...current, overview: JSON.stringify(document) }))
                    }
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-bold text-slate-700 uppercase">
                      Danh Sách Lợi Ích Cốt Lõi (Mỗi dòng 1 mục: Tiêu Đề | Mô Tả)
                    </label>
                  </div>
                  <textarea
                    rows={3}
                    value={solutionBenefitsText}
                    onChange={(e) => setSolutionBenefitsText(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#FF6B19]"
                    placeholder="Tiết kiệm chi phí | Giảm tới 90% hóa đơn tiền điện hàng tháng"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-bold text-slate-700 uppercase">
                      Danh Sách Thiết Bị Chính (Mỗi dòng 1 mục: Tên | Hãng | Bảo Hành)
                    </label>
                  </div>
                  <textarea
                    rows={3}
                    value={solutionEquipmentText}
                    onChange={(e) => setSolutionEquipmentText(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#FF6B19]"
                    placeholder="Tấm pin Canadian Solar 550W | Canadian Solar | 25 năm hiệu suất"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-bold text-slate-700 uppercase">
                      Quy Trình Triển Khai (Mỗi dòng 1 bước: Số Thứ Tự | Tiêu Đề | Mô Tả)
                    </label>
                  </div>
                  <textarea
                    rows={3}
                    value={solutionProcessText}
                    onChange={(e) => setSolutionProcessText(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#FF6B19]"
                    placeholder="1 | Khảo sát thực địa | Kỹ sư BM SOLAR đo đạc mái và lập bản đồ bóng đổ 3D"
                  />
                </div>
              </AdminContentLanguages>

              <div className="p-4 bg-slate-50 rounded-xl flex items-center justify-between">
                <span className="text-xs text-slate-500">
                  Dữ liệu giải pháp sẽ tự động cập nhật vào Database và hiển thị trực tiếp tại URL tương ứng.
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingSolution(null)}
                    className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-100 transition-colors"
                  >
                    Hủy Bỏ
                  </button>
                  <button
                    type="submit"
                    disabled={savingSolution}
                    className="px-5 py-2 rounded-xl bg-[#FF6B19] hover:bg-[#ea5d0f] text-white text-xs font-bold shadow-md shadow-orange-500/20 transition-all flex items-center gap-1.5"
                  >
                    {savingSolution ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                    <span>Lưu Giải Pháp</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 7. CONTACT CHANNEL MODAL */}
      {editingChannel && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <div className="flex items-center gap-2">
                <PhoneCall className="w-5 h-5 text-brand-primary" />
                <h3 className="text-base font-extrabold text-slate-900">
                  {isNewChannel ? 'Thêm Phím Tắt Liên Hệ Mới' : `Chỉnh Sửa Nút: ${editingChannel.label}`}
                </h3>
              </div>
              <button
                onClick={() => setEditingChannel(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveChannel} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Nhãn Hiển Thị (Tooltip)
                </label>
                <input
                  type="text"
                  required
                  value={editingChannel.label}
                  onChange={(e) => setEditingChannel({ ...editingChannel, label: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary"
                  placeholder="Ví dụ: Hotline 24/7, Chat Zalo..."
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Loại Kênh</label>
                  <select
                    value={editingChannel.type}
                    onChange={(e) => setEditingChannel({ ...editingChannel, type: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary bg-white"
                  >
                    <option value="phone">Hotline / Điện Thoại</option>
                    <option value="zalo">Zalo OA / Cá Nhân</option>
                    <option value="facebook">Facebook Page</option>
                    <option value="youtube">Kênh YouTube</option>
                    <option value="messenger">Facebook Messenger</option>
                    <option value="email">Email</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Màu Sắc Nút</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={editingChannel.accentColor || '#10B981'}
                      onChange={(e) => setEditingChannel({ ...editingChannel, accentColor: e.target.value })}
                      className="w-9 h-9 p-0.5 rounded-lg border border-slate-300 cursor-pointer"
                    />
                    <input
                      type="text"
                      value={editingChannel.accentColor || '#10B981'}
                      onChange={(e) => setEditingChannel({ ...editingChannel, accentColor: e.target.value })}
                      className="flex-1 px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs font-mono uppercase"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Phạm Vi / Chi Nhánh</label>
                <select
                  value={editingChannel.branchId || 'global'}
                  onChange={(e) =>
                    setEditingChannel({
                      ...editingChannel,
                      branchId: e.target.value === 'global' ? null : e.target.value,
                    })
                  }
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary bg-white"
                >
                  <option value="global">Thanh Dock Nổi Toàn Trang (Global)</option>
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      Thuộc chi nhánh: {b.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Đích Đến (Số Điện Thoại / Đường Dẫn Link)
                </label>
                <input
                  type="text"
                  required
                  value={editingChannel.target}
                  onChange={(e) => setEditingChannel({ ...editingChannel, target: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary font-mono"
                  placeholder="1900 036 089 hoặc https://zalo.me/..."
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Thứ Tự Sắp Xếp
                  </label>
                  <input
                    type="number"
                    value={editingChannel.sortOrder}
                    onChange={(e) =>
                      setEditingChannel({ ...editingChannel, sortOrder: parseInt(e.target.value, 10) || 1 })
                    }
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Hiển Thị</label>
                  <select
                    value={editingChannel.enabled ? 'true' : 'false'}
                    onChange={(e) =>
                      setEditingChannel({ ...editingChannel, enabled: e.target.value === 'true' })
                    }
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary bg-white"
                  >
                    <option value="true">Bật (Hiển thị nổi)</option>
                    <option value="false">Tắt (Tạm ẩn nút)</option>
                  </select>
                </div>
              </div>

              <div className="pt-4 flex items-center justify-end gap-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingChannel(null)}
                  className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 text-xs font-bold transition-colors"
                >
                  Hủy Bỏ
                </button>
                <button
                  type="submit"
                  disabled={savingChannel}
                  className="px-5 py-2.5 rounded-xl bg-brand-primary hover:bg-brand-navy text-white text-xs font-bold shadow-md transition-all flex items-center gap-1.5"
                >
                  {savingChannel ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  <span>Lưu Nút Bấm</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== GLOBAL QUICK-CREATE CATEGORY / BRAND MODAL ==================== */}
      {globalQuickCreate && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setGlobalQuickCreate(null)}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
              <div className="flex items-center gap-2">
                {globalQuickCreate === 'category' ? (
                  <FolderTree className="w-5 h-5 text-brand-primary" />
                ) : (
                  <Award className="w-5 h-5 text-[#FF6B19]" />
                )}
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900">
                    {globalQuickCreate === 'category'
                      ? 'Thêm Nhanh Danh Mục Sản Phẩm'
                      : 'Thêm Nhanh Thương Hiệu / Hãng Sản Xuất'}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Lưu trực tiếp vào DB và đồng bộ ngay trên toàn hệ thống
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setGlobalQuickCreate(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {/* Mode switcher inside modal */}
              <div className="flex items-center gap-2 p-1 rounded-xl bg-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setQuickCategoryError('');
                    setGlobalQuickCreate('category');
                  }}
                  className={`flex-1 py-2 rounded-lg text-xs font-bold transition-colors ${
                    globalQuickCreate === 'category'
                      ? 'bg-white text-brand-primary shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Danh mục sản phẩm
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setQuickBrandError('');
                    setGlobalQuickCreate('brand');
                  }}
                  className={`flex-1 py-2 rounded-lg text-xs font-bold transition-colors ${
                    globalQuickCreate === 'brand'
                      ? 'bg-white text-[#FF6B19] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Thương hiệu / Hãng
                </button>
              </div>

              {globalQuickCreate === 'category' ? (
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Tên danh mục *</label>
                    <input
                      type="text"
                      value={quickCategoryName}
                      onChange={(e) => setQuickCategoryName(e.target.value)}
                      placeholder="VD: Biến tần công nghiệp, Pin lưu trữ BESS..."
                      className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Slug URL (tùy chọn)</label>
                    <input
                      type="text"
                      value={quickCategorySlug}
                      onChange={(e) => setQuickCategorySlug(e.target.value)}
                      placeholder="Tự sinh theo tên nếu để trống"
                      className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-brand-primary"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Mô tả ngắn (tùy chọn)</label>
                    <textarea
                      rows={2}
                      value={quickCategoryDesc}
                      onChange={(e) => setQuickCategoryDesc(e.target.value)}
                      placeholder="Mô tả ngắn về nhóm thiết bị..."
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary"
                    />
                  </div>
                  {quickCategoryError && (
                    <p role="alert" className="text-xs font-bold text-red-600">
                      {quickCategoryError}
                    </p>
                  )}
                  <div className="pt-2 flex items-center justify-between gap-2 border-t border-slate-100">
                    <Link
                      href="/admin/danh-muc"
                      onClick={() => setGlobalQuickCreate(null)}
                      className="text-xs font-bold text-brand-primary hover:underline"
                    >
                      Mở trang CRUD Danh mục đầy đủ →
                    </Link>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setGlobalQuickCreate(null)}
                        className="px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-600 hover:bg-slate-50"
                      >
                        Đóng
                      </button>
                      <button
                        type="button"
                        disabled={savingQuickCategory}
                        onClick={handleCreateQuickCategory}
                        className="px-4 py-2 rounded-xl bg-brand-primary hover:bg-brand-navy text-white text-xs font-bold disabled:opacity-60"
                      >
                        {savingQuickCategory ? 'Đang lưu...' : 'Tạo Danh Mục'}
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Tên thương hiệu *</label>
                      <input
                        type="text"
                        value={quickBrandName}
                        onChange={(e) => setQuickBrandName(e.target.value)}
                        placeholder="VD: SMA Solar, Fronius, GoodWe..."
                        className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Xuất xứ</label>
                      <input
                        type="text"
                        value={quickBrandOrigin}
                        onChange={(e) => setQuickBrandOrigin(e.target.value)}
                        placeholder="VD: Đức, Nhật Bản, Trung Quốc..."
                        className="w-full h-10 px-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary"
                      />
                    </div>
                  </div>
                  <ImageUploadField
                    label="Logo hãng (tùy chọn — để trống sẽ tự tạo biểu trưng chữ)"
                    value={quickBrandLogoUrl}
                    assetId={quickBrandLogoId}
                    getToken={ensureValidToken}
                    onUpload={({ id, url }) => {
                      setQuickBrandLogoId(id);
                      setQuickBrandLogoUrl(url);
                    }}
                  />
                  {!quickBrandLogoUrl && quickBrandName.trim() && (
                    <div className="flex items-center justify-between gap-3 rounded-xl border border-blue-200/80 bg-blue-50/40 px-3 py-2">
                      <span className="text-[11px] font-semibold text-slate-600">
                        Biểu trưng chữ tự động:
                      </span>
                      <div className="rounded-lg border border-slate-200 bg-white px-3 py-1.5">
                        <BrandLogoBadge name={quickBrandName} size="sm" />
                      </div>
                    </div>
                  )}
                  {quickBrandError && (
                    <p role="alert" className="text-xs font-bold text-red-600">
                      {quickBrandError}
                    </p>
                  )}
                  <div className="pt-2 flex items-center justify-between gap-2 border-t border-slate-100">
                    <Link
                      href="/admin/thuong-hieu"
                      onClick={() => setGlobalQuickCreate(null)}
                      className="text-xs font-bold text-[#FF6B19] hover:underline"
                    >
                      Mở trang CRUD Thương hiệu đầy đủ →
                    </Link>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setGlobalQuickCreate(null)}
                        className="px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-600 hover:bg-slate-50"
                      >
                        Đóng
                      </button>
                      <button
                        type="button"
                        disabled={savingQuickBrand}
                        onClick={handleCreateQuickBrand}
                        className="px-4 py-2 rounded-xl bg-[#FF6B19] hover:bg-[#e55a0c] text-white text-xs font-bold disabled:opacity-60"
                      >
                        {savingQuickBrand ? 'Đang lưu...' : 'Tạo Thương Hiệu'}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
