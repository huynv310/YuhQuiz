import React, { useEffect, useMemo, useState } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import {
  UserCircle,
  Dumbbell,
  BookOpen,
  Trophy,
  Users,
  Clock,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { canonicalSchoolName, normalizeSchoolKey } from '../../lib/schools';
import { AppShell, AppNavItem, SchoolContextOption } from '../AppShell';
import { ExamList } from './ExamList';
import { ProfileView } from '../ProfileView';
import { PracticeView } from './PracticeView';
import { GlobalLeaderboard } from '../GlobalLeaderboard';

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
