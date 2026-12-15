import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Mail,
  Fingerprint,
  Phone,
  Cake,
  GraduationCap,
  User,
  Save,
  Lock,
  TriangleAlert,
  Trash2,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import { useConsent } from './ConsentProvider';
import { supabase } from '../lib/supabase';
import { triggerStorageCleanup } from '../lib/storageCleanup';
import { GRADES } from '../constants/subjectPresets';
import { useReveal } from '../lib/motion';
import { signOutEverywhere } from '../lib/session';
import { listRescue, removeRescue } from '../lib/rescue';
import { RankBadge } from './RankBadge';
import { useMyRank } from '../hooks/useMyRank';
import { ProvinceSchoolPicker } from './SchoolCombobox';
import {
  canonicalSchoolName,
  findProvinceForSchool,
  isVerifiedSchoolInProvince,
  resolveOrCreateSchool,
} from '../lib/schools';
import { Badge, Button, Card, Dialog, ThemedSelect, useToast } from './ui';

interface Props {
  profile: any;
  viewMode?: 'teacher' | 'student';
  onUpdated: (p: any) => void;
}

const PHONE_RE = /^(0[3|5|7|8|9])[0-9]{8}$/;

const Field: React.FC<{
  icon: React.ReactNode;
  label: string;
  children: React.ReactNode;
  hint?: string;
}> = ({ icon, label, children, hint }) => (
  <label className="block">
    <span className="flex items-center gap-1.5 text-xs font-medium text-mutedForeground mb-1.5">
      {icon}
      {label}
    </span>
    {children}
    {hint && <span className="block text-[11px] text-mutedForeground/80 mt-1">{hint}</span>}
  </label>
);

const DeleteAccountModal: React.FC<{
  profile: any;
  isTeacher: boolean;
  onClose: () => void;
}> = ({ profile, isTeacher, onClose }) => {
  const [step, setStep] = useState<1 | 2>(1);
  const [ack, setAck] = useState(false);
  const [typed, setTyped] = useState('');
  const [wait, setWait] = useState(5);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const code: string = profile?.user_code || '';

  useEffect(() => {
    if (step !== 2) return;
    setWait(5);
    const t = setInterval(() => setWait((w) => (w > 0 ? w - 1 : 0)), 1000);
    return () => clearInterval(t);
  }, [step]);

  const matches = code !== '' && typed.trim().toUpperCase() === code;
  const items = isTeacher
    ? [
        'Toàn bộ kỳ thi bạn tạo, cùng bài nộp và kết quả của học sinh',
        'Toàn bộ câu hỏi trong Kho bài tập, ảnh và tệp lời giải',
        'Các lớp học bạn quản lý (học sinh bị gỡ khỏi lớp)',
      ]
    : [
        'Toàn bộ lịch sử làm bài và điểm số',
        'Danh sách câu sai đã lưu và kết quả luyện tập',
        'Việc tham gia các lớp học',
      ];

  const doDelete = async () => {
    setBusy(true);
    setErr(null);
    const { error } = await supabase.rpc('delete_my_account', { p_confirm: typed.trim() });
    if (error) {
      setBusy(false);
      return setErr(error.message || 'Không xóa được tài khoản.');
    }
    triggerStorageCleanup();
    try {
      listRescue().forEach((r) => removeRescue(r.sessionToken));
    } catch {
      /* noop */
    }
    try {
      await signOutEverywhere();
    } catch {
      /* noop */
    }
    window.location.replace('/');
  };

  return (
    <Dialog
      open
      onClose={onClose}
      closeDisabled={busy}
      size="md"
      title="Xóa tài khoản vĩnh viễn"
      icon={<TriangleAlert className="w-5 h-5 text-rose-600 dark:text-rose-400" />}
      footer={
        step === 1 ? (
          <>
            <Button variant="secondary" onClick={onClose}>
              Giữ tài khoản
            </Button>
            <Button variant="secondary" disabled={!ack} onClick={() => setStep(2)} className="!text-rose-600">
              Tiếp tục
            </Button>
          </>
        ) : (
          <div className="w-full flex items-center justify-between gap-2">
            <Button
              variant="ghost"
              onClick={() => {
                setStep(1);
                setTyped('');
              }}
              disabled={busy}
            >
              Quay lại
            </Button>
            <div className="flex gap-2">
              <Button variant="secondary" onClick={onClose} disabled={busy}>
                Hủy
              </Button>
              <Button
                variant="danger"
                onClick={doDelete}
                loading={busy}
                disabled={!matches || wait > 0}
                leftIcon={<Trash2 className="w-4 h-4" />}
              >
                {busy ? 'Đang xóa…' : wait > 0 ? `Xóa tài khoản (${wait})` : 'Xóa tài khoản'}
              </Button>
            </div>
          </div>
        )
      }
    >
      <div className="space-y-4 text-sm">
        {step === 1 ? (
          <>
            <p className="text-mutedForeground">
              Hành động này <b>không thể hoàn tác</b>. Những dữ liệu sau sẽ bị xóa ngay:
            </p>
            <ul className="rounded-2xl -/15 text-rose-700 dark:text-rose-300 p-3.5 space-y-1.5 list-disc pl-7 text-xs">
              {items.map((i) => (
                <li key={i}>{i}</li>
              ))}
            </ul>
            <label className="flex items-start gap-2 cursor-pointer text-xs text-mutedForeground">
              <input
                type="checkbox"
                className="mt-0.5"
                checked={ack}
                onChange={(e) => setAck(e.target.checked)}
              />
              <span>Tôi hiểu dữ liệu sẽ mất hoàn toàn và không ai khôi phục được.</span>
            </label>
          </>
        ) : (
          <>
            <p className="text-mutedForeground">
              Để xác nhận, nhập mã người dùng của bạn:{' '}
              <span className="font-mono font-bold text-foreground select-all">{code}</span>
            </p>
            <input
              className="field font-mono uppercase"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              placeholder={code}
              autoFocus
              autoComplete="off"
              spellCheck={false}
              maxLength={8}
            />
            {err && (
              <div role="alert" className="rounded-2xl -/15 text-rose-600 dark:text-rose-400 px-3.5 py-2 text-xs">
                {err}
              </div>
            )}
          </>
        )}
      </div>
    </Dialog>
  );
};

const ProfileConsentButton: React.FC = () => {
  const { openPreferences } = useConsent();
  return (
    <Button
      variant="secondary"
      onClick={() => openPreferences()}
      leftIcon={<SlidersHorizontal className="w-4 h-4" />}
    >
      Cài đặt Cookie &amp; Quyền riêng tư
    </Button>
  );
};

export const ProfileView: React.FC<Props> = ({ profile, viewMode, onUpdated }) => {
  const toast = useToast();
  const rootRef = useRef<HTMLDivElement>(null);
  useReveal(rootRef);
  const isTeacherAccount = profile?.role === 'teacher';
  const effectiveMode = viewMode || (isTeacherAccount ? 'teacher' : 'student');
  const isTeacherView = effectiveMode === 'teacher';

  const [fullName, setFullName] = useState<string>(profile?.full_name || '');
  const [phone, setPhone] = useState<string>(profile?.phone || '');
  const [school, setSchool] = useState<string>(canonicalSchoolName(profile?.school) || '');
  const [schoolId, setSchoolId] = useState<string | null>(profile?.school_id || null);
  const [province, setProvince] = useState<string>('');
  const [legacySchoolNotice, setLegacySchoolNotice] = useState<boolean>(false);
  const [dob, setDob] = useState<string>(profile?.dob || '');
  const [grade, setGrade] = useState<number>(profile?.grade || 12);
  const [showDelete, setShowDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    let cancelled = false;
    const trimmed = school.trim();
    if (!trimmed) {
      setLegacySchoolNotice(false);
      return;
    }
    findProvinceForSchool(trimmed).then((found) => {
      if (cancelled) return;
      if (found) {
        setLegacySchoolNotice(false);
        setProvince((prev) => prev || found);
      } else {
        setLegacySchoolNotice(true);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [school]);

  const dirty =
    fullName.trim() !== (profile?.full_name || '') ||
    phone.trim() !== (profile?.phone || '') ||
    canonicalSchoolName(school) !== canonicalSchoolName(profile?.school || '') ||
    dob !== (profile?.dob || '') ||
    (!isTeacherAccount && grade !== (profile?.grade || 12));

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    if (fullName.trim().length < 2) {
      return setMsg({ ok: false, text: 'Họ tên tối thiểu 2 ký tự.' });
    }
    if (!PHONE_RE.test(phone.trim())) {
      return setMsg({ ok: false, text: 'Số điện thoại không hợp lệ (10 số, bắt đầu 03/05/07/08/09).' });
    }
    if (dob && new Date(dob) > new Date()) {
      return setMsg({ ok: false, text: 'Ngày sinh không hợp lệ.' });
    }
    setBusy(true);
    try {
      if (phone.trim() !== (profile?.phone || '')) {
        const { data: taken } = await supabase.rpc('phone_taken', {
          p_phone: phone.trim(),
          p_exclude: profile.id,
        });
        if (taken) throw new Error('Số điện thoại này đã được tài khoản khác sử dụng.');
      }
      let resolved: { id: string | null; name: string } = { id: null, name: '' };
      if (school.trim()) {
        const effectiveProvince = province || (await findProvinceForSchool(school)) || '';
        const validSchool = await isVerifiedSchoolInProvince(effectiveProvince, school);
        if (!validSchool) {
          setMsg({
            ok: false,
            text: 'Tên trường hiện tại chưa thuộc danh mục chuẩn 34 tỉnh/thành. Vui lòng chọn lại Tỉnh/Thành phố và Trường học.',
          });
          return;
        }
        resolved = await resolveOrCreateSchool(school, schoolId, effectiveProvince);
      }

      const patch: any = {
        full_name: fullName.trim(),
        phone: phone.trim(),
        school: resolved.name || null,
        dob: dob || null,
      };
      if (resolved.id) patch.school_id = resolved.id;
      if (!isTeacherAccount) patch.grade = grade;

      let { data, error } = await supabase
        .from('profiles')
        .update(patch)
        .eq('id', profile.id)
        .select('*')
        .single();

      // Fallback nếu remote DB chưa chạy migration school_id
      if (error && /school_id/i.test(error.message || '')) {
        delete patch.school_id;
        ({ data, error } = await supabase
          .from('profiles')
          .update(patch)
          .eq('id', profile.id)
          .select('*')
          .single());
      }
      if (error) throw error;
      onUpdated(data);
      setSchool(canonicalSchoolName(data.school));
      setSchoolId(data.school_id || null);
      setMsg({ ok: true, text: 'Đã lưu thông tin cá nhân.' });
      toast.success('Đã lưu thông tin cá nhân.');
    } catch (err: any) {
      setMsg({ ok: false, text: err?.message || 'Không lưu được, vui lòng thử lại.' });
    } finally {
      setBusy(false);
    }
  };

  const initial = (profile?.full_name || profile?.email || '?').trim().charAt(0).toUpperCase();
  const { rank } = useMyRank(profile?.id, effectiveMode);

  return (
    <div ref={rootRef} className="max-w-3xl mx-auto px-4 py-6 space-y-5">
      <Card data-reveal className="flex flex-wrap items-center gap-4">
        <div className="w-14 h-14 rounded-full bg-primary text-primary-ink grid place-items-center text-xl font-heading font-bold shrink-0">
          {initial}
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="font-heading text-xl font-bold text-foreground truncate">
            {profile?.full_name || 'Chưa có tên'}
          </h1>
          <div className="flex flex-wrap items-center gap-2 mt-1">
            <Badge tone={isTeacherView ? 'primary' : 'neutral'}>
              {isTeacherView ? 'Giáo viên' : 'Học sinh'}
            </Badge>
            {isTeacherView && profile?.user_code && (
              <Badge tone="neutral" className="font-mono tabular-nums">
                {profile.user_code}
              </Badge>
            )}
            {!isTeacherView && isTeacherAccount && (
              <span className="text-xs text-mutedForeground">Đang xem ở chế độ Học sinh</span>
            )}
          </div>
        </div>
        {rank && (
          <div className="flex flex-col items-end gap-0.5 shrink-0">
            <RankBadge tier={rank.rank_tier} size={32} />
            {rank.position && (
              <span className="text-xs text-mutedForeground font-medium tabular-nums">
                Hạng #{rank.position} toàn hệ thống
              </span>
            )}
          </div>
        )}
      </Card>

      <Card data-reveal>
        <h2 className="font-heading font-bold text-base text-foreground mb-3 flex items-center gap-2">
          <Lock className="w-4 h-4 text-mutedForeground/80" />
          <span>Thông tin tài khoản (không thể đổi)</span>
        </h2>
        <div className="grid sm:grid-cols-2 gap-3">
          <Field icon={<Mail className="w-3.5 h-3.5" />} label="Email">
            <div
              title={profile?.email || ''}
              className="field !bg-surfaceMuted/60 text-mutedForeground truncate select-all"
            >
              {profile?.email || '—'}
            </div>
          </Field>
          <Field icon={<Fingerprint className="w-3.5 h-3.5" />} label="Mã người dùng (ID)">
            <div className="field !bg-surfaceMuted/60 text-mutedForeground font-mono tabular-nums select-all">
              {profile?.user_code || '—'}
            </div>
          </Field>
        </div>
      </Card>

      <Card data-reveal className="space-y-4">
        <form onSubmit={save} className="space-y-4">
          <h2 className="font-heading font-bold text-base text-foreground">Thông tin cá nhân</h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <Field icon={<User className="w-3.5 h-3.5" />} label="Họ và tên">
              <input
                className="field"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                maxLength={80}
                required
              />
            </Field>
            <Field icon={<Phone className="w-3.5 h-3.5" />} label="Số điện thoại">
              <input
                className="field font-mono tabular-nums"
                inputMode="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                maxLength={10}
                required
              />
            </Field>
            <Field
              icon={<GraduationCap className="w-3.5 h-3.5" />}
              label={isTeacherView ? 'Tỉnh/Thành & Trường công tác' : 'Tỉnh/Thành & Trường đang học'}
            >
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
                layout="stack"
                ariaLabel={isTeacherView ? 'Trường công tác' : 'Trường đang học'}
              />
              {legacySchoolNotice && (
                <p className="mt-1.5 text-[11px] font-medium text-amber-700 dark:text-amber-300">
                  Tên trường cũ chưa nằm trong danh mục chuẩn 34 tỉnh/thành — vui lòng chọn lại Tỉnh/Thành phố và Trường học.
                </p>
              )}
            </Field>
            <Field icon={<Cake className="w-3.5 h-3.5" />} label="Ngày sinh">
              <input
                className="field tabular-nums"
                type="date"
                value={dob}
                max={new Date().toISOString().slice(0, 10)}
                onChange={(e) => setDob(e.target.value)}
              />
            </Field>
            {!isTeacherAccount && (
              <Field icon={<GraduationCap className="w-3.5 h-3.5" />} label="Khối lớp">
                <ThemedSelect
                  value={String(grade)}
                  onChange={(v) => setGrade(Number(v))}
                  ariaLabel="Khối lớp"
                  options={GRADES.map((g) => ({
                    value: String(g),
                    label: `Khối ${g}`,
                  }))}
                />
              </Field>
            )}
          </div>

          {msg && (
            <div
              role={msg.ok ? 'status' : 'alert'}
              className={`rounded-2xl px-3.5 py-2.5 text-sm font-medium ${
                msg.ok ? '-/15 text-emerald-700 dark:text-emerald-300' : '-/15 text-rose-600 dark:text-rose-400'
              }`}
            >
              {msg.text}
            </div>
          )}
          <div className="flex justify-end">
            <Button type="submit" loading={busy} disabled={!dirty} leftIcon={<Save className="w-4 h-4" />}>
              {busy ? 'Đang lưu…' : 'Lưu thay đổi'}
            </Button>
          </div>
        </form>
      </Card>

      <Card data-reveal className="!border-border">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <h2 className="font-heading font-bold text-base text-foreground flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-primary" />
              <span>Quyền riêng tư &amp; Dữ liệu cá nhân</span>
            </h2>
            <p className="text-xs text-mutedForeground">
              Xem lại{' '}
              <Link to="/legal/privacy" className="text-primary font-semibold hover:underline">
                Chính sách Bảo vệ Dữ liệu Cá nhân
              </Link>
              ,{' '}
              <Link to="/legal/cookies" className="text-primary font-semibold hover:underline">
                Chính sách Cookie
              </Link>{' '}
              hoặc điều chỉnh/rút lại sự đồng ý bất cứ lúc nào.
            </p>
          </div>
          <ProfileConsentButton />
        </div>
      </Card>

      <Card data-reveal className="!border-rose-200">
        <h2 className="font-heading font-bold text-base text-rose-600 dark:text-rose-400 mb-1 flex items-center gap-2">
          <TriangleAlert className="w-4 h-4" />
          <span>Vùng nguy hiểm</span>
        </h2>
        <p className="text-xs text-mutedForeground mb-3">
          Xóa tài khoản sẽ xóa vĩnh viễn toàn bộ dữ liệu của bạn. Bạn sẽ được hỏi xác nhận nhiều bước.
        </p>
        <Button
          variant="secondary"
          onClick={() => setShowDelete(true)}
          className="!text-rose-600 !border-rose-200"
          leftIcon={<Trash2 className="w-4 h-4" />}
        >
          Xóa tài khoản…
        </Button>
      </Card>
      {showDelete && (
        <DeleteAccountModal
          profile={profile}
          isTeacher={isTeacherAccount}
          onClose={() => setShowDelete(false)}
        />
      )}
    </div>
  );
};
