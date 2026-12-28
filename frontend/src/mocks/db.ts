/**
 * 목 서버용 메모리 DB. 브라우저에서는 localStorage 에 저장해 새로고침해도 유지한다.
 * 실제 백엔드와 무관한 개발용 데이터이며, 운영 빌드에는 포함되지 않는다.
 */
import type {
  Assignment,
  ChecklistKey,
  Evidence,
  FavoritePlace,
  MembershipStatus,
  Notification,
  ProgramType,
  Session,
  Submission,
  TeamRole,
  TrackChange,
  TrackType,
  TuteeEvaluation,
  WeeklyReportInput,
} from '@/api/types';

export interface DbUser {
  id: number;
  loginId: string;
  password: string;
  name: string;
  studentId: string;
  department: string;
  grade: number | null;
}
export interface DbMembership {
  id: number;
  teamId: number;
  userId: number;
  role: TeamRole;
  status: MembershipStatus;
  approvedAt: string | null;
}
export interface DbTeam {
  id: number;
  name: string;
  subject: string;
  program: ProgramType;
  track: TrackType;
  inviteCode: string;
  centerTeamNumber: number | null;
  trackHistory: TrackChange[];
  checklist: Partial<Record<ChecklistKey, boolean>>;
  createdAt: string;
}
export type DbSession = Omit<Session, 'attendances' | 'evidences' | 'weeklyReportStatus' | 'attendanceCode'> & {
  attendanceCode: string;
  attendeeIds: number[];
  attendedAt: Record<number, string>;
  evidences: Evidence[];
  /** 출석 코드를 틀린 횟수와 막힌 시각(튜티별) */
  codeFailures?: Record<number, { count: number; blockedUntil: number }>;
};
export interface DbWeekly extends WeeklyReportInput {
  sessionId: number;
  status: 'DRAFT' | 'SUBMITTED';
  updatedAt: string;
  /** 제출한 시점의 활동평가. 나중에 과제를 채점해도 제출본이 달라지지 않게 한다. */
  submittedEvaluations?: TuteeEvaluation[];
}
/** 튜터가 고친 활동평가 문장만 저장한다. 없으면 과제 결과로 초안을 만든다. */
export interface DbEvaluation {
  sessionId: number;
  userId: number;
  text: string;
}
export type DbAssignment = Omit<Assignment, 'mySubmission' | 'submissionCount' | 'sessionNumber'>;
export type DbSubmission = Omit<Submission, 'userName'> & {
  /** 다시 채점을 시작한 시각. 제출 시각은 그대로 둔다. */
  rejudgedAt?: string;
};
export interface DbFavorite extends FavoritePlace {
  userId: number;
}
export interface DbNotification extends Notification {
  userId: number;
}

export interface Db {
  seq: number;
  users: DbUser[];
  teams: DbTeam[];
  memberships: DbMembership[];
  sessions: DbSession[];
  weekly: DbWeekly[];
  evaluations: DbEvaluation[];
  assignments: DbAssignment[];
  submissions: DbSubmission[];
  favorites: DbFavorite[];
  notifications: DbNotification[];
}

// 저장 형태가 바뀌면 버전을 올린다. 옛 데이터는 읽지 않고 지운다.
const STORAGE_KEY = 'tutoring.mockdb.v3';
const OLD_STORAGE_KEYS = ['tutoring.mockdb.v1', 'tutoring.mockdb.v2'];
const DAY = 86400000;

function iso(base: number, offsetMin = 0) {
  return new Date(base + offsetMin * 60000).toISOString();
}

/** 4주 전부터 주 1회 진행한 팀을 만들어 둔다. */
export function seed(now = Date.now()): Db {
  const users: DbUser[] = [
    { id: 1, loginId: 'tutor', password: 'password', name: '김튜터', studentId: '23000001', department: '컴퓨터공학과', grade: 4 },
    { id: 2, loginId: 'tutee1', password: 'password', name: '박튜티', studentId: '26000001', department: '컴퓨터공학과', grade: 1 },
    { id: 3, loginId: 'tutee2', password: 'password', name: '최튜티', studentId: '26000002', department: '소프트웨어학과', grade: 1 },
    { id: 4, loginId: 'tutee3', password: 'password', name: '정튜티', studentId: '26000003', department: '정보보호학과', grade: null },
  ];
  const created = now - 30 * DAY;
  const teams: DbTeam[] = [
    {
      id: 1,
      name: 'C언어 기초 튜터링',
      subject: 'C프로그래밍',
      program: 'FRESHMAN_SW',
      track: 'CORE',
      inviteCode: 'C0DE24',
      centerTeamNumber: 12,
      trackHistory: [{ from: null, to: 'CORE', changedAt: iso(created) }],
      checklist: { OT: true },
      createdAt: iso(created),
    },
    {
      id: 2,
      name: '자료구조 스터디',
      subject: '자료구조',
      program: 'STUDENT_LEARNING',
      track: 'PLUS',
      inviteCode: 'DATA27',
      centerTeamNumber: 3,
      trackHistory: [{ from: null, to: 'PLUS', changedAt: iso(created) }],
      checklist: { OT: true },
      createdAt: iso(created),
    },
  ];
  const memberships: DbMembership[] = [
    { id: 1, teamId: 1, userId: 1, role: 'TUTOR', status: 'APPROVED', approvedAt: iso(created) },
    { id: 2, teamId: 1, userId: 2, role: 'TUTEE', status: 'APPROVED', approvedAt: iso(created) },
    { id: 3, teamId: 1, userId: 3, role: 'TUTEE', status: 'APPROVED', approvedAt: iso(created) },
    { id: 4, teamId: 1, userId: 4, role: 'TUTEE', status: 'PENDING', approvedAt: null },
    { id: 5, teamId: 2, userId: 1, role: 'TUTOR', status: 'APPROVED', approvedAt: iso(created) },
    { id: 6, teamId: 2, userId: 2, role: 'TUTEE', status: 'APPROVED', approvedAt: iso(created) },
    { id: 7, teamId: 2, userId: 3, role: 'TUTEE', status: 'APPROVED', approvedAt: iso(created) },
  ];
  const topics = ['변수와 자료형', '조건문과 반복문', '배열과 문자열', '함수와 재귀'];
  const sessions: DbSession[] = topics.map((_, i) => {
    const start = now - (28 - i * 7) * DAY;
    const duration = i === 2 ? 80 : 100; // 3회차는 90분 미만 예시
    return {
      id: i + 1,
      teamId: 1,
      number: i + 1,
      status: 'ENDED',
      mode: i === 1 ? 'ONLINE' : 'OFFLINE',
      place: i === 1 ? null : { building: '대양AI센터', detail: `${5 + i}층 스터디룸` },
      onlineTool: i === 1 ? 'Zoom' : null,
      startedAt: iso(start),
      endedAt: iso(start, duration),
      durationMinutes: duration,
      attendanceCode: '0000',
      attendeeIds: i === 3 ? [2] : [2, 3],
      attendedAt: { 2: iso(start, 3), 3: iso(start, 5) },
      evidences: [],
    };
  });
  // 재학생학습역량 팀: 1회차는 제출, 2회차는 작성 전
  for (const i of [0, 1]) {
    const start = now - (10 - i * 7) * DAY;
    sessions.push({
      id: 5 + i,
      teamId: 2,
      number: i + 1,
      status: 'ENDED',
      mode: 'OFFLINE',
      place: { building: '학술정보원', detail: '3층 그룹스터디실' },
      onlineTool: null,
      startedAt: iso(start),
      endedAt: iso(start, 120),
      durationMinutes: 120,
      attendanceCode: '0000',
      attendeeIds: [2, 3],
      attendedAt: { 2: iso(start, 2), 3: iso(start, 4) },
      evidences: [],
    });
  }
  const weekly: DbWeekly[] = topics.slice(0, 3).map((topic, i) => ({
    sessionId: i + 1,
    learningMethod: '개념 설명 후 문제 풀이',
    textbook: '튜터 자체 교안',
    suggestions: '',
    topic,
    content: `${topic} 개념을 정리하고 예제 문제를 함께 풀었다.`,
    achievements: '튜티 전원이 예제 문제를 스스로 해결했다.',
    nextPlan: `${topics[i + 1]} 예제를 풀어 온 뒤 함께 풀이를 비교한다.`,
    tutorEvaluation: '튜티별로 막히는 지점이 달라 문제 난이도를 나누어 준비했다.',
    status: 'SUBMITTED',
    updatedAt: iso(now - (28 - i * 7) * DAY, 120),
  }));
  weekly.push({
    sessionId: 5,
    learningMethod: '연습문제 풀이 공유와 보충 설명',
    textbook: '자료구조 교안 2장',
    topic: '연결 리스트',
    content: '삽입과 삭제 과정을 그림으로 그려 보고 코드로 옮겼다.',
    achievements: '포인터 연결 순서를 스스로 설명할 수 있게 되었다.',
    suggestions: '스터디룸 예약이 어려워 시간을 늦춰 진행했다.',
    status: 'SUBMITTED',
    updatedAt: iso(now - 10 * DAY, 130),
  });
  const assignments: DbAssignment[] = [
    {
      id: 1,
      teamId: 1,
      sessionId: 2,
      title: '반복문 손풀이',
      description: '교안 3쪽 연습문제 1~3번을 손으로 풀어 사진으로 제출하세요.',
      type: 'MANUAL',
      dueAt: iso(now - 18 * DAY),
      maxScore: 10,
      testCases: [],
      timeLimitMs: 1000,
      memoryLimitMb: 128,
      createdAt: iso(now - 21 * DAY),
    },
    {
      id: 2,
      teamId: 1,
      sessionId: 3,
      title: '두 수의 합',
      description: '정수 A, B 를 입력받아 A+B 를 출력하는 프로그램을 작성하세요.\n\n입력: 첫째 줄에 A 와 B (0 ≤ A, B ≤ 10)\n출력: A+B',
      type: 'CODE',
      dueAt: iso(now + 5 * DAY),
      maxScore: 10,
      testCases: [
        { id: 1, input: '1 2\n', expectedOutput: '3\n', hidden: false },
        { id: 2, input: '5 5\n', expectedOutput: '10\n', hidden: false },
        { id: 3, input: '0 0\n', expectedOutput: '0\n', hidden: true },
      ],
      timeLimitMs: 1000,
      memoryLimitMb: 128,
      createdAt: iso(now - 14 * DAY),
    },
  ];
  const submissions: DbSubmission[] = [
    {
      id: 1, assignmentId: 1, userId: 2, submittedAt: iso(now - 19 * DAY), late: false, verdict: null,
      score: 9, graded: true, files: [], code: null, compileMessage: null, results: [], comment: '풀이 과정이 깔끔합니다.',
    },
    {
      id: 2, assignmentId: 1, userId: 3, submittedAt: iso(now - 17 * DAY), late: true, verdict: null,
      score: 7, graded: true, files: [], code: null, compileMessage: null, results: [], comment: '2번 조건식을 다시 확인해 보세요.',
    },
    {
      // 채점 환경 문제 예시. 다시 채점하면 결과가 나온다.
      id: 3, assignmentId: 2, userId: 3, submittedAt: iso(now - 1 * DAY), late: false, verdict: 'SYSTEM_ERROR',
      score: null, graded: false, files: [], compileMessage: null, results: [], comment: null,
      code: '#include <stdio.h>\n\nint main(void) {\n    int a, b;\n    scanf("%d %d", &a, &b);\n    printf("%d\\n", a + b);\n    return 0;\n}\n',
    },
  ];
  return {
    seq: 1000,
    users,
    teams,
    memberships,
    sessions,
    weekly,
    evaluations: [],
    assignments,
    submissions,
    favorites: [
      { id: 1, userId: 1, building: '대양AI센터', detail: '5층 스터디룸' },
      { id: 2, userId: 1, building: '학술정보원', detail: '3층 그룹스터디실' },
    ],
    notifications: [],
  };
}

let db: Db | null = null;

function canPersist() {
  return typeof localStorage !== 'undefined' && import.meta.env.MODE !== 'test';
}

export function getDb(): Db {
  if (db) return db;
  if (canPersist()) {
    OLD_STORAGE_KEYS.forEach((k) => localStorage.removeItem(k));
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      try {
        db = JSON.parse(raw) as Db;
        return db;
      } catch {
        /* 깨진 데이터면 새로 만든다 */
      }
    }
  }
  db = seed();
  return db;
}

export function saveDb() {
  if (!db || !canPersist()) return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch {
    // 사진이 많아 용량을 넘으면 사진 데이터를 빼고 저장한다.
    const slim = { ...db, sessions: db.sessions.map((s) => ({ ...s, evidences: [] })) };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(slim));
  }
}

export function resetDb() {
  db = seed();
  saveDb();
}

export function nextId() {
  const d = getDb();
  d.seq += 1;
  return d.seq;
}
