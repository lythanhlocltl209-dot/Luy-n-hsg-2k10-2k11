import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { AdminPanel } from './components/AdminPanel';
import { ExamWorkspace } from './components/ExamWorkspace';
import { KsclRoomView } from './components/KsclRoomView';
import { LibraryHubView } from './components/LibraryHubView';
import { LoginView } from './components/LoginView';
import { PrintView } from './components/PrintView';
import { TopicBankView } from './components/TopicBankView';
import { WatermarkLayer } from './components/WatermarkLayer';
import { auth, isFirebaseConfigured } from './lib/firebase';
import {
  createCloudUserAccount,
  deleteCloudUserProfile,
  deleteExamFromCloud,
  fetchExamSolutionsFromCloud,
  mergeSolutionsIntoExam,
  registerCloudStudent,
  saveExamToCloud,
  saveSubmissionToCloud,
  signInCloudWithUsername,
  signOutCloud,
  subscribeAllSubmissionsCloud,
  subscribeCurrentUserProfile,
  subscribeExamsCloud,
  subscribeSignupDefaultStatusCloud,
  subscribeUsersCloud,
  subscribeUserSubmissionsCloud,
  updateCloudUserStatus,
  updateExamMetaInCloud,
  updateSignupDefaultStatusCloud,
} from './services/cloudSync';
import {
  entryToStubPaper,
  fetchManifest,
  getCachedPaper,
  loadStaticPaper,
  setCachedPaper,
  sortPapersStrict,
} from './services/dataCatalog';
import {
  deleteKsclExamCloud,
  fetchStaticKsclExams,
  loadAllKsclProgressLocal,
  loadAllKsclSubmissionsLocal,
  loadKsclExamsLocal,
  mergeKsclExams,
  saveKsclExamCloud,
  saveKsclProgressLocal,
  saveKsclSubmissionCloud,
  sortKsclExams,
  subscribeAllKsclSubmissionsCloud,
  subscribeKsclExamsCloud,
  subscribeUserKsclSubmissionsCloud,
} from './services/ksclSync';
import {
  AccountStatus,
  ContentCategory,
  ExamPaper,
  KsclExam,
  KsclSubmissionRecord,
  PrintLayoutMode,
  StudentExamProgress,
  SubmissionRecord,
  ThemeMode,
  UserAccount,
  UserRole,
  WatermarkConfig,
} from './types';
import { getExamScheduleState } from './utils/schedule';
import {
  cleanupLegacyHardcodedStorage,
  loadActiveExamId,
  loadAllLocalSubmissions,
  loadAllProgressForUser,
  loadCustomExams,
  loadCustomPracticeSets,
  loadDeletedStaticIds,
  loadMetaOverrides,
  loadSessionUserId,
  loadSignupDefaultStatus,
  loadStudentProgress,
  loadTheme,
  loadUsers,
  loadWatermark,
  markStaticDeleted,
  saveActiveExamId,
  saveCustomExams,
  saveCustomPracticeSets,
  saveMetaOverride,
  saveSessionUserId,
  saveSignupDefaultStatus,
  saveStudentProgress,
  saveTheme,
  saveUsers,
  saveWatermark,
} from './utils/storage';

type AppRoute = 'hub' | 'workspace' | 'bank' | 'admin' | 'print' | 'kscl';

const DEEP_LINK_KEY = 'ltl_pending_deep_link_v1';

interface PendingDeepLink {
  category: ContentCategory;
  id: string;
}

function readDeepLinkFromUrl(): PendingDeepLink | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const examId = params.get('exam')?.trim();
    if (examId) return { category: 'exam', id: examId };
    const practiceId = params.get('practice')?.trim();
    if (practiceId) return { category: 'practice', id: practiceId };
  } catch {
    // Ignore malformed query string
  }
  return null;
}

function makeEmptyProgress(defaultMinutes: number): StudentExamProgress {
  return {
    done: [],
    flagged: [],
    notes: {},
    selfGrade: {},
    understanding: {},
    tabSwitchCount: 0,
    submitted: false,
    remainingSeconds: Math.max(0, defaultMinutes) * 60,
    elapsedSeconds: 0,
  };
}

function applyOverrides(
  paper: ExamPaper,
  overrides: ReturnType<typeof loadMetaOverrides>
): ExamPaper {
  const ov = overrides[paper.id];
  if (!ov) return paper;
  return {
    ...paper,
    mode: ov.mode ?? paper.mode,
    answersUnlocked:
      ov.answersUnlocked !== undefined ? ov.answersUnlocked : paper.answersUnlocked,
    autoUnlockAfterClose:
      ov.autoUnlockAfterClose !== undefined
        ? ov.autoUnlockAfterClose
        : paper.autoUnlockAfterClose,
    startTime: ov.startTime !== undefined ? ov.startTime : paper.startTime,
    endTime: ov.endTime !== undefined ? ov.endTime : paper.endTime,
  };
}

export default function App() {
  // Clean up bloated legacy v1 hardcoded exam blobs once on boot
  useEffect(() => {
    cleanupLegacyHardcodedStorage();
  }, []);

  const [users, setUsers] = useState<UserAccount[]>(() =>
    isFirebaseConfigured ? [] : loadUsers()
  );
  const [sessionUserId, setSessionUserId] = useState<string | null>(() =>
    isFirebaseConfigured ? null : loadSessionUserId()
  );
  const [cloudUser, setCloudUser] = useState<UserAccount | null>(null);
  const [authUid, setAuthUid] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [signupDefaultStatus, setSignupDefaultStatus] = useState<AccountStatus>(
    () => loadSignupDefaultStatus()
  );
  const suppressAuthListenerRef = useRef(false);

  // Catalog state: lightweight stubs from public/data/manifest.json + custom/cloud items
  const [exams, setExams] = useState<ExamPaper[]>([]);
  const [practiceSets, setPracticeSets] = useState<ExamPaper[]>([]);
  const [catalogLoaded, setCatalogLoaded] = useState(false);

  const [activeExamId, setActiveExamId] = useState<string>('');
  const [activePracticeId, setActivePracticeId] = useState<string>('');

  const [loadingPaperId, setLoadingPaperId] = useState<string | null>(null);
  const [loadPaperError, setLoadPaperError] = useState<string | null>(null);

  const [watermark, setWatermark] = useState<WatermarkConfig>(() =>
    loadWatermark()
  );
  const [theme, setTheme] = useState<ThemeMode>(() => loadTheme());
  const [route, setRoute] = useState<AppRoute>('hub');
  const [libraryTab, setLibraryTab] = useState<ContentCategory>('exam');
  const [workspaceCategory, setWorkspaceCategory] =
    useState<ContentCategory>('exam');
  const [printMode, setPrintMode] = useState<PrintLayoutMode>(
    'exam-with-answers'
  );

  const [cloudSubmissions, setCloudSubmissions] = useState<SubmissionRecord[]>(
    []
  );
  // Independent Room 3: Khảo sát chất lượng (KSCL) state
  const [staticKsclExams, setStaticKsclExams] = useState<KsclExam[]>([]);
  const [customKsclExams, setCustomKsclExams] = useState<KsclExam[]>(() =>
    isFirebaseConfigured ? [] : loadKsclExamsLocal()
  );
  const ksclExams = useMemo(
    () => mergeKsclExams(staticKsclExams, customKsclExams),
    [staticKsclExams, customKsclExams]
  );
  const [ksclProgressMap, setKsclProgressMap] = useState<
    Record<string, StudentExamProgress>
  >({});
  const [ksclSubmissions, setKsclSubmissions] = useState<KsclSubmissionRecord[]>(
    []
  );
  const [ksclPrintTarget, setKsclPrintTarget] = useState<KsclExam | null>(null);
  const deepLinkAppliedRef = useRef(false);

  // Capture ?exam=<id> / ?practice=<id> deep links immediately on mount
  useEffect(() => {
    const link = readDeepLinkFromUrl();
    if (link) {
      try {
        sessionStorage.setItem(DEEP_LINK_KEY, JSON.stringify(link));
      } catch {
        // Ignore storage errors
      }
    }
  }, []);

  // Sync Tailwind v4 `.dark` class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    saveTheme(theme);
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  // Load static Drive manifest catalog (lightweight — zero localStorage bloat)
  useEffect(() => {
    let cancelled = false;
    fetchManifest()
      .then((entries) => {
        if (cancelled) return;
        const deleted = new Set(loadDeletedStaticIds());
        const overrides = loadMetaOverrides();
        const customExams = loadCustomExams();
        const customPractice = loadCustomPracticeSets();

        const staticExamStubs = entries
          .filter((e) => e.category === 'exam' && !deleted.has(e.id))
          .map((e) => applyOverrides(entryToStubPaper(e), overrides));
        const staticPracticeStubs = entries
          .filter((e) => e.category === 'practice' && !deleted.has(e.id))
          .map((e) => applyOverrides(entryToStubPaper(e), overrides));

        // Prefer fresh static manifest files over stale localStorage copies sharing the same id
        const staticExamIds = new Set(staticExamStubs.map((s) => s.id));
        const staticPracticeIds = new Set(staticPracticeStubs.map((s) => s.id));

        const mergedExams = sortPapersStrict(
          [
            ...staticExamStubs,
            ...customExams.filter((e) => !staticExamIds.has(e.id)),
          ],
          'exam'
        );
        const mergedPractice = sortPapersStrict(
          [
            ...staticPracticeStubs,
            ...customPractice.filter((p) => !staticPracticeIds.has(p.id)),
          ],
          'practice'
        );

        setExams(mergedExams);
        setPracticeSets(mergedPractice);
        setActiveExamId((prev) => prev || loadActiveExamId(mergedExams));
        setActivePracticeId((prev) => prev || mergedPractice[0]?.id || '');
        setCatalogLoaded(true);
      })
      .catch((err) => {
        console.error('Lỗi tải danh mục đề thi:', err);
        setCatalogLoaded(true);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // Auto-load bundled KSCL exams from public/data/kscl/manifest.json (isolated from Kho đề & Kho luyện tập)
  useEffect(() => {
    let cancelled = false;
    fetchStaticKsclExams()
      .then((items) => {
        if (!cancelled) setStaticKsclExams(items);
      })
      .catch(() => {
        if (!cancelled) setStaticKsclExams([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Sync teacher signup approval policy (settings/auth) when Firebase is configured
  useEffect(() => {
    if (!isFirebaseConfigured) return;
    return subscribeSignupDefaultStatusCloud((status) => {
      setSignupDefaultStatus(status);
      saveSignupDefaultStatus(status);
    });
  }, []);

  // Firebase Auth session listener (defers during active login/signup to avoid premature kick-out)
  useEffect(() => {
    if (!isFirebaseConfigured || !auth) return;
    return onAuthStateChanged(auth, (fbUser) => {
      if (suppressAuthListenerRef.current) return;
      if (!fbUser) {
        setAuthUid(null);
        setCloudUser(null);
        return;
      }
      setAuthUid(fbUser.uid);
    });
  }, []);

  // Real-time Firestore profile & account lock listener
  useEffect(() => {
    if (!isFirebaseConfigured || !authUid) return;
    return subscribeCurrentUserProfile(
      authUid,
      (profile) => {
        setCloudUser(profile);
        setAuthNotice(null);
      },
      (message) => {
        setAuthNotice(message);
        setCloudUser(null);
        setAuthUid(null);
        signOutCloud().catch(() => {});
        setRoute('hub');
      }
    );
  }, [authUid]);

  // Active authenticated user (Cloud or localStorage fallback)
  const currentUser = useMemo(() => {
    if (isFirebaseConfigured) {
      return cloudUser;
    }
    if (!sessionUserId) return null;
    const found = users.find((u) => u.id === sessionUserId);
    if (!found || found.status === 'locked') return null;
    return found;
  }, [cloudUser, sessionUserId, users]);

  // Sync Firestore collections when Firebase is configured & signed in
  useEffect(() => {
    if (!isFirebaseConfigured || !currentUser) return;
    const unsubs: Array<() => void> = [];

    unsubs.push(
      subscribeExamsCloud((cloudItems) => {
        if (cloudItems.length === 0) return;
        setExams((prev) => {
          const cloudExamMap = new Map(
            cloudItems.filter((i) => i.category === 'exam').map((i) => [i.id, i])
          );
          const merged = prev.map((p) => {
            const c = cloudExamMap.get(p.id);
            if (!c) return p;
            cloudExamMap.delete(p.id);
            const mergedBase =
              !p.isStatic && p.questions.length === 0 && c.questions.length > 0
                ? {
                    ...c,
                    mode: c.mode,
                    answersUnlocked: c.answersUnlocked,
                    autoUnlockAfterClose: c.autoUnlockAfterClose,
                    startTime: c.startTime,
                    endTime: c.endTime,
                    headerMeta: c.headerMeta ?? p.headerMeta,
                  }
                : {
                    ...p,
                    mode: c.mode,
                    answersUnlocked: c.answersUnlocked,
                    autoUnlockAfterClose: c.autoUnlockAfterClose,
                    startTime: c.startTime,
                    endTime: c.endTime,
                    headerMeta: c.headerMeta ?? p.headerMeta,
                  };
            return mergedBase;
          });
          return sortPapersStrict(
            [...merged, ...Array.from(cloudExamMap.values())],
            'exam'
          );
        });

        setPracticeSets((prev) => {
          const cloudPracMap = new Map(
            cloudItems
              .filter((i) => i.category === 'practice')
              .map((i) => [i.id, i])
          );
          const merged = prev.map((p) => {
            const c = cloudPracMap.get(p.id);
            if (!c) return p;
            cloudPracMap.delete(p.id);
            return {
              ...p,
              mode: c.mode,
              answersUnlocked: c.answersUnlocked,
              autoUnlockAfterClose: c.autoUnlockAfterClose,
              startTime: c.startTime,
              endTime: c.endTime,
              headerMeta: c.headerMeta ?? p.headerMeta,
            };
          });
          return sortPapersStrict(
            [...merged, ...Array.from(cloudPracMap.values())],
            'practice'
          );
        });
      })
    );

    if (currentUser.role === 'admin') {
      unsubs.push(subscribeUsersCloud(setUsers));
      unsubs.push(subscribeAllSubmissionsCloud(setCloudSubmissions));
      unsubs.push(subscribeAllKsclSubmissionsCloud(setKsclSubmissions));
    }

    unsubs.push(
      subscribeKsclExamsCloud(currentUser.role === 'admin', setCustomKsclExams)
    );

    return () => {
      unsubs.forEach((fn) => fn());
    };
  }, [currentUser]);

  // Lazy-load helper for static Drive JSON files (cached in RAM Map)
  const ensurePaperLoaded = useCallback(
    async (paper: ExamPaper): Promise<ExamPaper> => {
      if (
        paper.questions.length > 0 &&
        paper.isLoaded &&
        (paper.isStatic || paper.solutionsLoaded || !isFirebaseConfigured)
      ) {
        return paper;
      }

      const cached = getCachedPaper(paper.id);
      if (
        cached &&
        cached.questions.length > 0 &&
        (cached.isStatic || cached.solutionsLoaded || !isFirebaseConfigured)
      ) {
        const synced: ExamPaper = {
          ...cached,
          mode: paper.mode,
          answersUnlocked: paper.answersUnlocked,
          autoUnlockAfterClose: paper.autoUnlockAfterClose,
          startTime: paper.startTime,
          endTime: paper.endTime,
          headerMeta: paper.headerMeta ?? cached.headerMeta,
        };
        if (paper.category === 'practice') {
          setPracticeSets((prev) => prev.map((p) => (p.id === synced.id ? synced : p)));
        } else {
          setExams((prev) => prev.map((e) => (e.id === synced.id ? synced : e)));
        }
        return synced;
      }

      if (paper.isStatic && paper.file) {
        const full = await loadStaticPaper(paper);
        setCachedPaper(full);
        if (paper.category === 'practice') {
          setPracticeSets((prev) => prev.map((p) => (p.id === full.id ? full : p)));
        } else {
          setExams((prev) => prev.map((e) => (e.id === full.id ? full : e)));
        }
        return full;
      }

      // Non-static Cloud exam: try loading solutions if unlocked/admin/submitted
      if (isFirebaseConfigured) {
        const solData = await fetchExamSolutionsFromCloud(paper.id);
        if (solData) {
          const merged = mergeSolutionsIntoExam(paper, solData);
          setCachedPaper(merged);
          if (paper.category === 'practice') {
            setPracticeSets((prev) =>
              prev.map((p) => (p.id === merged.id ? merged : p))
            );
          } else {
            setExams((prev) =>
              prev.map((e) => (e.id === merged.id ? merged : e))
            );
          }
          return merged;
        }
      }

      return paper;
    },
    []
  );

  const activeExam = useMemo(
    () => exams.find((e) => e.id === activeExamId) ?? exams[0],
    [exams, activeExamId]
  );

  const activePractice = useMemo(
    () =>
      practiceSets.find((p) => p.id === activePracticeId) ?? practiceSets[0],
    [practiceSets, activePracticeId]
  );

  const [examProgressMap, setExamProgressMap] = useState<
    Record<string, StudentExamProgress>
  >({});
  const [practiceProgressMap, setPracticeProgressMap] = useState<
    Record<string, StudentExamProgress>
  >({});

  // Load progress from localStorage when user or catalog changes
  useEffect(() => {
    if (!currentUser) return;
    setExamProgressMap(
      loadAllProgressForUser(currentUser.username, exams, 'exam')
    );
  }, [currentUser?.username, exams.length]);

  useEffect(() => {
    if (!currentUser) return;
    setPracticeProgressMap(
      loadAllProgressForUser(currentUser.username, practiceSets, 'practice')
    );
  }, [currentUser?.username, practiceSets.length]);

  // Real-time student submissions listener from Firestore
  useEffect(() => {
    if (!isFirebaseConfigured || !currentUser?.uid) return;
    const byId = new Map<string, ExamPaper>();
    exams.forEach((e) => byId.set(e.id, e));
    practiceSets.forEach((p) => byId.set(p.id, p));

    return subscribeUserSubmissionsCloud(currentUser.uid, byId, (cloudMap) => {
      setExamProgressMap((prev) => {
        const next = { ...prev };
        exams.forEach((ex) => {
          if (cloudMap[ex.id]) next[ex.id] = cloudMap[ex.id];
        });
        return next;
      });
      setPracticeProgressMap((prev) => {
        const next = { ...prev };
        practiceSets.forEach((pr) => {
          if (cloudMap[pr.id]) next[pr.id] = cloudMap[pr.id];
        });
        return next;
      });
    });
  }, [currentUser?.uid, exams.length, practiceSets.length]);

  // Independent KSCL progress loader (localStorage fallback + Firestore listener)
  useEffect(() => {
    if (!currentUser) return;
    setKsclProgressMap(loadAllKsclProgressLocal(currentUser.username, ksclExams));
  }, [currentUser?.username, ksclExams.length]);

  useEffect(() => {
    if (!isFirebaseConfigured || !currentUser?.uid) return;
    const byId = new Map<string, KsclExam>();
    ksclExams.forEach((e) => byId.set(e.id, e));
    return subscribeUserKsclSubmissionsCloud(
      currentUser.uid,
      byId,
      (cloudMap) => {
        setKsclProgressMap((prev) => ({ ...prev, ...cloudMap }));
      }
    );
  }, [currentUser?.uid, ksclExams.length]);

  const activeWorkspaceItems =
    workspaceCategory === 'practice' ? practiceSets : exams;
  const activeWorkspaceItem =
    workspaceCategory === 'practice' ? activePractice : activeExam;
  const activeWorkspaceProgressMap =
    workspaceCategory === 'practice' ? practiceProgressMap : examProgressMap;

  const activeWorkspaceProgress: StudentExamProgress = useMemo(() => {
    if (!activeWorkspaceItem) {
      return makeEmptyProgress(180);
    }
    return (
      activeWorkspaceProgressMap[activeWorkspaceItem.id] ??
      loadStudentProgress(
        currentUser?.username ?? 'guest',
        activeWorkspaceItem.id,
        activeWorkspaceItem.durationMinutes,
        workspaceCategory
      )
    );
  }, [
    activeWorkspaceItem,
    activeWorkspaceProgressMap,
    currentUser?.username,
    workspaceCategory,
  ]);

  // Trigger lazy fetch whenever user enters workspace/print for an unloaded paper
  useEffect(() => {
    if (
      !currentUser ||
      !activeWorkspaceItem ||
      (route !== 'workspace' && route !== 'print')
    ) {
      return;
    }
    if (
      activeWorkspaceItem.questions.length > 0 &&
      activeWorkspaceItem.isLoaded &&
      (activeWorkspaceItem.isStatic ||
        activeWorkspaceItem.solutionsLoaded ||
        !isFirebaseConfigured)
    ) {
      setLoadPaperError(null);
      return;
    }
    let cancelled = false;
    setLoadingPaperId(activeWorkspaceItem.id);
    setLoadPaperError(null);

    ensurePaperLoaded(activeWorkspaceItem)
      .catch((err: any) => {
        if (!cancelled) {
          setLoadPaperError(
            err?.message ?? 'Không thể tải dữ liệu đề bài. Vui lòng thử lại.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingPaperId(null);
      });

    return () => {
      cancelled = true;
    };
  }, [currentUser, activeWorkspaceItem?.id, route, ensurePaperLoaded]);

  const handleOpenItem = useCallback(
    (category: ContentCategory, id: string) => {
      setWorkspaceCategory(category);
      setLibraryTab(category);
      if (category === 'practice') {
        setActivePracticeId(id);
      } else {
        setActiveExamId(id);
        saveActiveExamId(id);
      }
      setRoute('workspace');
    },
    []
  );

  // Auto-open pending deep link (?exam=<id> / ?practice=<id>) right after login
  useEffect(() => {
    if (!currentUser || !catalogLoaded || deepLinkAppliedRef.current) return;
    let raw: string | null = null;
    try {
      raw = sessionStorage.getItem(DEEP_LINK_KEY);
    } catch {
      raw = null;
    }
    if (!raw) return;
    try {
      const link = JSON.parse(raw) as PendingDeepLink;
      const list = link.category === 'practice' ? practiceSets : exams;
      const exists = list.some((i) => i.id === link.id);
      if (exists) {
        deepLinkAppliedRef.current = true;
        sessionStorage.removeItem(DEEP_LINK_KEY);
        handleOpenItem(link.category, link.id);
      }
    } catch {
      sessionStorage.removeItem(DEEP_LINK_KEY);
    }
  }, [currentUser, catalogLoaded, exams, practiceSets, handleOpenItem]);

  const handleLoginCloud = async (username: string, password: string) => {
    suppressAuthListenerRef.current = true;
    try {
      const account = await signInCloudWithUsername(username, password);
      setCloudUser(account);
      setAuthUid(account.uid ?? account.id);
      setAuthNotice(null);
      return account;
    } finally {
      suppressAuthListenerRef.current = false;
    }
  };

  const handleRegisterCloud = async (payload: {
    username: string;
    fullName: string;
    password: string;
  }) => {
    suppressAuthListenerRef.current = true;
    try {
      const result = await registerCloudStudent(payload);
      if (result.status === 'active') {
        setCloudUser(result.user);
        setAuthUid(result.user.uid ?? result.user.id);
        setAuthNotice(null);
      } else {
        setCloudUser(null);
        setAuthUid(null);
      }
      return result;
    } finally {
      suppressAuthListenerRef.current = false;
    }
  };

  const handleRegisterLocal = (payload: {
    username: string;
    fullName: string;
    password: string;
  }): { user: UserAccount; status: AccountStatus } => {
    const normalizedUsername = payload.username.trim().toLowerCase();
    if (users.some((u) => u.username.toLowerCase() === normalizedUsername)) {
      throw new Error(
        'Tên đăng nhập này đã có người sử dụng. Vui lòng chọn tên khác.'
      );
    }
    const status: AccountStatus = signupDefaultStatus;
    const created: UserAccount = {
      id: `u-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      username: normalizedUsername,
      fullName: payload.fullName.trim(),
      password: payload.password,
      role: 'student',
      status,
      pendingApproval: status === 'locked',
      createdAt: new Date().toISOString().slice(0, 10),
    };
    const nextUsers = [...users, created];
    setUsers(nextUsers);
    saveUsers(nextUsers);
    return { user: created, status };
  };

  const handleChangeSignupDefaultStatus = async (status: AccountStatus) => {
    setSignupDefaultStatus(status);
    saveSignupDefaultStatus(status);
    if (isFirebaseConfigured) {
      await updateSignupDefaultStatusCloud(status);
    }
  };

  const handleLoginSuccess = (user: UserAccount) => {
    setAuthNotice(null);
    if (!isFirebaseConfigured) {
      setSessionUserId(user.id);
      saveSessionUserId(user.id);
    }
    setLibraryTab('exam');
    setRoute('hub');
  };

  const handleLogout = () => {
    deepLinkAppliedRef.current = false;
    if (isFirebaseConfigured) {
      signOutCloud().catch(() => {});
      setAuthUid(null);
      setCloudUser(null);
    } else {
      setSessionUserId(null);
      saveSessionUserId(null);
    }
    setRoute('hub');
  };

  const handleSelectExam = (id: string) => {
    setActiveExamId(id);
    saveActiveExamId(id);
  };

  const handleSelectPractice = (id: string) => {
    setActivePracticeId(id);
  };

  const handleUpdateProgress = useCallback(
    (category: ContentCategory, itemId: string, next: StudentExamProgress) => {
      if (category === 'practice') {
        setPracticeProgressMap((prev) => ({ ...prev, [itemId]: next }));
      } else {
        setExamProgressMap((prev) => ({ ...prev, [itemId]: next }));
      }
      if (currentUser) {
        saveStudentProgress(currentUser.username, itemId, next, category);
        if (isFirebaseConfigured) {
          const list = category === 'practice' ? practiceSets : exams;
          const target = list.find((i) => i.id === itemId);
          if (target) {
            saveSubmissionToCloud(target, currentUser, next).catch((err) =>
              console.warn('Chưa đồng bộ được bài làm lên Cloud:', err)
            );
          }
        }
      }
    },
    [currentUser, exams, practiceSets]
  );

  const handleUpdateActiveWorkspaceProgress = useCallback(
    (next: StudentExamProgress) => {
      if (activeWorkspaceItem) {
        handleUpdateProgress(workspaceCategory, activeWorkspaceItem.id, next);
      }
    },
    [activeWorkspaceItem, workspaceCategory, handleUpdateProgress]
  );

  // Exam CRUD (Kho đề) — never dump static Drive files into localStorage
  const handleAddExam = async (exam: ExamPaper): Promise<void> => {
    const normalized: ExamPaper = {
      ...exam,
      category: 'exam',
      isStatic: false,
      isLoaded: true,
      solutionsLoaded: true,
    };
    if (isFirebaseConfigured) {
      await saveExamToCloud(normalized);
    }
    setCachedPaper(normalized);
    setExams((prev) => {
      const next = sortPapersStrict(
        [normalized, ...prev.filter((e) => e.id !== normalized.id)],
        'exam'
      );
      if (!isFirebaseConfigured) {
        saveCustomExams(next);
      }
      return next;
    });
  };

  const handleUpdateExam = (updated: ExamPaper) => {
    const normalized: ExamPaper = { ...updated, category: 'exam' };
    if (normalized.questions.length > 0) setCachedPaper(normalized);
    setExams((prev) => {
      const next = sortPapersStrict(
        prev.map((e) => (e.id === normalized.id ? normalized : e)),
        'exam'
      );
      if (normalized.isStatic) {
        saveMetaOverride(normalized.id, {
          mode: normalized.mode,
          answersUnlocked: normalized.answersUnlocked,
          autoUnlockAfterClose: normalized.autoUnlockAfterClose,
          startTime: normalized.startTime,
          endTime: normalized.endTime,
        });
      } else {
        saveCustomExams(next);
      }
      return next;
    });
    if (isFirebaseConfigured) {
      updateExamMetaInCloud(normalized).catch((err) =>
        console.error('Lỗi cập nhật đề trên Cloud:', err)
      );
    }
  };

  const handleDeleteExam = (id: string) => {
    setExams((prev) => {
      if (prev.length <= 1) return prev;
      const target = prev.find((e) => e.id === id);
      const next = prev.filter((e) => e.id !== id);
      if (target?.isStatic) {
        markStaticDeleted(id);
      } else {
        saveCustomExams(next);
      }
      if (activeExamId === id && next[0]) {
        setActiveExamId(next[0].id);
        saveActiveExamId(next[0].id);
      }
      return next;
    });
    if (isFirebaseConfigured) {
      deleteExamFromCloud(id).catch(() => {});
    }
  };

  // Practice CRUD (Kho luyện tập)
  const handleAddPractice = (item: ExamPaper) => {
    const normalized: ExamPaper = {
      ...item,
      category: 'practice',
      isStatic: false,
      isLoaded: true,
    };
    setCachedPaper(normalized);
    setPracticeSets((prev) => {
      const next = sortPapersStrict([normalized, ...prev], 'practice');
      saveCustomPracticeSets(next);
      return next;
    });
    if (isFirebaseConfigured) {
      saveExamToCloud(normalized).catch((err) =>
        console.error('Lỗi lưu bộ luyện tập lên Cloud:', err)
      );
    }
  };

  const handleUpdatePractice = (updated: ExamPaper) => {
    const normalized: ExamPaper = { ...updated, category: 'practice' };
    if (normalized.questions.length > 0) setCachedPaper(normalized);
    setPracticeSets((prev) => {
      const next = sortPapersStrict(
        prev.map((p) => (p.id === normalized.id ? normalized : p)),
        'practice'
      );
      if (normalized.isStatic) {
        saveMetaOverride(normalized.id, {
          mode: normalized.mode,
          answersUnlocked: normalized.answersUnlocked,
          autoUnlockAfterClose: normalized.autoUnlockAfterClose,
          startTime: normalized.startTime,
          endTime: normalized.endTime,
        });
      } else {
        saveCustomPracticeSets(next);
      }
      return next;
    });
    if (isFirebaseConfigured) {
      updateExamMetaInCloud(normalized).catch((err) =>
        console.error('Lỗi cập nhật bộ luyện tập trên Cloud:', err)
      );
    }
  };

  const handleDeletePractice = (id: string) => {
    setPracticeSets((prev) => {
      if (prev.length <= 1) return prev;
      const target = prev.find((p) => p.id === id);
      const next = prev.filter((p) => p.id !== id);
      if (target?.isStatic) {
        markStaticDeleted(id);
      } else {
        saveCustomPracticeSets(next);
      }
      if (activePracticeId === id && next[0]) {
        setActivePracticeId(next[0].id);
      }
      return next;
    });
    if (isFirebaseConfigured) {
      deleteExamFromCloud(id).catch(() => {});
    }
  };

  const handleUpdateUsers = (nextUsers: UserAccount[]) => {
    setUsers(nextUsers);
    saveUsers(nextUsers);
  };

  const handleCreateCloudUser = async (payload: {
    username: string;
    password: string;
    fullName: string;
    role: UserRole;
  }) => {
    await createCloudUserAccount(
      payload.username,
      payload.fullName,
      payload.password,
      payload.role
    );
  };

  const handleToggleCloudUserStatus = async (user: UserAccount) => {
    const nextStatus = user.status === 'active' ? 'locked' : 'active';
    await updateCloudUserStatus(user.uid ?? user.id, nextStatus);
  };

  const handleDeleteCloudUser = async (user: UserAccount) => {
    await deleteCloudUserProfile(user.uid ?? user.id);
  };

  const handleUpdateWatermark = (config: WatermarkConfig): boolean => {
    const ok = saveWatermark(config);
    if (ok) {
      setWatermark(config);
    }
    return ok;
  };

  const handleOpenPrint = (mode: PrintLayoutMode) => {
    setKsclPrintTarget(null);
    setPrintMode(mode);
    setRoute('print');
  };

  const handleOpenKsclPrint = (exam: KsclExam, mode: PrintLayoutMode) => {
    setKsclPrintTarget(exam);
    setPrintMode(mode);
    setRoute('print');
  };

  const handleSaveKsclExam = async (exam: KsclExam): Promise<void> => {
    await saveKsclExamCloud(exam);
    setCustomKsclExams((prev) =>
      sortKsclExams([exam, ...prev.filter((e) => e.id !== exam.id)])
    );
  };

  const handleDeleteKsclExam = async (id: string): Promise<void> => {
    await deleteKsclExamCloud(id);
    setCustomKsclExams((prev) => prev.filter((e) => e.id !== id));
    setStaticKsclExams((prev) => prev.filter((e) => e.id !== id));
  };

  const handleUpdateKsclProgress = useCallback(
    (ksclExamId: string, next: StudentExamProgress) => {
      setKsclProgressMap((prev) => ({ ...prev, [ksclExamId]: next }));
      if (currentUser) {
        saveKsclProgressLocal(currentUser.username, ksclExamId, next);
        if (isFirebaseConfigured) {
          const target = ksclExams.find((e) => e.id === ksclExamId);
          if (target) {
            saveKsclSubmissionCloud(target, currentUser, next).catch((err) =>
              console.warn('Chưa đồng bộ được bài KSCL lên Cloud:', err)
            );
          }
        }
      }
    },
    [currentUser, ksclExams]
  );

  const trackingSubmissions = useMemo(() => {
    if (isFirebaseConfigured) return cloudSubmissions;
    if (currentUser?.role !== 'admin') return [];
    return loadAllLocalSubmissions(users, exams, practiceSets);
  }, [cloudSubmissions, currentUser?.role, users, exams, practiceSets]);

  const ksclTrackingSubmissions = useMemo(() => {
    if (isFirebaseConfigured) return ksclSubmissions;
    if (currentUser?.role !== 'admin') return [];
    return loadAllKsclSubmissionsLocal(users, ksclExams);
  }, [ksclSubmissions, currentUser?.role, users, ksclExams]);

  const visibleKsclCount = useMemo(
    () =>
      currentUser?.role === 'admin'
        ? ksclExams.length
        : ksclExams.filter((e) => e.status === 'published').length,
    [currentUser?.role, ksclExams]
  );

  // Dedicated Print view for KSCL exam
  if (currentUser && route === 'print' && ksclPrintTarget) {
    const sched = getExamScheduleState(ksclPrintTarget);
    const prog = ksclProgressMap[ksclPrintTarget.id];
    const canViewAnswers =
      currentUser.role === 'admin' ||
      Boolean(prog?.submitted) ||
      (sched.phase === 'closed' && sched.autoUnlocked);
    return (
      <PrintView
        exam={{ ...ksclPrintTarget, category: 'exam' }}
        watermark={watermark}
        initialMode={printMode}
        canViewAnswers={canViewAnswers}
        onClose={() => {
          setKsclPrintTarget(null);
          setRoute('kscl');
        }}
      />
    );
  }

  // Dedicated Print view (renders its own clean light A4 sheet & watermark)
  if (currentUser && route === 'print' && activeWorkspaceItem) {
    const sched = getExamScheduleState(activeWorkspaceItem);
    const canViewAnswers =
      currentUser.role === 'admin' ||
      activeWorkspaceProgress.submitted ||
      (sched.phase === 'closed' && sched.autoUnlocked);
    return (
      <PrintView
        exam={activeWorkspaceItem}
        watermark={watermark}
        initialMode={printMode}
        canViewAnswers={canViewAnswers}
        onClose={() => setRoute('workspace')}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#F4FAFC] dark:bg-[#0B1220] text-[#0F172A] dark:text-slate-100 relative overflow-x-clip transition-colors duration-150">
      {/* Persistent centered Song Ngư – LTL watermark behind all content */}
      <WatermarkLayer config={watermark} />

      {!currentUser ? (
        <LoginView
          users={users}
          watermark={watermark}
          theme={theme}
          noticeMessage={authNotice}
          signupDefaultStatus={signupDefaultStatus}
          onToggleTheme={toggleTheme}
          onLoginCloud={isFirebaseConfigured ? handleLoginCloud : undefined}
          onRegisterCloud={isFirebaseConfigured ? handleRegisterCloud : undefined}
          onRegisterLocal={handleRegisterLocal}
          onLoginSuccess={handleLoginSuccess}
        />
      ) : route === 'admin' && currentUser.role === 'admin' ? (
        <AdminPanel
          currentUser={currentUser}
          exams={exams}
          practiceSets={practiceSets}
          submissions={trackingSubmissions}
          activeExamId={activeExam?.id ?? ''}
          activePracticeId={activePractice?.id ?? ''}
          initialTab={libraryTab === 'practice' ? 'practice' : 'exams'}
          users={users}
          watermark={watermark}
          theme={theme}
          onToggleTheme={toggleTheme}
          onSelectExam={handleSelectExam}
          onSelectPractice={handleSelectPractice}
          onEnsurePaperLoaded={ensurePaperLoaded}
          onAddExam={handleAddExam}
          onUpdateExam={handleUpdateExam}
          onDeleteExam={handleDeleteExam}
          onAddPractice={handleAddPractice}
          onUpdatePractice={handleUpdatePractice}
          onDeletePractice={handleDeletePractice}
          onUpdateUsers={handleUpdateUsers}
          onCreateCloudUser={
            isFirebaseConfigured ? handleCreateCloudUser : undefined
          }
          onToggleCloudUserStatus={
            isFirebaseConfigured ? handleToggleCloudUserStatus : undefined
          }
          onDeleteCloudUser={
            isFirebaseConfigured ? handleDeleteCloudUser : undefined
          }
          signupDefaultStatus={signupDefaultStatus}
          onChangeSignupDefaultStatus={handleChangeSignupDefaultStatus}
          onUpdateWatermark={handleUpdateWatermark}
          onBackToExam={() => setRoute('hub')}
        />
      ) : route === 'bank' ? (
        <TopicBankView
          user={currentUser}
          exams={exams}
          practiceSets={practiceSets}
          examProgressMap={examProgressMap}
          practiceProgressMap={practiceProgressMap}
          theme={theme}
          onToggleTheme={toggleTheme}
          onUpdateProgress={handleUpdateProgress}
          onOpenItem={handleOpenItem}
          onBack={() => setRoute('hub')}
        />
      ) : route === 'workspace' && activeWorkspaceItem ? (
        <ExamWorkspace
          user={currentUser}
          items={activeWorkspaceItems}
          activeItem={activeWorkspaceItem}
          isLoading={loadingPaperId === activeWorkspaceItem.id}
          loadError={loadPaperError}
          progress={activeWorkspaceProgress}
          allProgress={activeWorkspaceProgressMap}
          theme={theme}
          onToggleTheme={toggleTheme}
          onSelectItem={(itemId) => handleOpenItem(workspaceCategory, itemId)}
          onRetryLoad={() => {
            if (!activeWorkspaceItem) return;
            setLoadingPaperId(activeWorkspaceItem.id);
            setLoadPaperError(null);
            ensurePaperLoaded(activeWorkspaceItem)
              .catch((err: any) =>
                setLoadPaperError(err?.message ?? 'Không thể tải đề bài.')
              )
              .finally(() => setLoadingPaperId(null));
          }}
          onUpdateProgress={handleUpdateActiveWorkspaceProgress}
          onOpenPrint={handleOpenPrint}
          onOpenTopicBank={() => setRoute('bank')}
          onOpenAdmin={() => {
            setLibraryTab(workspaceCategory);
            setRoute('admin');
          }}
          onBackToLibrary={() => {
            setLibraryTab(workspaceCategory);
            setRoute('hub');
          }}
          onLogout={handleLogout}
        />
      ) : route === 'kscl' ? (
        <KsclRoomView
          user={currentUser}
          users={users}
          ksclExams={ksclExams}
          progressMap={ksclProgressMap}
          submissions={ksclTrackingSubmissions}
          theme={theme}
          onToggleTheme={toggleTheme}
          onNavigateLibrary={(tab) => {
            setLibraryTab(tab);
            setRoute('hub');
          }}
          onOpenAdmin={() => setRoute('admin')}
          onLogout={handleLogout}
          onSaveKsclExam={handleSaveKsclExam}
          onDeleteKsclExam={handleDeleteKsclExam}
          onUpdateProgress={handleUpdateKsclProgress}
          onOpenPrint={handleOpenKsclPrint}
        />
      ) : (
        <LibraryHubView
          user={currentUser}
          activeTab={libraryTab}
          onChangeTab={setLibraryTab}
          exams={exams}
          practiceSets={practiceSets}
          examProgressMap={examProgressMap}
          practiceProgressMap={practiceProgressMap}
          theme={theme}
          onToggleTheme={toggleTheme}
          onOpenItem={handleOpenItem}
          onUploadExamToSlot={handleAddExam}
          ksclCount={visibleKsclCount}
          onOpenKscl={() => setRoute('kscl')}
          onOpenTopicBank={() => setRoute('bank')}
          onOpenAdmin={() => setRoute('admin')}
          onLogout={handleLogout}
        />
      )}
    </div>
  );
}
