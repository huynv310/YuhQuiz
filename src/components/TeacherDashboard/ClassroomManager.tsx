import React, { useEffect, useState } from 'react';
import {
  Plus,
  Users,
  QrCode,
  Copy,
  Check,
  Trash2,
  Building2,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { QrImage } from '../QrImage';
import { ProvinceSchoolPicker } from '../SchoolCombobox';
import { SUBJECT_PRESETS } from '../../constants/subjectPresets';
import {
  canonicalSchoolName,
  findProvinceForSchool,
  isVerifiedSchoolInProvince,
  resolveOrCreateSchool,
} from '../../lib/schools';
import { Badge, Button, Card, ConfirmDialog, Dialog, Input, Select, useToast } from '../ui';

interface ClassroomManagerProps {
  currentUser: any;
  profile?: any;
  selectedSchoolContext?: string;
  onClassesChanged?: () => void;
}

export const ClassroomManager: React.FC<ClassroomManagerProps> = ({
  currentUser,
  profile,
  onClassesChanged,
}) => {
  const toast = useToast();
  const [classrooms, setClassrooms] = useState<any[]>([]);
  const [selectedClass, setSelectedClass] = useState<any | null>(null);
  const [studentsWithStats, setStudentsWithStats] = useState<any[]>([]);
  const [isCreating, setIsCreating] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isCreatingBusy, setIsCreatingBusy] = useState(false);
  const [isDisbanding, setIsDisbanding] = useState(false);

  const [name, setName] = useState('');
  const [subject, setSubject] = useState('Toán');
  const [province, setProvince] = useState('');
  const [school, setSchool] = useState(
    canonicalSchoolName(profile?.school || currentUser?.user_metadata?.school || '')
  );
  const [schoolId, setSchoolId] = useState<string | null>(profile?.school_id || null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [qrModalClass, setQrModalClass] = useState<any | null>(null);
  const [disbandTarget, setDisbandTarget] = useState<{ id: string; name: string } | null>(null);
  const [kickTarget, setKickTarget] = useState<{
    membershipId: string;
    studentId: string;
    displayName: string;
  } | null>(null);
  const [kickingId, setKickingId] = useState<string | null>(null);

  const [classOverallAvg, setClassOverallAvg] = useState<string>('--');
  const [classTotalSubs, setClassTotalSubs] = useState<number>(0);

  const loadClassrooms = async () => {
    if (!currentUser?.id) return;
    setIsLoading(true);
    try {
      const { data: classList, error } = await supabase
        .from('classrooms')
        .select('*')
        .eq('teacher_id', currentUser.id)
        .order('created_at', { ascending: false });

      if (error) throw error;

      if (classList && classList.length > 0) {
        const classIds = classList.map((c) => c.id);
        const { data: memCounts } = await supabase
          .from('class_memberships')
          .select('class_id')
          .in('class_id', classIds);

        const countsMap = new Map<string, number>();
        (memCounts || []).forEach((m: any) => {
          countsMap.set(m.class_id, (countsMap.get(m.class_id) || 0) + 1);
        });

        const syncedClasses = classList.map((cls) => ({
          ...cls,
          memberCount: countsMap.get(cls.id) || 0,
        }));

        setClassrooms(syncedClasses);
        setSelectedClass((prev: any) => {
          if (!prev) return syncedClasses[0];
          return syncedClasses.find((c) => c.id === prev.id) || syncedClasses[0];
        });
      } else {
        setClassrooms([]);
        setSelectedClass(null);
      }
    } catch (err: any) {
      toast.error('Không nạp được danh sách lớp: ' + (err?.message || 'Lỗi mạng'));
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadClassrooms();
  }, [currentUser?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!selectedClass) {
      setStudentsWithStats([]);
      setClassOverallAvg('--');
      setClassTotalSubs(0);
      return;
    }

    async function fetchClassMembersAndAnalytics() {
      try {
        const { data: memberships, error: memError } = await supabase
          .from('class_memberships')
          .select('*')
          .eq('class_id', selectedClass.id)
          .order('joined_at', { ascending: false });

        if (memError) throw memError;

        const members = memberships || [];
        const studentIds = members.map((m) => m.student_id).filter(Boolean);
        const profileMap = new Map<string, any>();

        if (studentIds.length > 0) {
          const { data: profiles } = await supabase
            .from('profiles')
            .select('id, full_name, phone, email, school')
            .in('id', studentIds);
          (profiles || []).forEach((p: any) => profileMap.set(p.id, p));
        }

        let submissions: any[] = [];
        if (studentIds.length > 0) {
          const { data: subsData } = await supabase
            .from('submissions')
            .select('student_id, student_name, score, status, exam_id')
            .eq('status', 'submitted')
            .in('student_id', studentIds);
          submissions = subsData || [];
        }

        const classSubmissions = submissions.filter((sub: any) => {
          const isMember = studentIds.includes(sub.student_id);
          const isClassNameMatch =
            sub.student_name && members.some((m) => m.student_name === sub.student_name);
          return isMember || isClassNameMatch;
        });

        setClassTotalSubs(classSubmissions.length);

        let totalClassScoreSum = 0;
        let totalGradedCount = 0;

        const enrichedStudents = members.map((mem) => {
          const prof = profileMap.get(mem.student_id) || {};
          const displayName = prof.full_name || mem.student_name || 'Học sinh';
          const displayPhone = prof.phone || mem.student_phone || '--';

          const mySubs = classSubmissions.filter(
            (sub: any) =>
              (mem.student_id && sub.student_id === mem.student_id) ||
              (sub.student_name && sub.student_name.toLowerCase() === displayName.toLowerCase())
          );

          const completedCount = mySubs.length;
          const validScores = mySubs
            .map((s: any) => s.score)
            .filter((sc: any) => sc !== null && sc !== undefined);

          let avgScoreStr = '--';
          if (validScores.length > 0) {
            const sum = validScores.reduce((a: number, b: number) => a + b, 0);
            avgScoreStr = (sum / validScores.length).toFixed(1);
            totalClassScoreSum += sum;
            totalGradedCount += validScores.length;
          }

          return {
            ...mem,
            displayName,
            displayPhone,
            completedCount,
            avgScore: avgScoreStr,
          };
        });

        setStudentsWithStats(enrichedStudents);
        setClassOverallAvg(
          totalGradedCount > 0 ? (totalClassScoreSum / totalGradedCount).toFixed(1) : '--'
        );
      } catch (err) {
        console.warn('Lỗi phân tích thành viên lớp học:', err);
      }
    }

    fetchClassMembersAndAnalytics();
  }, [selectedClass]);

  const generateClassCode = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return code;
  };

  const handleCreateClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setIsCreatingBusy(true);
    try {
      const classCode = generateClassCode();
      let resolved: { id: string | null; name: string } = { id: null, name: '' };
      if (school.trim()) {
        const effectiveProvince = province || (await findProvinceForSchool(school)) || '';
        const valid = await isVerifiedSchoolInProvince(effectiveProvince, school);
        if (!valid) {
          toast.error('Vui lòng chọn Tỉnh/Thành phố và Trường học có sẵn trong danh mục.');
          return;
        }
        resolved = await resolveOrCreateSchool(school, schoolId, effectiveProvince);
      }
      const payload: any = {
        teacher_id: currentUser.id,
        name: name.trim(),
        subject: subject.trim(),
        school: resolved.name || null,
        class_code: classCode,
      };
      if (resolved.id) payload.school_id = resolved.id;

      let { data, error } = await supabase.from('classrooms').insert(payload).select().single();
      if (error && /school_id/i.test(error.message || '')) {
        delete payload.school_id;
        ({ data, error } = await supabase.from('classrooms').insert(payload).select().single());
      }
      if (error) throw error;

      setName('');
      setIsCreating(false);
      await loadClassrooms();
      setSelectedClass(data);
      onClassesChanged?.();
      toast.success(`Đã tạo lớp ${data.name} · Mã vào lớp: ${classCode}`);
    } catch (err: any) {
      toast.error('Không thể tạo lớp: ' + (err?.message || 'Lỗi không xác định'));
    } finally {
      setIsCreatingBusy(false);
    }
  };

  const confirmDisbandClass = async () => {
    if (!disbandTarget) return;
    setIsDisbanding(true);
    try {
      await supabase.from('class_memberships').delete().eq('class_id', disbandTarget.id);
      await supabase.from('exam_assignments').delete().eq('class_id', disbandTarget.id);
      const { error } = await supabase.from('classrooms').delete().eq('id', disbandTarget.id);
      if (error) throw error;

      toast.success(`Đã giải tán lớp "${disbandTarget.name}".`);
      setDisbandTarget(null);
      setSelectedClass(null);
      await loadClassrooms();
      onClassesChanged?.();
    } catch (err: any) {
      toast.error('Lỗi khi giải tán lớp: ' + (err?.message || 'Không thực hiện được'));
    } finally {
      setIsDisbanding(false);
    }
  };

  const confirmKickStudent = async () => {
    if (!selectedClass || !kickTarget) return;
    setKickingId(kickTarget.membershipId);
    try {
      const { error } = await supabase
        .from('class_memberships')
        .delete()
        .eq('class_id', selectedClass.id)
        .eq('student_id', kickTarget.studentId);
      if (error) throw error;

      setStudentsWithStats((prev) => prev.filter((st) => st.id !== kickTarget.membershipId));
      setClassrooms((prev) =>
        prev.map((c) =>
          c.id === selectedClass.id
            ? { ...c, memberCount: Math.max(0, (c.memberCount || 1) - 1) }
            : c
        )
      );
      toast.success(`Đã mời ${kickTarget.displayName} ra khỏi lớp ${selectedClass.name}.`);
      setKickTarget(null);
    } catch (err: any) {
      toast.error('Không thể gỡ học sinh: ' + (err?.message || 'Lỗi mạng'));
    } finally {
      setKickingId(null);
    }
  };

  const handleCopyCode = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    toast.success(`Đã sao chép mã lớp ${code}`);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  return (
    <div className="max-w-7xl mx-auto p-4 md:p-6 space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-xl font-bold text-foreground flex items-center gap-2">
            <Users className="w-5 h-5 text-primary" aria-hidden="true" />
            <span>Quản lý lớp học &amp; thành viên</span>
          </h1>
          <p className="text-xs sm:text-sm text-mutedForeground mt-0.5">
            Tạo lớp theo trường và môn, lấy mã QR/6 ký tự mời học sinh và theo dõi điểm trung bình.
          </p>
        </div>

        <Button
          onClick={() => setIsCreating((v) => !v)}
          leftIcon={<Plus className="w-4 h-4" />}
        >
          {isCreating ? 'Đóng form tạo lớp' : 'Thêm lớp mới'}
        </Button>
      </div>

      {/* Inline Create Form (when open) */}
      {isCreating && (
        <Card className="!bg-primary-light !border-accent/35">
          <form onSubmit={handleCreateClass} className="space-y-3">
            <h2 className="font-heading font-bold text-sm text-foreground">Tạo lớp học mới</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <Input
                label="Tên lớp *"
                required
                placeholder="VD: 12A1"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              <Select
                label="Môn học *"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
              >
                {Object.keys(SUBJECT_PRESETS).map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </Select>
              <div>
                <label className="block text-xs font-semibold text-mutedForeground mb-1.5">
                  Tỉnh/Thành &amp; Trường học
                </label>
                <ProvinceSchoolPicker
                  province={province}
                  onProvinceChange={setProvince}
                  value={school}
                  schoolId={schoolId}
                  onChange={(val, id, nextProvince) => {
                    setSchool(val);
                    setSchoolId(id);
                    if (nextProvince !== undefined) setProvince(nextProvince);
                  }}
                  layout="row"
                  ariaLabel="Trường học của lớp"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <Button variant="ghost" onClick={() => setIsCreating(false)}>
                Hủy
              </Button>
              <Button type="submit" loading={isCreatingBusy}>
                Tạo lớp ngay
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* Main 2-column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Class List */}
        <Card className="lg:col-span-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-heading font-bold text-sm text-foreground tabular-nums">
              Lớp của bạn ({classrooms.length})
            </h2>
          </div>

          {isLoading ? (
            <div className="py-8 text-center text-xs text-mutedForeground/80">Đang tải danh sách lớp…</div>
          ) : classrooms.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border p-6 text-center space-y-2.5">
              <Users className="w-8 h-8 text-mutedForeground/60 mx-auto" />
              <p className="text-xs font-medium text-mutedForeground">Bạn chưa tạo lớp học nào.</p>
              <Button size="sm" onClick={() => setIsCreating(true)} leftIcon={<Plus className="w-3.5 h-3.5" />}>
                Tạo lớp đầu tiên
              </Button>
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[65vh] overflow-y-auto pr-0.5">
              {classrooms.map((cls) => {
                const isSelected = selectedClass?.id === cls.id;
                const memberCount = cls.memberCount || 0;
                const schoolText = canonicalSchoolName(cls.school);

                return (
                  <div
                    key={cls.id}
                    onClick={() => setSelectedClass(cls)}
                    className={`p-3.5 rounded-2xl border transition-colors cursor-pointer space-y-2 ${
                      isSelected
                        ? 'bg-primary-light border-primary ring-2 ring-primary/15'
                        : 'bg-surface border-border hover:border-accent/60'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <span className="font-heading font-bold text-sm text-foreground block truncate">
                          {cls.name}
                        </span>
                        {schoolText && (
                          <span className="text-[11px] text-mutedForeground flex items-center gap-1 mt-0.5 truncate">
                            <Building2 className="w-3 h-3 shrink-0" />
                            <span className="truncate">{schoolText}</span>
                          </span>
                        )}
                      </div>
                      <Badge tone="neutral">{cls.subject}</Badge>
                    </div>

                    <div className="pt-2 border-t border-border/70 flex items-center justify-between gap-2 text-xs">
                      <span className="text-mutedForeground tabular-nums">
                        Sĩ số: <b className="text-foreground">{memberCount}</b> HS
                      </span>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleCopyCode(cls.class_code);
                          }}
                          className="inline-flex items-center gap-1 bg-surfaceMuted hover:bg-border text-foreground font-mono font-semibold px-2.5 py-1 rounded-full text-[11px] transition-colors"
                          title="Sao chép mã lớp"
                        >
                          {copiedCode === cls.class_code ? (
                            <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                          ) : (
                            <Copy className="w-3 h-3 text-mutedForeground" />
                          )}
                          <span>{cls.class_code}</span>
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setQrModalClass(cls);
                          }}
                          aria-label={`Chiếu mã QR lớp ${cls.name}`}
                          className="p-1.5 rounded-full hover:bg-surfaceMuted text-mutedForeground transition-colors"
                          title="Chiếu mã QR lớp học"
                        >
                          <QrCode className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        {/* Right: Class Details & Roster */}
        <Card className="lg:col-span-8 min-h-[420px] flex flex-col space-y-4">
          {selectedClass ? (
            <>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-border/70 gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-heading font-bold text-lg text-foreground">
                      {selectedClass.name}
                    </h2>
                    <Badge tone="primary">{selectedClass.subject}</Badge>
                  </div>
                  <p className="text-xs text-mutedForeground mt-1">
                    {canonicalSchoolName(selectedClass.school) || 'Trường THPT'} · Mã lớp:{' '}
                    <b className="font-mono text-foreground select-all">{selectedClass.class_code}</b>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setQrModalClass(selectedClass)}
                    leftIcon={<QrCode className="w-3.5 h-3.5 text-primary" />}
                  >
                    Mã QR lớp
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() =>
                      setDisbandTarget({ id: selectedClass.id, name: selectedClass.name })
                    }
                    className="!text-rose-600 !border-rose-200 hover:!bg-rose-50"
                    leftIcon={<Trash2 className="w-3.5 h-3.5" />}
                  >
                    Giải tán lớp
                  </Button>
                </div>
              </div>

              {/* 3 Stat Sub-cards */}
              <div className="grid grid-cols-3 gap-3 text-xs">
                <div className="bg-surfaceMuted/60 p-3 rounded-2xl border border-border text-center">
                  <span className="text-[11px] text-mutedForeground font-medium block">Sĩ số thành viên</span>
                  <span className="text-lg font-bold font-mono tabular-nums text-primary mt-0.5 block">
                    {studentsWithStats.length} HS
                  </span>
                </div>
                <div className="bg-surfaceMuted/60 p-3 rounded-2xl border border-border text-center">
                  <span className="text-[11px] text-mutedForeground font-medium block">Điểm TB toàn lớp</span>
                  <span className="text-lg font-bold font-mono tabular-nums text-foreground mt-0.5 block">
                    {classOverallAvg}
                  </span>
                </div>
                <div className="bg-surfaceMuted/60 p-3 rounded-2xl border border-border text-center">
                  <span className="text-[11px] text-mutedForeground font-medium block">Lượt bài nộp</span>
                  <span className="text-lg font-bold font-mono tabular-nums text-foreground mt-0.5 block">
                    {classTotalSubs} bài
                  </span>
                </div>
              </div>

              {/* Student Table / Mobile Cards */}
              {studentsWithStats.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center py-12 text-center space-y-2 text-xs">
                  <Users className="w-9 h-9 text-mutedForeground/60" />
                  <p className="font-semibold text-mutedForeground">Chưa có học sinh nào tham gia lớp này</p>
                  <p className="text-mutedForeground max-w-sm">
                    Gửi mã{' '}
                    <b className="font-mono text-foreground bg-surfaceMuted px-2 py-0.5 rounded-full">
                      {selectedClass.class_code}
                    </b>{' '}
                    hoặc chiếu mã QR để học sinh vào lớp.
                  </p>
                </div>
              ) : (
                <>
                  {/* Mobile cards */}
                  <div className="sm:hidden divide-y divide-border/70 border border-border rounded-2xl overflow-hidden">
                    {studentsWithStats.map((st, idx) => (
                      <div key={st.id} className="p-3.5 bg-surface flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="font-semibold text-sm text-foreground truncate">
                            {idx + 1}. {st.displayName}
                          </div>
                          <div className="text-xs text-mutedForeground tabular-nums mt-0.5">
                            {st.displayPhone} · {st.completedCount} đề · TB{' '}
                            <b className="text-primary">{st.avgScore}đ</b>
                          </div>
                        </div>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() =>
                            setKickTarget({
                              membershipId: st.id,
                              studentId: st.student_id,
                              displayName: st.displayName,
                            })
                          }
                          loading={kickingId === st.id}
                          className="!text-rose-600 !border-rose-200 shrink-0"
                        >
                          Gỡ
                        </Button>
                      </div>
                    ))}
                  </div>

                  {/* Desktop table */}
                  <div className="hidden sm:block overflow-x-auto border border-border rounded-2xl">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-border bg-surfaceMuted/60 text-mutedForeground font-semibold">
                          <th className="py-3 px-3">STT</th>
                          <th className="py-3 px-3">Họ và tên</th>
                          <th className="py-3 px-3">Số điện thoại</th>
                          <th className="py-3 px-3 text-center">Số đề đã nộp</th>
                          <th className="py-3 px-3 text-right">Điểm TB lớp</th>
                          <th className="py-3 px-3 text-right">Ngày vào lớp</th>
                          <th className="py-3 px-3 text-center">Thao tác</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border/70">
                        {studentsWithStats.map((st, idx) => (
                          <tr key={st.id} className="hover:bg-surfaceMuted transition-colors">
                            <td className="py-2.5 px-3 text-mutedForeground/80 font-mono tabular-nums">{idx + 1}</td>
                            <td className="py-2.5 px-3 font-semibold text-foreground">{st.displayName}</td>
                            <td className="py-2.5 px-3 font-mono tabular-nums text-mutedForeground">
                              {st.displayPhone}
                            </td>
                            <td className="py-2.5 px-3 text-center">
                              <Badge tone="neutral" className="tabular-nums">
                                {st.completedCount} đề
                              </Badge>
                            </td>
                            <td className="py-2.5 px-3 text-right">
                              <Badge tone="success" className="font-mono tabular-nums font-bold">
                                {st.avgScore} đ
                              </Badge>
                            </td>
                            <td className="py-2.5 px-3 text-right text-mutedForeground tabular-nums">
                              {new Date(st.joined_at).toLocaleDateString('vi-VN')}
                            </td>
                            <td className="py-2.5 px-3 text-center">
                              <Button
                                variant="secondary"
                                size="sm"
                                onClick={() =>
                                  setKickTarget({
                                    membershipId: st.id,
                                    studentId: st.student_id,
                                    displayName: st.displayName,
                                  })
                                }
                                loading={kickingId === st.id}
                                className="!text-rose-600 !border-rose-200 hover:!bg-rose-50"
                                leftIcon={<Trash2 className="w-3 h-3" />}
                              >
                                Gỡ
                              </Button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center text-mutedForeground/80 text-sm">
              Chọn một lớp bên trái để xem danh sách thành viên và điểm số.
            </div>
          )}
        </Card>
      </div>

      {/* QR Modal */}
      <Dialog
        open={Boolean(qrModalClass)}
        onClose={() => setQrModalClass(null)}
        size="sm"
        title="Mã QR vào lớp"
        subtitle={qrModalClass ? `${qrModalClass.name} · ${qrModalClass.subject}` : undefined}
        icon={<QrCode className="w-5 h-5" />}
      >
        {qrModalClass && (
          <div className="text-center space-y-4">
            <QrImage
              text={`https://yuhquiz.id.vn/join/${qrModalClass.class_code}`}
              className="w-52 h-52 mx-auto p-2 bg-surface rounded-2xl border border-border object-contain"
            />
            <div className="bg-surfaceMuted/60 p-3.5 rounded-2xl border border-border">
              <span className="text-xs text-mutedForeground font-medium block">Mã tham gia thủ công</span>
              <span className="font-mono text-2xl font-bold tracking-widest text-foreground block mt-0.5 select-all">
                {qrModalClass.class_code}
              </span>
            </div>
            <p className="text-xs text-mutedForeground">
              Học sinh quét mã QR hoặc nhập mã 6 ký tự trên cổng học sinh để vào lớp.
            </p>
          </div>
        )}
      </Dialog>

      {/* Confirm Kick Student */}
      <ConfirmDialog
        open={Boolean(kickTarget)}
        onClose={() => setKickTarget(null)}
        onConfirm={confirmKickStudent}
        tone="danger"
        loading={Boolean(kickingId)}
        title="Gỡ học sinh khỏi lớp"
        confirmText="Gỡ khỏi lớp"
        description={
          kickTarget
            ? `Mời học sinh "${kickTarget.displayName}" ra khỏi lớp "${selectedClass?.name}"? Các bài đã nộp vẫn được giữ nguyên, nhưng em sẽ không nhận đề mới của lớp này.`
            : ''
        }
      />

      {/* Confirm Disband Class */}
      <ConfirmDialog
        open={Boolean(disbandTarget)}
        onClose={() => setDisbandTarget(null)}
        onConfirm={confirmDisbandClass}
        tone="danger"
        loading={isDisbanding}
        requireTypedText="XOA"
        title={`Giải tán lớp "${disbandTarget?.name || ''}"`}
        confirmText="Giải tán vĩnh viễn"
        description={
          <div className="space-y-2">
            <p>Hành động này không thể hoàn tác:</p>
            <ul className="list-disc pl-5 text-xs space-y-1 text-rose-700 dark:text-rose-300 -/15 p-3 rounded-2xl">
              <li>Toàn bộ {studentsWithStats.length} học sinh sẽ bị gỡ khỏi lớp.</li>
              <li>Tất cả lượt giao đề cho lớp này sẽ bị xóa.</li>
              <li>Dữ liệu lớp học bị xóa vĩnh viễn.</li>
            </ul>
          </div>
        }
      />
    </div>
  );
};
