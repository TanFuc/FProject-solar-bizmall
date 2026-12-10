import { AdminLoadingScreen } from '@/components/admin/AdminLoadingScreen';

export default function AdminLoading() {
  return (
    <AdminLoadingScreen
      label="Đang tải không gian quản trị BM SOLAR…"
      sublabel="Đang chuẩn bị dữ liệu và giao diện quản trị"
      stageText="Đang tải trang…"
    />
  );
}
