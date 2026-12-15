import React, { useEffect, useMemo, useState } from 'react';
import { Routes, Route, Navigate, Link } from 'react-router-dom';
import { UserCircle, BookOpen, Database, Trophy, Users } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { canonicalSchoolName, normalizeSchoolKey } from '../../lib/schools';
import { AppShell, AppNavItem, SchoolContextOption } from '../AppShell';
import { ExamManager } from './ExamManager';
import { ClassroomManager } from './ClassroomManager';
import { ProfileView } from '../ProfileView';
import { QuestionBank } from './QuestionBank';
import { RankBadge } from '../RankBadge';
import { GlobalLeaderboard } from '../GlobalLeaderboard';
import { useMyRank } from '../../hooks/useMyRank';

interface TeacherDashboardProps {
  currentUser?: any;
  profile?: any;
  onProfileUpdated?: (p: any) => void;
  onLogout?: () => void;
  onBackToHome: () => void;
  onPreviewExam: (examId: string) => void;
  onSwitchToStudentView?: () => void;
}

export const TeacherDashboard: React.FC<TeacherDashboardProps> = (props) => {
  const { rank } = useMyRank(props.currentUser?.id, 'teacher');
  const [selectedSchool, setSelectedSchool] = useState<string>('all');
  const [classSchools, setClassSchools] = useState<SchoolContextOption[]>([]);

  const [classReloadTick, setClassReloadTick] = useState(0);

  useEffect(() => {
    let alive = true;
    const loadClassSchools = async () => {
      if (!props.currentUser?.id) return;
      const { data } = await supabase
        .from('classrooms')
        .select('*')
        .eq('teacher_id', props.currentUser.id);
      if (alive && data) {
        const list = data
          .map((c: any) => {
            const name = canonicalSchoolName(c.school);
            return name ? { id: c.school_id || normalizeSchoolKey(name), name } : null;
          })
          .filter(Boolean) as SchoolContextOption[];
        setClassSchools(list);
      }
    };
    loadClassSchools();
    return () => {
      alive = false;
    };
  }, [props.currentUser?.id, classReloadTick]);

  const schoolOptions = useMemo(() => {
    const map = new Map<string, SchoolContextOption>();
    const profileSchool = canonicalSchoolName(props.profile?.school);
    if (profileSchool) {
      const id = props.profile?.school_id || normalizeSchoolKey(profileSchool);
      map.set(normalizeSchoolKey(profileSchool), { id, name: profileSchool });
    }
    classSchools.forEach((s) => {
      const key = normalizeSchoolKey(s.name);
      if (key && !map.has(key)) map.set(key, s);
    });
    return Array.from(map.values());
  }, [props.profile?.school, props.profile?.school_id, classSchools]);

  const navItems: AppNavItem[] = [
    { to: '/teacher/exams', label: 'Quản lý đề thi', mobileLabel: 'Đề thi', icon: BookOpen, mobilePrimary: true },
    { to: '/teacher/classes', label: 'Lớp học', mobileLabel: 'Lớp học', icon: Users, mobilePrimary: true },
    { to: '/teacher/question-bank', label: 'Kho bài tập', mobileLabel: 'Câu hỏi', icon: Database, mobilePrimary: true },
    { to: '/teacher/leaderboard', label: 'Xếp hạng', mobileLabel: 'Xếp hạng', icon: Trophy, mobilePrimary: true },
    { to: '/teacher/profile', label: 'Hồ sơ cá nhân', icon: UserCircle },
  ];

  return (
    <AppShell
      roleMode="teacher"
      userCode={props.profile?.user_code}
      brandTitle="YuhQuiz"
      onBrandClick={props.onBackToHome}
      navItems={navItems}
      schoolOptions={schoolOptions}
      selectedSchool={selectedSchool}
      onSelectSchool={setSelectedSchool}
      onSwitchRole={props.onSwitchToStudentView}
      switchRoleLabel="Đổi sang Học sinh"
      onLogout={props.onLogout}
      sidebarExtra={(collapsed) =>
        rank ? (
          <Link
            to="/teacher/leaderboard"
            className="w-full h-[54px] px-[21px] border-b border-border/70 flex items-center gap-2.5 hover:bg-surfaceMuted transition-colors whitespace-nowrap overflow-hidden shrink-0"
            title={
              collapsed
                ? `Danh hiệu: ${rank.rank_tier} (${rank.exams_count ?? 0} đề đóng góp)`
                : undefined
            }
          >
            <RankBadge tier={rank.rank_tier} size={26} showLabel={false} />
            {!collapsed && (
              <div className="min-w-0 text-left">
                <p className="text-xs font-semibold text-foreground truncate">{rank.rank_tier}</p>
                <p className="text-[11px] text-mutedForeground tabular-nums">
                  {rank.exams_count ?? 0} đề đã đóng góp
                </p>
              </div>
            )}
          </Link>
        ) : null
      }
    >
      <Routes>
        <Route
          path="exams"
          element={
            <ExamManager
              {...props}
              selectedSchoolContext={selectedSchool}
            />
          }
        />
        <Route
          path="classes"
          element={
            <ClassroomManager
              currentUser={props.currentUser}
              profile={props.profile}
              selectedSchoolContext={selectedSchool}
              onClassesChanged={() => setClassReloadTick((t) => t + 1)}
            />
          }
        />
        <Route path="question-bank" element={<QuestionBank currentUser={props.currentUser} />} />
        <Route
          path="leaderboard"
          element={
            <div className="p-4 md:p-8">
              <GlobalLeaderboard defaultRole="teacher" bare />
            </div>
          }
        />
        <Route
          path="profile"
          element={
            <ProfileView
              profile={props.profile}
              viewMode="teacher"
              onUpdated={(p) => props.onProfileUpdated?.(p)}
            />
          }
        />
        <Route path="*" element={<Navigate to="/teacher/exams" replace />} />
      </Routes>
    </AppShell>
  );
};
