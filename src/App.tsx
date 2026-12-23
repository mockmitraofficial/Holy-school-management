import { useCallback, useEffect, useState } from 'react';
import { Bot } from 'lucide-react';
import type { DashboardSummary, StudentWithMetrics } from '../shared/types';
import { api, getStoredToken, setStoredToken } from './utils/api';
import { useTheme } from './hooks/useTheme';
import { AppShell, type NavSection } from './components/AppShell';
import { LoginScreen } from './components/LoginScreen';
import { HomeDashboard } from './components/HomeDashboard';
import { StudentsView } from './components/StudentsView';
import { StudentProfileView } from './components/StudentProfileView';
import { AttendanceView } from './components/AttendanceView';
import { AIAssistantView } from './components/AIAssistantView';
import { ReportsView } from './components/ReportsView';
import { StudentFormModal } from './components/StudentFormModal';
import { ConfirmDialog } from './components/ConfirmDialog';
import { ToastBanner, type ToastState } from './components/ToastBanner';
import { OfflineIndicator } from './components/OfflineIndicator';

export default function App() {
  const { theme, toggleTheme } = useTheme();
  const [authChecked, setAuthChecked] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);

  const [section, setSection] = useState<NavSection>('home');
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [pendingAIPrompt, setPendingAIPrompt] = useState<string | null>(null);

  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [students, setStudents] = useState<StudentWithMetrics[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [refreshSignal, setRefreshSignal] = useState(0);

  const [studentModalOpen, setStudentModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<StudentWithMetrics | null>(null);
  const [deletingStudent, setDeletingStudent] = useState<StudentWithMetrics | null>(null);
  const [resetDialogOpen, setResetDialogOpen] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  const notify = useCallback((message: string, tone: 'success' | 'error' = 'success') => {
    setToast({ id: Date.now(), message, tone });
  }, []);

  const refreshData = useCallback(async (toastMsg?: string) => {
    setLoadingData(true);
    try {
      const [dashRes, stuRes] = await Promise.all([api.getDashboard(), api.getStudents()]);
      setSummary(dashRes);
      setStudents(stuRes.students);
      setRefreshSignal((n) => n + 1);
      if (toastMsg) notify(toastMsg, 'success');
    } catch (err) {
      const status = (err as { status?: number }).status;
      if (status === 401) {
        setStoredToken(null);
        setAuthenticated(false);
      } else {
        notify(err instanceof Error ? err.message : 'Unable to sync Class 9-A data.', 'error');
      }
    } finally {
      setLoadingData(false);
    }
  }, [notify]);

  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      setAuthChecked(true);
      return;
    }
    api
      .verifySession()
      .then((res) => {
        setAuthenticated(res.authenticated);
        if (!res.authenticated) setStoredToken(null);
      })
      .catch(() => {
        setStoredToken(null);
        setAuthenticated(false);
      })
      .finally(() => setAuthChecked(true));
  }, []);

  useEffect(() => {
    if (authenticated) {
      refreshData();
    }
  }, [authenticated, refreshData]);

  const handleNavigate = (next: NavSection) => {
    setSection(next);
    if (next !== 'students') setSelectedStudentId(null);
  };

  const handleOpenStudent = (studentId: string) => {
    setSelectedStudentId(studentId);
    setSection('students');
  };

  const handleLaunchAI = (prompt?: string) => {
    if (prompt) setPendingAIPrompt(prompt);
    setSelectedStudentId(null);
    setSection('ai');
  };

  const handleSaveStudent = async (payload: Parameters<typeof api.createStudent>[0]) => {
    if (editingStudent) {
      await api.updateStudent(editingStudent.id, payload);
      await refreshData(`Updated ${payload.name}.`);
    } else {
      await api.createStudent(payload);
      await refreshData(`Added ${payload.name} to Class 9-A.`);
    }
    setEditingStudent(null);
  };

  const handleConfirmDeleteStudent = async () => {
    if (!deletingStudent) return;
    setActionBusy(true);
    try {
      await api.deleteStudent(deletingStudent.id);
      if (selectedStudentId === deletingStudent.id) setSelectedStudentId(null);
      notify(`Deleted ${deletingStudent.name}.`, 'success');
      setDeletingStudent(null);
      await refreshData();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to delete student.', 'error');
    } finally {
      setActionBusy(false);
    }
  };

  const handleConfirmReset = async () => {
    setActionBusy(true);
    try {
      await api.resetDemoData();
      setSelectedStudentId(null);
      setResetDialogOpen(false);
      await refreshData('Class 9-A demo data has been reset.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to reset demo data.', 'error');
    } finally {
      setActionBusy(false);
    }
  };

  const handleLogout = async () => {
    await api.logout();
    setAuthenticated(false);
    setSummary(null);
    setStudents([]);
    setSelectedStudentId(null);
    setSection('home');
  };

  if (!authChecked) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F5F6F8] dark:bg-[#14161B]">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-[#2563EB] border-t-transparent" />
      </div>
    );
  }

  if (!authenticated) {
    return (
      <>
        <LoginScreen
          theme={theme}
          onToggleTheme={toggleTheme}
          onSuccess={() => setAuthenticated(true)}
        />
        <OfflineIndicator />
      </>
    );
  }

  const headerMeta: Record<NavSection, { title: string; subtitle: string }> = {
    home: { title: 'Class 9-A Overview', subtitle: summary ? `Updated live · ${summary.date}` : 'Loading class snapshot...' },
    ai: { title: 'AI Assistant', subtitle: 'Natural language control over Class 9-A records' },
    students: {
      title: selectedStudentId ? 'Student Profile' : 'Students',
      subtitle: selectedStudentId
        ? 'Complete academic, attendance, behaviour, and fee record'
        : `${students.length} students enrolled in Class 9-A`,
    },
    attendance: { title: 'Attendance', subtitle: 'Daily roll call & low-attendance watchlist' },
    reports: { title: 'Reports & Analysis', subtitle: 'Live insights, charts, and CSV export' },
  };

  const headerAction =
    section !== 'ai' ? (
      <button
        type="button"
        onClick={() => handleLaunchAI()}
        className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-blue-700 whitespace-nowrap shrink-0"
      >
        <Bot className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="hidden sm:inline">AI Assistant</span>
        <span className="sm:hidden">AI</span>
      </button>
    ) : undefined;

  return (
    <>
      <AppShell
        activeSection={section}
        onNavigate={handleNavigate}
        theme={theme}
        onToggleTheme={toggleTheme}
        onLogout={handleLogout}
        onResetDemo={() => setResetDialogOpen(true)}
        title={headerMeta[section].title}
        subtitle={headerMeta[section].subtitle}
        headerAction={headerAction}
      >
        {section === 'home' && (
          <HomeDashboard
            summary={summary}
            loading={loadingData && !summary}
            theme={theme}
            onOpenStudent={handleOpenStudent}
            onLaunchAI={handleLaunchAI}
            onNavigateAttendance={() => handleNavigate('attendance')}
            onNavigateReports={() => handleNavigate('reports')}
          />
        )}

        {section === 'ai' && (
          <AIAssistantView
            summary={summary}
            initialPrompt={pendingAIPrompt}
            onConsumeInitialPrompt={() => setPendingAIPrompt(null)}
            onOpenStudent={handleOpenStudent}
            onDataChanged={refreshData}
          />
        )}

        {section === 'students' && !selectedStudentId && (
          <StudentsView
            students={students}
            loading={loadingData && students.length === 0}
            onOpenStudent={handleOpenStudent}
            onAddClick={() => {
              setEditingStudent(null);
              setStudentModalOpen(true);
            }}
            onEditStudent={(stu) => {
              setEditingStudent(stu);
              setStudentModalOpen(true);
            }}
            onDeleteStudent={(stu) => setDeletingStudent(stu)}
          />
        )}

        {section === 'students' && selectedStudentId && (
          <StudentProfileView
            studentId={selectedStudentId}
            theme={theme}
            refreshSignal={refreshSignal}
            onBack={() => setSelectedStudentId(null)}
            onEditStudent={(stu) => {
              setEditingStudent(stu);
              setStudentModalOpen(true);
            }}
            onDeleteStudent={(stu) => setDeletingStudent(stu)}
            onAskAIAboutStudent={(name) => handleLaunchAI(`${name} ka complete profile dikhao`)}
            onDataChanged={refreshData}
          />
        )}

        {section === 'attendance' && (
          <AttendanceView
            students={students}
            onOpenStudent={handleOpenStudent}
            onDataChanged={refreshData}
          />
        )}

        {section === 'reports' && (
          <ReportsView
            theme={theme}
            refreshSignal={refreshSignal}
            onOpenStudent={handleOpenStudent}
          />
        )}
      </AppShell>

      <StudentFormModal
        open={studentModalOpen}
        initialStudent={editingStudent}
        onClose={() => {
          setStudentModalOpen(false);
          setEditingStudent(null);
        }}
        onSave={handleSaveStudent}
      />

      <ConfirmDialog
        open={Boolean(deletingStudent)}
        title={`Delete ${deletingStudent?.name ?? 'student'}?`}
        description="This permanently removes the student along with their attendance history, marks, observations, complaints, and fee records from Class 9-A."
        confirmLabel="Delete Student"
        loading={actionBusy}
        onCancel={() => setDeletingStudent(null)}
        onConfirm={handleConfirmDeleteStudent}
      />

      <ConfirmDialog
        open={resetDialogOpen}
        title="Reset Class 9-A demo data?"
        description="This restores the initial 16 fictional Class 9th students, attendance logs, marks, observations, complaints, and fees."
        confirmLabel="Reset Demo Data"
        destructive={false}
        loading={actionBusy}
        onCancel={() => setResetDialogOpen(false)}
        onConfirm={handleConfirmReset}
      />

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
      <OfflineIndicator />
    </>
  );
}
