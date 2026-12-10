'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Award,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
  FolderTree,
  Package,
  Plus,
  RefreshCw,
  Save,
  Search,
  Star,
  Trash2,
  Zap,
} from 'lucide-react';
import { ImageUploadField } from './ImageUploadField';
import { BrandLogoBadge } from '@/components/ui/BrandLogoBadge';
import { AdminDataToolbar } from './AdminDataToolbar';
import { AdminPaginationBar, useAdminPagination } from './AdminPaginationBar';
import { AdminStatusVaultTabs, type AdminPublishVaultMode } from './AdminStatusVaultTabs';
import { AdminLocaleTabs, type AdminEditLocale } from './AdminContentLanguages';
import { generateVietnameseSlug } from '@/lib/admin/data-io';
import type { TurnkeyPackageItem } from '@/components/blocks/BillSuggestionCatalog';
import type { EnglishContent } from '@/types/bmsolar-api';

interface Props {
  getToken: () => Promise<string | null>;
  initialMode?: 'categories' | 'brands' | 'packages';
  embedded?: boolean;
  onChanged?: () => void | Promise<void>;
}

interface AdminCategory {
  id: string;
  slug: string;
  name: string;
  description?: string | null;
  sortOrder: number;
  status: string;
  mediaId?: string | null;
  imageUrl?: string | null;
  productCount?: number;
  publishedProductCount?: number;
  draftProductCount?: number;
  english?: EnglishContent | null;
}

interface AdminBrand {
  id: string;
  slug: string;
  name: string;
  logoMediaId?: string | null;
  logoUrl?: string | null;
  origin: string;
  foundedYear: string;
  revenue: string;
  markets: string;
  isEuropean: boolean;
  isActive?: boolean;
  showOnHome?: boolean;
  homePriority?: number;
  homeProductLimit?: number;
  productCount?: number;
  publishedProductCount?: number;
  draftProductCount?: number;
  description?: string | null;
  english?: EnglishContent | null;
}

const BILL_TIER_OPTIONS = [
  { key: 'duoi-1-trieu', label: 'Dưới 1 triệu' },
  { key: '1-2-trieu', label: '1 - 2 triệu' },
  { key: '2-3-trieu', label: '2 - 3 triệu' },
  { key: '3-5-trieu', label: '3 - 5 triệu' },
  { key: '5-8-trieu', label: '5 - 8 triệu' },
  { key: '8-10-trieu', label: '8 - 10 triệu' },
  { key: '10-20-trieu', label: '10 - 20 triệu' },
];

export function BrandAndPackageManager({
  getToken,
  initialMode = 'brands',
  embedded = false,
  onChanged,
}: Props) {
  const [mode, setMode] = useState<'categories' | 'brands' | 'packages'>(initialMode);
  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  // Categories state
  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [editingCategory, setEditingCategory] = useState<AdminCategory | null>(null);
  const [catLocale, setCatLocale] = useState<AdminEditLocale>('vi');
  const [categorySearch, setCategorySearch] = useState('');
  const [categoryStatusFilter, setCategoryStatusFilter] = useState<AdminPublishVaultMode>('published');
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<string[]>([]);

  // Brands state
  const [brands, setBrands] = useState<AdminBrand[]>([]);
  const [editingBrand, setEditingBrand] = useState<AdminBrand | null>(null);
  const [brandLocale, setBrandLocale] = useState<AdminEditLocale>('vi');
  const [brandSearch, setBrandSearch] = useState('');
  const [brandPriorityFilter, setBrandPriorityFilter] = useState<'all' | 'priority' | 'normal'>('all');
  const [brandVisibilityFilter, setBrandVisibilityFilter] = useState<'all' | 'active' | 'hidden'>('all');
  const [selectedBrandIds, setSelectedBrandIds] = useState<string[]>([]);

  // Turnkey packages state
  const [packages, setPackages] = useState<TurnkeyPackageItem[]>([]);
  const [editingPkg, setEditingPkg] = useState<TurnkeyPackageItem | null>(null);
  const [pkgLocale, setPkgLocale] = useState<AdminEditLocale>('vi');
  const [configLines, setConfigLines] = useState('');
  const [pkgSearch, setPkgSearch] = useState('');
  const [pkgTierFilter, setPkgTierFilter] = useState('all');
  const [pkgTypeFilter, setPkgTypeFilter] = useState('all');
  const [pkgStatusFilter, setPkgStatusFilter] = useState<AdminPublishVaultMode>('published');
  const [selectedPkgIds, setSelectedPkgIds] = useState<string[]>([]);

  const isDraftStatus = (status?: string | null) =>
    typeof status === 'string' && status.trim().toLowerCase() === 'draft';

  const publishedCategoriesCount = useMemo(
    () => categories.filter((c) => !isDraftStatus(c.status)).length,
    [categories]
  );
  const draftCategoriesCount = useMemo(
    () => categories.filter((c) => isDraftStatus(c.status)).length,
    [categories]
  );

  const filteredCategories = useMemo(() => {
    const q = categorySearch.trim().toLowerCase();
    return categories.filter((c) => {
      const matchSearch =
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.slug.toLowerCase().includes(q) ||
        (c.description || '').toLowerCase().includes(q);
      const matchStatus = categoryStatusFilter === 'draft' ? isDraftStatus(c.status) : !isDraftStatus(c.status);
      return matchSearch && matchStatus;
    });
  }, [categories, categorySearch, categoryStatusFilter]);

  const isBrandActive = (brand: AdminBrand) => brand.isActive !== false;

  const filteredBrands = useMemo(() => {
    const q = brandSearch.trim().toLowerCase();
    return brands
      .filter((b) => {
        const matchSearch =
          !q ||
          b.name.toLowerCase().includes(q) ||
          b.slug.toLowerCase().includes(q) ||
          (b.origin || '').toLowerCase().includes(q);
        const matchPriority =
          brandPriorityFilter === 'all' ||
          (brandPriorityFilter === 'priority' && Boolean(b.showOnHome)) ||
          (brandPriorityFilter === 'normal' && !b.showOnHome);
        const active = isBrandActive(b);
        const matchVisibility =
          brandVisibilityFilter === 'all' ||
          (brandVisibilityFilter === 'active' && active) ||
          (brandVisibilityFilter === 'hidden' && !active);
        return matchSearch && matchPriority && matchVisibility;
      })
      .sort((a, b) => {
        const aActive = isBrandActive(a) ? 0 : 1;
        const bActive = isBrandActive(b) ? 0 : 1;
        if (aActive !== bActive) return aActive - bActive;
        const aHome = a.showOnHome ? 0 : 1;
        const bHome = b.showOnHome ? 0 : 1;
        if (aHome !== bHome) return aHome - bHome;
        if (a.showOnHome && b.showOnHome) {
          const pDiff = (a.homePriority ?? 100) - (b.homePriority ?? 100);
          if (pDiff !== 0) return pDiff;
        }
        return a.name.localeCompare(b.name);
      });
  }, [brands, brandSearch, brandPriorityFilter, brandVisibilityFilter]);

  const prioritizedBrandsCount = useMemo(
    () => brands.filter((b) => b.showOnHome).length,
    [brands]
  );
  const activeBrandsCount = useMemo(
    () => brands.filter((b) => b.isActive !== false).length,
    [brands]
  );
  const hiddenBrandsCount = useMemo(
    () => brands.filter((b) => b.isActive === false).length,
    [brands]
  );

  const publishedPackagesCount = useMemo(
    () => packages.filter((p) => !isDraftStatus(p.status)).length,
    [packages]
  );
  const draftPackagesCount = useMemo(
    () => packages.filter((p) => isDraftStatus(p.status)).length,
    [packages]
  );

  const filteredPackages = useMemo(() => {
    const q = pkgSearch.trim().toLowerCase();
    return packages.filter((p) => {
      const matchSearch =
        !q ||
        p.title.toLowerCase().includes(q) ||
        p.billLabel.toLowerCase().includes(q) ||
        p.capacityLabel.toLowerCase().includes(q);
      const matchTier = pkgTierFilter === 'all' || p.billTier === pkgTierFilter;
      const matchType = pkgTypeFilter === 'all' || p.systemType === pkgTypeFilter;
      const matchStatus = pkgStatusFilter === 'draft' ? isDraftStatus(p.status) : !isDraftStatus(p.status);
      return matchSearch && matchTier && matchType && matchStatus;
    });
  }, [packages, pkgSearch, pkgTierFilter, pkgTypeFilter, pkgStatusFilter]);

  const catPagination = useAdminPagination(filteredCategories, 12);
  const brandPagination = useAdminPagination(filteredBrands, 12);
  const pkgPagination = useAdminPagination(filteredPackages, 12);

  const requireToken = useCallback(async () => {
    const token = await getToken();
    return token || '';
  }, [getToken]);

  const authFetch = useCallback(
    async (url: string, init?: RequestInit) => {
      const token = await getToken();
      return fetch(url, {
        ...init,
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(init?.headers ?? {}),
        },
        cache: 'no-store',
      });
    },
    [getToken]
  );

  const notifyTaxonomyChanged = useCallback(() => {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('bmsolar-catalog-taxonomy-updated'));
    }
  }, []);

  const loadAll = useCallback(async () => {
    const [cRes, bRes, pRes] = await Promise.all([
      authFetch('/api/v1/admin/product-categories'),
      authFetch('/api/v1/admin/brands'),
      authFetch('/api/v1/admin/turnkey-packages'),
    ]);
    if (cRes.ok) {
      const j = await cRes.json();
      setCategories(Array.isArray(j.data) ? j.data : []);
    }
    if (bRes.ok) {
      const j = await bRes.json();
      setBrands(Array.isArray(j.data) ? j.data : []);
    }
    if (pRes.ok) {
      const j = await pRes.json();
      setPackages(Array.isArray(j.data) ? j.data : []);
    }
  }, [authFetch]);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    const handler = () => {
      void loadAll();
    };
    window.addEventListener('bmsolar-catalog-taxonomy-updated', handler);
    return () => window.removeEventListener('bmsolar-catalog-taxonomy-updated', handler);
  }, [loadAll]);

  // --- Category CRUD ---
  const startNewCategory = () => {
    setNotice(null);
    setCatLocale('vi');
    setEditingCategory({
      id: '',
      slug: '',
      name: '',
      description: '',
      sortOrder: (categories.length + 1) * 10,
      status: 'published',
      mediaId: null,
      imageUrl: '',
      productCount: 0,
      english: null,
    });
  };

  const saveCategory = async () => {
    if (!editingCategory || (!editingCategory.name.trim() && !editingCategory.english?.title?.trim())) {
      setNotice({ type: 'err', text: 'Vui lòng nhập tên danh mục sản phẩm (Tiếng Việt hoặc English).' });
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      const isNew = !editingCategory.id;
      const url = isNew
        ? '/api/v1/admin/product-categories'
        : `/api/v1/admin/product-categories/${editingCategory.id}`;
      const res = await authFetch(url, {
        method: isNew ? 'POST' : 'PUT',
        body: JSON.stringify({
          name: editingCategory.name.trim(),
          slug: editingCategory.slug.trim() || generateVietnameseSlug(editingCategory.name.trim() || editingCategory.english?.title?.trim() || ''),
          description: editingCategory.description?.trim() || null,
          sortOrder: Number(editingCategory.sortOrder) || 0,
          status: editingCategory.status || 'published',
          mediaId: editingCategory.mediaId || null,
          english: editingCategory.english || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setNotice({ type: 'err', text: json?.error?.message || 'Không thể lưu danh mục.' });
        return;
      }
      setEditingCategory({
        ...(json.data as AdminCategory),
        imageUrl: editingCategory.imageUrl,
        productCount: editingCategory.productCount ?? 0,
      });
      setNotice({ type: 'ok', text: isNew ? 'Đã thêm danh mục mới.' : 'Đã cập nhật danh mục.' });
      await loadAll();
      notifyTaxonomyChanged();
    } finally {
      setBusy(false);
    }
  };

  const deleteCategory = async (cat: AdminCategory) => {
    if (!window.confirm(`Xóa danh mục "${cat.name}"?`)) return;
    setBusy(true);
    setNotice(null);
    try {
      const res = await authFetch(`/api/v1/admin/product-categories/${cat.id}`, { method: 'DELETE' });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        setNotice({ type: 'err', text: json?.error?.message || 'Không thể xóa danh mục này.' });
        return;
      }
      if (editingCategory?.id === cat.id) setEditingCategory(null);
      setNotice({ type: 'ok', text: `Đã xóa danh mục "${cat.name}".` });
      await loadAll();
      notifyTaxonomyChanged();
    } finally {
      setBusy(false);
    }
  };

  // --- Brand CRUD ---
  const startNewBrand = () => {
    setNotice(null);
    setBrandLocale('vi');
    setEditingBrand({
      id: '',
      slug: '',
      name: '',
      logoMediaId: null,
      logoUrl: '',
      origin: '',
      foundedYear: '',
      revenue: '',
      markets: 'Toàn cầu',
      isEuropean: false,
      isActive: true,
      showOnHome: false,
      homePriority: 10,
      homeProductLimit: 4,
      description: '',
      english: null,
    });
  };

  const toggleBrandActive = async (brand: AdminBrand) => {
    const currentlyActive = brand.isActive !== false;
    const nextActive = !currentlyActive;
    if (!nextActive) {
      const countText =
        typeof brand.productCount === 'number' && brand.productCount > 0
          ? ` (đang có ${brand.productCount} sản phẩm)`
          : '';
      const ok = window.confirm(
        `⚠️ CẢNH BÁO ẨN THƯƠNG HIỆU:\n\nKhi ẩn thương hiệu "${brand.name}"${countText}, toàn bộ sản phẩm thuộc thương hiệu này cũng sẽ TỰ ĐỘNG BỊ ẨN khỏi trang /san-pham, trang chủ và toàn bộ website công khai cho đến khi bật hiển thị lại.\n\nBạn có chắc chắn muốn ẩn thương hiệu này?`
      );
      if (!ok) return;
    }

    const updatedPayload: AdminBrand = {
      ...brand,
      isActive: nextActive,
    };
    setBrands((prev) => prev.map((b) => (b.id === brand.id ? updatedPayload : b)));
    if (editingBrand?.id === brand.id) {
      setEditingBrand(updatedPayload);
    }

    try {
      const res = await authFetch(`/api/v1/admin/brands/${brand.id}`, {
        method: 'PUT',
        body: JSON.stringify(updatedPayload),
      });
      if (!res.ok) {
        const json = await res.json().catch(() => null);
        setNotice({ type: 'err', text: json?.error?.message || 'Không thể đổi trạng thái hiển thị thương hiệu.' });
        await loadAll();
        return;
      }
      setNotice({
        type: 'ok',
        text: nextActive
          ? `Đã bật hiển thị thương hiệu "${brand.name}" và các sản phẩm thuộc hãng trên website.`
          : `Đã ẩn thương hiệu "${brand.name}" — toàn bộ sản phẩm thuộc hãng này cũng đã được ẩn khỏi website công khai.`,
      });
      notifyTaxonomyChanged();
      await onChanged?.();
    } catch {
      await loadAll();
    }
  };

  const publishBrandDraftProducts = async (brand: AdminBrand) => {
    const draftCount = brand.draftProductCount ?? 0;
    if (
      !window.confirm(
        `Xuất bản toàn bộ ${draftCount > 0 ? draftCount : ''} sản phẩm đang ở bản nháp của thương hiệu "${brand.name}" để hiển thị ngay trên Website & Trang Chủ?`
      )
    ) {
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      const res = await authFetch(`/api/v1/admin/brands/${brand.id}/publish-products`, {
        method: 'POST',
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        setNotice({ type: 'err', text: json?.error?.message || 'Không thể xuất bản sản phẩm của hãng.' });
        return;
      }
      const affected = json?.data?.affected ?? draftCount;
      setNotice({
        type: 'ok',
        text: `Đã xuất bản ${affected} sản phẩm của "${brand.name}" — thương hiệu sẽ hiển thị đồng bộ trên Trang Chủ & /san-pham.`,
      });
      await loadAll();
      notifyTaxonomyChanged();
      await onChanged?.();
    } finally {
      setBusy(false);
    }
  };

  const saveBrand = async () => {
    if (!editingBrand || (!editingBrand.name.trim() && !editingBrand.english?.title?.trim())) {
      setNotice({ type: 'err', text: 'Vui lòng nhập tên thương hiệu (Tiếng Việt hoặc English).' });
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      const isNew = !editingBrand.id;
      const url = isNew ? '/api/v1/admin/brands' : `/api/v1/admin/brands/${editingBrand.id}`;
      const res = await authFetch(url, {
        method: isNew ? 'POST' : 'PUT',
        body: JSON.stringify({
          ...editingBrand,
          slug: editingBrand.slug.trim() || generateVietnameseSlug(editingBrand.name.trim() || editingBrand.english?.title?.trim() || ''),
          english: editingBrand.english || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setNotice({ type: 'err', text: json?.error?.message || 'Không thể lưu thương hiệu.' });
        return;
      }
      setEditingBrand(json.data as AdminBrand);
      setNotice({ type: 'ok', text: isNew ? 'Đã thêm thương hiệu mới.' : 'Đã cập nhật thương hiệu.' });
      await loadAll();
      notifyTaxonomyChanged();
      await onChanged?.();
    } finally {
      setBusy(false);
    }
  };

  const quickUpdateBrandPriority = async (
    brand: AdminBrand,
    patch: { showOnHome?: boolean; homePriority?: number; homeProductLimit?: number }
  ) => {
    const nextShow = patch.showOnHome ?? Boolean(brand.showOnHome);
    const maxOrder = brands
      .filter((b) => b.showOnHome)
      .reduce((acc, b) => Math.max(acc, b.homePriority || 0), 0);
    const nextPriority =
      patch.homePriority ??
      (nextShow ? (brand.showOnHome && brand.homePriority && brand.homePriority > 0 ? brand.homePriority : maxOrder + 1) : brand.homePriority || 100);
    const nextLimit = patch.homeProductLimit ?? (brand.homeProductLimit && brand.homeProductLimit > 0 ? brand.homeProductLimit : 4);

    const updatedPayload: AdminBrand = {
      ...brand,
      showOnHome: nextShow,
      homePriority: Math.max(1, nextPriority),
      homeProductLimit: Math.max(1, nextLimit),
    };

    // Optimistic UI update
    setBrands((prev) => prev.map((b) => (b.id === brand.id ? updatedPayload : b)));
    if (editingBrand?.id === brand.id) {
      setEditingBrand(updatedPayload);
    }

    try {
      const res = await authFetch(`/api/v1/admin/brands/${brand.id}`, {
        method: 'PUT',
        body: JSON.stringify(updatedPayload),
      });
      if (!res.ok) {
        const json = await res.json().catch(() => null);
        setNotice({ type: 'err', text: json?.error?.message || 'Không thể cập nhật thứ tự ưu tiên.' });
        await loadAll();
        return;
      }
      setNotice({
        type: 'ok',
        text: nextShow
          ? `Đã ưu tiên "${brand.name}" lên Trang Chủ (vị trí #${updatedPayload.homePriority}).`
          : `Đã bỏ ưu tiên Trang Chủ cho "${brand.name}".`,
      });
      notifyTaxonomyChanged();
    } catch {
      await loadAll();
    }
  };

  const nudgeBrandPriority = async (brand: AdminBrand, direction: -1 | 1) => {
    const prioritized = brands
      .filter((b) => b.showOnHome)
      .sort((a, b) => (a.homePriority ?? 100) - (b.homePriority ?? 100) || a.name.localeCompare(b.name));
    const idx = prioritized.findIndex((b) => b.id === brand.id);
    if (idx < 0) return;
    const swapIdx = idx + direction;
    if (swapIdx < 0 || swapIdx >= prioritized.length) return;

    const reordered = [...prioritized];
    const [moved] = reordered.splice(idx, 1);
    if (!moved) return;
    reordered.splice(swapIdx, 0, moved);

    // Re-index cleanly 1..N so order numbers never collide
    const updates = reordered.map((item, index) => ({
      ...item,
      showOnHome: true,
      homePriority: index + 1,
      homeProductLimit: item.homeProductLimit && item.homeProductLimit > 0 ? item.homeProductLimit : 4,
    }));

    const updateMap = new Map(updates.map((u) => [u.id, u]));
    setBrands((prev) => prev.map((b) => updateMap.get(b.id) || b));
    if (editingBrand && updateMap.has(editingBrand.id)) {
      setEditingBrand(updateMap.get(editingBrand.id)!);
    }

    setBusy(true);
    try {
      await Promise.all(
        updates.map((item) =>
          authFetch(`/api/v1/admin/brands/${item.id}`, {
            method: 'PUT',
            body: JSON.stringify(item),
          })
        )
      );
      setNotice({ type: 'ok', text: `Đã cập nhật thứ tự ưu tiên cho "${brand.name}" (#${swapIdx + 1}).` });
      notifyTaxonomyChanged();
    } finally {
      setBusy(false);
    }
  };

  const deleteBrand = async (brand: AdminBrand) => {
    if (!window.confirm(`Xóa thương hiệu "${brand.name}"?`)) return;
    setBusy(true);
    try {
      const res = await authFetch(`/api/v1/admin/brands/${brand.id}`, { method: 'DELETE' });
      if (res.ok) {
        if (editingBrand?.id === brand.id) setEditingBrand(null);
        setNotice({ type: 'ok', text: `Đã xóa thương hiệu ${brand.name}.` });
        await loadAll();
        notifyTaxonomyChanged();
      }
    } finally {
      setBusy(false);
    }
  };

  // --- Turnkey Package CRUD ---
  const openPkg = (pkg: TurnkeyPackageItem) => {
    setNotice(null);
    setPkgLocale('vi');
    setEditingPkg(pkg);
    try {
      const arr = JSON.parse(pkg.configDetailsJson);
      setConfigLines(Array.isArray(arr) ? arr.join('\n') : '');
    } catch {
      setConfigLines('');
    }
  };

  const startNewPkg = () => {
    setNotice(null);
    setPkgLocale('vi');
    const blank: TurnkeyPackageItem = {
      id: '',
      slug: '',
      billTier: '3-5-trieu',
      billLabel: '3 - 5 triệu',
      systemType: 'on_grid',
      badgeLabel: 'HỆ HÒA LƯỚI',
      title: '',
      priceVnd: 120000000,
      capacityLabel: '8 - 10 kWp',
      dailyYield: '40 kWh',
      monthlySavings: '~3,6 triệu',
      paybackYears: '3 - 3.5 năm',
      lifespan: '25+ năm',
      legalNote: 'Thực hiện thông báo theo Nghị định 58/2025',
      configDetailsJson: '[]',
      monthlyYieldJson: '[1000,1100,1250,1320,1360,1240,1210,1250,1150,1080,1020,990]',
      paybackCurveJson: '[{"year":"Năm 1","value":43},{"year":"Năm 3","value":130},{"year":"Năm 10","value":432},{"year":"Năm 20","value":864},{"year":"Năm 25","value":1080}]',
      certNote: 'Kỹ sư có chứng chỉ hành nghề thiết kế & thi công điện mặt trời mái nhà; đầy đủ CO/CQ thiết bị Tier-1.',
      sortOrder: 50,
      status: 'published',
      english: null,
    };
    setEditingPkg(blank);
    setConfigLines('16 tấm pin N-Type TOPCon / ABC 620Wp\n1 Biến tần Hòa lưới / Hybrid 10kW\nHệ khung nhôm AL6005-T5, tủ bảo vệ AC/DC & tiếp địa < 4Ω');
  };

  const savePkg = async () => {
    if (!editingPkg || (!editingPkg.title.trim() && !editingPkg.english?.title?.trim())) {
      setNotice({ type: 'err', text: 'Vui lòng nhập tên gói giải pháp (Tiếng Việt hoặc English).' });
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      const lines = configLines
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);
      const tierObj = BILL_TIER_OPTIONS.find((t) => t.key === editingPkg.billTier);
      const payload: TurnkeyPackageItem = {
        ...editingPkg,
        billLabel: tierObj?.label || editingPkg.billLabel,
        badgeLabel: editingPkg.systemType === 'hybrid' ? 'HỆ CÓ LƯU TRỮ' : 'HỆ HÒA LƯỚI',
        configDetailsJson: JSON.stringify(lines),
      };
      const isNew = !payload.id;
      const url = isNew ? '/api/v1/admin/turnkey-packages' : `/api/v1/admin/turnkey-packages/${payload.id}`;
      const res = await authFetch(url, {
        method: isNew ? 'POST' : 'PUT',
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        setNotice({ type: 'err', text: json?.error?.message || 'Không thể lưu gói lắp đặt.' });
        return;
      }
      setEditingPkg(json.data as TurnkeyPackageItem);
      setNotice({ type: 'ok', text: isNew ? 'Đã thêm gói lắp trọn gói mới.' : 'Đã cập nhật gói lắp trọn gói.' });
      loadAll();
    } finally {
      setBusy(false);
    }
  };

  const deletePkg = async (pkg: TurnkeyPackageItem) => {
    if (!window.confirm(`Xóa gói "${pkg.title}"?`)) return;
    setBusy(true);
    try {
      const res = await authFetch(`/api/v1/admin/turnkey-packages/${pkg.id}`, { method: 'DELETE' });
      if (res.ok) {
        if (editingPkg?.id === pkg.id) setEditingPkg(null);
        setNotice({ type: 'ok', text: 'Đã xóa gói lắp trọn gói.' });
        loadAll();
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Switcher Header */}
      {!embedded ? (
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-5 rounded-2xl border border-slate-200">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setMode('categories');
              setNotice(null);
            }}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors ${
              mode === 'categories' ? 'bg-[#0d4ea6] text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <FolderTree size={15} />
            Danh mục sản phẩm ({categories.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('brands');
              setNotice(null);
            }}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors ${
              mode === 'brands' ? 'bg-[#0d4ea6] text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <Award size={15} />
            Thương hiệu & Logo ({brands.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('packages');
              setNotice(null);
            }}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors ${
              mode === 'packages' ? 'bg-[#ff6b19] text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <Zap size={15} />
            Gói Trọn Gói theo Hóa đơn ({packages.length})
          </button>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadAll}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50"
          >
            <RefreshCw size={14} />
            Làm mới
          </button>
          <button
            type="button"
            onClick={mode === 'categories' ? startNewCategory : mode === 'brands' ? startNewBrand : startNewPkg}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0d2e63] hover:bg-[#0d4ea6] text-white text-xs font-bold"
          >
            <Plus size={15} />
            {mode === 'categories'
              ? 'Thêm danh mục'
              : mode === 'brands'
                ? 'Thêm thương hiệu'
                : 'Thêm gói trọn gói'}
          </button>
        </div>
      </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2 bg-white px-4 py-3 rounded-2xl border border-slate-200">
          <p className="text-xs font-bold text-slate-600">
            {mode === 'brands'
              ? `Quản lý ${brands.length} thương hiệu (${activeBrandsCount} đang hiển thị · ${hiddenBrandsCount} đang ẩn · ${prioritizedBrandsCount} ưu tiên Trang Chủ)`
              : mode === 'categories'
                ? `Quản lý ${categories.length} danh mục thiết bị`
                : `Quản lý ${packages.length} gói trọn gói`}
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadAll}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50"
            >
              <RefreshCw size={14} />
              Làm mới
            </button>
            <button
              type="button"
              onClick={mode === 'categories' ? startNewCategory : mode === 'brands' ? startNewBrand : startNewPkg}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0d2e63] hover:bg-[#0d4ea6] text-white text-xs font-bold"
            >
              <Plus size={15} />
              {mode === 'categories'
                ? 'Thêm danh mục'
                : mode === 'brands'
                  ? 'Thêm thương hiệu'
                  : 'Thêm gói trọn gói'}
            </button>
          </div>
        </div>
      )}

      {notice && (
        <div
          className={`flex items-center gap-2 p-3.5 rounded-xl border text-xs font-bold ${
            notice.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          {notice.type === 'ok' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
          <span>{notice.text}</span>
        </div>
      )}

      {mode === 'categories' ? (
        <div className="space-y-4">
          <AdminStatusVaultTabs
            mode={categoryStatusFilter}
            onChange={(next) => {
              setCategoryStatusFilter(next);
              setSelectedCategoryIds([]);
            }}
            publishedCount={publishedCategoriesCount}
            draftCount={draftCategoriesCount}
            itemLabel="danh mục"
          />

          <AdminDataToolbar
            entity="product_categories"
            entityLabel="Danh mục sản phẩm"
            getToken={requireToken}
            allIds={filteredCategories.map((c) => c.id)}
            pageIds={catPagination.paginatedItems.map((c) => c.id)}
            selectedIds={selectedCategoryIds}
            onSelectionChange={setSelectedCategoryIds}
            bulkActions={[
              { action: 'publish', label: 'Hiển thị', tone: 'success' },
              { action: 'draft', label: 'Ẩn (Nháp)', tone: 'warning' },
              {
                action: 'delete',
                label: 'Xóa đã chọn (không có SP)',
                tone: 'danger',
                confirmMessage: 'Xóa {count} danh mục đã chọn (các danh mục đang có sản phẩm sẽ được giữ lại)?',
              },
            ]}
            onCompleted={async (msg) => {
              if (msg) setNotice({ type: 'ok', text: msg });
              await loadAll();
              notifyTaxonomyChanged();
              await onChanged?.();
            }}
          />

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Category List */}
            <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 overflow-hidden flex flex-col">
              <div className="p-3 border-b border-slate-100 bg-slate-50/70 space-y-2">
                <div className="relative">
                  <Search size={14} className="text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={categorySearch}
                    onChange={(e) => setCategorySearch(e.target.value)}
                    placeholder="Tìm tên danh mục hoặc slug..."
                    className="w-full h-10 pl-8 pr-3 rounded-xl border border-slate-200 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-brand-primary"
                  />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-slate-600">
                    {categoryStatusFilter === 'draft' ? 'Danh sách bản nháp' : 'Danh mục đang hiển thị'}
                  </span>
                  <span className="text-[11px] font-bold text-slate-500 tabular-nums">
                    {filteredCategories.length} danh mục
                  </span>
                </div>
              </div>

              <div className="divide-y divide-slate-100 max-h-[620px] overflow-y-auto">
                {catPagination.paginatedItems.map((cat) => {
                  const isActive = editingCategory?.id === cat.id;
                  return (
                    <div
                      key={cat.id}
                      className={`flex items-center gap-2.5 p-3.5 transition-colors ${
                        isActive ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                      }`}
                    >
                      <input
                        type="checkbox"
                        aria-label={`Chọn danh mục ${cat.name}`}
                        checked={selectedCategoryIds.includes(cat.id)}
                        onChange={(e) =>
                          setSelectedCategoryIds((prev) =>
                            e.target.checked ? [...new Set([...prev, cat.id])] : prev.filter((id) => id !== cat.id)
                          )
                        }
                        className="w-4 h-4 accent-[#0D4EA6] rounded shrink-0"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setNotice(null);
                          setCatLocale('vi');
                          setEditingCategory(cat);
                        }}
                        className="min-w-0 flex-1 text-left"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-extrabold text-slate-900 truncate">
                            {cat.name || cat.english?.title || cat.slug}
                          </span>
                          <div className="flex items-center gap-1 shrink-0">
                            {cat.english?.title && (
                              <span className="px-1.5 py-0.5 rounded-full text-[9px] font-extrabold bg-orange-100 text-[#d94e07]">
                                EN
                              </span>
                            )}
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                cat.status === 'published'
                                  ? 'bg-emerald-100 text-emerald-700'
                                  : 'bg-slate-200 text-slate-600'
                              }`}
                            >
                              {cat.status === 'published' ? 'Hiển thị' : 'Nháp'}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 mt-1 text-[11px] text-slate-500">
                          <span className="font-mono truncate">/{cat.slug}</span>
                          <span>·</span>
                          <span className="font-semibold text-brand-primary tabular-nums">
                            {cat.publishedProductCount ?? cat.productCount ?? 0} đang bán
                            {(cat.draftProductCount ?? 0) > 0 ? ` · ${cat.draftProductCount} nháp` : ''}
                          </span>
                          <span>·</span>
                          <span className="tabular-nums">#{cat.sortOrder}</span>
                        </div>
                      </button>
                    </div>
                  );
                })}
                {filteredCategories.length === 0 && (
                  <p className="p-8 text-center text-xs text-slate-500">Chưa có danh mục phù hợp.</p>
                )}
              </div>
              <div className="p-2.5 border-t border-slate-100 bg-slate-50/50">
                <AdminPaginationBar
                  page={catPagination.page}
                  totalPages={catPagination.totalPages}
                  totalItems={catPagination.totalItems}
                  pageSize={catPagination.pageSize}
                  startIndex={catPagination.startIndex}
                  endIndex={catPagination.endIndex}
                  itemLabel="danh mục"
                  onPageChange={catPagination.setPage}
                  onPageSizeChange={catPagination.setPageSize}
                />
              </div>
            </div>

            {/* Category Editor */}
            <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
              {!editingCategory ? (
                <div className="py-16 text-center space-y-3">
                  <FolderTree className="w-10 h-10 text-slate-300 mx-auto" />
                  <p className="text-sm font-bold text-slate-700">Chọn danh mục bên trái để chỉnh sửa</p>
                  <p className="text-xs text-slate-500">Hoặc bấm nút bên dưới để tạo mới một danh mục sản phẩm.</p>
                  <button
                    type="button"
                    onClick={startNewCategory}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0d4ea6] text-white text-xs font-bold"
                  >
                    <Plus size={14} />
                    Tạo danh mục mới
                  </button>
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <div>
                      <h3 className="text-sm font-extrabold text-slate-900">
                        {editingCategory.id ? `Chỉnh sửa: ${editingCategory.name}` : 'Thêm Danh Mục Sản Phẩm Mới'}
                      </h3>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Danh mục sẽ xuất hiện ngay trong bộ lọc Thiết bị và dropdown thêm/sửa sản phẩm.
                      </p>
                    </div>
                    {editingCategory.id && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => deleteCategory(editingCategory)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold disabled:opacity-50"
                      >
                        <Trash2 size={13} />
                        Xóa
                      </button>
                    )}
                  </div>

                  {/* Shared fields: Slug, SortOrder, Status, Image */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        Key / Slug (dùng chung — tự sinh)
                      </label>
                      <input
                        type="text"
                        readOnly
                        tabIndex={-1}
                        value={
                          editingCategory.slug ||
                          generateVietnameseSlug(editingCategory.name || editingCategory.english?.title || '')
                        }
                        placeholder="Tự sinh theo tên danh mục"
                        className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-slate-100 text-slate-600 text-xs font-mono cursor-not-allowed"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        Thứ tự hiển thị
                      </label>
                      <input
                        type="number"
                        value={editingCategory.sortOrder}
                        onChange={(e) =>
                          setEditingCategory({ ...editingCategory, sortOrder: Number(e.target.value) || 0 })
                        }
                        className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs font-bold tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">Trạng thái</label>
                      <select
                        value={editingCategory.status || 'published'}
                        onChange={(e) => setEditingCategory({ ...editingCategory, status: e.target.value })}
                        className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold"
                      >
                        <option value="published">Đang hiển thị (Published)</option>
                        <option value="draft">Bản nháp (Draft)</option>
                      </select>
                    </div>
                  </div>

                  <ImageUploadField
                    label="Ảnh đại diện danh mục (dùng chung VI/EN)"
                    value={editingCategory.imageUrl || ''}
                    assetId={editingCategory.mediaId}
                    getToken={requireToken}
                    onUpload={(asset) =>
                      setEditingCategory({ ...editingCategory, mediaId: asset.id, imageUrl: asset.url })
                    }
                    onUrlChange={(url) => setEditingCategory({ ...editingCategory, imageUrl: url })}
                  />

                  {/* Compact VI / EN Text Switcher */}
                  <AdminLocaleTabs
                    locale={catLocale}
                    onChange={setCatLocale}
                    hasVi={Boolean(editingCategory.name.trim() || editingCategory.description?.trim())}
                    hasEn={Boolean(editingCategory.english?.title?.trim() || editingCategory.english?.summary?.trim())}
                  />

                  {catLocale === 'vi' ? (
                    <div className="space-y-3">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">
                          Tên danh mục (Tiếng Việt) *
                        </label>
                        <input
                          type="text"
                          value={editingCategory.name}
                          onChange={(e) => {
                            const nextName = e.target.value;
                            setEditingCategory({
                              ...editingCategory,
                              name: nextName,
                              slug: !editingCategory.id
                                ? generateVietnameseSlug(nextName || editingCategory.english?.title || '')
                                : editingCategory.slug,
                            });
                          }}
                          placeholder="VD: Tấm pin năng lượng mặt trời"
                          className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs font-semibold"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">
                          Mô tả ngắn danh mục (Tiếng Việt)
                        </label>
                        <textarea
                          rows={3}
                          value={editingCategory.description || ''}
                          onChange={(e) => setEditingCategory({ ...editingCategory, description: e.target.value })}
                          placeholder="Mô tả ngắn gọn về nhóm thiết bị này..."
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                        />
                      </div>
                    </div>
                  ) : (
                    <div lang="en" className="space-y-3 rounded-2xl border border-orange-200/80 bg-orange-50/20 p-4">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          Category Name (English)
                        </label>
                        <input
                          type="text"
                          value={editingCategory.english?.title || ''}
                          onChange={(e) => {
                            const nextEnTitle = e.target.value;
                            setEditingCategory({
                              ...editingCategory,
                              slug: !editingCategory.id && !editingCategory.name.trim()
                                ? generateVietnameseSlug(nextEnTitle)
                                : editingCategory.slug,
                              english: { ...(editingCategory.english || {}), title: nextEnTitle },
                            });
                          }}
                          placeholder="e.g. Solar Panels"
                          className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white text-xs font-semibold"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          Short Description (English)
                        </label>
                        <textarea
                          rows={3}
                          value={editingCategory.english?.summary || ''}
                          onChange={(e) =>
                            setEditingCategory({
                              ...editingCategory,
                              english: { ...(editingCategory.english || {}), summary: e.target.value },
                            })
                          }
                          placeholder="Brief category description in English..."
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                        />
                      </div>
                    </div>
                  )}

                  <div className="pt-2 flex items-center gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={saveCategory}
                      className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#0d4ea6] hover:bg-[#0a3c82] text-white text-xs font-bold disabled:opacity-50"
                    >
                      <Save size={14} />
                      {editingCategory.id ? 'Lưu danh mục' : 'Tạo danh mục'}
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      ) : mode === 'brands' ? (
        <div className="space-y-4">
          <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50/90 px-4 py-3 text-xs text-amber-900">
            <AlertTriangle size={16} className="shrink-0 text-amber-600 mt-0.5" />
            <div>
              <strong className="font-extrabold">Lưu ý quan trọng về hiển thị Thương hiệu (/san-pham &amp; Trang Chủ):</strong>{' '}
              Khi bạn <strong>Ẩn</strong> một thương hiệu, <strong>toàn bộ sản phẩm thuộc thương hiệu đó cũng sẽ tự động bị ẩn</strong> khỏi trang{' '}
              <code className="px-1 py-0.5 rounded bg-amber-100 text-[11px] font-bold">/san-pham</code>, trang chủ và toàn bộ website công khai cho đến khi bật hiển thị lại.
            </div>
          </div>

          <AdminDataToolbar
            entity="brands"
            entityLabel="Thương hiệu"
            getToken={requireToken}
            allIds={filteredBrands.map((b) => b.id)}
            pageIds={brandPagination.paginatedItems.map((b) => b.id)}
            selectedIds={selectedBrandIds}
            onSelectionChange={setSelectedBrandIds}
            bulkActions={[
              { action: 'activate', label: 'Hiện thương hiệu', tone: 'success' },
              {
                action: 'deactivate',
                label: 'Ẩn thương hiệu',
                tone: 'warning',
                confirmMessage:
                  '⚠️ CẢNH BÁO: Ẩn {count} thương hiệu đã chọn sẽ ĐỒNG THỜI ẨN toàn bộ sản phẩm thuộc các thương hiệu này khỏi trang /san-pham, trang chủ và toàn bộ website công khai. Bạn có chắc muốn tiếp tục?',
              },
              { action: 'set_home_priority', label: 'Ưu tiên trang chủ', tone: 'primary' },
              { action: 'unset_home_priority', label: 'Bỏ ưu tiên trang chủ', tone: 'neutral' },
              {
                action: 'delete',
                label: 'Xóa đã chọn (0 SP)',
                tone: 'danger',
                confirmMessage: 'Bạn có chắc muốn xóa {count} thương hiệu đã chọn (chỉ xóa được hãng không có sản phẩm)?',
              },
            ]}
            onCompleted={async (msg) => {
              if (msg) setNotice({ type: 'ok', text: msg });
              await loadAll();
              notifyTaxonomyChanged();
              await onChanged?.();
            }}
          />

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Brand List */}
          <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
            <div className="space-y-2">
              <div className="relative">
                <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={brandSearch}
                  onChange={(e) => setBrandSearch(e.target.value)}
                  placeholder="Tìm tên hãng, slug, xuất xứ..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-[#0d4ea6]/30"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={brandVisibilityFilter}
                  onChange={(e) => setBrandVisibilityFilter(e.target.value as 'all' | 'active' | 'hidden')}
                  aria-label="Lọc theo trạng thái hiển thị"
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs bg-white font-semibold text-slate-700"
                >
                  <option value="all">Mọi trạng thái ({brands.length})</option>
                  <option value="active">Đang hiển thị ({activeBrandsCount})</option>
                  <option value="hidden">Đang ẩn ({hiddenBrandsCount})</option>
                </select>
                <select
                  value={brandPriorityFilter}
                  onChange={(e) => setBrandPriorityFilter(e.target.value as 'all' | 'priority' | 'normal')}
                  aria-label="Lọc theo ưu tiên trang chủ"
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs bg-white font-semibold text-slate-700"
                >
                  <option value="all">Mọi mức ưu tiên</option>
                  <option value="priority">Ưu tiên trang chủ ({prioritizedBrandsCount})</option>
                  <option value="normal">Chưa ưu tiên ({brands.length - prioritizedBrandsCount})</option>
                </select>
              </div>
            </div>

            <p className="text-[11px] text-slate-500">
              Bấm <strong className="text-[#d94e07]">★</strong> để ghim lên <strong>Trang Chủ</strong>, bấm biểu tượng <strong>mắt</strong> để Ẩn/Hiện thương hiệu trên <code>/san-pham</code>.
            </p>

            <div className="divide-y divide-slate-100 max-h-[620px] overflow-y-auto">
            {brandPagination.paginatedItems.map((brand) => {
              const active = brand.isActive !== false;
              const priorityOrderList = brands
                .filter((b) => b.showOnHome)
                .sort((a, b) => (a.homePriority ?? 100) - (b.homePriority ?? 100) || a.name.localeCompare(b.name));
              const prioIdx = brand.showOnHome ? priorityOrderList.findIndex((b) => b.id === brand.id) : -1;
              return (
              <div
                key={brand.id}
                className={`flex items-center justify-between gap-2 p-2.5 rounded-xl cursor-pointer transition-colors ${
                  editingBrand?.id === brand.id
                    ? 'bg-[#edf4ff]'
                    : !active
                      ? 'bg-slate-100/80 opacity-80 hover:bg-slate-100'
                      : brand.showOnHome
                        ? 'bg-orange-50/35 hover:bg-orange-50/70'
                        : 'hover:bg-slate-50'
                }`}
                onClick={() => {
                  setBrandLocale('vi');
                  setEditingBrand(brand);
                  setNotice(null);
                }}
              >
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <input
                    type="checkbox"
                    aria-label={`Chọn thương hiệu ${brand.name}`}
                    checked={selectedBrandIds.includes(brand.id)}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setSelectedBrandIds((prev) =>
                        checked ? [...new Set([...prev, brand.id])] : prev.filter((id) => id !== brand.id)
                      );
                    }}
                    className="w-4 h-4 accent-[#0d4ea6] shrink-0"
                  />
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      void quickUpdateBrandPriority(brand, { showOnHome: !brand.showOnHome });
                    }}
                    title={brand.showOnHome ? 'Đang ưu tiên Trang Chủ — bấm để bỏ' : 'Bấm để ưu tiên hiển thị lên Trang Chủ'}
                    className={`p-1.5 rounded-lg transition-colors shrink-0 ${
                      brand.showOnHome
                        ? 'bg-orange-100 text-[#ff6b19] hover:bg-orange-200'
                        : 'text-slate-300 hover:bg-slate-100 hover:text-amber-500'
                    }`}
                  >
                    <Star size={14} className={brand.showOnHome ? 'fill-[#ff6b19]' : ''} />
                  </button>
                  <div className="w-14 h-9 rounded-lg border border-slate-200 bg-white flex items-center justify-center p-1 shrink-0 overflow-hidden">
                    <BrandLogoBadge
                      name={brand.name || brand.english?.title || brand.slug}
                      slug={brand.slug}
                      logoUrl={brand.logoUrl}
                      size="xs"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <p className="text-xs font-bold text-[#0d2e63] truncate">{brand.name}</p>
                      {!active && (
                        <span className="shrink-0 px-1.5 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[10px] font-extrabold">
                          Đang ẩn
                        </span>
                      )}
                      {brand.showOnHome && (
                        <span className="shrink-0 px-1.5 py-0.5 rounded-full bg-orange-100 text-[#d94e07] text-[10px] font-extrabold tabular-nums">
                          #{brand.homePriority ?? 1} · {brand.homeProductLimit || 4} SP
                        </span>
                      )}
                      {active && brand.showOnHome && (brand.publishedProductCount ?? 0) === 0 && (
                        <span
                          className="shrink-0 px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-extrabold"
                          title="Thương hiệu đang ưu tiên Trang Chủ nhưng chưa có sản phẩm Đang bán (Published) nên chưa hiển thị ngoài Trang Chủ"
                        >
                          ⚠ 0 SP đang bán
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 truncate">
                      <span className="font-semibold text-emerald-700">
                        {brand.publishedProductCount ?? 0} đang bán
                      </span>
                      {(brand.draftProductCount ?? 0) > 0 && (
                        <span className="text-amber-700 font-semibold"> · {brand.draftProductCount} nháp</span>
                      )}
                      {([brand.origin, brand.foundedYear].filter(Boolean).join(' · ') || brand.slug)
                        ? ` · ${[brand.origin, brand.foundedYear].filter(Boolean).join(' · ') || brand.slug}`
                        : ''}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                  {brand.showOnHome && (
                    <>
                      <input
                        type="number"
                        min={1}
                        max={999}
                        aria-label={`Số thứ tự ưu tiên cho ${brand.name}`}
                        value={brand.homePriority ?? 1}
                        onChange={(e) => {
                          const val = Math.max(1, Number(e.target.value) || 1);
                          setBrands((prev) =>
                            prev.map((b) => (b.id === brand.id ? { ...b, homePriority: val } : b))
                          );
                        }}
                        onBlur={(e) => {
                          const val = Math.max(1, Number(e.target.value) || 1);
                          void quickUpdateBrandPriority(brand, { showOnHome: true, homePriority: val });
                        }}
                        className="w-11 h-7 px-1 text-center rounded-md border border-orange-200 bg-white text-[11px] font-extrabold text-[#0d2e63] tabular-nums"
                        title="Số thứ tự hiển thị (nhỏ hiển thị trước)"
                      />
                      <button
                        type="button"
                        disabled={busy || prioIdx <= 0}
                        onClick={() => void nudgeBrandPriority(brand, -1)}
                        className="p-1 rounded-md border border-slate-200 bg-white text-slate-600 hover:border-[#0d4ea6] hover:text-[#0d4ea6] disabled:opacity-30"
                        title="Đưa lên trên"
                      >
                        <ArrowUp size={12} />
                      </button>
                      <button
                        type="button"
                        disabled={busy || prioIdx < 0 || prioIdx >= priorityOrderList.length - 1}
                        onClick={() => void nudgeBrandPriority(brand, 1)}
                        className="p-1 rounded-md border border-slate-200 bg-white text-slate-600 hover:border-[#0d4ea6] hover:text-[#0d4ea6] disabled:opacity-30"
                        title="Đưa xuống dưới"
                      >
                        <ArrowDown size={12} />
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => void toggleBrandActive(brand)}
                    className={`p-1.5 rounded-lg transition-colors ${
                      active
                        ? 'text-emerald-600 hover:bg-emerald-50'
                        : 'text-amber-600 bg-amber-50 hover:bg-amber-100'
                    }`}
                    title={
                      active
                        ? 'Đang hiển thị — bấm để ẨN thương hiệu (sẽ ẩn luôn toàn bộ sản phẩm của hãng)'
                        : 'Đang ẩn — bấm để HIỂN THỊ lại thương hiệu & sản phẩm'
                    }
                  >
                    {active ? <Eye size={14} /> : <EyeOff size={14} />}
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteBrand(brand)}
                    className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                    title="Xóa thương hiệu"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
              );
            })}
            {filteredBrands.length === 0 && (
              <p className="py-8 text-center text-xs text-slate-400">Không tìm thấy thương hiệu phù hợp bộ lọc.</p>
            )}
            </div>

            <AdminPaginationBar
              page={brandPagination.page}
              totalPages={brandPagination.totalPages}
              totalItems={brandPagination.totalItems}
              pageSize={brandPagination.pageSize}
              startIndex={brandPagination.startIndex}
              endIndex={brandPagination.endIndex}
              itemLabel="thương hiệu"
              onPageChange={brandPagination.setPage}
              onPageSizeChange={brandPagination.setPageSize}
            />
          </div>

          {/* Brand Form */}
          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            {!editingBrand ? (
              <p className="py-16 text-center text-xs text-slate-400">
                Chọn thương hiệu bên trái để chỉnh sửa logo & thông tin hãng, hoặc bấm <strong>Thêm thương hiệu</strong>.
              </p>
            ) : (
              <>
                <h2 className="text-sm font-extrabold text-[#0d2e63]">
                  {editingBrand.id ? `Chỉnh sửa hãng: ${editingBrand.name || editingBrand.english?.title}` : 'Thêm thương hiệu mới'}
                </h2>

                {/* Shared fields: Slug, FoundedYear, Flags, Logo */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Key / Slug (dùng chung — tự sinh)
                    </label>
                    <input
                      type="text"
                      readOnly
                      tabIndex={-1}
                      value={editingBrand.slug || generateVietnameseSlug(editingBrand.name || editingBrand.english?.title || '')}
                      placeholder="Tự sinh theo tên thương hiệu"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-100 text-slate-600 text-xs font-mono cursor-not-allowed"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Năm thành lập (VD: 2009)</label>
                    <input
                      type="text"
                      value={editingBrand.foundedYear || ''}
                      onChange={(e) => setEditingBrand({ ...editingBrand, foundedYear: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                    />
                  </div>
                </div>

                <div
                  className={`p-3.5 rounded-xl border space-y-2 ${
                    editingBrand.isActive === false
                      ? 'border-rose-300 bg-rose-50/80'
                      : 'border-emerald-200 bg-emerald-50/40'
                  }`}
                >
                  <label className="flex items-center gap-2 text-xs font-extrabold text-slate-900 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editingBrand.isActive !== false}
                      onChange={(e) => {
                        const nextActive = e.target.checked;
                        if (!nextActive && editingBrand.id) {
                          const countNote =
                            typeof editingBrand.productCount === 'number' && editingBrand.productCount > 0
                              ? ` (${editingBrand.productCount} sản phẩm)`
                              : '';
                          const ok = window.confirm(
                            `⚠️ CẢNH BÁO: Tắt hiển thị thương hiệu "${editingBrand.name}"${countNote} sẽ đồng thời ẨN toàn bộ sản phẩm thuộc thương hiệu này khỏi trang /san-pham, trang chủ và toàn bộ website công khai. Bạn có muốn ẩn không?`
                          );
                          if (!ok) return;
                        }
                        setEditingBrand({ ...editingBrand, isActive: nextActive });
                      }}
                      className="w-4 h-4 accent-emerald-600"
                    />
                    Hiển thị thương hiệu trên Website (/san-pham &amp; Trang Chủ)
                  </label>
                  <p className={`text-[11px] leading-relaxed ${editingBrand.isActive === false ? 'text-rose-700 font-bold' : 'text-slate-600'}`}>
                    {editingBrand.isActive === false
                      ? `⚠️ Thương hiệu này đang ở trạng thái ẨN — toàn bộ ${editingBrand.productCount || 0} sản phẩm thuộc hãng này cũng sẽ bị ẩn khỏi trang /san-pham và toàn bộ website công khai sau khi lưu.`
                      : 'Lưu ý: Nếu bỏ chọn để ẩn thương hiệu, tất cả sản phẩm thuộc thương hiệu này cũng sẽ tự động ẩn theo trên toàn website.'}
                  </p>
                </div>

                <div className="p-3.5 rounded-xl border border-orange-200 bg-orange-50/50 space-y-3">
                  <label className="flex items-center gap-2 text-xs font-extrabold text-[#0d2e63] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(editingBrand.showOnHome)}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        const maxOrder = brands
                          .filter((b) => b.showOnHome)
                          .reduce((acc, b) => Math.max(acc, b.homePriority || 0), 0);
                        setEditingBrand({
                          ...editingBrand,
                          showOnHome: checked,
                          homePriority:
                            checked && (!editingBrand.homePriority || editingBrand.homePriority >= 100)
                              ? maxOrder + 1
                              : editingBrand.homePriority ?? 1,
                          homeProductLimit: editingBrand.homeProductLimit || 4,
                        });
                      }}
                      className="w-4 h-4 accent-[#ff6b19]"
                    />
                    Ưu tiên hiển thị thương hiệu &amp; sản phẩm của thương hiệu này lên Trang Chủ
                  </label>
                  {editingBrand.showOnHome && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">
                          Số thứ tự ưu tiên (1, 2, 3… — số nhỏ lên trước)
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={999}
                          value={editingBrand.homePriority ?? 1}
                          onChange={(e) =>
                            setEditingBrand({ ...editingBrand, homePriority: Math.max(1, Number(e.target.value) || 1) })
                          }
                          className="w-full px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-bold tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">
                          Số sản phẩm hiển thị tối đa trên Trang Chủ
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={50}
                          value={editingBrand.homeProductLimit || 4}
                          onChange={(e) =>
                            setEditingBrand({
                              ...editingBrand,
                              homeProductLimit: Math.max(1, Number(e.target.value) || 4),
                            })
                          }
                          className="w-full px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-bold tabular-nums"
                        />
                      </div>
                    </div>
                  )}
                  {editingBrand.showOnHome && editingBrand.id && (editingBrand.publishedProductCount ?? 0) === 0 && (
                    <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 space-y-2 text-[11px] text-amber-900">
                      <p className="font-bold">
                        ⚠️ Thương hiệu này hiện có 0 sản phẩm Đang bán (
                        {editingBrand.draftProductCount ?? 0} bản nháp), nên chưa hiển thị khu vực sản phẩm ở Trang Chủ.
                      </p>
                      {(editingBrand.draftProductCount ?? 0) > 0 && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void publishBrandDraftProducts(editingBrand)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-extrabold disabled:opacity-50"
                        >
                          <CheckCircle2 size={13} />
                          <span>Xuất bản ngay {editingBrand.draftProductCount} sản phẩm nháp của {editingBrand.name}</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <ImageUploadField
                  label="Logo thương hiệu (tùy chọn — để trống sẽ tự tạo biểu trưng chữ)"
                  value={editingBrand.logoUrl || ''}
                  assetId={editingBrand.logoMediaId}
                  getToken={requireToken}
                  onUpload={(asset) =>
                    setEditingBrand({ ...editingBrand, logoMediaId: asset.id, logoUrl: asset.url })
                  }
                  onUrlChange={(url) => setEditingBrand({ ...editingBrand, logoUrl: url })}
                />

                {!editingBrand.logoUrl && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-200/80 bg-blue-50/40 px-3.5 py-2.5">
                    <div className="text-[11px] text-slate-600">
                      <p className="font-bold text-[#0d2e63]">Xem trước giao diện chữ tự động (khi chưa có ảnh logo)</p>
                      <p className="text-slate-500 mt-0.5">Website tự tạo biểu trưng ký tự + màu thương hiệu đồng bộ trên trang chủ &amp; bảng giá.</p>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 shadow-xs">
                      <BrandLogoBadge
                        name={editingBrand.name || editingBrand.english?.title || 'Thương hiệu mới'}
                        slug={editingBrand.slug}
                        size="md"
                      />
                    </div>
                  </div>
                )}

                {/* Compact VI / EN Text Switcher */}
                <AdminLocaleTabs
                  locale={brandLocale}
                  onChange={setBrandLocale}
                  hasVi={Boolean(editingBrand.name.trim() || editingBrand.origin?.trim() || editingBrand.description?.trim())}
                  hasEn={Boolean(
                    editingBrand.english?.title?.trim() ||
                      editingBrand.english?.origin?.trim() ||
                      editingBrand.english?.summary?.trim() ||
                      editingBrand.english?.revenue?.trim() ||
                      editingBrand.english?.markets?.trim()
                  )}
                />

                {brandLocale === 'vi' ? (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">Tên thương hiệu (VI) *</label>
                        <input
                          type="text"
                          value={editingBrand.name}
                          onChange={(e) => {
                            const nextName = e.target.value;
                            setEditingBrand({
                              ...editingBrand,
                              name: nextName,
                              slug: !editingBrand.id
                                ? generateVietnameseSlug(nextName || editingBrand.english?.title || '')
                                : editingBrand.slug,
                            });
                          }}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">Xuất xứ (VD: Nhật Bản, Hà Lan)</label>
                        <input
                          type="text"
                          value={editingBrand.origin || ''}
                          onChange={(e) => setEditingBrand({ ...editingBrand, origin: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">Doanh thu (VD: ~2,2 tỷ USD)</label>
                        <input
                          type="text"
                          value={editingBrand.revenue || ''}
                          onChange={(e) => setEditingBrand({ ...editingBrand, revenue: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">Thị trường (VD: 79 quốc gia)</label>
                        <input
                          type="text"
                          value={editingBrand.markets || ''}
                          onChange={(e) => setEditingBrand({ ...editingBrand, markets: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">Mô tả ngắn thương hiệu (VI)</label>
                      <textarea
                        rows={3}
                        value={editingBrand.description || ''}
                        onChange={(e) => setEditingBrand({ ...editingBrand, description: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                      />
                    </div>
                  </div>
                ) : (
                  <div lang="en" className="space-y-3 rounded-2xl border border-orange-200/80 bg-orange-50/20 p-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">Brand Name (English)</label>
                        <input
                          type="text"
                          value={editingBrand.english?.title || ''}
                          onChange={(e) => {
                            const nextEn = e.target.value;
                            setEditingBrand({
                              ...editingBrand,
                              slug: !editingBrand.id && !editingBrand.name.trim()
                                ? generateVietnameseSlug(nextEn)
                                : editingBrand.slug,
                              english: { ...(editingBrand.english || {}), title: nextEn },
                            });
                          }}
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">Origin (e.g. Japan, Netherlands)</label>
                        <input
                          type="text"
                          value={editingBrand.english?.origin || ''}
                          onChange={(e) =>
                            setEditingBrand({
                              ...editingBrand,
                              english: { ...(editingBrand.english || {}), origin: e.target.value },
                            })
                          }
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">Revenue (e.g. ~$2.2B USD)</label>
                        <input
                          type="text"
                          value={editingBrand.english?.revenue || ''}
                          onChange={(e) =>
                            setEditingBrand({
                              ...editingBrand,
                              english: { ...(editingBrand.english || {}), revenue: e.target.value },
                            })
                          }
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">Markets (e.g. 79 countries)</label>
                        <input
                          type="text"
                          value={editingBrand.english?.markets || ''}
                          onChange={(e) =>
                            setEditingBrand({
                              ...editingBrand,
                              english: { ...(editingBrand.english || {}), markets: e.target.value },
                            })
                          }
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">Short Description (English)</label>
                      <textarea
                        rows={3}
                        value={editingBrand.english?.summary || ''}
                        onChange={(e) =>
                          setEditingBrand({
                            ...editingBrand,
                            english: { ...(editingBrand.english || {}), summary: e.target.value },
                          })
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                      />
                    </div>
                  </div>
                )}

                <div className="pt-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={saveBrand}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#0d4ea6] hover:bg-[#0a3c82] text-white text-xs font-bold disabled:opacity-50"
                  >
                    <Save size={14} />
                    Lưu thương hiệu
                  </button>
                </div>
              </>
            )}
          </div>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <AdminStatusVaultTabs
            mode={pkgStatusFilter}
            onChange={(next) => {
              setPkgStatusFilter(next);
              setSelectedPkgIds([]);
            }}
            publishedCount={publishedPackagesCount}
            draftCount={draftPackagesCount}
            itemLabel="gói trọn gói"
          />

          <AdminDataToolbar
            entity="turnkey_packages"
            entityLabel="Gói Trọn Gói"
            getToken={requireToken}
            allIds={filteredPackages.map((p) => p.id)}
            pageIds={pkgPagination.paginatedItems.map((p) => p.id)}
            selectedIds={selectedPkgIds}
            onSelectionChange={setSelectedPkgIds}
            bulkActions={[
              { action: 'publish', label: 'Xuất bản', tone: 'success' },
              { action: 'draft', label: 'Chuyển nháp', tone: 'warning' },
              {
                action: 'delete',
                label: 'Xóa đã chọn',
                tone: 'danger',
                confirmMessage: 'Bạn có chắc muốn xóa {count} gói trọn gói đã chọn?',
              },
            ]}
            onCompleted={async (msg) => {
              if (msg) setNotice({ type: 'ok', text: msg });
              await loadAll();
            }}
          />

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Turnkey Packages List */}
          <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
            <div className="space-y-2">
              <div className="relative">
                <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={pkgSearch}
                  onChange={(e) => setPkgSearch(e.target.value)}
                  placeholder="Tìm tên gói, công suất..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-[#0d4ea6]/30"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={pkgTierFilter}
                  onChange={(e) => setPkgTierFilter(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs bg-white"
                >
                  <option value="all">Tất cả mức hóa đơn</option>
                  {BILL_TIER_OPTIONS.map((t) => (
                    <option key={t.key} value={t.key}>{t.label}</option>
                  ))}
                </select>
                <select
                  value={pkgTypeFilter}
                  onChange={(e) => setPkgTypeFilter(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs bg-white"
                >
                  <option value="all">Mọi loại hệ</option>
                  <option value="on_grid">Hệ Hòa lưới</option>
                  <option value="hybrid">Hệ Có lưu trữ</option>
                </select>
              </div>
            </div>

            <div className="divide-y divide-slate-100 max-h-[620px] overflow-y-auto">
            {pkgPagination.paginatedItems.map((pkg) => (
              <div
                key={pkg.id}
                onClick={() => openPkg(pkg)}
                className={`flex items-center justify-between gap-2 p-3 rounded-xl cursor-pointer ${
                  editingPkg?.id === pkg.id ? 'bg-[#fff4ec] border border-[#ffd4b3]' : 'hover:bg-slate-50'
                }`}
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <input
                    type="checkbox"
                    aria-label={`Chọn gói ${pkg.title}`}
                    checked={selectedPkgIds.includes(pkg.id)}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setSelectedPkgIds((prev) =>
                        checked ? [...new Set([...prev, pkg.id])] : prev.filter((id) => id !== pkg.id)
                      );
                    }}
                    className="w-4 h-4 mt-1 accent-[#ff6b19] shrink-0"
                  />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 mb-0.5">
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-[#0d4ea6]/10 text-[#0d4ea6]">
                      {pkg.billLabel}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                        pkg.systemType === 'hybrid' ? 'bg-orange-100 text-[#d95204]' : 'bg-emerald-50 text-emerald-700'
                      }`}
                    >
                      {pkg.badgeLabel}
                    </span>
                  </div>
                  <p className="text-xs font-bold text-[#0d2e63] truncate">{pkg.title}</p>
                  <p className="text-[11px] font-extrabold text-[#ff6b19]">
                    {new Intl.NumberFormat('vi-VN').format(pkg.priceVnd)}đ · {pkg.dailyYield}/ngày
                  </p>
                </div>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    deletePkg(pkg);
                  }}
                  className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
            {filteredPackages.length === 0 && (
              <p className="py-8 text-center text-xs text-slate-400">Chưa có gói trọn gói phù hợp bộ lọc.</p>
            )}
            </div>

            <AdminPaginationBar
              page={pkgPagination.page}
              totalPages={pkgPagination.totalPages}
              totalItems={pkgPagination.totalItems}
              pageSize={pkgPagination.pageSize}
              startIndex={pkgPagination.startIndex}
              endIndex={pkgPagination.endIndex}
              itemLabel="gói trọn gói"
              onPageChange={pkgPagination.setPage}
              onPageSizeChange={pkgPagination.setPageSize}
            />
          </div>

          {/* Turnkey Package Form */}
          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            {!editingPkg ? (
              <p className="py-16 text-center text-xs text-slate-400">
                Chọn gói bên trái để chỉnh sửa giá & cấu hình, hoặc bấm <strong>Thêm gói trọn gói</strong>.
              </p>
            ) : (
              <>
                <h2 className="text-sm font-extrabold text-[#0d2e63]">
                  {editingPkg.id ? 'Chỉnh sửa gói lắp trọn gói' : 'Thêm gói lắp trọn gói mới'}
                </h2>

                {/* Shared fields: BillTier, SystemType, Price, Status */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Mức hóa đơn điện / tháng</label>
                    <select
                      value={editingPkg.billTier}
                      onChange={(e) => setEditingPkg({ ...editingPkg, billTier: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white font-semibold"
                    >
                      {BILL_TIER_OPTIONS.map((t) => (
                        <option key={t.key} value={t.key}>
                          {t.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Loại hệ thống</label>
                    <select
                      value={editingPkg.systemType}
                      onChange={(e) => setEditingPkg({ ...editingPkg, systemType: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white font-semibold"
                    >
                      <option value="on_grid">Hệ Hòa Lưới (Không lưu trữ)</option>
                      <option value="hybrid">Hệ Có Lưu Trữ (Hybrid)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Giá trọn gói (VNĐ — dùng chung)</label>
                    <input
                      type="number"
                      value={editingPkg.priceVnd}
                      onChange={(e) => setEditingPkg({ ...editingPkg, priceVnd: Number(e.target.value) || 0 })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Trạng thái</label>
                    <select
                      value={editingPkg.status}
                      onChange={(e) => setEditingPkg({ ...editingPkg, status: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
                    >
                      <option value="published">Đang hiển thị (published)</option>
                      <option value="draft">Ẩn / Nháp (draft)</option>
                    </select>
                  </div>
                </div>

                {/* Compact VI / EN Text Switcher */}
                <AdminLocaleTabs
                  locale={pkgLocale}
                  onChange={setPkgLocale}
                  hasVi={Boolean(editingPkg.title.trim() || configLines.trim())}
                  hasEn={Boolean(
                    editingPkg.english?.title?.trim() ||
                      editingPkg.english?.configDetails?.trim() ||
                      editingPkg.english?.certNote?.trim() ||
                      editingPkg.english?.savings?.trim()
                  )}
                />

                {pkgLocale === 'vi' ? (
                  <div className="space-y-3">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">Tên gói giải pháp (VI) *</label>
                      <input
                        type="text"
                        value={editingPkg.title}
                        onChange={(e) => setEditingPkg({ ...editingPkg, title: e.target.value })}
                        placeholder="VD: Hệ Hòa lưới 20kWp 3 pha (Không lưu trữ)"
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">Công suất gợi ý</label>
                        <input
                          type="text"
                          value={editingPkg.capacityLabel}
                          onChange={(e) => setEditingPkg({ ...editingPkg, capacityLabel: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">Sản lượng / ngày</label>
                        <input
                          type="text"
                          value={editingPkg.dailyYield}
                          onChange={(e) => setEditingPkg({ ...editingPkg, dailyYield: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">Tiết kiệm / tháng</label>
                        <input
                          type="text"
                          value={editingPkg.monthlySavings}
                          onChange={(e) => setEditingPkg({ ...editingPkg, monthlySavings: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">Thời gian hoàn vốn</label>
                        <input
                          type="text"
                          value={editingPkg.paybackYears}
                          onChange={(e) => setEditingPkg({ ...editingPkg, paybackYears: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        Cấu hình chi tiết hệ (mỗi dòng 1 hạng mục vật tư)
                      </label>
                      <textarea
                        rows={4}
                        value={configLines}
                        onChange={(e) => setConfigLines(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">Ghi chú chứng chỉ & bảo hành (VI)</label>
                      <textarea
                        rows={2}
                        value={editingPkg.certNote}
                        onChange={(e) => setEditingPkg({ ...editingPkg, certNote: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                      />
                    </div>
                  </div>
                ) : (
                  <div lang="en" className="space-y-3 rounded-2xl border border-orange-200/80 bg-orange-50/20 p-4">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">Package Title (English)</label>
                      <input
                        type="text"
                        value={editingPkg.english?.title || ''}
                        onChange={(e) =>
                          setEditingPkg({
                            ...editingPkg,
                            english: { ...(editingPkg.english || {}), title: e.target.value },
                          })
                        }
                        placeholder="e.g. 20kWp 3-Phase On-Grid System"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">Badge Label (English)</label>
                        <input
                          type="text"
                          value={editingPkg.english?.badgeLabel || ''}
                          onChange={(e) =>
                            setEditingPkg({
                              ...editingPkg,
                              english: { ...(editingPkg.english || {}), badgeLabel: e.target.value },
                            })
                          }
                          placeholder="ON-GRID SYSTEM / HYBRID STORAGE"
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">Capacity Label (English)</label>
                        <input
                          type="text"
                          value={editingPkg.english?.capacity || ''}
                          onChange={(e) =>
                            setEditingPkg({
                              ...editingPkg,
                              english: { ...(editingPkg.english || {}), capacity: e.target.value },
                            })
                          }
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">Daily Yield (English)</label>
                        <input
                          type="text"
                          value={editingPkg.english?.dailyYield || ''}
                          onChange={(e) =>
                            setEditingPkg({
                              ...editingPkg,
                              english: { ...(editingPkg.english || {}), dailyYield: e.target.value },
                            })
                          }
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">Monthly Savings (English)</label>
                        <input
                          type="text"
                          value={editingPkg.english?.savings || ''}
                          onChange={(e) =>
                            setEditingPkg({
                              ...editingPkg,
                              english: { ...(editingPkg.english || {}), savings: e.target.value },
                            })
                          }
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">Payback Period (English)</label>
                        <input
                          type="text"
                          value={editingPkg.english?.roi || ''}
                          onChange={(e) =>
                            setEditingPkg({
                              ...editingPkg,
                              english: { ...(editingPkg.english || {}), roi: e.target.value },
                            })
                          }
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">Lifespan (English)</label>
                        <input
                          type="text"
                          value={editingPkg.english?.lifespan || ''}
                          onChange={(e) =>
                            setEditingPkg({
                              ...editingPkg,
                              english: { ...(editingPkg.english || {}), lifespan: e.target.value },
                            })
                          }
                          placeholder="25+ years"
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        System Configuration (English — one item per line)
                      </label>
                      <textarea
                        rows={4}
                        value={editingPkg.english?.configDetails || ''}
                        onChange={(e) =>
                          setEditingPkg({
                            ...editingPkg,
                            english: { ...(editingPkg.english || {}), configDetails: e.target.value },
                          })
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Certification & Warranty Note (English)
                      </label>
                      <textarea
                        rows={2}
                        value={editingPkg.english?.certNote || ''}
                        onChange={(e) =>
                          setEditingPkg({
                            ...editingPkg,
                            english: { ...(editingPkg.english || {}), certNote: e.target.value },
                          })
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                      />
                    </div>
                  </div>
                )}

                <div className="pt-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={savePkg}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#ff6b19] hover:bg-[#e85a0c] text-white text-xs font-bold disabled:opacity-50"
                  >
                    <Save size={14} />
                    Lưu gói lắp trọn gói
                  </button>
                </div>
              </>
            )}
          </div>
          </div>
        </div>
      )}
    </div>
  );
}
