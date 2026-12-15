import React, { useState } from 'react';
import { LegalDocumentModal, LegalTab } from './LegalDocumentModal';

interface LegalConsentCheckboxProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  id?: string;
}

export const LegalConsentCheckbox: React.FC<LegalConsentCheckboxProps> = ({
  checked,
  onChange,
  id = 'yq-legal-consent',
}) => {
  const [activeDoc, setActiveDoc] = useState<LegalTab | null>(null);

  const openDoc = (doc: LegalTab) => (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setActiveDoc(doc);
  };

  return (
    <>
      <label
        htmlFor={id}
        className="flex items-start gap-2.5 p-3 rounded-2xl bg-surfaceMuted/60 border border-border text-[11px] sm:text-xs text-mutedForeground cursor-pointer leading-relaxed"
      >
        <input
          id={id}
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          className="mt-0.5 h-4 w-4 rounded border-border text-primary focus:ring-primary shrink-0"
        />
        <span>
          Tôi đã đọc và đồng ý với{' '}
          <button
            type="button"
            onClick={openDoc('terms')}
            className="text-primary font-semibold underline hover:opacity-80 inline text-left"
          >
            Điều khoản sử dụng
          </button>
          ,{' '}
          <button
            type="button"
            onClick={openDoc('privacy')}
            className="text-primary font-semibold underline hover:opacity-80 inline text-left"
          >
            Chính sách bảo vệ dữ liệu cá nhân
          </button>{' '}
          và việc sử dụng cookie phiên bắt buộc.{' '}
          <span className="text-mutedForeground">
            (Nếu bạn dưới 16 tuổi, vui lòng bảo đảm đã có sự đồng ý của cha, mẹ hoặc người giám hộ hợp pháp theo Điều 20
            Nghị định 13/2023/NĐ-CP.)
          </span>
        </span>
      </label>

      <LegalDocumentModal
        open={activeDoc !== null}
        initialTab={activeDoc || 'terms'}
        onClose={() => setActiveDoc(null)}
        onAccept={() => {
          onChange(true);
          setActiveDoc(null);
        }}
      />
    </>
  );
};
