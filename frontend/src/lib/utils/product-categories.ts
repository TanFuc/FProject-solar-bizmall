export const CORE_CATEGORY_ORDER = [
  'tam-pin-nang-luong-mat-troi',
  'bien-tan-inverter',
  'pin-luu-tru-lithium',
  'tram-sac-xe-dien',
  'phu-kien-he-thong-khung',
  'den-nang-luong',
] as const;

export const LEGACY_CATEGORY_ALIAS: Record<string, string> = {
  'all-in-one-dong-bo': 'pin-luu-tru-lithium',
  'bess-luu-tru-lon': 'pin-luu-tru-lithium',
  'phu-kien-solar': 'phu-kien-he-thong-khung',
};
