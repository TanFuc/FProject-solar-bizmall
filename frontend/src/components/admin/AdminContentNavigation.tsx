import Link from 'next/link';
import { Award, Bot, FileText, FolderTree, Images, LayoutDashboard, UserRound, Zap } from 'lucide-react';

export function AdminContentNavigation({ current, showDashboard = false }: { current?: 'about' | 'media' | 'vault' | 'banner' | 'account' | 'seo' | 'navigation' | 'assistant' | 'categories' | 'brands' | 'packages'; showDashboard?: boolean }) {
  const items = [
    ...(showDashboard ? [{ key: 'dashboard', href: '/admin', label: 'Bảng điều khiển', Icon: LayoutDashboard }] : []),
    { key: 'vault', href: '/admin/kho-anh', label: 'Kho Ảnh & Lấy Link', Icon: Images },
    { key: 'categories', href: '/admin/danh-muc', label: 'Danh mục sản phẩm', Icon: FolderTree },
    { key: 'brands', href: '/admin/thuong-hieu', label: 'Thương hiệu & Logo', Icon: Award },
    { key: 'packages', href: '/admin/goi-tron-goi', label: 'Gói Trọn Gói (Hóa đơn)', Icon: Zap },
    { key: 'assistant', href: '/admin/tro-ly', label: 'Trợ lý BM SOLAR', Icon: Bot },
    { key: 'about', href: '/admin/gioi-thieu', label: 'Giới thiệu', Icon: FileText },
    { key: 'navigation', href: '/admin/menu', label: 'Menu đầu trang', Icon: LayoutDashboard },
    { key: 'banner', href: '/admin/banner', label: 'Banner trang chủ', Icon: Images },
    { key: 'media', href: '/admin/media', label: 'Ảnh & nội dung', Icon: Images },
    { key: 'account', href: '/admin/tai-khoan', label: 'Tài khoản của tôi', Icon: UserRound },
    { key: 'seo', href: '/admin/seo', label: 'SEO & Index toàn trang', Icon: FileText },
  ];
  return <div className="mb-3 space-y-1 border-b border-slate-100 pb-3">
    <p className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">Nội dung website</p>
    {items.map(({ key, href, label, Icon }) => <Link key={key} href={href} aria-current={current === key ? 'page' : undefined}
      className="flex min-h-[40px] items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-bold text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 aria-[current=page]:bg-brand-primary aria-[current=page]:text-white aria-[current=page]:shadow-sm">
      <Icon size={16} className="shrink-0" aria-hidden="true" />
      <span className="min-w-0 flex-1 truncate">{label}</span>
    </Link>)}
  </div>;
}
