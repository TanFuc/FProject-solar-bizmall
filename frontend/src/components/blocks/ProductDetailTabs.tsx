'use client';

import React, { useState } from 'react';
import { Award, CheckCircle2, Download, FileText, Info, ListChecks, ShieldCheck } from 'lucide-react';
import { RichDocument } from '@/components/ui/RichDocument';

export interface ProductTabsData {
  overview?: string;
  certificates?: string;
  policy?: string;
  documents?: string;
}

export interface ProductSpecGroup {
  label: string;
  rows: Array<{ key: string; label: string; value: string }>;
}

export interface ProductDocGroup {
  label: string;
  entries: Array<{ label: string; href: string }>;
}

interface ProductDetailTabsProps {
  description?: string;
  tabsData: ProductTabsData;
  technicalGroups: ProductSpecGroup[];
  documentGroups: ProductDocGroup[];
  brandName?: string;
  sku?: string;
  english?: boolean;
}

type TabKey = 'overview' | 'certificates' | 'policy' | 'documents';

function renderLinesOrRich(raw: string | undefined, fallbackItems: string[]) {
  const trimmed = (raw || '').trim();
  if (trimmed) {
    if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
      return <RichDocument value={trimmed} className="solar-word-prose" />;
    }
    const lines = trimmed
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    if (lines.length > 1) {
      return (
        <ul className="solar-tab-bullet-list">
          {lines.map((line, i) => (
            <li key={i}>
              <CheckCircle2 size={16} aria-hidden="true" />
              <span>{line.replace(/^[-•*]\s*/, '')}</span>
            </li>
          ))}
        </ul>
      );
    }
    return <p className="solar-tab-paragraph">{trimmed}</p>;
  }
  return (
    <ul className="solar-tab-bullet-list">
      {fallbackItems.map((line, i) => (
        <li key={i}>
          <CheckCircle2 size={16} aria-hidden="true" />
          <span>{line}</span>
        </li>
      ))}
    </ul>
  );
}

export function ProductDetailTabs({
  description,
  tabsData,
  technicalGroups,
  documentGroups,
  brandName,
  sku,
  english = false,
}: ProductDetailTabsProps) {
  const [activeTab, setActiveTab] = useState<TabKey>('overview');
  const ui = (vi: string, en: string) => (english ? en : vi);

  const tabs: Array<{ key: TabKey; label: string; Icon: React.ComponentType<{ size?: number }> }> = [
    { key: 'overview', label: ui('Tổng quan', 'Overview'), Icon: Info },
    { key: 'certificates', label: ui('Chứng chỉ', 'Certificates'), Icon: Award },
    { key: 'policy', label: ui('Chính sách', 'Policy'), Icon: ShieldCheck },
    { key: 'documents', label: ui('Tài liệu', 'Documents'), Icon: FileText },
  ];

  const defaultCerts = english
    ? [
        `100% genuine ${brandName || 'Tier-1'} equipment with official Certificate of Origin (CO) & Quality (CQ).`,
        'Compliant with IEC 61215 / IEC 61730 / TUV Rheinland / CE international electrical safety standards.',
        'Full VAT invoice and serial number traceability verified directly with the manufacturer.',
      ]
    : [
        `Thiết bị ${brandName || 'Tier-1'} chính hãng 100%, cung cấp đầy đủ chứng nhận xuất xứ (CO) và chất lượng (CQ).`,
        'Đạt tiêu chuẩn an toàn điện quốc tế IEC 61215, IEC 61730, TUV Rheinland, CE và chuẩn kết nối lưới EVN.',
        'Hóa đơn VAT đầy đủ, tra cứu số seri bảo hành điện tử trực tiếp trên hệ thống hãng sản xuất.',
      ];

  const defaultPolicies = english
    ? [
        'Official manufacturer warranty with nationwide technical support from BM SOLAR engineering centers.',
        '1-for-1 replacement support for verified factory defects according to manufacturer warranty policy.',
        'Free 3D system sizing consultation, nationwide insured delivery, and turnkey EPC installation options.',
      ]
    : [
        'Bảo hành chính hãng theo tiêu chuẩn nhà sản xuất, tiếp nhận và xử lý nhanh tại hệ thống chi nhánh BM SOLAR toàn quốc.',
        'Hỗ trợ đổi mới khi phát sinh lỗi kỹ thuật từ nhà sản xuất theo chính sách bảo hành chính ngạch.',
        'Hỗ trợ tư vấn phối ghép hệ thống 3D, giao hàng toàn quốc và gói thi công trọn gói chuẩn EPC.',
      ];

  const defaultDocsNote = english
    ? [
        'Technical Datasheet (PDF), Installation Manual, and Warranty Certificate are supplied upon quote request.',
        'Contact BM SOLAR engineers for PVsyst simulation files and single-line electrical diagrams (SLD).',
      ]
    : [
        'Bảng thông số kỹ thuật (Datasheet), Hướng dẫn lắp đặt và Phiếu bảo hành chính hãng được cung cấp đầy đủ kèm báo giá.',
        'Liên hệ đội ngũ kỹ sư BM SOLAR để nhận file mô phỏng PVsyst, sơ đồ nguyên lý một sợi (SLD) và hồ sơ nghiệm thu.',
      ];

  return (
    <section className="solar-product-tabs-card" aria-label={ui('Chi tiết thiết bị', 'Product details')}>
      <div className="solar-product-tabs-bar" role="tablist">
        {tabs.map(({ key, label, Icon }) => {
          const isActive = activeTab === key;
          return (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(key)}
              className={`solar-product-tab-btn${isActive ? ' is-active' : ''}`}
            >
              <Icon size={16} />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      <div className="solar-product-tab-panel" role="tabpanel">
        {activeTab === 'overview' && (
          <div className="space-y-6">
            {(tabsData.overview || description) && (
              <div id="mo-ta" className="space-y-3">
                <h2 className="solar-tab-heading">{ui('Tổng quan sản phẩm', 'Product overview')}</h2>
                {tabsData.overview ? (
                  renderLinesOrRich(tabsData.overview, [])
                ) : (
                  <RichDocument value={description || ''} className="solar-word-prose" />
                )}
              </div>
            )}

            {technicalGroups.length > 0 && (
              <section id="thong-so" className="solar-spec-sheet" aria-labelledby="thong-so-heading">
                <div className="solar-spec-sheet-heading">
                  <ListChecks size={21} aria-hidden="true" />
                  <h2 id="thong-so-heading">{ui('Thông số kỹ thuật', 'Technical specifications')}</h2>
                </div>
                <table aria-labelledby="thong-so-heading">
                  <thead>
                    <tr>
                      <th scope="col">{ui('Thông số', 'Specification')}</th>
                      <th scope="col">{ui('Giá trị', 'Value')}</th>
                    </tr>
                  </thead>
                  {technicalGroups.map((group) => (
                    <tbody key={group.label}>
                      <tr className="solar-spec-subheading">
                        <th colSpan={2} scope="rowgroup">
                          {group.label}
                        </th>
                      </tr>
                      {group.rows.map((spec) => (
                        <tr key={spec.key}>
                          <th scope="row">{spec.label}</th>
                          <td>{spec.value}</td>
                        </tr>
                      ))}
                    </tbody>
                  ))}
                </table>
              </section>
            )}
          </div>
        )}

        {activeTab === 'certificates' && (
          <div className="space-y-4">
            <h2 className="solar-tab-heading">{ui('Chứng chỉ chất lượng & Xuất xứ', 'Quality & Origin Certifications')}</h2>
            {renderLinesOrRich(tabsData.certificates, defaultCerts)}
          </div>
        )}

        {activeTab === 'policy' && (
          <div className="space-y-4">
            <h2 className="solar-tab-heading">{ui('Chính sách bảo hành & Hậu mãi', 'Warranty & After-Sales Policy')}</h2>
            {renderLinesOrRich(tabsData.policy, defaultPolicies)}
          </div>
        )}

        {activeTab === 'documents' && (
          <div id="tai-lieu" className="space-y-5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h2 className="solar-tab-heading">{ui('Tài liệu kỹ thuật & Hướng dẫn', 'Technical Documents & Manuals')}</h2>
              {sku && <span className="solar-tab-sku-chip">{sku}</span>}
            </div>

            {documentGroups.length > 0 && (
              <div className="solar-tab-docs-grid">
                {documentGroups.map((group) => (
                  <div key={group.label} className="solar-tab-doc-group">
                    <h3>{group.label}</h3>
                    <ul>
                      {group.entries.map((doc) => (
                        <li key={doc.label}>
                          <a href={doc.href} target="_blank" rel="noopener noreferrer">
                            <Download size={16} aria-hidden="true" />
                            <span>{doc.label}</span>
                          </a>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}

            {renderLinesOrRich(tabsData.documents, defaultDocsNote)}
          </div>
        )}
      </div>
    </section>
  );
}
