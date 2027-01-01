import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  auth,
  db,
  getSecondaryAuth,
  isFirebaseConfigured,
  toInternalEmail,
} from '../lib/firebase';
import {
  AccountStatus,
  computeExamSelfScore,
  ExamPaper,
  QuestionItem,
  StudentExamProgress,
  SubmissionRecord,
  UserAccount,
  UserRole,
} from '../types';
import { normalizeProgress } from '../utils/storage';

const COLS = {
  USERS: 'users',
  EXAMS: 'exams',
  SOLUTIONS: 'exam_solutions',
  SUBMISSIONS: 'submissions',
  SETTINGS: 'settings',
} as const;

const AUTH_SETTINGS_DOC = 'auth';

export function mapFirebaseAuthErrorVi(err: unknown): string {
  const anyErr = err as { code?: string; message?: string } | null;
  const code = String(anyErr?.code ?? '');
  const msg = String(anyErr?.message ?? '');

  if (msg.includes('đang chờ giáo viên duyệt')) {
    return 'Tài khoản của bạn đang chờ giáo viên duyệt mở khóa.';
  }
  if (msg.includes('bị khóa')) {
    return 'Tài khoản của bạn đã bị khóa, vui lòng liên hệ giáo viên';
  }
  if (code.includes('email-already-in-use')) {
    return 'Tên đăng nhập này đã được sử dụng. Vui lòng chọn tên đăng nhập khác.';
  }
  if (code.includes('weak-password')) {
    return 'Mật khẩu quá yếu. Vui lòng dùng mật khẩu tối thiểu 6 ký tự.';
  }
  if (
    code.includes('invalid-credential') ||
    code.includes('wrong-password') ||
    code.includes('user-not-found')
  ) {
    return 'Tên đăng nhập hoặc mật khẩu chưa chính xác.';
  }
  if (code.includes('invalid-email')) {
    return 'Tên đăng nhập không hợp lệ (chỉ dùng chữ thường, số và dấu gạch dưới).';
  }
  if (code.includes('too-many-requests')) {
    return 'Bạn thao tác quá nhiều lần. Vui lòng đợi ít phút rồi thử lại.';
  }
  if (code.includes('network-request-failed')) {
    return 'Không thể kết nối máy chủ. Vui lòng kiểm tra kết nối mạng.';
  }
  if (code.includes('operation-not-allowed')) {
    return 'Tính năng đăng nhập/đăng ký bằng Email & Mật khẩu chưa được bật trên Firebase.';
  }
  if (code.includes('permission-denied')) {
    return 'Không có quyền thực hiện thao tác này. Vui lòng liên hệ giáo viên.';
  }
  return msg || 'Đã xảy ra lỗi xác thực. Vui lòng thử lại sau.';
}

interface QuestionSolutionPayload {
  hint: string;
  finalAnswer: string;
  solutionSteps: string[];
  solutionImages?: string[];
  rubric: QuestionItem['rubric'];
  extensionOrPitfall: string;
}

/** Split ExamPaper into public problem statements (no answers) and private solutions */
export function splitExamPayload(exam: ExamPaper): {
  publicDoc: Record<string, unknown>;
  solutionDoc: Record<string, unknown>;
} {
  const publicQuestions = exam.questions.map((q) => ({
    number: q.number,
    topic: q.topic,
    ...(q.skill ? { skill: q.skill } : {}),
    ...(q.method ? { method: q.method } : {}),
    ...(q.idea ? { idea: q.idea } : {}),
    difficulty: q.difficulty,
    ...(q.rawDifficulty ? { rawDifficulty: q.rawDifficulty } : {}),
    points: q.points,
    content: q.content,
    ...(q.imageUrl ? { imageUrl: q.imageUrl } : {}),
    ...(q.stemImages && q.stemImages.length > 0 ? { stemImages: q.stemImages } : {}),
  }));

  const solutionsByNumber: Record<string, QuestionSolutionPayload> = {};
  for (const q of exam.questions) {
    solutionsByNumber[String(q.number)] = {
      hint: q.hint,
      finalAnswer: q.finalAnswer,
      solutionSteps: q.solutionSteps,
      ...(q.solutionImages && q.solutionImages.length > 0
        ? { solutionImages: q.solutionImages }
        : {}),
      rubric: q.rubric,
      extensionOrPitfall: q.extensionOrPitfall,
    };
  }

  let endTimeTs: Timestamp | null = null;
  if (exam.endTime) {
    const ms = Date.parse(exam.endTime);
    if (!Number.isNaN(ms)) {
      endTimeTs = Timestamp.fromMillis(ms);
    }
  }

  const publicDoc: Record<string, unknown> = {
    id: exam.id,
    category: exam.category,
    ...(exam.examNumber !== undefined ? { examNumber: exam.examNumber } : {}),
    ...(exam.topicNumber !== undefined ? { topicNumber: exam.topicNumber } : {}),
    ...(exam.primaryTopic ? { primaryTopic: exam.primaryTopic } : {}),
    title: exam.title,
    subtitle: exam.subtitle ?? '',
    durationMinutes: exam.durationMinutes,
    totalPoints: exam.totalPoints,
    mode: exam.mode,
    answersUnlocked: Boolean(exam.answersUnlocked),
    autoUnlockAfterClose: Boolean(exam.autoUnlockAfterClose),
    startTime: exam.startTime ?? null,
    endTime: exam.endTime ?? null,
    endTimeTs,
    headerMeta: exam.headerMeta,
    questions: publicQuestions,
    createdAt: exam.createdAt,
  };

  const solutionDoc: Record<string, unknown> = {
    examId: exam.id,
    solutions: solutionsByNumber,
    updatedAt: new Date().toISOString(),
  };

  return { publicDoc, solutionDoc };
}

export function mergeSolutionsIntoExam(
  exam: ExamPaper,
  solutionData: Record<string, unknown> | null
): ExamPaper {
  const map = (solutionData?.solutions ?? {}) as Record<
    string,
    Partial<QuestionSolutionPayload>
  >;
  const questions = exam.questions.map((q) => {
    const sol = map[String(q.number)];
    if (!sol) return q;
    return {
      ...q,
      hint: sol.hint ?? q.hint ?? '',
      finalAnswer: sol.finalAnswer ?? q.finalAnswer ?? '',
      solutionSteps: Array.isArray(sol.solutionSteps)
        ? sol.solutionSteps
        : q.solutionSteps ?? [],
      solutionImages: Array.isArray(sol.solutionImages)
        ? sol.solutionImages
        : q.solutionImages,
      rubric: Array.isArray(sol.rubric) ? sol.rubric : q.rubric ?? [],
      extensionOrPitfall:
        sol.extensionOrPitfall ?? q.extensionOrPitfall ?? '',
    };
  });
  return {
    ...exam,
    questions,
    solutionsLoaded: Boolean(solutionData),
  };
}

export function stripFirestoreToExam(raw: Record<string, unknown>): ExamPaper {
  const rawQuestions = Array.isArray(raw.questions) ? raw.questions : [];
  const questions: QuestionItem[] = rawQuestions.map((q: any, idx: number) => ({
    number: typeof q.number === 'number' ? q.number : idx + 1,
    topic: String(q.topic ?? 'Tổng hợp'),
    skill: q.skill ? String(q.skill) : undefined,
    method: q.method ? String(q.method) : undefined,
    idea: q.idea ? String(q.idea) : undefined,
    difficulty:
      q.difficulty === 'Vận dụng cao / Phân loại HSG'
        ? 'Vận dụng cao / Phân loại HSG'
        : 'Lấy điểm chắc chắn',
    rawDifficulty: q.rawDifficulty ? String(q.rawDifficulty) : undefined,
    points: typeof q.points === 'number' ? q.points : 2,
    content: String(q.content ?? ''),
    imageUrl: q.imageUrl ? String(q.imageUrl) : undefined,
    stemImages: Array.isArray(q.stemImages) ? q.stemImages : undefined,
    solutionImages: Array.isArray(q.solutionImages) ? q.solutionImages : undefined,
    hint: String(q.hint ?? ''),
    finalAnswer: String(q.finalAnswer ?? ''),
    solutionSteps: Array.isArray(q.solutionSteps) ? q.solutionSteps : [],
    rubric: Array.isArray(q.rubric) ? q.rubric : [],
    extensionOrPitfall: String(q.extensionOrPitfall ?? ''),
  }));

  const category = raw.category === 'practice' ? 'practice' : 'exam';
  const durationMinutes =
    typeof raw.durationMinutes === 'number' && raw.durationMinutes > 0
      ? raw.durationMinutes
      : 180;

  return {
    id: String(raw.id ?? ''),
    category,
    examNumber: typeof raw.examNumber === 'number' ? raw.examNumber : undefined,
    topicNumber:
      typeof raw.topicNumber === 'number' ? raw.topicNumber : undefined,
    primaryTopic: raw.primaryTopic ? String(raw.primaryTopic) : undefined,
    title: String(raw.title ?? 'Đề thi HSG Toán'),
    subtitle: raw.subtitle ? String(raw.subtitle) : undefined,
    durationMinutes,
    totalPoints:
      typeof raw.totalPoints === 'number'
        ? raw.totalPoints
        : questions.reduce((s, q) => s + q.points, 0),
    mode: raw.mode === 'mock' ? 'mock' : 'practice',
    answersUnlocked: Boolean(raw.answersUnlocked),
    autoUnlockAfterClose: Boolean(raw.autoUnlockAfterClose),
    startTime: typeof raw.startTime === 'string' ? raw.startTime : undefined,
    endTime: typeof raw.endTime === 'string' ? raw.endTime : undefined,
    headerMeta: (raw.headerMeta as ExamPaper['headerMeta']) ?? {
      showOfficialHeader: category === 'exam',
      departmentLine1: 'SỞ GIÁO DỤC VÀ ĐÀO TẠO',
      departmentLine2: 'AN GIANG',
      examCodeLabel: 'ĐỀ THI HSG',
      pageCountLabel: '(Đề thi gồm 03 trang)',
      contestTitle: 'KỲ THI CHỌN HỌC SINH GIỎI CẤP THPT',
      examDate: '',
      subjectLine: 'Môn : TOÁN',
      durationLine: `Thời gian làm bài ${durationMinutes} phút, không kể thời gian phát đề`,
    },
    questions,
    questionCount: questions.length,
    isLoaded: questions.length > 0,
    isStatic: false,
    createdAt: String(raw.createdAt ?? new Date().toISOString().slice(0, 10)),
    solutionsLoaded: false,
  };
}

export async function fetchSignupDefaultStatusCloud(): Promise<AccountStatus> {
  if (!db || !isFirebaseConfigured) return 'locked';
  try {
    const snap = await getDoc(doc(db, COLS.SETTINGS, AUTH_SETTINGS_DOC));
    if (!snap.exists()) return 'locked';
    return snap.data()?.defaultSignupStatus === 'active' ? 'active' : 'locked';
  } catch {
    return 'locked';
  }
}

export function subscribeSignupDefaultStatusCloud(
  onData: (status: AccountStatus) => void
): () => void {
  if (!db || !isFirebaseConfigured) return () => {};
  return onSnapshot(
    doc(db, COLS.SETTINGS, AUTH_SETTINGS_DOC),
    (snap) => {
      if (!snap.exists()) {
        onData('locked');
        return;
      }
      onData(snap.data()?.defaultSignupStatus === 'active' ? 'active' : 'locked');
    },
    () => {
      onData('locked');
    }
  );
}

export async function updateSignupDefaultStatusCloud(
  status: AccountStatus
): Promise<void> {
  if (!db || !isFirebaseConfigured) return;
  await setDoc(
    doc(db, COLS.SETTINGS, AUTH_SETTINGS_DOC),
    {
      defaultSignupStatus: status === 'active' ? 'active' : 'locked',
      updatedAt: new Date().toISOString(),
    },
    { merge: true }
  );
}

export async function registerCloudStudent(payload: {
  username: string;
  fullName: string;
  password: string;
}): Promise<{ user: UserAccount; status: AccountStatus }> {
  if (!auth || !db || !isFirebaseConfigured) {
    throw new Error('Firebase chưa được cấu hình.');
  }
  const cleanUsername = payload.username.trim().toLowerCase();
  const cleanFullName = payload.fullName.trim();
  const defaultStatus = await fetchSignupDefaultStatusCloud();
  const email = toInternalEmail(cleanUsername);

  const cred = await createUserWithEmailAndPassword(auth, email, payload.password);
  const createdAt = new Date().toISOString().slice(0, 10);
  const pendingApproval = defaultStatus === 'locked';

  const profileData = {
    username: cleanUsername,
    fullName: cleanFullName,
    role: 'student' as const,
    status: defaultStatus,
    pendingApproval,
    createdAt,
  };

  try {
    await setDoc(doc(db, COLS.USERS, cred.user.uid), profileData);
  } catch (err) {
    await signOut(auth).catch(() => {});
    throw err;
  }

  if (defaultStatus === 'locked') {
    await signOut(auth);
  }

  const user: UserAccount = {
    id: cred.user.uid,
    uid: cred.user.uid,
    username: cleanUsername,
    password: '',
    fullName: cleanFullName,
    role: 'student',
    status: defaultStatus,
    pendingApproval,
    createdAt,
  };

  return { user, status: defaultStatus };
}

export async function signInCloudWithUsername(
  username: string,
  password: string
): Promise<UserAccount> {
  if (!auth || !db || !isFirebaseConfigured) {
    throw new Error('Firebase chưa được cấu hình.');
  }
  const email = toInternalEmail(username);
  const cred = await signInWithEmailAndPassword(auth, email, password);
  const snap = await getDoc(doc(db, COLS.USERS, cred.user.uid));
  if (!snap.exists()) {
    await signOut(auth);
    throw new Error(
      'Tài khoản chưa được cấp hồ sơ trên Firestore. Vui lòng liên hệ giáo viên.'
    );
  }
  const data = snap.data();
  if (data.status === 'locked') {
    await signOut(auth);
    if (data.pendingApproval === true) {
      throw new Error('Tài khoản của bạn đang chờ giáo viên duyệt mở khóa.');
    }
    throw new Error('Tài khoản của bạn đã bị khóa, vui lòng liên hệ giáo viên');
  }
  return {
    id: cred.user.uid,
    uid: cred.user.uid,
    username: String(data.username ?? username.trim()),
    password: '',
    fullName: String(data.fullName ?? username.trim()),
    role: data.role === 'admin' ? 'admin' : 'student',
    status: 'active',
    pendingApproval: false,
    createdAt: String(data.createdAt ?? ''),
  };
}

export async function signOutCloud(): Promise<void> {
  if (!auth) return;
  await signOut(auth);
}

/** Real-time listener on current user doc — immediately kicks out locked accounts */
export function subscribeCurrentUserProfile(
  uid: string,
  onProfile: (user: UserAccount) => void,
  onLockedOrMissing: (message: string) => void
): () => void {
  if (!db) return () => {};
  return onSnapshot(
    doc(db, COLS.USERS, uid),
    (snap) => {
      if (!snap.exists()) {
        onLockedOrMissing(
          'Hồ sơ tài khoản không còn tồn tại, vui lòng liên hệ giáo viên'
        );
        return;
      }
      const data = snap.data();
      if (data.status === 'locked') {
        onLockedOrMissing(
          data.pendingApproval === true
            ? 'Tài khoản của bạn đang chờ giáo viên duyệt mở khóa.'
            : 'Tài khoản của bạn đã bị khóa, vui lòng liên hệ giáo viên'
        );
        return;
      }
      onProfile({
        id: snap.id,
        uid: snap.id,
        username: String(data.username ?? ''),
        password: '',
        fullName: String(data.fullName ?? ''),
        role: data.role === 'admin' ? 'admin' : 'student',
        status: 'active',
        pendingApproval: false,
        createdAt: String(data.createdAt ?? ''),
      });
    },
    (err) => {
      console.error('Lỗi theo dõi trạng thái tài khoản:', err);
    }
  );
}

export function subscribeUsersCloud(
  onData: (users: UserAccount[]) => void
): () => void {
  if (!db) return () => {};
  return onSnapshot(
    collection(db, COLS.USERS),
    (snap) => {
      const list: UserAccount[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          uid: d.id,
          username: String(data.username ?? ''),
          password: '••••••••',
          fullName: String(data.fullName ?? ''),
          role: data.role === 'admin' ? 'admin' : 'student',
          status: data.status === 'locked' ? 'locked' : 'active',
          pendingApproval: Boolean(data.pendingApproval),
          createdAt: String(data.createdAt ?? ''),
        };
      });
      onData(list.sort((a, b) => a.username.localeCompare(b.username, 'vi')));
    },
    (err) => console.error('Lỗi tải danh sách tài khoản:', err)
  );
}

export async function createCloudUserAccount(
  username: string,
  fullName: string,
  password: string,
  role: UserRole
): Promise<UserAccount> {
  const secondaryAuth = getSecondaryAuth();
  if (!secondaryAuth || !db) {
    throw new Error('Firebase chưa được cấu hình.');
  }
  const cleanUsername = username.trim().toLowerCase();
  const email = toInternalEmail(cleanUsername);
  const cred = await createUserWithEmailAndPassword(
    secondaryAuth,
    email,
    password
  );
  const createdAt = new Date().toISOString().slice(0, 10);
  const profile = {
    username: cleanUsername,
    fullName: fullName.trim() || cleanUsername,
    role,
    status: 'active' as AccountStatus,
    createdAt,
  };
  await setDoc(doc(db, COLS.USERS, cred.user.uid), profile);
  await signOut(secondaryAuth);
  return {
    id: cred.user.uid,
    uid: cred.user.uid,
    password: '••••••••',
    ...profile,
  };
}

export async function updateCloudUserStatus(
  uid: string,
  status: AccountStatus
): Promise<void> {
  if (!db) return;
  await updateDoc(doc(db, COLS.USERS, uid), {
    status,
    pendingApproval: false,
  });
}

export async function deleteCloudUserProfile(uid: string): Promise<void> {
  if (!db) return;
  await deleteDoc(doc(db, COLS.USERS, uid));
}

export function subscribeExamsCloud(
  onData: (items: ExamPaper[]) => void
): () => void {
  if (!db) return () => {};
  return onSnapshot(
    collection(db, COLS.EXAMS),
    (snap) => {
      const list = snap.docs.map((d) =>
        stripFirestoreToExam({ id: d.id, ...d.data() })
      );
      onData(list);
    },
    (err) => console.error('Lỗi đồng bộ danh sách đề thi:', err)
  );
}

export async function saveExamToCloud(exam: ExamPaper): Promise<void> {
  if (!db) return;
  const { publicDoc, solutionDoc } = splitExamPayload(exam);
  await setDoc(doc(db, COLS.EXAMS, exam.id), publicDoc);
  // Only overwrite exam_solutions when questions contain non-empty solutions
  const hasAnySolution = exam.questions.some(
    (q) => q.finalAnswer || q.solutionSteps.length > 0 || q.hint
  );
  if (hasAnySolution || exam.solutionsLoaded !== false) {
    await setDoc(doc(db, COLS.SOLUTIONS, exam.id), solutionDoc, { merge: true });
  }
}

export async function updateExamMetaInCloud(exam: ExamPaper): Promise<void> {
  if (!db) return;
  const { publicDoc } = splitExamPayload(exam);
  await setDoc(doc(db, COLS.EXAMS, exam.id), publicDoc, { merge: true });
}

export async function deleteExamFromCloud(examId: string): Promise<void> {
  if (!db) return;
  await deleteDoc(doc(db, COLS.EXAMS, examId));
  await deleteDoc(doc(db, COLS.SOLUTIONS, examId));
}

export async function fetchExamSolutionsFromCloud(
  examId: string
): Promise<Record<string, unknown> | null> {
  if (!db) return null;
  try {
    const snap = await getDoc(doc(db, COLS.SOLUTIONS, examId));
    if (!snap.exists()) return null;
    return snap.data() as Record<string, unknown>;
  } catch (err) {
    // Permission denied is expected when mock exam is locked before submit
    console.warn(`Không thể đọc đáp án đề ${examId} (có thể đang bị khóa):`, err);
    return null;
  }
}

export async function saveSubmissionToCloud(
  exam: ExamPaper,
  user: UserAccount,
  progress: StudentExamProgress
): Promise<void> {
  if (!db || !user.uid) return;
  const subId = `${exam.id}_${user.uid}`;
  const selfScore = computeExamSelfScore(exam, progress.selfGrade);
  const totalPoints = exam.questions.reduce((s, q) => s + q.points, 0);
  await setDoc(
    doc(db, COLS.SUBMISSIONS, subId),
    {
      examId: exam.id,
      uid: user.uid,
      username: user.username,
      fullName: user.fullName,
      category: exam.category,
      submitted: Boolean(progress.submitted),
      submittedAt: progress.submittedAt ?? null,
      done: progress.done,
      flagged: progress.flagged,
      notes: progress.notes,
      selfGrade: progress.selfGrade,
      understanding: progress.understanding ?? {},
      tabSwitchCount: progress.tabSwitchCount ?? 0,
      remainingSeconds: progress.remainingSeconds,
      elapsedSeconds: progress.elapsedSeconds ?? 0,
      selfScore,
      totalPoints,
      updatedAt: new Date().toISOString(),
    },
    { merge: true }
  );
}

export function subscribeUserSubmissionsCloud(
  uid: string,
  itemsById: Map<string, ExamPaper>,
  onData: (map: Record<string, StudentExamProgress>) => void
): () => void {
  if (!db) return () => {};
  const q = query(collection(db, COLS.SUBMISSIONS), where('uid', '==', uid));
  return onSnapshot(
    q,
    (snap) => {
      const map: Record<string, StudentExamProgress> = {};
      snap.docs.forEach((d) => {
        const data = d.data();
        const examId = String(data.examId ?? '');
        const item = itemsById.get(examId);
        map[examId] = normalizeProgress(
          data as Partial<StudentExamProgress>,
          item?.durationMinutes ?? 180
        );
      });
      onData(map);
    },
    (err) => console.error('Lỗi tải tiến độ làm bài từ Cloud:', err)
  );
}

export function subscribeAllSubmissionsCloud(
  onData: (records: SubmissionRecord[]) => void
): () => void {
  if (!db) return () => {};
  return onSnapshot(
    collection(db, COLS.SUBMISSIONS),
    (snap) => {
      const list: SubmissionRecord[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          key: d.id,
          examId: String(data.examId ?? ''),
          uid: String(data.uid ?? ''),
          username: String(data.username ?? ''),
          fullName: String(data.fullName ?? ''),
          progress: normalizeProgress(
            data as Partial<StudentExamProgress>,
            180
          ),
          selfScore: typeof data.selfScore === 'number' ? data.selfScore : 0,
          totalPoints:
            typeof data.totalPoints === 'number' ? data.totalPoints : 20,
          updatedAt:
            typeof data.updatedAt === 'string' ? data.updatedAt : undefined,
        };
      });
      onData(list);
    },
    (err) => console.error('Lỗi theo dõi bảng kết quả đội tuyển:', err)
  );
}
