'use client';

import React, { useId } from 'react';
import { Clock, Plus, Trash2 } from 'lucide-react';

export interface HoursRow {
  day: string;
  mode: 'range' | 'note';
  start: string;
  end: string;
  note: string;
}

const DAY_PRESETS = [
  'T2 - T7',
  'T2 - T6',
  'Thứ 7',
  'Chủ Nhật',
  'Ngày lễ',
];

const NOTE_PRESETS = [
  'Trực hotline 24/7',
  'Nghỉ',
  'Mở cửa cả ngày',
  'Hỗ trợ theo lịch hẹn',
];

const TIME_RANGE_REGEX = /^(\d{1,2}:\d{2})\s*[-–]\s*(\d{1,2}:\d{2})$/;

function padTime(value: string): string {
  const [h, m] = value.split(':');
  return `${String(h || '08').padStart(2, '0')}:${String(m || '00').padStart(2, '0')}`;
}

export function hoursTextToRows(text: string): HoursRow[] {
  const rows: HoursRow[] = [];
  const raw = (text || '').trim();
  if (!raw) {
    return [
      { day: 'T2 - T7', mode: 'range', start: '07:30', end: '18:00', note: '' },
      { day: 'Chủ Nhật', mode: 'note', start: '08:00', end: '17:00', note: 'Trực hotline 24/7' },
    ];
  }
  for (const part of raw.split('|')) {
    const idx = part.indexOf(':');
    if (idx <= 0) continue;
    const day = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (!day) continue;
    const m = val.match(TIME_RANGE_REGEX);
    if (m && m[1] && m[2]) {
      rows.push({
        day,
        mode: 'range',
        start: padTime(m[1]),
        end: padTime(m[2]),
        note: '',
      });
    } else {
      rows.push({
        day,
        mode: 'note',
        start: '08:00',
        end: '17:30',
        note: val || 'Nghỉ',
      });
    }
  }
  return rows.length
    ? rows
    : [{ day: 'T2 - T7', mode: 'range', start: '07:30', end: '18:00', note: '' }];
}

export function hoursRowsToText(rows: HoursRow[]): string {
  return rows
    .filter((r) => r.day.trim())
    .map((r) => {
      const value =
        r.mode === 'range'
          ? `${r.start || '07:30'} - ${r.end || '18:00'}`
          : r.note.trim() || 'Nghỉ';
      return `${r.day.trim()}: ${value}`;
    })
    .join(' | ');
}

export function hoursTextToRecord(text: string): Record<string, string> {
  const map: Record<string, string> = {};
  for (const part of (text || '').split('|')) {
    const idx = part.indexOf(':');
    if (idx > 0) {
      const k = part.slice(0, idx).trim();
      const v = part.slice(idx + 1).trim();
      if (k && v) map[k] = v;
    }
  }
  return map;
}

interface BranchHoursEditorProps {
  value: string;
  onChange: (nextText: string) => void;
}

export function BranchHoursEditor({ value, onChange }: BranchHoursEditorProps) {
  const datalistId = useId();
  const noteListId = useId();
  const rows = hoursTextToRows(value);

  const commit = (nextRows: HoursRow[]) => {
    onChange(hoursRowsToText(nextRows));
  };

  const updateRow = (index: number, patch: Partial<HoursRow>) => {
    const next = rows.map((row, i) => (i === index ? { ...row, ...patch } : row));
    commit(next);
  };

  const addRow = () => {
    const usedDays = new Set(rows.map((r) => r.day.trim().toLowerCase()));
    const nextDay =
      DAY_PRESETS.find((d) => !usedDays.has(d.toLowerCase())) || `Khung giờ ${rows.length + 1}`;
    commit([
      ...rows,
      {
        day: nextDay,
        mode: nextDay === 'Chủ Nhật' ? 'note' : 'range',
        start: '08:00',
        end: '17:30',
        note: nextDay === 'Chủ Nhật' ? 'Trực hotline 24/7' : '',
      },
    ]);
  };

  const removeRow = (index: number) => {
    if (rows.length <= 1) return;
    commit(rows.filter((_, i) => i !== index));
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-bold uppercase text-slate-700">
          <Clock className="w-3.5 h-3.5 text-brand-primary" />
          <span>Giờ Làm Việc</span>
        </div>
        <button
          type="button"
          onClick={addRow}
          className="inline-flex items-center gap-1 rounded-lg border border-brand-primary/30 bg-white px-2.5 py-1 text-[11px] font-bold text-brand-primary hover:bg-blue-50 transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Thêm khung giờ</span>
        </button>
      </div>

      <datalist id={datalistId}>
        {DAY_PRESETS.map((preset) => (
          <option key={preset} value={preset} />
        ))}
      </datalist>
      <datalist id={noteListId}>
        {NOTE_PRESETS.map((preset) => (
          <option key={preset} value={preset} />
        ))}
      </datalist>

      <div className="space-y-2">
        {rows.map((row, idx) => (
          <div
            key={idx}
            className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center rounded-xl border border-slate-200/90 bg-white p-2.5"
          >
            {/* Day / Schedule Label */}
            <div className="sm:col-span-4">
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-0.5">
                Ngày / Thứ
              </label>
              <input
                type="text"
                list={datalistId}
                value={row.day}
                onChange={(e) => updateRow(idx, { day: e.target.value })}
                placeholder="VD: T2 - T7, Chủ Nhật"
                className="w-full h-9 rounded-lg border border-slate-300 px-2.5 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-brand-primary/30"
              />
            </div>

            {/* Mode Switch */}
            <div className="sm:col-span-3">
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-0.5">
                Kiểu hiển thị
              </label>
              <select
                value={row.mode}
                onChange={(e) =>
                  updateRow(idx, {
                    mode: e.target.value as 'range' | 'note',
                    note: e.target.value === 'note' && !row.note ? 'Trực hotline 24/7' : row.note,
                  })
                }
                className="w-full h-9 rounded-lg border border-slate-300 bg-white px-2 text-xs font-semibold text-slate-700"
              >
                <option value="range">Giờ mở – đóng</option>
                <option value="note">Trạng thái / Ghi chú</option>
              </select>
            </div>

            {/* Time Pickers or Status Input */}
            <div className="sm:col-span-4">
              {row.mode === 'range' ? (
                <div>
                  <span className="block text-[10px] font-bold uppercase text-slate-500 mb-0.5">
                    Từ giờ – Đến giờ
                  </span>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="time"
                      aria-label={`Giờ mở cửa ${row.day}`}
                      value={row.start}
                      onChange={(e) => updateRow(idx, { start: e.target.value })}
                      className="flex-1 min-w-0 h-9 rounded-lg border border-slate-300 px-2 text-xs font-mono font-bold text-slate-800"
                    />
                    <span className="text-xs font-bold text-slate-400">–</span>
                    <input
                      type="time"
                      aria-label={`Giờ đóng cửa ${row.day}`}
                      value={row.end}
                      onChange={(e) => updateRow(idx, { end: e.target.value })}
                      className="flex-1 min-w-0 h-9 rounded-lg border border-slate-300 px-2 text-xs font-mono font-bold text-slate-800"
                    />
                  </div>
                </div>
              ) : (
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-0.5">
                    Trạng thái
                  </label>
                  <input
                    type="text"
                    list={noteListId}
                    value={row.note}
                    onChange={(e) => updateRow(idx, { note: e.target.value })}
                    placeholder="Nghỉ / Trực hotline 24/7"
                    className="w-full h-9 rounded-lg border border-slate-300 px-2.5 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-brand-primary/30"
                  />
                </div>
              )}
            </div>

            {/* Delete Row */}
            <div className="sm:col-span-1 flex justify-end sm:pt-4">
              <button
                type="button"
                disabled={rows.length <= 1}
                onClick={() => removeRow(idx)}
                title="Xóa khung giờ này"
                className="p-2 rounded-lg text-rose-500 hover:bg-rose-50 disabled:opacity-30 transition-colors"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
