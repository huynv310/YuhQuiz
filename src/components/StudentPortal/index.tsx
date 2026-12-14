import React, { useEffect, useMemo, useState } from 'react';
import { Routes, Route, Navigate, Link } from 'react-router-dom';
import {
  UserCircle,
  Dumbbell,
  BookOpen,
  BookMarked,
  Activity,
  Trophy,
  Users,
  Clock,
  ArrowRight,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { canonicalSchoolName, normalizeSchoolKey } from '../../lib/schools';
import { AppShell, AppNavItem, SchoolContextOption } from '../AppShell';
import { ExamList } from './ExamList';
import { ProfileView } from '../ProfileView';
import { PracticeView } from './PracticeView';
import { GlobalLeaderboard } from '../GlobalLeaderboard';
import { Badge, Card } from '../ui';

interface StudentPortalProps {
  currentUser: any;
  profile?: any;
  onProfileUpdated?: (p: any) => void;
  onReviewExam?: (examId: string, studentName: string, className: string, school: string, submissionId?: string) => void;
  onStartExam: (examId: string, studentName: string, className: string, school: string) => void;
  onLogout: () => void;
  onBackToHome?: () => void;
  onSwitchToTeacher?: () => void;
}

const RoadmapNotice: React.FC<{
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
}> = ({ icon: Icon, title, description }) => (
  <div className="max-w-2xl mx-auto px-4 py-12">
    <Card padding="lg" className="text-center space-y-4">
      <div className="w-12 h-12 rounded-2xl bg-surfaceMuted text-mutedForeground flex items-center justify-center mx-auto">
        <Icon className="w-6 h-6" />
      </div>
      <Badge tone="neutral">Sắp ra mắt</Badge>
      <h2 className="font-heading text-xl font-bold text-foreground">{title}</h2>
      <p className="text-sm text-mutedForeground max-w-md mx-auto leading-relaxed">{description}</p>
      <div className="pt-2 flex flex-wrap justify-center gap-2">
        <Link to="/student/exams" className="btn btn-primary">
          <span>Về danh sách thi</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
        <Link to="/student/practice" className="btn btn-secondary">
          <span>Sang luyện tập</span>
        </Link>
      </div>
    </Card>
  </div>
);

export const StudentPortal: React.FC<StudentPortalProps> = (props) => {
  const [selectedSchool, setSelectedSchool] = useState<string>('all');
  const [joinedSchools, setJoinedSchools] = useState<SchoolContextOption[]>([]);

  useEffect(() => {
    let alive = true;
    const loadJoinedSchools = async () => {
      if (!props.currentUser?.id) return;
      const { data: mems } = await supabase
        .from('class_memberships')
        .select('class_id')
        .eq('student_id', props.currentUser.id);
      const classIds = (mems || []).map((m: any) => m.class_id).filter(Boolean);
      if (classIds.length === 0) {
        if (alive) setJoinedSchools([]);
        return;
      }
      const { data: classes } = await supabase
        .from('classrooms')
        .select('*')
        .in('id', classIds);
      if (alive && classes) {
        const list = classes
          .map((c: any) => {
            const name = canonicalSchoolName(c.school);
            return name ? { id: c.school_id || normalizeSchoolKey(name), name } : null;
          })
          .filter(Boolean) as SchoolContextOption[];
        setJoinedSchools(list);
      }
    };
    loadJoinedSchools();
    return () => {
      alive = false;
    };
  }, [props.currentUser?.id]);

  const schoolOptions = useMemo(() => {
    const map = new Map<string, SchoolContextOption>();
    const profileSchool = canonicalSchoolName(props.profile?.school);
    if (profileSchool) {
      const id = props.profile?.school_id || normalizeSchoolKey(profileSchool);
      map.set(normalizeSchoolKey(profileSchool), { id, name: profileSchool });
    }
    joinedSchools.forEach((s) => {
      const key = normalizeSchoolKey(s.name);
      if (key && !map.has(key)) map.set(key, s);
    });
    return Array.from(map.values());
  }, [props.profile?.school, props.profile?.school_id, joinedSchools]);

  const navItems: AppNavItem[] = [
    { to: '/student/exams', label: 'Danh sách thi', mobileLabel: 'Đề thi', icon: BookOpen, mobilePrimary: true },
    { to: '/student/classes', label: 'Lớp học của tôi', mobileLabel: 'Lớp học', icon: Users, mobilePrimary: true },
    { to: '/student/practice', label: 'Luyện tập', mobileLabel: 'Luyện tập', icon: Dumbbell, mobilePrimary: true },
    { to: '/student/leaderboard', label: 'Xếp hạng', mobileLabel: 'Xếp hạng', icon: Trophy, mobilePrimary: true },
    { to: '/student/history', label: 'Lịch sử & Tiến độ', icon: Clock },
    { to: '/student/notebook', label: 'Sổ tay SM-2', icon: BookMarked, badge: 'Sắp mở' },
    { to: '/student/radar', label: 'Phân tích lỗ hổng', icon: Activity, badge: 'Sắp mở' },
    { to: '/student/profile', label: 'Hồ sơ cá nhân', icon: UserCircle },
  ];

  return (
    <AppShell
      roleMode="student"
      brandTitle="YuhQuiz"
      onBrandClick={props.onBackToHome}
      navItems={navItems}
      schoolOptions={schoolOptions}
      selectedSchool={selectedSchool}
      onSelectSchool={setSelectedSchool}
      onSwitchRole={props.onSwitchToTeacher}
      switchRoleLabel="Đổi sang Giáo viên"
      onLogout={props.onLogout}
    >
      <Routes>
        <Route
          path="exams"
          element={
            <ExamList
              {...props}
              section="exams"
              selectedSchoolContext={selectedSchool}
              schoolOptions={schoolOptions}
            />
          }
        />
        <Route
          path="classes"
          element={
            <ExamList
              {...props}
              section="classes"
              selectedSchoolContext={selectedSchool}
              schoolOptions={schoolOptions}
            />
          }
        />
        <Route
          path="history"
          element={
            <ExamList
              {...props}
              section="history"
              selectedSchoolContext={selectedSchool}
              schoolOptions={schoolOptions}
            />
          }
        />
        <Route path="practice" element={<PracticeView />} />
        <Route
          path="leaderboard"
          element={
            <div className="p-4 md:p-8">
              <GlobalLeaderboard defaultRole="student" bare />
            </div>
          }
        />
        <Route
          path="notebook"
          element={
            <RoadmapNotice
              icon={BookMarked}
              title="Sổ tay câu sai SM-2"
              description="Thuật toán lặp lại ngắt quãng SuperMemo-2 đang được hoàn thiện để nhắc bạn ôn tập lại đúng những câu từng làm sai."
            />
          }
        />
        <Route
          path="radar"
          element={
            <RoadmapNotice
              icon={Activity}
              title="Phân tích lỗ hổng kiến thức"
              description="Bản đồ Radar và Heatmap theo chuyên đề đang được phát triển để chỉ ra chính xác mảng kiến thức cần củng cố sau mỗi bài thi."
            />
          }
        />
        <Route
          path="profile"
          element={
            <ProfileView
              profile={props.profile}
              viewMode="student"
              onUpdated={(p) => props.onProfileUpdated?.(p)}
            />
          }
        />
        <Route path="*" element={<Navigate to="/student/exams" replace />} />
      </Routes>
    </AppShell>
  );
};
