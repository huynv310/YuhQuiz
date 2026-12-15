import React, { useState, useEffect } from 'react';
import { 
  X, Upload, Check, RefreshCw, Calendar, Clock, AlertTriangle, 
  Sparkles, FileText, ClipboardList, Lock, Globe, Users, Settings2, Sliders, Building2 
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { triggerStorageCleanup } from '../lib/storageCleanup';
import { SUBJECT_PRESETS, MAX_QUESTION_LIMITS, GRADES } from '../constants/subjectPresets';
import { parseBatchAnswerText } from '../utils/answerParser';
import { compressPdf } from '../lib/pdfCompress';
import { sanitizeShortAnswerInput } from '../utils/scoring';
import { ExamVisibility } from '../types/exam';
import { ProvinceSchoolPicker } from './SchoolCombobox';
import {
  canonicalSchoolName,
  findProvinceForSchool,
  isVerifiedSchoolInProvince,
  resolveOrCreateSchool,
} from '../lib/schools';
import { Button, Dialog, ThemedSelect, useToast } from './ui';

interface CreateExamModalProps {
  currentUser?: any;
  profile?: any;
  examToEdit?: any;
  onClose: () => void;
  onSuccess: () => void;
}

const PDF_WARN_BYTES = 3 * 1024 * 1024;
const PDF_TARGET_BYTES = 1.5 * 1024 * 1024;

export const CreateExamModal: React.FC<CreateExamModalProps> = ({
  currentUser,
  profile,
  examToEdit,
  onClose,
  onSuccess,
}) => {
  const toast = useToast();
  const isEditing = Boolean(examToEdit);

  const [title, setTitle] = useState(examToEdit?.title || '');
  const [subject, setSubject] = useState(examToEdit?.subject || 'Toán');
  const [grade, setGrade] = useState<number | ''>(examToEdit?.grade ?? '');
  const [teacherName, setTeacherName] = useState(
    examToEdit?.teacher_name || currentUser?.full_name || currentUser?.user_metadata?.full_name || 'Thầy Nguyễn Văn A'
  );
  const [duration, setDuration] = useState<number>(examToEdit?.duration_minutes || 90);
  const [pdfUrl, setPdfUrl] = useState(examToEdit?.pdf_url || '');
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Cấu hình số câu & điểm chuẩn ban đầu
  const initialPreset = SUBJECT_PRESETS[examToEdit?.subject || 'Toán'] || SUBJECT_PRESETS['Toán'];
  
  const [p1Count, setP1Count] = useState<number>(
    examToEdit?.config?.sections?.[0]?.question_count ?? initialPreset.p1Count
  );
  const [p2Count, setP2Count] = useState<number>(
    examToEdit?.config?.sections?.[1]?.question_count ?? initialPreset.p2Count
  );
  const [p3Count, setP3Count] = useState<number>(
    examToEdit?.config?.sections?.[2]?.question_count ?? initialPreset.p3Count
  );

  const [p1TotalScore, setP1TotalScore] = useState<number>(
    examToEdit?.config?.sections?.[0]?.total_score ?? initialPreset.p1Score
  );
  const [p2TotalScore, setP2TotalScore] = useState<number>(
    examToEdit?.config?.sections?.[1]?.total_score ?? initialPreset.p2Score
  );
  const [p3TotalScore, setP3TotalScore] = useState<number>(
    examToEdit?.config?.sections?.[2]?.total_score ?? initialPreset.p3Score
  );

  // Đặt lịch mở & đóng đề
  const [hasTimeLimit, setHasTimeLimit] = useState<boolean>(
    Boolean(examToEdit?.start_at || examToEdit?.end_at)
  );
  // <input type="datetime-local"> hiểu giá trị theo GIỜ ĐỊA PHƯƠNG; toISOString() là giờ UTC → hiện
  // sớm 7 tiếng (VN) và lưu lại sẽ dời lịch thi sớm 7 tiếng. Phải định dạng theo giờ địa phương.
  const toLocalInput = (iso: string) => {
    const d = new Date(iso);
    const p = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
  };
  const [startAt, setStartAt] = useState<string>(examToEdit?.start_at ? toLocalInput(examToEdit.start_at) : '');
  const [endAt, setEndAt] = useState<string>(examToEdit?.end_at ? toLocalInput(examToEdit.end_at) : '');

  // Chế độ Công khai / Nội bộ Trường / Riêng tư theo lớp
  const initialVisibility: ExamVisibility =
    examToEdit?.visibility || (examToEdit?.is_private ? 'class' : 'public');
  const [visibility, setVisibility] = useState<ExamVisibility>(initialVisibility);
  const [examProvince, setExamProvince] = useState<string>('');
  const [examSchool, setExamSchool] = useState<string>(
    canonicalSchoolName(examToEdit?.school_name || profile?.school || '')
  );
  const [examSchoolId, setExamSchoolId] = useState<string | null>(
    examToEdit?.school_id || profile?.school_id || null
  );
  const isPrivate = visibility === 'class';
  const [availableClassrooms, setAvailableClassrooms] = useState<any[]>([]);
  const [selectedClassIds, setSelectedClassIds] = useState<string[]>([]);

  // Bảng tùy chỉnh nâng cao số câu và điểm
  const [showScoreCustomizer, setShowScoreCustomizer] = useState<boolean>(false);

  // Đáp án chuẩn
  const [answerKeys, setAnswerKeys] = useState<{
    part_1: Record<number, string>;
    part_2: Record<number, Record<string, boolean>>;
    part_3: Record<number, string>;
  }>({
    part_1: examToEdit?.answer_keys?.part_1 || {},
    part_2: examToEdit?.answer_keys?.part_2 || {},
    part_3: examToEdit?.answer_keys?.part_3 || {},
  });

  // Chế độ dán đáp án hàng loạt
  const [batchMode, setBatchMode] = useState(false);
  const [batchText, setBatchText] = useState('');
  const [batchFeedback, setBatchFeedback] = useState<string | null>(null);

  // Tải danh sách lớp học của giáo viên
  useEffect(() => {
    async function fetchClasses() {
      if (!currentUser?.id) return;
      const { data } = await supabase
        .from('classrooms')
        .select('*')
        .eq('teacher_id', currentUser.id)
        .order('name');
      if (data) setAvailableClassrooms(data);

      if (examToEdit?.id) {
        const { data: assigned } = await supabase
          .from('exam_assignments')
          .select('class_id')
          .eq('exam_id', examToEdit.id);
        if (assigned) {
          setSelectedClassIds(assigned.map((a: any) => a.class_id));
        }
      }
    }
    fetchClasses();
  }, [currentUser, examToEdit]);

  // SỬA LỖI PRESET: Tự nạp chuẩn số câu, thời gian và điểm chuẩn khi đổi môn học
  const handleSubjectChange = (newSubject: string) => {
    setSubject(newSubject);
    const preset = SUBJECT_PRESETS[newSubject];
    if (preset) {
      setDuration(preset.duration);
      setP1Count(Math.min(preset.p1Count, MAX_QUESTION_LIMITS.P1_MAX));
      setP2Count(preset.p2Count);
      setP3Count(preset.p3Count);

      setP1TotalScore(preset.p1Score);
      setP2TotalScore(preset.p2Score);
      setP3TotalScore(preset.p3Score);
    }
  };

  // Chọn file PDF: chỉ nén cục bộ ở đây, KHÔNG tải lên Storage — việc tải lên thật
  // dời sang lúc bấm "Tạo đề thi" (uploadPdfFile) để hủy modal / xóa file chọn không để lại rác.
  const handlePdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const original = e.target.files?.[0];
    e.target.value = '';
    if (!original) return;

    if (original.type !== 'application/pdf') {
      toast.error('Chỉ cho phép tải lên tệp định dạng PDF.');
      return;
    }

    if (original.size > 100 * 1024 * 1024) {
      toast.error('Tệp PDF vượt quá 100MB. Vui lòng nén file hoặc dán link Google Drive.');
      return;
    }

    setIsUploading(true);
    try {
      let file = original;
      // Đề nặng làm học sinh tải chậm & tốn băng thông → tự nén (chữ thành ảnh, không chọn/copy được).
      if (original.size > PDF_WARN_BYTES) {
        const mb = (n: number) => (n / 1048576).toFixed(1);
        setUploadStatus('Đang tối ưu dung lượng...');
        let compressed: File | null = null;
        try {
          compressed = await compressPdf(original, PDF_TARGET_BYTES, setUploadStatus);
        } catch { /* nén lỗi → giữ bản gốc */ }
        if (compressed) {
          file = compressed;
          toast.info(`Đề nặng ${mb(original.size)}MB đã được tối ưu còn ${mb(compressed.size)}MB.`);
        } else {
          toast.info(`Đề nặng ${mb(original.size)}MB và chưa nén thêm được — nên xuất PDF ở chế độ Reduced size nếu tải chậm.`);
        }
      }

      setPdfFile(file);
      setPdfUrl('');
    } catch (err: any) {
      toast.error('Lỗi xử lý file: ' + err.message);
    } finally {
      setIsUploading(false);
      setUploadStatus('');
    }
  };

  const handleClearPdfFile = () => setPdfFile(null);

  // Chỉ thật sự ghi vào bucket exam-pdfs khi giáo viên bấm "Tạo đề thi" — gọi từ handleSubmit.
  const uploadPdfFile = async (file: File): Promise<string> => {
    // Tên = SHA-256 nội dung: cùng nội dung chỉ lưu 1 bản, và không bao giờ bị ghi đè
    // nên cache dài hạn an toàn.
    const digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
    const hash = Array.from(new Uint8Array(digest)).map(b => b.toString(16).padStart(2, '0')).join('');
    const filePath = `exams/${hash}.pdf`;

    const { error: uploadError } = await supabase.storage
      .from('exam-pdfs')
      .upload(filePath, file, { cacheControl: '31536000', upsert: false, contentType: 'application/pdf' });

    // Tệp trùng nội dung đã có sẵn → dùng lại, không phải lỗi
    if (uploadError && !/exists|Duplicate|409/i.test(`${uploadError.message} ${(uploadError as any).statusCode}`)) {
      throw uploadError;
    }

    const { data: { publicUrl } } = supabase.storage
      .from('exam-pdfs')
      .getPublicUrl(filePath);
    return publicUrl;
  };

  // Phân tích và cập nhật ngay vào bảng đáp án bên dưới
  const handleBatchParse = () => {
    const parsed = parseBatchAnswerText(batchText, { p1: p1Count, p2: p2Count, p3: p3Count });
    if (parsed.errors.length > 0) {
      toast.error('Lỗi: ' + parsed.errors.join(', '));
      return;
    }

    // CẬP NHẬT TRẠNG THÁI Ô ĐÁP ÁN BÊN DƯỚI ĐỂ GIÁO VIÊN CHECK LẠI
    setAnswerKeys({
      part_1: { ...parsed.part_1 },
      part_2: { ...parsed.part_2 },
      part_3: { ...parsed.part_3 },
    });

    let msg = `✓ Đã nhận diện: ${parsed.summary.p1Count}/${p1Count} câu Phần I, ${parsed.summary.p2Count}/${p2Count} câu Phần II, ${parsed.summary.p3Count}/${p3Count} câu Phần III. Các ô bên dưới đã được điền tự động!`;
    if (parsed.warnings.length > 0) {
      msg += ' (' + parsed.warnings.join(' ') + ')';
    }
    setBatchFeedback(msg);
  };

  const handleFillSampleBatch = () => {
    let sample = '';
    if (p1Count > 0) {
      const p1List = Array.from({ length: p1Count }, (_, i) => `${i + 1}A`).join(' ');
      sample += `PHẦN I: ${p1List}\n`;
    }
    if (p2Count > 0) {
      const p2List = Array.from({ length: p2Count }, (_, i) => `${i + 1}:DDDD`).join(' ');
      sample += `PHẦN II: ${p2List}\n`;
    }
    if (p3Count > 0) {
      const p3List = Array.from({ length: p3Count }, (_, i) => `${i + 1}:1.5`).join(' ');
      sample += `PHẦN III: ${p3List}`;
    }
    setBatchText(sample.trim());
  };

  const updateKey = (part: 'part_1' | 'part_2' | 'part_3', qIdx: number, val: any, subKey?: string) => {
    setAnswerKeys(prev => {
      const nextPart: Record<number, any> = { ...(prev[part] || {}) };
      if (part === 'part_2' && subKey) {
        nextPart[qIdx] = { ...(nextPart[qIdx] || {}), [subKey]: val };
      } else if (part === 'part_3') {
        nextPart[qIdx] = sanitizeShortAnswerInput(val);
      } else {
        nextPart[qIdx] = val;
      }
      return { ...prev, [part]: nextPart };
    });
  };

  // BẮT BUỘC GIÁO VIÊN PHẢI NHẬP TOÀN BỘ ĐÁP ÁN MỚI CHO PHÉP TẠO ĐỀ
  const validateCompleteAnswers = () => {
    if (p1Count > 0) {
      const missingP1: number[] = [];
      for (let q = 1; q <= p1Count; q++) {
        if (!answerKeys.part_1[q] || !['A', 'B', 'C', 'D'].includes(answerKeys.part_1[q])) {
          missingP1.push(q);
        }
      }
      if (missingP1.length > 0) {
        toast.error(`Chưa nhập đủ đáp án Phần I! Vui lòng chọn đáp án cho ${missingP1.length} câu còn thiếu: Câu ${missingP1.join(', ')}.`);
        return false;
      }
    }

    if (p2Count > 0) {
      const missingP2: string[] = [];
      for (let q = 1; q <= p2Count; q++) {
        for (const sub of ['a', 'b', 'c', 'd']) {
          if (answerKeys.part_2[q]?.[sub] === undefined || answerKeys.part_2[q]?.[sub] === null) {
            missingP2.push(`C${q}${sub}`);
          }
        }
      }
      if (missingP2.length > 0) {
        toast.error(`Chưa nhập đủ đáp án Đúng/Sai Phần II! Vui lòng chọn Đúng hoặc Sai cho các ý: ${missingP2.join(', ')}.`);
        return false;
      }
    }

    if (p3Count > 0) {
      const missingP3: number[] = [];
      for (let q = 1; q <= p3Count; q++) {
        if (!answerKeys.part_3[q] || String(answerKeys.part_3[q]).trim() === '') {
          missingP3.push(q);
        }
      }
      if (missingP3.length > 0) {
        toast.error(`Chưa nhập đủ đáp án Phần III! Vui lòng điền đáp số cho ${missingP3.length} câu còn thiếu: Câu ${missingP3.join(', ')}.`);
        return false;
      }
    }

    return true;
  };

  const totalScoreCalc = (p1TotalScore + p2TotalScore + p3TotalScore).toFixed(2);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const hasExistingContent = Boolean(examToEdit?.config?.question_images?.length || examToEdit?.pdf_url);
    if (!title.trim() || (!pdfUrl.trim() && !pdfFile && !hasExistingContent)) {
      toast.error('Vui lòng nhập tên đề thi và cung cấp file PDF hoặc ảnh câu hỏi.');
      return;
    }

    if (grade === '' || grade < 1 || grade > 12) {
      toast.error('Vui lòng chọn khối lớp (1 – 12) cho đề thi.');
      return;
    }
    if (p1Count > 100 || p2Count > 100 || p3Count > 100) {
      toast.error('Mỗi phần tối đa 100 câu.');
      return;
    }

    if (visibility === 'class' && selectedClassIds.length === 0) {
      toast.error('Bạn đã chọn chế độ "Riêng tư theo lớp", vui lòng tích chọn ít nhất 1 lớp học.');
      return;
    }

    if (visibility === 'school' && !examSchool.trim()) {
      toast.error('Vui lòng chọn Trường học cho kỳ thi Nội bộ trường.');
      return;
    }

    if (!validateCompleteAnswers()) {
      return;
    }

    setIsSubmitting(true);
    try {
      // Chỉ ghi file lên Storage khi thật sự bấm tạo/lưu đề — hủy modal trước đó sẽ không để lại rác.
      let finalPdfUrl = pdfUrl.trim();
      if (pdfFile) {
        setUploadStatus('Đang lưu file đề...');
        try {
          finalPdfUrl = await uploadPdfFile(pdfFile);
        } finally {
          setUploadStatus('');
        }
      }

      const configPayload = {
        sections: [
          { id: 'part_1', title: 'Trắc nghiệm 4 lựa chọn', question_count: p1Count, total_score: p1TotalScore },
          { id: 'part_2', title: 'Trắc nghiệm Đúng / Sai', question_count: p2Count, total_score: p2TotalScore },
          { id: 'part_3', title: 'Trả lời ngắn', question_count: p3Count, total_score: p3TotalScore },
        ],
        ...(examToEdit?.config?.question_images ? { question_images: examToEdit.config.question_images } : {}),
        ...(examToEdit?.config?.source ? { source: examToEdit.config.source } : {}),
      };

      let resolvedSchoolId: string | null = examSchoolId;
      if (visibility === 'school' && examSchool.trim()) {
        const effectiveProvince = examProvince || (await findProvinceForSchool(examSchool)) || '';
        const validSchool = await isVerifiedSchoolInProvince(effectiveProvince, examSchool);
        if (!validSchool) {
          toast.error('Vui lòng chọn Tỉnh/Thành phố và Trường học có sẵn trong danh mục.');
          setIsSubmitting(false);
          return;
        }
        const resSch = await resolveOrCreateSchool(examSchool, examSchoolId, effectiveProvince);
        resolvedSchoolId = resSch.id;
      }

      const examPayload: any = {
        title: title.trim(),
        subject,
        grade,
        teacher_name: teacherName.trim() || 'Thầy Nguyễn Văn A',
        created_by: currentUser?.id || null,
        duration_minutes: duration,
        pdf_url: finalPdfUrl || examToEdit?.pdf_url || null,
        config: configPayload,
        start_at: hasTimeLimit && startAt ? new Date(startAt).toISOString() : null,
        end_at: hasTimeLimit && endAt ? new Date(endAt).toISOString() : null,
        is_private: visibility === 'class',
        visibility,
        updated_at: new Date().toISOString(),
      };
      if (resolvedSchoolId) examPayload.school_id = resolvedSchoolId;

      let examId = examToEdit?.id;

      if (isEditing) {
        let { error } = await supabase.from('exams').update(examPayload).eq('id', examId);
        if (error && /visibility|school_id/i.test(error.message || '')) {
          delete examPayload.visibility;
          delete examPayload.school_id;
          ({ error } = await supabase.from('exams').update(examPayload).eq('id', examId));
        }
        if (error) throw error;
        triggerStorageCleanup();
      } else {
        let { data, error } = await supabase.from('exams').insert(examPayload).select().single();
        if (error && /visibility|school_id/i.test(error.message || '')) {
          delete examPayload.visibility;
          delete examPayload.school_id;
          ({ data, error } = await supabase.from('exams').insert(examPayload).select().single());
        }
        if (error) throw error;
        examId = data.id;
      }

      if (examId) {
        const { error: keyError } = await supabase.from('exam_answer_keys').upsert({
          exam_id: examId,
          part_1_keys: answerKeys.part_1,
          part_2_keys: answerKeys.part_2,
          part_3_keys: answerKeys.part_3,
          updated_at: new Date().toISOString(),
        });
        if (keyError) throw keyError;

        await supabase.from('exam_assignments').delete().eq('exam_id', examId);
        if (selectedClassIds.length > 0) {
          const assignRows = selectedClassIds.map(classId => ({
            exam_id: examId,
            class_id: classId,
            start_at: hasTimeLimit && startAt ? new Date(startAt).toISOString() : null,
            end_at: hasTimeLimit && endAt ? new Date(endAt).toISOString() : null,
          }));
          await supabase.from('exam_assignments').insert(assignRows);
        }
      }

      toast.success(isEditing ? 'Đã cập nhật kỳ thi thành công.' : 'Đã tạo kỳ thi mới thành công.');
      onSuccess();
    } catch (err: any) {
      toast.error('Không thể lưu kỳ thi: ' + err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog
      open
      onClose={onClose}
      size="xl"
      title={isEditing ? 'Chỉnh sửa kỳ thi' : 'Thiết lập kỳ thi mới'}
      icon={<FileText className="w-5 h-5" />}
      closeDisabled={isSubmitting}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={isSubmitting}>
            Hủy
          </Button>
          <Button
            type="submit"
            form="create-exam-form"
            loading={isSubmitting}
            disabled={isUploading}
            leftIcon={!isSubmitting ? <Check className="w-4 h-4" /> : undefined}
          >
            {isSubmitting ? (uploadStatus || 'Đang lưu...') : (isEditing ? 'Lưu cập nhật kỳ thi' : 'Tạo kỳ thi ngay')}
          </Button>
        </>
      }
    >
      <form id="create-exam-form" onSubmit={handleSubmit} className="space-y-4 text-xs">
          {/* HÀNG 1: TÊN ĐỀ & GIÁO VIÊN */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="md:col-span-2">
              <label className="font-bold text-mutedForeground block mb-1">Tên kỳ thi / Đề thi *</label>
              <input
                type="text"
                required
                placeholder="VD: Khảo Sát Chất Lượng Đầu Năm Môn Toán 12"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-surfaceMuted/60 border border-border rounded-2xl focus:outline-none focus:border-primary focus:bg-surface transition-colors"
              />
            </div>
            <div>
              <label className="font-bold text-mutedForeground block mb-1">Thầy / Cô giao đề</label>
              <input
                type="text"
                placeholder="VD: Thầy Nguyễn Văn A"
                value={teacherName}
                onChange={(e) => setTeacherName(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-surfaceMuted/60 border border-border rounded-2xl focus:outline-none focus:border-primary focus:bg-surface transition-colors"
              />
            </div>
          </div>

          {/* HÀNG 2: MÔN HỌC & THỜI GIAN (nhãn 1 dòng đồng bộ chiều cao) */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 items-start">
            <div>
              <label className="font-semibold text-mutedForeground block mb-1.5 whitespace-nowrap">Môn học *</label>
              <ThemedSelect
                ariaLabel="Môn học"
                value={subject}
                onChange={handleSubjectChange}
                options={Object.keys(SUBJECT_PRESETS).map((sub) => ({ value: sub, label: sub }))}
              />
            </div>

            <div>
              <label className="font-semibold text-mutedForeground block mb-1.5 whitespace-nowrap">Khối lớp *</label>
              <ThemedSelect
                ariaLabel="Khối lớp"
                value={grade === '' ? '' : String(grade)}
                onChange={(v) => setGrade(v ? parseInt(v, 10) : '')}
                placeholder="— Chọn khối —"
                options={[
                  { value: '', label: '— Chọn khối —' },
                  ...GRADES.map((g) => ({ value: String(g), label: `Khối ${g}` })),
                ]}
              />
            </div>

            <div>
              <label className="font-semibold text-mutedForeground block mb-1.5 whitespace-nowrap">Thời gian (phút)</label>
              <input
                type="number"
                required
                min={5}
                max={180}
                value={duration}
                onChange={(e) => setDuration(parseInt(e.target.value, 10) || 0)}
                className="field font-mono tabular-nums text-center font-semibold"
              />
            </div>

            <div>
              <span className="font-semibold text-mutedForeground block mb-1.5 whitespace-nowrap">Thang điểm tổng</span>
              <div className="bg-surfaceMuted/60 h-[40px] px-3 rounded-2xl border border-border flex items-center justify-center">
                <span className="text-sm font-bold font-mono tabular-nums text-primary">
                  {totalScoreCalc} điểm
                </span>
              </div>
            </div>
          </div>

          {/* HÀNG 3: TÙY CHỈNH NÂNG CAO SỐ CÂU & ĐIỂM TỪNG PHẦN */}
          <div className="p-3.5 bg-surfaceMuted/60 rounded-2xl border border-border space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-bold text-foreground flex items-center space-x-1.5">
                <Sliders className="w-4 h-4 text-primary" />
                <span>Cấu hình số câu & điểm từng phần (Tùy biến thang đo)</span>
              </span>
              <button
                type="button"
                onClick={() => setShowScoreCustomizer(!showScoreCustomizer)}
                className="text-xs text-primary-dark hover:underline font-bold"
              >
                {showScoreCustomizer ? 'Thu gọn' : 'Tùy chỉnh số câu/điểm'}
              </button>
            </div>

            {showScoreCustomizer && (
              <div className="pt-2 border-t border-border space-y-3 animate-in fade-in duration-200">
                {/* PHẦN I CUSTOM */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 bg-surface p-2.5 rounded-2xl border border-border items-center">
                  <span className="font-bold text-mutedForeground">Phần I (Trắc nghiệm 4 lựa chọn)</span>
                  <div className="flex items-center space-x-1">
                    <span className="text-mutedForeground text-[11px]">Số câu:</span>
                    <input
                      type="number"
                      min={0}
                      max={MAX_QUESTION_LIMITS.P1_MAX}
                      value={p1Count}
                      onChange={(e) => setP1Count(Math.min(MAX_QUESTION_LIMITS.P1_MAX, Math.max(0, parseInt(e.target.value, 10) || 0)))}
                      className="w-16 px-2 py-1 bg-surfaceMuted/60 border border-border rounded-2xl text-center font-bold font-mono"
                    />
                  </div>
                  <div className="flex items-center space-x-1">
                    <span className="text-mutedForeground text-[11px]">Tổng điểm:</span>
                    <input
                      type="number"
                      step={0.25}
                      min={0}
                      value={p1TotalScore}
                      onChange={(e) => setP1TotalScore(Math.max(0, parseFloat(e.target.value) || 0))}
                      className="w-16 px-2 py-1 bg-surfaceMuted/60 border border-border rounded-2xl text-center font-bold font-mono text-primary"
                    />
                    <span className="text-[10px] text-mutedForeground/80">
                      ({p1Count > 0 ? (p1TotalScore / p1Count).toFixed(3) : 0}đ/câu)
                    </span>
                  </div>
                </div>

                {/* PHẦN II CUSTOM */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 bg-surface p-2.5 rounded-2xl border border-border items-center">
                  <span className="font-bold text-mutedForeground">Phần II (Đúng / Sai)</span>
                  <div className="flex items-center space-x-1">
                    <span className="text-mutedForeground text-[11px]">Số câu:</span>
                    <input
                      type="number"
                      min={0}
                      max={MAX_QUESTION_LIMITS.P2_MAX}
                      value={p2Count}
                      onChange={(e) => setP2Count(Math.min(MAX_QUESTION_LIMITS.P2_MAX, Math.max(0, parseInt(e.target.value, 10) || 0)))}
                      className="w-16 px-2 py-1 bg-surfaceMuted/60 border border-border rounded-2xl text-center font-bold font-mono"
                    />
                  </div>
                  <div className="flex items-center space-x-1">
                    <span className="text-mutedForeground text-[11px]">Tổng điểm:</span>
                    <input
                      type="number"
                      step={0.25}
                      min={0}
                      value={p2TotalScore}
                      onChange={(e) => setP2TotalScore(Math.max(0, parseFloat(e.target.value) || 0))}
                      className="w-16 px-2 py-1 bg-surfaceMuted/60 border border-border rounded-2xl text-center font-bold font-mono text-primary"
                    />
                    <span className="text-[10px] text-mutedForeground/80">
                      ({p2Count > 0 ? (p2TotalScore / p2Count).toFixed(2) : 0}đ/câu)
                    </span>
                  </div>
                </div>

                {/* PHẦN III CUSTOM */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 bg-surface p-2.5 rounded-2xl border border-border items-center">
                  <span className="font-bold text-mutedForeground">Phần III (Trả lời ngắn)</span>
                  <div className="flex items-center space-x-1">
                    <span className="text-mutedForeground text-[11px]">Số câu:</span>
                    <input
                      type="number"
                      min={0}
                      max={MAX_QUESTION_LIMITS.P3_MAX}
                      value={p3Count}
                      onChange={(e) => setP3Count(Math.min(MAX_QUESTION_LIMITS.P3_MAX, Math.max(0, parseInt(e.target.value, 10) || 0)))}
                      className="w-16 px-2 py-1 bg-surfaceMuted/60 border border-border rounded-2xl text-center font-bold font-mono"
                    />
                  </div>
                  <div className="flex items-center space-x-1">
                    <span className="text-mutedForeground text-[11px]">Tổng điểm:</span>
                    <input
                      type="number"
                      step={0.25}
                      min={0}
                      value={p3TotalScore}
                      onChange={(e) => setP3TotalScore(Math.max(0, parseFloat(e.target.value) || 0))}
                      className="w-16 px-2 py-1 bg-surfaceMuted/60 border border-border rounded-2xl text-center font-bold font-mono text-primary"
                    />
                    <span className="text-[10px] text-mutedForeground/80">
                      ({p3Count > 0 ? (p3TotalScore / p3Count).toFixed(3) : 0}đ/câu)
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* HÀNG 4: PHẠM VI GIAO ĐỀ (CÔNG KHAI / NỘI BỘ TRƯỜNG / RIÊNG TƯ THEO LỚP) */}
          <div className="p-3.5 bg-surfaceMuted/60 rounded-2xl border border-border space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-foreground flex items-center gap-1.5">
                <Users className="w-4 h-4 text-primary" />
                <span>Phạm vi giao đề</span>
              </span>
              <div className="inline-flex flex-wrap rounded-full p-1 bg-surface border border-border gap-1">
                <button
                  type="button"
                  onClick={() => setVisibility('public')}
                  className={`px-3 py-1.5 rounded-full font-semibold text-xs transition-colors flex items-center gap-1.5 ${
                    visibility === 'public' ? 'bg-primary text-primary-ink' : 'text-mutedForeground hover:text-foreground'
                  }`}
                >
                  <Globe className="w-3.5 h-3.5" />
                  <span>Công khai</span>
                </button>
                <button
                  type="button"
                  onClick={() => setVisibility('school')}
                  className={`px-3 py-1.5 rounded-full font-semibold text-xs transition-colors flex items-center gap-1.5 ${
                    visibility === 'school' ? 'bg-primary text-primary-ink' : 'text-mutedForeground hover:text-foreground'
                  }`}
                >
                  <Building2 className="w-3.5 h-3.5" />
                  <span>Nội bộ trường</span>
                </button>
                <button
                  type="button"
                  onClick={() => setVisibility('class')}
                  className={`px-3 py-1.5 rounded-full font-semibold text-xs transition-colors flex items-center gap-1.5 ${
                    visibility === 'class' ? 'bg-primary text-primary-ink' : 'text-mutedForeground hover:text-foreground'
                  }`}
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>Riêng tư theo lớp</span>
                </button>
              </div>
            </div>

            {visibility === 'school' && (
              <div className="pt-2 border-t border-border space-y-1.5">
                <span className="text-[11px] text-mutedForeground block font-medium">
                  Chỉ học sinh thuộc trường hoặc lớp của trường này mới thấy và làm được đề:
                </span>
                <ProvinceSchoolPicker
                  province={examProvince}
                  onProvinceChange={setExamProvince}
                  value={examSchool}
                  schoolId={examSchoolId}
                  onChange={(name, id, nextProvince) => {
                    setExamSchool(name);
                    setExamSchoolId(id);
                    if (nextProvince !== undefined) setExamProvince(nextProvince);
                  }}
                  layout="row"
                  size="sm"
                  ariaLabel="Trường áp dụng kỳ thi"
                />
              </div>
            )}

            {isPrivate && (
              <div className="pt-2 border-t border-border animate-in fade-in">
                <span className="text-[11px] text-mutedForeground block mb-1.5 font-semibold">
                  Chọn các lớp học được phép tham gia kỳ thi này:
                </span>
                {availableClassrooms.length === 0 ? (
                  <p className="text-[11px] text-amber-700 dark:text-amber-300 italic">
                    Bạn chưa tạo lớp học nào. Hãy tạo lớp học trước tại mục "Quản lý Lớp" trên thanh menu.
                  </p>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {availableClassrooms.map(cls => {
                      const isChecked = selectedClassIds.includes(cls.id);
                      return (
                        <label
                          key={cls.id}
                          className={`p-2.5 rounded-2xl border flex items-center space-x-2 cursor-pointer transition-all ${
                            isChecked ? 'bg-primary-light border-primary text-primary font-bold' : 'bg-surface border-border text-mutedForeground'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedClassIds([...selectedClassIds, cls.id]);
                              } else {
                                setSelectedClassIds(selectedClassIds.filter(id => id !== cls.id));
                              }
                            }}
                            className="rounded text-primary focus:ring-0"
                          />
                          <span className="text-xs truncate">{cls.name}</span>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* HÀNG 5: ĐẶT LỊCH MỞ / ĐÓNG ĐỀ */}
          <div className="p-3 bg-surfaceMuted/60 rounded-2xl border border-border space-y-2">
            <label className="flex items-center space-x-2 cursor-pointer font-bold text-foreground">
              <input
                type="checkbox"
                checked={hasTimeLimit}
                onChange={(e) => setHasTimeLimit(e.target.checked)}
                className="rounded text-primary focus:ring-0"
              />
              <span>Đặt lịch mở & đóng đề thi (Giới hạn thời hạn nộp)</span>
            </label>

            {hasTimeLimit && (
              <div className="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <span className="text-[11px] text-mutedForeground block mb-1">Thời điểm mở đề:</span>
                  <input
                    type="datetime-local"
                    value={startAt}
                    onChange={(e) => setStartAt(e.target.value)}
                    className="w-full px-3 py-2 bg-surface border border-border rounded-2xl"
                  />
                </div>
                <div>
                  <span className="text-[11px] text-mutedForeground block mb-1">Hạn chót đóng đề:</span>
                  <input
                    type="datetime-local"
                    value={endAt}
                    onChange={(e) => setEndAt(e.target.value)}
                    className="w-full px-3 py-2 bg-surface border border-border rounded-2xl"
                  />
                </div>
              </div>
            )}
          </div>

          {/* HÀNG 6: FILE ĐỀ THI PDF */}
          <div>
            <label className="font-bold text-mutedForeground block mb-1">File Đề thi PDF *</label>
            <div className="flex space-x-2">
              {pdfFile ? (
                <div className="flex-1 flex items-center justify-between px-3.5 py-2.5 bg-surfaceMuted/60 border border-border rounded-2xl">
                  <span className="truncate">
                    {pdfFile.name} ({(pdfFile.size / 1048576).toFixed(1)}MB) — sẽ lưu khi bấm "Tạo đề thi"
                  </span>
                  <button type="button" onClick={handleClearPdfFile} className="text-mutedForeground/80 hover:text-rose-500 flex-shrink-0 ml-2">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <input
                  type="text"
                  placeholder="Dán link file PDF (Google Drive, URL) hoặc tải file..."
                  value={pdfUrl}
                  onChange={(e) => setPdfUrl(e.target.value)}
                  className="flex-1 px-3.5 py-2.5 bg-surfaceMuted/60 border border-border rounded-2xl focus:outline-none focus:border-primary focus:bg-surface"
                />
              )}
              <label className="bg-surfaceMuted hover:bg-border text-mutedForeground font-semibold px-4 py-2.5 rounded-full cursor-pointer flex items-center space-x-1.5 flex-shrink-0 transition-colors">
                <Upload className="w-3.5 h-3.5" />
                <span>{isUploading ? (uploadStatus || 'Đang xử lý...') : 'Upload PDF'}</span>
                <input type="file" accept="application/pdf" onChange={handlePdfUpload} className="hidden" />
              </label>
            </div>
            <p className="text-[11px] text-mutedForeground mt-1">
              Tối đa 100MB.
            </p>
          </div>

          {/* HÀNG 7: DÁN ĐÁP ÁN HÀNG LOẠT */}
          <div className="border-t border-border/70 pt-3">
            <div className="flex items-center justify-between mb-2">
              <span className="font-extrabold text-sm text-foreground">Thiết lập đáp án chuẩn</span>
              <button
                type="button"
                onClick={() => setBatchMode(!batchMode)}
                className="text-xs -/15 text-primary-dark hover:bg-emerald-500/20 border border-emerald-500/35 px-3 py-1 rounded-full font-bold flex items-center space-x-1 transition-all"
              >
                <ClipboardList className="w-3.5 h-3.5" />
                <span>{batchMode ? 'Đóng chế độ dán nhanh' : 'Dán đáp án hàng loạt (1-Click)'}</span>
              </button>
            </div>

            {batchMode && (
              <div className="p-3.5 bg-surfaceMuted/60 border-2 border-dashed border-primary/50 rounded-2xl space-y-2.5 mb-4 animate-in fade-in">
                <div className="flex justify-between items-center">
                  <span className="font-bold text-[11px] text-mutedForeground">Dán chuỗi đáp án từ Word / Excel / Text:</span>
                  <button
                    type="button"
                    onClick={handleFillSampleBatch}
                    className="text-[10px] text-primary hover:underline font-bold"
                  >
                    Dán định dạng mẫu
                  </button>
                </div>
                <textarea
                  rows={4}
                  placeholder={`Ví dụ định dạng dễ nhập:
PHẦN I: 1A 2B 3C 4D 5A 6B 7C 8D 9A 10B 11C 12D
PHẦN II: 1:DDDD 2:DDDD 3:DDDD 4:DDDD
PHẦN III: 1:1,5 2:1.5 3:-1 4:-1 5:-1 6:-1`}
                  value={batchText}
                  onChange={(e) => setBatchText(e.target.value)}
                  className="w-full p-3 text-[11px] font-mono bg-surface border border-border rounded-2xl focus:outline-none focus:border-primary"
                />
                <div className="flex items-center justify-end">
                  <Button
                    size="sm"
                    onClick={handleBatchParse}
                  >
                    Phân tích & Tự động điền
                  </Button>
                </div>
                {batchFeedback && (
                  <p className="text-[11px] text-emerald-700  font-semibold -/15 p-2.5 rounded-2xl border border-emerald-500/35">
                    {batchFeedback}
                  </p>
                )}
              </div>
            )}

            {/* BẢNG ĐÁP ÁN TRỰC QUAN */}
            <div className="space-y-4">
              {/* PHẦN I */}
              {p1Count > 0 && (
                <div className="p-3 bg-surface border border-border rounded-2xl space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="font-bold text-xs text-foreground">
                      PHẦN I: Trắc nghiệm 4 lựa chọn ({p1Count} câu)
                    </span>
                    <span className="text-xs text-mutedForeground font-mono">
                      Mỗi câu: {(p1TotalScore / (p1Count || 1)).toFixed(3)}đ (chia đều)
                    </span>
                  </div>
                  <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-1.5">
                    {Array.from({ length: p1Count }, (_, i) => i + 1).map(q => {
                      const val = answerKeys.part_1[q] || '';
                      return (
                        <div key={q} className={`flex items-center space-x-1 p-1.5 rounded-2xl border transition-all ${
                          val ? '-/15 border-emerald-500/45' : 'bg-surfaceMuted/60 border-border/70'
                        }`}>
                          <span className="text-[10px] font-bold text-mutedForeground w-5 shrink-0">C{q}:</span>
                          <ThemedSelect
                            size="sm"
                            ariaLabel={`Đáp án câu ${q}`}
                            value={val}
                            onChange={(v) => updateKey('part_1', q, v)}
                            options={[
                              { value: '', label: '-' },
                              { value: 'A', label: 'A' },
                              { value: 'B', label: 'B' },
                              { value: 'C', label: 'C' },
                              { value: 'D', label: 'D' },
                            ]}
                            className={`!px-2 !py-0.5 !text-xs font-bold ${
                              val ? '!border-primary !text-primary' : ''
                            }`}
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* PHẦN II */}
              {p2Count > 0 && (
                <div className="p-3 bg-surface border border-border rounded-2xl space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="font-bold text-xs text-foreground">
                      PHẦN II: Trắc nghiệm Đúng / Sai ({p2Count} câu)
                    </span>
                    <span className="text-xs text-mutedForeground font-mono">
                      Mỗi câu: {(p2TotalScore / (p2Count || 1)).toFixed(2)}đ (Lũy tiến 10% - 25% - 50% - 100%)
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {Array.from({ length: p2Count }, (_, i) => i + 1).map(q => (
                      <div key={q} className="bg-surfaceMuted/60 p-2.5 rounded-2xl border border-border/70 space-y-1">
                        <span className="font-bold text-xs text-mutedForeground block">Câu {q}:</span>
                        <div className="grid grid-cols-4 gap-1">
                          {['a', 'b', 'c', 'd'].map(sub => {
                            const val = answerKeys.part_2[q]?.[sub];
                            return (
                              <div key={sub} className="flex items-center justify-between bg-surface px-1.5 py-1 rounded-full border border-border text-[10px]">
                                <span className="font-bold text-mutedForeground">{sub}:</span>
                                <div className="space-x-0.5">
                                  <button
                                    type="button"
                                    onClick={() => updateKey('part_2', q, true, sub)}
                                    className={`px-1.5 py-0.5 rounded-full font-bold transition-all ${
                                      val === true ? 'bg-primary text-primary-ink shadow-xs' : 'text-mutedForeground hover:bg-surfaceMuted'
                                    }`}
                                  >
                                    Đ
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => updateKey('part_2', q, false, sub)}
                                    className={`px-1.5 py-0.5 rounded-full font-bold transition-all ${
                                      val === false ? 'bg-rose-500 text-white shadow-xs' : 'text-mutedForeground hover:bg-surfaceMuted'
                                    }`}
                                  >
                                    S
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* PHẦN III */}
              {p3Count > 0 && (
                <div className="p-3 bg-surface border border-border rounded-2xl space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="font-bold text-xs text-foreground">
                      PHẦN III: Trả lời ngắn ({p3Count} câu)
                    </span>
                    <span className="text-xs text-mutedForeground font-mono">
                      Mỗi câu: {(p3TotalScore / (p3Count || 1)).toFixed(3)}đ (chia đều)
                    </span>
                  </div>
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                    {Array.from({ length: p3Count }, (_, i) => i + 1).map(q => {
                      const val = answerKeys.part_3[q] || '';
                      return (
                        <div key={q} className={`p-2 rounded-2xl border transition-all ${
                          val ? '-/15 border-emerald-500/45' : 'bg-surfaceMuted/60 border-border/70'
                        }`}>
                          <span className="text-[10px] font-bold text-mutedForeground block">Câu {q}:</span>
                          <input
                            type="text"
                            inputMode="decimal"
                            maxLength={4}
                            placeholder="≤ 4"
                            value={val}
                            onChange={(e) => updateKey('part_3', q, e.target.value)}
                            className="w-full mt-1 px-2 py-1 bg-surface border border-border rounded-2xl text-xs font-mono text-center focus:outline-none focus:border-primary"
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>

        </form>
    </Dialog>
  );
};
