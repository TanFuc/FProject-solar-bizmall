import { ArticleItem, PaginatedResponse, ProductCard, ProjectItem } from '@/types/bmsolar-api';
import { object } from './blocks';
const text = (v: unknown): string | undefined => typeof v === 'string' && v.trim() ? v : undefined;
export function productMediaSource(value: string | undefined) {
 return value?.replace(/^http:\/\/localhost:3000(?=\/images\/(?:header|designs)\/[a-z0-9-]+\.(?:jpg|png)$)/, '');
}
export function productFromApi(v: unknown): ProductCard | undefined {
 if (!object(v) || !text(v.id) || !text(v.sku) || !text(v.slug) || !text(v.name)) return undefined;
 const categorySlug = text(v.categorySlug) ?? (object(v.category) ? text(v.category.slug) : undefined);
 const categoryName = text(v.categoryName) ?? (object(v.category) ? text(v.category.name) : undefined);
 const category = categorySlug && categoryName ? { slug: categorySlug, name: categoryName } : undefined;
 const brandId = text(v.brandId) ?? (object(v.brand) ? text(v.brand.id) : undefined);
 const brandSlug = text(v.brandSlug) ?? (object(v.brand) ? text(v.brand.slug) : undefined);
 const brandName = text(v.brandName) ?? (object(v.brand) ? text(v.brand.name) : undefined);
 const brand = brandId && brandSlug && brandName ? { id: brandId, slug: brandSlug, name: brandName } : undefined;
 const rawBrands = Array.isArray(v.brands)
   ? v.brands.flatMap((item) =>
       object(item) && text(item.id) && text(item.slug) && text(item.name)
         ? [{ id: String(item.id), slug: String(item.slug), name: String(item.name) }]
         : []
     )
   : [];
 const brands = rawBrands.length > 0 ? rawBrands : brand ? [brand] : undefined;
 const brandIds = Array.isArray(v.brandIds)
   ? v.brandIds.filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
   : brands?.map((b) => b.id);
 const cover = text(v.coverMediaUrl) || text(v.coverUrl);
 // Local preview fixtures reference assets bundled with the frontend.
 const coverMediaUrl = productMediaSource(cover);
 const num = (val: unknown): number | undefined => typeof val === 'number' && Number.isFinite(val) && val > 0 ? val : undefined;
 const priceMin = num(v.priceMin);
 const priceMax = num(v.priceMax);
 const originalPrice = num(v.originalPrice);
 const salePrice = num(v.salePrice);
 const discountPercent = num(v.discountPercent);
 const consultUrl = text(v.consultUrl);
 const specificationJson = text(v.specificationJson);
 return {hasEnglish:v.hasEnglish===true,id:String(v.id),sku:String(v.sku),slug:String(v.slug),name:String(v.name),summary:text(v.summary)||'',status:'published',brand,brands,brandIds,brandName,coverMediaUrl,category,priceMin,priceMax,originalPrice,salePrice,discountPercent,consultUrl,specificationJson};
}
export function projectFromApi(v: unknown): ProjectItem | undefined {
 if (!object(v) || !text(v.id) || !text(v.slug) || !text(v.title)) return undefined;
 return {hasEnglish:v.hasEnglish===true,id:String(v.id),slug:String(v.slug),title:String(v.title),summary:text(v.summary)||'',externalUrl:text(v.externalUrl)||undefined,coverMediaUrl:text(v.coverMediaUrl)||text(v.coverUrl),completedAt:text(v.completedAt),capacityKwp:typeof v.capacityKwp==='number'?v.capacityKwp:undefined,
 projectType:text(v.projectTypeSlug)&&text(v.projectTypeName)?{slug:String(v.projectTypeSlug),name:String(v.projectTypeName)}:undefined,
 province:text(v.provinceCode)&&text(v.provinceName)?{code:String(v.provinceCode),name:String(v.provinceName)}:undefined};
}
export function articleFromApi(v: unknown): ArticleItem | undefined {
 if (!object(v) || !text(v.id) || !text(v.slug) || !text(v.title)) return undefined;
 return {hasEnglish:v.hasEnglish===true,id:String(v.id),slug:String(v.slug),title:String(v.title),excerpt:text(v.excerpt)||'',coverMediaUrl:text(v.coverMediaUrl)||text(v.coverUrl),publishedAt:text(v.publishedAt),category:text(v.category),readTimeMinutes:typeof v.readTimeMinutes==='number'?v.readTimeMinutes:undefined};
}
export function listFromApi<T>(v: unknown,normalize:(value:unknown)=>T|undefined):PaginatedResponse<T> {
 if (!object(v)||!Array.isArray(v.data)) throw new Error('Invalid public API list');
 const data=v.data.flatMap(item=>{const parsed=normalize(item);return parsed?[parsed]:[]});
 const meta=object(v.meta)?v.meta:{};
 const n=(key:string,fallback:number)=>typeof meta[key]==='number'?meta[key]:fallback;
 return {data,meta:{page:n('page',1),pageSize:n('pageSize',data.length),total:n('total',data.length),totalPages:n('totalPages',1)}};
}
