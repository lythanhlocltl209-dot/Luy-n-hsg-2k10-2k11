import { useCallback, useEffect, useMemo, useState } from 'react';
import { AdminPanel } from './components/AdminPanel';
import { ExamWorkspace } from './components/ExamWorkspace';
import { LoginView } from './components/LoginView';
import { PrintView } from './components/PrintView';
import { WatermarkLayer } from './components/WatermarkLayer';
import {
  ExamPaper,
  PrintLayoutMode,
  StudentExamProgress,
  UserAccount,
  WatermarkConfig,
} from './types';
import {
  loadActiveExamId,
  loadExams,
  loadSessionUserId,
  loadStudentProgress,
  loadUsers,
  loadWatermark,
  saveActiveExamId,
  saveExams,
  saveSessionUserId,
  saveStudentProgress,
  saveUsers,
  saveWatermark,
} from './utils/storage';

type AppRoute = 'workspace' | 'admin' | 'print';

export default function App() {
  const [users, setUsers] = useState<UserAccount[]>(() => loadUsers());
  const [sessionUserId, setSessionUserId] = useState<string | null>(() =>
    loadSessionUserId()
  );
  const [exams, setExams] = useState<ExamPaper[]>(() => loadExams());
  const [activeExamId, setActiveExamId] = useState<string>(() =>
    loadActiveExamId(loadExams())
  );
  const [watermark, setWatermark] = useState<WatermarkConfig>(() =>
    loadWatermark()
  );
  const [route, setRoute] = useState<AppRoute>('workspace');
  const [printMode, setPrintMode] = useState<PrintLayoutMode>(
    'exam-with-answers'
  );

  // Determine current logged-in user (and kick out if account became locked)
  const currentUser = useMemo(() => {
    if (!sessionUserId) return null;
    const found = users.find((u) => u.id === sessionUserId);
    if (!found || found.status === 'locked') return null;
    return found;
  }, [sessionUserId, users]);

  const activeExam = useMemo(() => {
    return exams.find((e) => e.id === activeExamId) ?? exams[0];
  }, [exams, activeExamId]);

  const [progress, setProgress] = useState<StudentExamProgress>(() => {
    const initExams = loadExams();
    const initExamId = loadActiveExamId(initExams);
    const initExam = initExams.find((e) => e.id === initExamId) ?? initExams[0];
    const initUsers = loadUsers();
    const initUid = loadSessionUserId();
    const initUser = initUsers.find((u) => u.id === initUid);
    return loadStudentProgress(
      initUser?.username ?? 'guest',
      initExam.id,
      initExam.durationMinutes
    );
  });

  // Reload per-student progress when switching user or exam
  useEffect(() => {
    if (!currentUser || !activeExam) return;
    setProgress(
      loadStudentProgress(
        currentUser.username,
        activeExam.id,
        activeExam.durationMinutes
      )
    );
  }, [currentUser?.username, activeExam?.id]);

  const handleLoginSuccess = (user: UserAccount) => {
    setSessionUserId(user.id);
    saveSessionUserId(user.id);
    setRoute('workspace');
  };

  const handleLogout = () => {
    setSessionUserId(null);
    saveSessionUserId(null);
    setRoute('workspace');
  };

  const handleSelectExam = (id: string) => {
    setActiveExamId(id);
    saveActiveExamId(id);
  };

  const handleUpdateProgress = useCallback(
    (next: StudentExamProgress) => {
      setProgress(next);
      if (currentUser && activeExam) {
        saveStudentProgress(currentUser.username, activeExam.id, next);
      }
    },
    [currentUser, activeExam]
  );

  const handleAddExam = (exam: ExamPaper) => {
    setExams((prev) => {
      const next = [exam, ...prev];
      saveExams(next);
      return next;
    });
  };

  const handleUpdateExam = (updated: ExamPaper) => {
    setExams((prev) => {
      const next = prev.map((e) => (e.id === updated.id ? updated : e));
      saveExams(next);
      return next;
    });
  };

  const handleDeleteExam = (id: string) => {
    setExams((prev) => {
      if (prev.length <= 1) return prev;
      const next = prev.filter((e) => e.id !== id);
      saveExams(next);
      if (activeExamId === id) {
        setActiveExamId(next[0].id);
        saveActiveExamId(next[0].id);
      }
      return next;
    });
  };

  const handleUpdateUsers = (nextUsers: UserAccount[]) => {
    setUsers(nextUsers);
    saveUsers(nextUsers);
  };

  const handleUpdateWatermark = (config: WatermarkConfig): boolean => {
    const ok = saveWatermark(config);
    if (ok) {
      setWatermark(config);
    }
    return ok;
  };

  const handleOpenPrint = (mode: PrintLayoutMode) => {
    setPrintMode(mode);
    setRoute('print');
  };

  // Dedicated Print view (renders its own clean A4 sheet & watermark)
  if (currentUser && route === 'print' && activeExam) {
    return (
      <PrintView
        exam={activeExam}
        watermark={watermark}
        initialMode={printMode}
        onClose={() => setRoute('workspace')}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#F4FAFC] text-[#0F172A] relative overflow-x-clip">
      {/* Persistent centered Song Ngư – LTL watermark behind all content */}
      <WatermarkLayer config={watermark} />

      {!currentUser ? (
        <LoginView
          users={users}
          watermark={watermark}
          onLoginSuccess={handleLoginSuccess}
        />
      ) : route === 'admin' && currentUser.role === 'admin' ? (
        <AdminPanel
          currentUser={currentUser}
          exams={exams}
          activeExamId={activeExam.id}
          users={users}
          watermark={watermark}
          onSelectExam={handleSelectExam}
          onAddExam={handleAddExam}
          onUpdateExam={handleUpdateExam}
          onDeleteExam={handleDeleteExam}
          onUpdateUsers={handleUpdateUsers}
          onUpdateWatermark={handleUpdateWatermark}
          onBackToExam={() => setRoute('workspace')}
        />
      ) : (
        <ExamWorkspace
          user={currentUser}
          exams={exams}
          activeExam={activeExam}
          progress={progress}
          onSelectExam={handleSelectExam}
          onUpdateProgress={handleUpdateProgress}
          onOpenPrint={handleOpenPrint}
          onOpenAdmin={() => setRoute('admin')}
          onLogout={handleLogout}
        />
      )}
    </div>
  );
}
