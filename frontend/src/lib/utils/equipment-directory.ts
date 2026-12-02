import type { NavigationItemTree } from '@/types/bmsolar-api';

export const equipmentDirectoryPath = '/gia-thiet-bi/danh-muc/';

export function equipmentLink(item: NavigationItemTree) {
  const target = item.targetRef;
  return target?.startsWith('/') && !target.startsWith('//') && !target.includes('\\') ? target : undefined;
}

export function equipmentCategories(navigation: NavigationItemTree[]) {
  return navigation.find(item => equipmentLink(item) === '/gia-thiet-bi')?.children ?? [];
}

export function isEquipmentDirectoryEntry(item: NavigationItemTree) {
  return equipmentLink(item)?.startsWith(equipmentDirectoryPath) ?? false;
}

export function equipmentBrandSuggestions(navigation: NavigationItemTree[]) {
  return equipmentCategories(navigation).flatMap(category => {
    const categoryHref = equipmentLink(category);
    if (!categoryHref || new URLSearchParams(categoryHref.split('?')[1]).get('category') === 'phu-kien-he-thong-khung') return [];
    return (category.children ?? []).flatMap((group, order) => {
      const href = equipmentLink(group);
      if (!href || href === categoryHref || (!group.children?.length && !isEquipmentDirectoryEntry(group))) return [];
      return [{
        name: group.label,
        href,
        category: category.label,
        logo: group.imageUrl !== category.imageUrl ? group.imageUrl : undefined,
        illustration: category.imageUrl,
        order,
      }];
    });
  }).sort((a, b) => a.order - b.order);
}

export function findEquipmentEntry(navigation: NavigationItemTree[], id: string) {
  const target = equipmentDirectoryPath + id;
  for (const category of equipmentCategories(navigation)) {
    for (const group of category.children ?? []) {
      if (equipmentLink(group) === target) return { category, entry: group };
      const child = group.children?.find(item => equipmentLink(item) === target);
      if (child) return { category, entry: child, group };
    }
  }
}
