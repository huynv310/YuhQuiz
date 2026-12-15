import React, { useState } from 'react';
import { 
  X, ShieldCheck, Mail, Lock, LogIn, UserPlus, RefreshCw, 
  AlertCircle, Phone, User, CheckCircle2, KeyRound, Calendar, School, GraduationCap 
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { signInWithPassword } from '../lib/session';
import { SchoolCombobox } from './SchoolCombobox';
import { canonicalSchoolName, isVerifiedSchoolInProvince } from '../lib/schools';
import { useConsent } from './ConsentProvider';
import { LegalConsentCheckbox } from './LegalConsentCheckbox';

interface AuthModalProps {
  onClose: () => void;
  onSuccess: (profile: any) => void;
  initialRole?: 'teacher' | 'student';
}

export const AuthModal: React.FC<AuthModalProps> = ({ 
  onClose, 
  onSuccess,
  initialRole = 'student' 
}) => {
  const { isCoreDeclined, needsPrompt, acceptEssentialOnly, openPreferences } = useConsent();
  const [isSignUp, setIsSignUp] = useState(false);
  const [acceptedLegal, setAcceptedLegal] = useState(false);
  const [role, setRole] = useState<'teacher' | 'student'>(initialRole);
  
  // Các trường đăng ký
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [dob, setDob] = useState('');
  const [province, setProvince] = useState('');
  const [school, setSchool] = useState('');
  const [schoolId, setSchoolId] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [signupSuccessMsg, setSignupSuccessMsg] = useState<string | null>(null);

  // Đánh giá độ mạnh mật khẩu
  const getPasswordStrength = (pass: string) => {
    let score = 0;
    if (pass.length >= 8) score++;
    if (/[A-Z]/.test(pass)) score++;
    if (/[a-z]/.test(pass)) score++;
    if (/[0-9]/.test(pass)) score++;
    if (/[^A-Za-z0-9]/.test(pass)) score++;

    if (score <= 2) return { level: 'Yếu', color: 'bg-rose-500', text: 'text-rose-500', width: 'w-1/4' };
    if (score <= 4) return { level: 'Trung bình', color: 'bg-amber-500', text: 'text-amber-500', width: 'w-3/4' };
    return { level: 'Rất mạnh', color: 'bg-emerald-500', text: 'text-emerald-500', width: 'w-full' };
  };

  const strength = getPasswordStrength(password);

  const validateForm = () => {
    const nameRegex = /^[a-zA-ZÀ-ỹ\s]{3,50}$/;
    if (!nameRegex.test(fullName.trim())) {
      setErrorMsg('Họ và tên chỉ được chứa chữ cái tiếng Việt/Latinh, tối thiểu 3 ký tự (Ví dụ: Nguyễn Văn A).');
      return false;
    }

    const phoneRegex = /^(0[3|5|7|8|9])[0-9]{8}$/;
    if (!phoneRegex.test(phone.trim())) {
      setErrorMsg('Số điện thoại không hợp lệ (Cần đủ 10 chữ số di động, bắt đầu bằng 03, 05, 07, 08, 09).');
      return false;
    }

    if (!dob) {
      setErrorMsg('Vui lòng chọn ngày tháng năm sinh.');
      return false;
    }

    if (!province.trim() || !school.trim()) {
      setErrorMsg('Vui lòng chọn Tỉnh/Thành phố và Trường học từ danh sách có sẵn.');
      return false;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email.trim())) {
      setErrorMsg('Định dạng địa chỉ Email không hợp lệ.');
      return false;
    }

    const strongPassRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;
    if (!strongPassRegex.test(password)) {
      setErrorMsg('Mật khẩu phải có tối thiểu 8 ký tự, bao gồm ít nhất 1 chữ hoa, 1 chữ thường, 1 chữ số và 1 ký tự đặc biệt (@$!%*?&...).');
      return false;
    }

    if (password !== confirmPassword) {
      setErrorMsg('Mật khẩu xác nhận không trùng khớp.');
      return false;
    }

    if (!acceptedLegal) {
      setErrorMsg('Vui lòng đánh dấu đồng ý Điều khoản sử dụng & Chính sách bảo vệ dữ liệu cá nhân trước khi đăng ký.');
      return false;
    }

    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSignupSuccessMsg(null);

    if (isCoreDeclined) {
      openPreferences('Bạn đang ở chế độ Chỉ xem (Guest / Read-only). Hãy bật nhóm Bắt buộc để đăng nhập hoặc đăng ký.');
      return;
    }

    if (isSignUp) {
      if (!validateForm()) return;
      const validSchool = await isVerifiedSchoolInProvince(province, school);
      if (!validSchool) {
        setErrorMsg('Chỉ được chọn trường học có sẵn theo Tỉnh/Thành phố.');
        return;
      }
      setIsLoading(true);

      try {
        if (needsPrompt) {
          acceptEssentialOnly();
        }
        // Kiểm tra chống trùng lặp SĐT trong database
        const { data: phoneTaken } = await supabase.rpc('phone_taken', { p_phone: phone.trim() });

        if (phoneTaken) {
          throw new Error('Số điện thoại này đã được đăng ký cho một tài khoản khác!');
        }

        const prefix = role === 'teacher' ? 'GV' : 'HS';
        const userCode = `${prefix}-${Date.now().toString(36).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`;

        const { data: authData, error: authError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: {
              full_name: fullName.trim(),
              phone: phone.trim(),
              province: province.trim(),
              school: canonicalSchoolName(school.trim()),
              school_id: schoolId || undefined,
              dob: dob,
              role: role,
              user_code: userCode,
            }
          }
        });

        if (authError) throw authError;

        // Hồ sơ (profiles) được trigger handle_new_user tạo từ metadata phía trên.
        void authData;

        setSignupSuccessMsg(
          `Đăng ký tài khoản ${role === 'teacher' ? 'Giáo viên' : 'Học sinh'} thành công! Hệ thống đã gửi email xác thực tới "${email.trim()}". Vui lòng kiểm tra hộp thư để xác nhận trước khi đăng nhập.`
        );
      } catch (err: any) {
        setErrorMsg(err.message || 'Lỗi đăng ký tài khoản.');
      } finally {
        setIsLoading(false);
      }
    } else {
      // Đăng nhập
      setIsLoading(true);
      try {
        const { data, error } = await signInWithPassword(email.trim(), password);

        if (error) {
          if (error.message.includes('Email not confirmed')) {
            throw new Error('Tài khoản chưa được kích hoạt qua email. Vui lòng kiểm tra hộp thư của bạn.');
          }
          throw error;
        }

        if (data.user) {
          // Lấy profile đầy đủ
          const { data: prof } = await supabase
            .from('profiles')
            .select('*')
            .eq('id', data.user.id)
            .maybeSingle();

          onSuccess(prof || data.user);
        }
      } catch (err: any) {
        setErrorMsg(err.message || 'Email hoặc mật khẩu không chính xác.');
      } finally {
        setIsLoading(false);
      }
    }
  };

  const handleGoogleLogin = async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: window.location.origin,
        }
      });
      if (error) throw error;
    } catch (err: any) {
      if (err.message?.includes('provider is not enabled')) {
        setErrorMsg('Chưa kích hoạt Google OAuth trên Supabase. Bạn vui lòng sử dụng Email & Mật khẩu để đăng nhập.');
      } else {
        setErrorMsg('Lỗi đăng nhập Google: ' + err.message);
      }
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 yq-overlay z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={isSignUp ? 'Đăng ký tài khoản YuhQuiz' : 'Đăng nhập hệ thống'}>
      <div className="yq-dialog-panel bg-[var(--yq-surface-glass)] backdrop-blur-xl border border-border rounded-[27px] max-w-lg w-full p-6 md:p-8 shadow-modal relative max-h-[95vh] overflow-y-auto font-sans text-foreground">
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng"
          className="absolute top-5 right-5 w-8 h-8 rounded-full bg-surfaceMuted hover:bg-border/70 flex items-center justify-center text-mutedForeground hover:text-foreground transition-colors"
        >
          <X className="w-4 h-4" />
        </button>

        {/* HEADER */}
        <div className="flex items-center space-x-3 mb-5">
          <div className="w-11 h-11 rounded-2xl bg-primary flex items-center justify-center text-primary-ink font-bold flex-shrink-0">
            {role === 'teacher' ? <ShieldCheck className="w-6 h-6" /> : <GraduationCap className="w-6 h-6" />}
          </div>
          <div>
            <h3 className="font-heading font-bold text-base md:text-lg text-foreground leading-tight">
              {isSignUp ? 'Đăng ký tài khoản YuhQuiz' : 'Đăng nhập hệ thống'}
            </h3>
            <p className="text-xs text-mutedForeground mt-0.5">
              Nền tảng thi thử &amp; quản lý lớp học chuẩn tốt nghiệp THPT
            </p>
          </div>
        </div>

        {/* THÔNG BÁO LỖI */}
        {errorMsg && (
          <div role="alert" className="mb-4 p-3 bg-destructive/10 border border-destructive/35 rounded-2xl flex items-start space-x-2 text-xs text-destructive">
            <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* BẢNG THÔNG BÁO ĐĂNG KÝ THÀNH CÔNG */}
        {signupSuccessMsg ? (
          <div className="p-5 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl text-center space-y-3">
            <CheckCircle2 className="w-10 h-10 text-success mx-auto" />
            <h4 className="font-bold text-sm text-foreground">Đăng ký thành công!</h4>
            <p className="text-xs text-mutedForeground leading-relaxed">
              {signupSuccessMsg}
            </p>
            <button
              type="button"
              onClick={() => {
                setSignupSuccessMsg(null);
                setIsSignUp(false);
              }}
              className="btn btn-primary w-full"
            >
              Chuyển sang đăng nhập
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
            {/* CHỌN VAI TRÒ KHI ĐĂNG KÝ */}
            {isSignUp && (
              <div>
                <label className="font-semibold text-mutedForeground block mb-1.5">Bạn là *</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setRole('student')}
                    className={`py-2.5 px-3 rounded-full border font-semibold flex items-center justify-center space-x-2 transition-colors ${
                      role === 'student'
                        ? 'border-accent bg-primary-light text-primary'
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
                        ? 'border-accent bg-primary-light text-primary'
                        : 'border-border text-mutedForeground hover:bg-surfaceMuted'
                    }`}
                  >
                    <ShieldCheck className="w-4 h-4" />
                    <span>Giáo viên</span>
                  </button>
                </div>
              </div>
            )}

            {/* CÁC TRƯỜNG THÔNG TIN ĐĂNG KÝ */}
            {isSignUp && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="font-semibold text-mutedForeground block mb-1">Họ và tên *</label>
                    <div className="relative">
                      <User className="w-4 h-4 text-mutedForeground absolute left-3 top-2.5" />
                      <input
                        type="text"
                        required
                        placeholder="VD: Nguyễn Văn A"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        className="field pl-9 pr-3 py-2 text-xs"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="font-semibold text-mutedForeground block mb-1">Số điện thoại *</label>
                    <div className="relative">
                      <Phone className="w-4 h-4 text-mutedForeground absolute left-3 top-2.5" />
                      <input
                        type="tel"
                        required
                        placeholder="VD: 0912345678"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        className="field pl-9 pr-3 py-2 text-xs"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="font-semibold text-mutedForeground block mb-1">Ngày sinh *</label>
                  <div className="relative">
                    <Calendar className="w-4 h-4 text-mutedForeground absolute left-3 top-2.5" />
                    <input
                      type="date"
                      required
                      value={dob}
                      onChange={(e) => setDob(e.target.value)}
                      className="field pl-9 pr-3 py-2 text-xs"
                    />
                  </div>
                </div>

                <div>
                  <label className="font-semibold text-mutedForeground block mb-1">Tỉnh/Thành &amp; Trường học *</label>
                  <SchoolCombobox
                    province={province}
                    onProvinceChange={setProvince}
                    value={school}
                    schoolId={schoolId}
                    size="sm"
                    onChange={(name, id, prov) => {
                      setSchool(name);
                      setSchoolId(id);
                      if (prov !== undefined) setProvince(prov);
                    }}
                    required
                    placeholder="Chọn trường học…"
                    ariaLabel="Trường học"
                  />
                </div>
              </>
            )}

            {/* EMAIL */}
            <div>
              <label className="font-semibold text-mutedForeground block mb-1">Email *</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-mutedForeground absolute left-3 top-2.5" />
                <input
                  type="email"
                  required
                  placeholder="name@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="field pl-9 pr-3 py-2 text-xs"
                />
              </div>
            </div>

            {/* MẬT KHẨU */}
            <div>
              <div className="flex justify-between items-center mb-1">
                <label className="font-semibold text-mutedForeground">Mật khẩu *</label>
                {isSignUp && password && (
                  <span className={`text-[10px] font-bold ${strength.text}`}>
                    Độ mạnh: {strength.level}
                  </span>
                )}
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-mutedForeground absolute left-3 top-2.5" />
                <input
                  type="password"
                  required
                  placeholder={isSignUp ? "Tối thiểu 8 ký tự (hoa, thường, số, ký tự đặc biệt)" : "Nhập mật khẩu"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="field pl-9 pr-3 py-2 text-xs"
                />
              </div>
              {isSignUp && password && (
                <div className="w-full h-1 bg-surfaceMuted rounded-full mt-1.5 overflow-hidden">
                  <div className={`h-full ${strength.color} ${strength.width} transition-all duration-300`} />
                </div>
              )}
            </div>

            {/* XÁC NHẬN MẬT KHẨU */}
            {isSignUp && (
              <div>
                <label className="font-semibold text-mutedForeground block mb-1">Xác nhận lại mật khẩu *</label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-mutedForeground absolute left-3 top-2.5" />
                  <input
                    type="password"
                    required
                    placeholder="Nhập lại mật khẩu giống bên trên"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className={`field pl-9 pr-3 py-2 text-xs ${
                      confirmPassword && password !== confirmPassword
                        ? 'border-destructive focus:border-destructive'
                        : ''
                    }`}
                  />
                </div>
                {confirmPassword && password !== confirmPassword && (
                  <p className="text-[10px] text-destructive mt-1 font-medium">Mật khẩu xác nhận chưa khớp.</p>
                )}
              </div>
            )}

            {isSignUp && (
              <LegalConsentCheckbox
                id="auth-signup-legal-consent"
                checked={acceptedLegal}
                onChange={setAcceptedLegal}
              />
            )}

            <button
              type="submit"
              disabled={isLoading}
              className="btn btn-primary w-full mt-2"
            >
              {isLoading ? (
                <RefreshCw className="w-4 h-4 animate-spin" />
              ) : isSignUp ? (
                <>
                  <UserPlus className="w-4 h-4" />
                  <span>Tạo tài khoản {role === 'teacher' ? 'Giáo viên' : 'Học sinh'}</span>
                </>
              ) : (
                <>
                  <LogIn className="w-4 h-4" />
                  <span>Đăng nhập</span>
                </>
              )}
            </button>
          </form>
        )}

        {!signupSuccessMsg && (
          <>
            <div className="relative my-4">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-border" />
              </div>
              <div className="relative flex justify-center text-xs">
                <span className="px-3 bg-surface text-mutedForeground font-medium text-[11px] rounded-full">Hoặc</span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={isLoading}
              className="btn btn-secondary w-full !text-xs"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/>
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/>
              </svg>
              <span>Đăng nhập nhanh với Google</span>
            </button>

            <div className="mt-4 text-center text-xs text-mutedForeground">
              {isSignUp ? (
                <p>
                  Đã có tài khoản?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setErrorMsg(null);
                      setIsSignUp(false);
                    }}
                    className="text-primary font-bold hover:underline"
                  >
                    Đăng nhập
                  </button>
                </p>
              ) : (
                <p>
                  Chưa có tài khoản?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setErrorMsg(null);
                      setIsSignUp(true);
                    }}
                    className="text-primary font-bold hover:underline"
                  >
                    Đăng ký tài khoản mới
                  </button>
                </p>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
