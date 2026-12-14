import React from 'react';
import { Link } from 'react-router-dom';

interface LegalConsentCheckboxProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  id?: string;
}

export const LegalConsentCheckbox: React.FC<LegalConsentCheckboxProps> = ({
  checked,
  onChange,
  id = 'yq-legal-consent',
}) => (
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
      <Link to="/legal/terms" target="_blank" rel="noreferrer" className="text-primary font-semibold underline">
        Điều khoản sử dụng
      </Link>
      ,{' '}
      <Link to="/legal/privacy" target="_blank" rel="noreferrer" className="text-primary font-semibold underline">
        Chính sách bảo vệ dữ liệu cá nhân
      </Link>{' '}
      và việc sử dụng cookie phiên bắt buộc.{' '}
      <span className="text-mutedForeground">
        (Nếu bạn dưới 16 tuổi, vui lòng bảo đảm đã có sự đồng ý của cha, mẹ hoặc người giám hộ hợp pháp theo Điều 20
        Nghị định 13/2023/NĐ-CP.)
      </span>
    </span>
  </label>
);
