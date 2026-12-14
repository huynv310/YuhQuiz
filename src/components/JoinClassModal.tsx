import React, { useState } from 'react';
import { Users, ArrowRight, CheckCircle2, AlertCircle, Camera } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { QrScannerModal } from './QrScannerModal';
import { Button, Dialog, useToast } from './ui';

interface JoinClassModalProps {
  currentUser: any;
  onClose: () => void;
  onSuccess: (classroom: any) => void;
  initialCode?: string;
}

export const JoinClassModal: React.FC<JoinClassModalProps> = ({
  currentUser,
  onClose,
  onSuccess,
  initialCode = '',
}) => {
  const toast = useToast();
  const [code, setCode] = useState(initialCode);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [joinedClass, setJoinedClass] = useState<any | null>(null);
  const [isScanning, setIsScanning] = useState(false);

  const doJoin = async (rawCode: string) => {
    const cleanCode = rawCode.trim().toUpperCase();
    if (!cleanCode) return;

    setIsLoading(true);
    setErrorMsg(null);

    try {
      const { data: cls, error: clsError } = await supabase.rpc('find_class_by_code', { p_code: cleanCode });
      if (clsError) throw clsError;
      if (!cls) {
        throw new Error('Mã lớp học không tồn tại! Vui lòng kiểm tra lại mã với giáo viên.');
      }

      const teacherName = cls.teacher_name || 'Giáo viên';
      const studentName = currentUser?.full_name || currentUser?.user_metadata?.full_name || 'Học sinh';
      const studentPhone = currentUser?.phone || currentUser?.user_metadata?.phone || '';

      const { error: memError } = await supabase
        .from('class_memberships')
        .upsert(
          {
            class_id: cls.id,
            student_id: currentUser.id,
            student_name: studentName,
            student_phone: studentPhone,
          },
          { onConflict: 'class_id,student_id' }
        );

      if (memError) throw memError;

      const fullClassData = { ...cls, teacher_name: teacherName };
      setJoinedClass(fullClassData);
      toast.success(`Đã tham gia lớp ${cls.name}`);
      onSuccess(fullClassData);
    } catch (err: any) {
      setErrorMsg(err.message || 'Không thể tham gia lớp.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    doJoin(code);
  };

  const handleScanned = (scannedCode: string) => {
    setIsScanning(false);
    setCode(scannedCode);
    doJoin(scannedCode);
  };

  return (
    <>
      <Dialog
        open
        onClose={onClose}
        size="md"
        title="Tham gia lớp học mới"
        subtitle="Nhập mã 6 ký tự do giáo viên cung cấp để nhận đề thi"
        icon={<Users className="w-5 h-5" />}
      >
        <div className="space-y-4">
          {errorMsg && (
            <div
              role="alert"
              className="p-3 bg-rose-500/12 border border-rose-500/35 rounded-2xl flex items-start space-x-2 text-xs text-rose-700 dark:text-rose-300"
            >
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {joinedClass ? (
            <div className="p-5 bg-emerald-500/12 border border-emerald-500/35 rounded-2xl text-center space-y-3">
              <CheckCircle2 className="w-10 h-10 text-emerald-600 dark:text-emerald-400 mx-auto" />
              <h4 className="font-bold text-sm text-emerald-700 dark:text-emerald-300 dark:text-emerald-300">Bạn đã vào lớp thành công</h4>
              <div className="bg-surface p-3.5 rounded-2xl border border-emerald-500/30 text-xs text-left space-y-1">
                <p>Lớp: <b className="text-foreground">{joinedClass.name}</b></p>
                <p>Môn học: <b className="text-foreground">{joinedClass.subject}</b></p>
                <p>Giáo viên: <b className="text-foreground">{joinedClass.teacher_name}</b></p>
              </div>
              <Button onClick={onClose} className="w-full">
                Xem đề thi của lớp
              </Button>
            </div>
          ) : (
            <form onSubmit={handleJoin} className="space-y-4 text-xs">
              <div>
                <label className="font-semibold text-mutedForeground block mb-1.5 text-center">
                  Mã lớp tham gia (6 ký tự) *
                </label>
                <input
                  type="text"
                  required
                  maxLength={8}
                  placeholder="VD: 54FPWH"
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  className="w-full text-center tracking-widest font-mono text-xl uppercase font-bold px-4 py-3 bg-surfaceMuted/60 border border-border rounded-2xl focus:border-primary focus:bg-surface focus:outline-none transition-colors"
                />
              </div>

              <Button
                type="submit"
                loading={isLoading}
                disabled={!code.trim()}
                className="w-full"
                rightIcon={<ArrowRight className="w-4 h-4" />}
              >
                Vào lớp ngay
              </Button>

              <Button
                variant="secondary"
                onClick={() => setIsScanning(true)}
                disabled={isLoading}
                className="w-full"
                leftIcon={<Camera className="w-4 h-4" />}
              >
                Quét mã QR bằng camera
              </Button>
            </form>
          )}
        </div>
      </Dialog>

      {isScanning && (
        <QrScannerModal onClose={() => setIsScanning(false)} onDetect={handleScanned} />
      )}
    </>
  );
};
