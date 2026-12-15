import React, { useState } from 'react';
import { ShieldCheck, GraduationCap, Phone, School, Calendar, Check, AlertCircle, RefreshCw } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { ProvinceSchoolPicker } from './SchoolCombobox';
import {
  canonicalSchoolName,
  isVerifiedSchoolInProvince,
  resolveOrCreateSchool,
} from '../lib/schools';
import { useConsent } from './ConsentProvider';
import { LegalConsentCheckbox } from './LegalConsentCheckbox';

interface CompleteProfileModalProps {
  user: any;
  onSuccess: (profile: any) => void;
}

export const CompleteProfileModal: React.FC<CompleteProfileModalProps> = ({ user, onSuccess }) => {
  const { needsPrompt, acceptEssentialOnly } = useConsent();
  const [role, setRole] = useState<'student' | 'teacher'>('student');
  const [acceptedLegal, setAcceptedLegal] = useState(false);
  const [phone, setPhone] = useState('');
  const [dob, setDob] = useState('');
  const [province, setProvince] = useState('');
  const [school, setSchool] = useState('');
  const [schoolId, setSchoolId] = useState<string | null>(null);
  const [fullName, setFullName] = useState(user.user_metadata?.full_name || user.user_metadata?.name || '');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const phoneRegex = /^(0[3|5|7|8|9])[0-9]{8}$/;
    if (!phoneRegex.test(phone.trim())) {
      setErrorMsg('Số điện thoại không hợp lệ (Cần đủ 10 số di động VN).');
      return false;
    }

    if (!province.trim()) {
      setErrorMsg('Vui lòng chọn Tỉnh/Thành phố.');
      return false;
    }
    if (!school.trim()) {
      setErrorMsg('Vui lòng chọn trường học trong danh sách.');
      return false;
    }

    if (!dob) {
      setErrorMsg('Vui lòng chọn ngày tháng năm sinh.');
      return false;
    }

    if (!acceptedLegal) {
      setErrorMsg('Vui lòng xác nhận đồng ý Điều khoản sử dụng & Chính sách bảo vệ dữ liệu cá nhân để hoàn tất hồ sơ.');
      return false;
    }

    if (needsPrompt) {
      acceptEssentialOnly();
    }

    setIsLoading(true);
    try {
      // Chống trùng SĐT
      const { data: phoneTaken } = await supabase.rpc('phone_taken', {
        p_phone: phone.trim(),
        p_exclude: user.id,
      });

      if (phoneTaken) {
        throw new Error('Số điện thoại này đã được đăng ký bởi tài khoản khác!');
      }

      const prefix = role === 'teacher' ? 'GV' : 'HS';
      const userCode = `${prefix}-${Date.now().toString(36).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`;

      const validSchool = await isVerifiedSchoolInProvince(province, school);
      if (!validSchool) {
        setErrorMsg('Chỉ được chọn trường học có sẵn theo Tỉnh/Thành phố.');
        setIsLoading(false);
        return;
      }
      const resolved = await resolveOrCreateSchool(school, schoolId, province);
      const profilePayload: any = {
        id: user.id,
        full_name: fullName.trim() || 'Người Dùng',
        email: user.email,
        phone: phone.trim(),
        school: resolved.name || canonicalSchoolName(school),
        dob: dob,
        role: role,
        user_code: userCode,
        avatar_url: user.user_metadata?.avatar_url || null,
        updated_at: new Date().toISOString(),
      };
      if (resolved.id) profilePayload.school_id = resolved.id;

      let { data: savedProfile, error } = await supabase
        .from('profiles')
        .upsert(profilePayload)
        .select('*')
        .single();
      if (error && /school_id/i.test(error.message || '')) {
        delete profilePayload.school_id;
        ({ data: savedProfile, error } = await supabase
          .from('profiles')
          .upsert(profilePayload)
          .select('*')
          .single());
      }
      if (error) throw error;

      onSuccess(savedProfile || profilePayload);
    } catch (err: any) {
      setErrorMsg(err.message || 'Lỗi khi lưu thông tin hồ sơ.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 yq-overlay z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Hoàn tất thông tin cá nhân">
      <div className="yq-dialog-panel bg-surface border border-border rounded-[27px] max-w-md w-full p-6 md:p-8 shadow-modal relative font-sans text-foreground">
        <div className="text-center mb-5">
          <div className="w-12 h-12 rounded-2xl bg-primary flex items-center justify-center text-primary-ink font-extrabold mx-auto shadow-sm mb-3">
            <Check className="w-7 h-7" />
          </div>
          <h3 className="font-extrabold text-lg text-foreground leading-tight">
            Hoàn Tất Thông Tin Cá Nhân
          </h3>
          <p className="text-xs text-mutedForeground mt-1">
            Chào mừng <b>{user.email}</b>. Vui lòng bổ sung thông tin để bắt đầu sử dụng.
          </p>
        </div>

        {errorMsg && (
          <div className="mb-4 p-3 -/15 border border-rose-500/35 rounded-2xl flex items-start space-x-2 text-xs text-rose-700 dark:text-rose-300">
            <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
          <div>
            <label className="font-bold text-mutedForeground block mb-1.5">Vai trò của bạn trong hệ thống *</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setRole('student')}
                className={`py-2.5 px-3 rounded-full border font-semibold flex items-center justify-center space-x-2 transition-colors ${
                  role === 'student'
                    ? 'border-primary bg-primary-light text-primary'
                    : 'border-border text-mutedForeground hover:bg-surfaceMuted'
                }`}
              >
                <GraduationCap className="w-4 h-4" />
                <span>Học sinh</span>
              </button>
              <button
                type="button"
                onClick={() => setRole('teacher')}
                className={`py-2.5 px-3 rounded-full border font-semibold flex items-center justify-center space-x-2 transition-colors ${
                  role === 'teacher'
                    ? 'border-primary bg-primary-light text-primary'
                    : 'border-border text-mutedForeground hover:bg-surfaceMuted'
                }`}
              >
                <ShieldCheck className="w-4 h-4" />
                <span>Giáo viên</span>
              </button>
            </div>
          </div>

          <div>
            <label className="font-bold text-mutedForeground block mb-1">Họ và tên *</label>
            <input
              type="text"
              required
              placeholder="VD: Nguyễn Văn A"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-3.5 py-2 bg-surfaceMuted/60 border border-border rounded-2xl focus:border-primary focus:bg-surface focus:outline-none transition-all"
            />
          </div>

          <div>
            <label className="font-bold text-mutedForeground block mb-1">Số điện thoại *</label>
            <div className="relative">
              <Phone className="w-4 h-4 text-mutedForeground/80 absolute left-3 top-2.5" />
              <input
                type="tel"
                required
                placeholder="VD: 0912345678"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full pl-9 pr-3 py-2 bg-surfaceMuted/60 border border-border rounded-2xl focus:border-primary focus:bg-surface focus:outline-none transition-all"
              />
            </div>
          </div>

          <div>
            <label className="font-bold text-mutedForeground block mb-1">Ngày sinh *</label>
            <input
              type="date"
              required
              value={dob}
              onChange={(e) => setDob(e.target.value)}
              className="w-full px-3 py-2 bg-surfaceMuted/60 border border-border rounded-2xl focus:border-primary focus:bg-surface focus:outline-none transition-all text-xs"
            />
          </div>

          <div>
            <label className="font-bold text-mutedForeground block mb-1">Tỉnh/Thành &amp; Trường học *</label>
            <ProvinceSchoolPicker
              province={province}
              onProvinceChange={setProvince}
              value={school}
              schoolId={schoolId}
              onChange={(name, id, nextProvince) => {
                setSchool(name);
                setSchoolId(id);
                if (nextProvince !== undefined) setProvince(nextProvince);
              }}
              required
              layout="stack"
              ariaLabel="Trường học"
            />
          </div>

          <LegalConsentCheckbox
            id="oauth-profile-legal-consent"
            checked={acceptedLegal}
            onChange={setAcceptedLegal}
          />

          <button
            type="submit"
            disabled={isLoading}
            className="btn btn-primary w-full mt-3"
          >
            {isLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <span>Xác nhận &amp; Bắt đầu</span>}
          </button>
        </form>
      </div>
    </div>
  );
};
