export type AdminEntityKey =
  | 'product_categories'
  | 'products'
  | 'brands'
  | 'turnkey_packages'
  | 'projects'
  | 'articles'
  | 'solutions'
  | 'branches'
  | 'contact_channels'
  | 'leads'
  | 'assistant_configs';

export interface ParsedImportPreview {
  format: 'xlsx' | 'csv' | 'json';
  headers: string[];
  rows: Record<string, string>[];
}

export function generateVietnameseSlug(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 140);
}

export interface ImportSummary {
  entity: string;
  total: number;
  created: number;
  updated: number;
  failed: number;
  errors?: string[];
}

export interface BulkActionOption {
  action: string;
  label: string;
  status?: string;
  tone?: 'primary' | 'success' | 'warning' | 'danger' | 'neutral';
  confirmMessage?: string;
}

/**
 * RFC-4180 compliant CSV parser supporting UTF-8 BOM, Vietnamese Unicode,
 * quoted fields with embedded commas, newlines, and escaped double-quotes ("").
 */
export function parseCsvText(raw: string): { headers: string[]; rows: Record<string, string>[] } {
  const text = raw.replace(/^\uFEFF/, '');
  const matrix: string[][] = [];
  let currentRow: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      currentRow.push(field.trim());
      field = '';
    } else if (ch === '\r') {
      if (text[i + 1] === '\n') i++;
      currentRow.push(field.trim());
      matrix.push(currentRow);
      currentRow = [];
      field = '';
    } else if (ch === '\n') {
      currentRow.push(field.trim());
      matrix.push(currentRow);
      currentRow = [];
      field = '';
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || currentRow.length > 0) {
    currentRow.push(field.trim());
    matrix.push(currentRow);
  }

  const nonEmpty = matrix.filter((r) => r.some((cell) => cell !== ''));
  const firstRow = nonEmpty[0];
  if (!firstRow) {
    return { headers: [], rows: [] };
  }

  const headers = firstRow.map((h) => h.replace(/^\uFEFF/, '').trim()).filter(Boolean);
  const rows: Record<string, string>[] = [];

  for (let r = 1; r < nonEmpty.length; r++) {
    const line = nonEmpty[r];
    if (!line) continue;
    const obj: Record<string, string> = {};
    let hasValue = false;
    headers.forEach((h, idx) => {
      const val = (line[idx] ?? '').trim();
      if (val !== '') hasValue = true;
      obj[h] = val;
    });
    if (hasValue) rows.push(obj);
  }

  return { headers, rows };
}

/**
 * Parses uploaded CSV or JSON text into a normalized preview table before sending to backend.
 */
export function parseImportFileText(filename: string, rawText: string): ParsedImportPreview {
  const cleaned = rawText.replace(/^\uFEFF/, '').trim();
  if (!cleaned) {
    throw new Error('File trống, không có dữ liệu để tải lên.');
  }

  const lower = filename.toLowerCase();
  const looksJson = lower.endsWith('.json') || cleaned.startsWith('[') || cleaned.startsWith('{');

  if (looksJson) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(cleaned);
    } catch {
      throw new Error('Nội dung JSON không hợp lệ. Vui lòng kiểm tra lại cú pháp.');
    }

    let rawItems: unknown[] = [];
    if (Array.isArray(parsed)) {
      rawItems = parsed;
    } else if (parsed && typeof parsed === 'object') {
      const env = parsed as { items?: unknown; data?: unknown };
      if (Array.isArray(env.items)) rawItems = env.items;
      else if (Array.isArray(env.data)) rawItems = env.data;
      else throw new Error('JSON phải là mảng [...] hoặc đối tượng có trường "items": [...].');
    } else {
      throw new Error('Cấu trúc JSON không hợp lệ.');
    }

    const headerSet = new Set<string>();
    const rows: Record<string, string>[] = [];
    for (const item of rawItems) {
      if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
      const row: Record<string, string> = {};
      for (const [k, v] of Object.entries(item as Record<string, unknown>)) {
        headerSet.add(k);
        if (v === null || v === undefined) row[k] = '';
        else if (typeof v === 'object') row[k] = JSON.stringify(v);
        else row[k] = String(v);
      }
      rows.push(row);
    }

    if (rows.length === 0) {
      throw new Error('File JSON không chứa bản ghi dữ liệu nào.');
    }
    return { format: 'json', headers: Array.from(headerSet), rows };
  }

  const { headers, rows } = parseCsvText(cleaned);
  if (headers.length === 0 || rows.length === 0) {
    throw new Error('File CSV phải có dòng tiêu đề và ít nhất 1 dòng dữ liệu.');
  }
  return { format: 'csv', headers, rows };
}

function extractFilenameFromHeader(header: string | null, fallback: string): string {
  if (!header) return fallback;
  const match = header.match(/filename="?([^";]+)"?/i);
  return match?.[1] ? match[1] : fallback;
}

export async function downloadAdminFile(
  entity: AdminEntityKey,
  kind: 'template' | 'export',
  format: 'xlsx' | 'csv' | 'json',
  token: string
): Promise<void> {
  const res = await fetch(`/api/v1/admin/data/${entity}/${kind}?format=${format}`, {
    method: 'GET',
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    throw new Error(`Không thể tải file (${res.status}).`);
  }
  const blob = await res.blob();
  const filename = extractFilenameFromHeader(
    res.headers.get('content-disposition'),
    `bmsolar-${entity}-${kind}.${format}`
  );
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export async function previewAdminImportFile(
  entity: AdminEntityKey,
  file: File,
  token: string
): Promise<ParsedImportPreview> {
  const form = new FormData();
  form.append('file', file);
  const res = await fetch(`/api/v1/admin/data/${entity}/preview`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json?.data) {
    throw new Error(json?.error?.message || `Không thể đọc file xem trước (${res.status}).`);
  }
  return json.data as ParsedImportPreview;
}

export async function uploadAdminImportFile(
  entity: AdminEntityKey,
  file: File,
  token: string
): Promise<ImportSummary> {
  const form = new FormData();
  form.append('file', file);
  const res = await fetch(`/api/v1/admin/data/${entity}/import`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json?.data) {
    throw new Error(json?.error?.message || `Lỗi tải lên dữ liệu (${res.status}).`);
  }
  return json.data as ImportSummary;
}

export async function runAdminBulkAction(
  entity: AdminEntityKey,
  action: string,
  ids: string[],
  token: string,
  status?: string
): Promise<{ affected: number }> {
  const res = await fetch(`/api/v1/admin/data/${entity}/bulk`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ action, ids, status }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json?.data) {
    throw new Error(json?.error?.message || `Thao tác hàng loạt thất bại (${res.status}).`);
  }
  return { affected: Number(json.data.affected ?? 0) };
}
