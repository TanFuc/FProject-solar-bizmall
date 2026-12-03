import Link from 'next/link';
import { Award, Bot, FileText, Images, LayoutDashboard, UserRound, Zap } from 'lucide-react';

export function AdminContentNavigation({ current, showDashboard = false }: { current?: 'about' | 'media' | 'banner' | 'account' | 'seo' | 'navigation' | 'assistant' | 'brands' | 'packages'; showDashboard?: boolean }) {
  const items = [
    ...(showDashboard ? [{ key: 'dashboard', href: '/admin', label: 'Bảng điều khiển', Icon: LayoutDashboard }] : []),
    { key: 'brands', href: '/admin/thuong-hieu', label: 'Thương hiệu & Logo', Icon: Award },
    { key: 'packages', href: '/admin/goi-tron-goi', label: 'Gói Trọn Gói (Hóa đơn)', Icon: Zap },
    { key: 'assistant', href: '/admin/tro-ly', label: 'Trợ lý BM SOLAR', Icon: Bot },
    { key: 'about', href: '/admin/gioi-thieu', label: 'Giới thiệu', Icon: FileText },
    { key: 'navigation', href: '/admin/menu', label: 'Menu đầu trang', Icon: LayoutDashboard },
    { key: 'banner', href: '/admin/banner', label: 'Banner trang chủ', Icon: Images },
    { key: 'media', href: '/admin/media', label: 'Ảnh & nội dung', Icon: Images },
    { key: 'account', href: '/admin/tai-khoan', label: 'Tài khoản của tôi', Icon: UserRound },
    { key: 'seo', href: '/admin/seo', label: 'Từ khóa & hashtag', Icon: FileText },
  ];
  return <div className="mb-2 space-y-1">
    <p className="px-3 py-1 text-[10px] font-bold uppercase tracking-wide text-slate-500">Nội dung website</p>
    {items.map(({ key, href, label, Icon }) => <Link key={key} href={href} aria-current={current === key ? 'page' : undefined}
      className="flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-50 aria-[current=page]:bg-brand-primary aria-[current=page]:text-white">
      <Icon size={16} aria-hidden="true" />{label}
    </Link>)}
  </div>;
}
