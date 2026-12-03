export interface TurnkeyCombo {
  id: string;
  index: number;
  title: string;
  subtitle: string;
  capacity: string;
  quoteVnd: number;
  monthlySavingsVnd: number;
  roofArea: string;
  service: string;
  configuration: string;
  note: string;
}

export const TURNKEY_COMBOS: TurnkeyCombo[] = [
  {
    id: 'combo-1',
    index: 1,
    title: 'Biến tần 6–10kW',
    subtitle: 'Lưu trữ 8–10 kWh',
    capacity: '6–10 kWp · 10 kWh LFP',
    quoteVnd: 138000000,
    monthlySavingsVnd: 3200000,
    roofArea: '35–50 m²',
    service: 'Hộ gia đình',
    configuration: 'Combo Hybrid 1 Pha Trọn Gói',
    note: 'Tấm pin N-type TOPCon 580–650Wp, Biến tần Hybrid 6–10kW, Pin LFP 10kWh, khung nhôm AL6005-T5 và tủ bảo vệ AC/DC.',
  },
  {
    id: 'combo-2',
    index: 2,
    title: 'Biến tần 8–12kW',
    subtitle: 'Lưu trữ 10–15 kWh',
    capacity: '8–12 kWp · 15 kWh LFP',
    quoteVnd: 176000000,
    monthlySavingsVnd: 4500000,
    roofArea: '48–65 m²',
    service: 'Hộ gia đình',
    configuration: 'Combo Hybrid Gia Đình Cao Cấp',
    note: 'Cấp điện liên tục 24/7 cho điều hòa, bếp từ, máy bơm khi mất lưới với chuyển mạch UPS < 10ms.',
  },
  {
    id: 'combo-3',
    index: 3,
    title: 'Biến tần 10–15kW',
    subtitle: 'Lưu trữ 15–20 kWh',
    capacity: '10–15 kWp · 20 kWh LFP',
    quoteVnd: 228000000,
    monthlySavingsVnd: 6200000,
    roofArea: '60–80 m²',
    service: 'Hộ gia đình',
    configuration: 'Combo Biệt Thự & Văn Phòng Nhỏ',
    note: 'Tối ưu cho biệt thự, nhà phố lớn dùng điện 5–10 triệu/tháng, tích hợp giám sát năng lượng qua ứng dụng.',
  },
  {
    id: 'combo-4',
    index: 4,
    title: 'Biến tần 12–15kW (3 pha)',
    subtitle: 'Lưu trữ 15–20.48 kWh',
    capacity: '12–15 kWp 3 Pha · 20,48 kWh',
    quoteVnd: 268000000,
    monthlySavingsVnd: 7800000,
    roofArea: '75–95 m²',
    service: 'Doanh nghiệp',
    configuration: 'Combo Hybrid 3 Pha Cân Bằng Tải',
    note: 'Hỗ trợ tải 3 pha không cân bằng 100%, chuẩn bảo vệ IP65/IP66, chống sét lan truyền Type II và tiếp địa < 4Ω.',
  },
  {
    id: 'combo-5',
    index: 5,
    title: 'Dinh thự Siêu cấp',
    subtitle: 'SigenStor / BYD 20–30 kWh',
    capacity: '20–30 kWp 3 Pha · 20–30 kWh',
    quoteVnd: 425000000,
    monthlySavingsVnd: 12500000,
    roofArea: '110–150 m²',
    service: 'Hộ gia đình',
    configuration: 'Combo Flagship All-in-One & EV Charger',
    note: 'Hệ lưu trữ mô-đun SigenStor / BYD kết hợp sạc xe điện EV DC, bảo vệ PCCC tích hợp đa tầng và thẩm mỹ kiến trúc.',
  },
];
