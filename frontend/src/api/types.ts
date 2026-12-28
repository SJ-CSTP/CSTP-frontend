/**
 * 백엔드(Spring Boot)와 주고받는 데이터 형태.
 * 필드 이름과 의미는 docs/api-contract.md 와 같게 유지한다.
 */

export type ProgramType = 'STUDENT_LEARNING' | 'FRESHMAN_SW';
export type TrackType = 'CORE' | 'PLUS';
export type TeamRole = 'TUTOR' | 'TUTEE';
export type MembershipStatus = 'PENDING' | 'APPROVED' | 'REJECTED';
export type SessionMode = 'OFFLINE' | 'ONLINE';
export type SessionStatus = 'IN_PROGRESS' | 'ENDED';
export type EvidenceKind = 'GROUP' | 'CONTENT';
export type EvidenceSource = 'CAMERA' | 'SCREEN';
export type AssignmentType = 'MANUAL' | 'CODE';
export type Verdict =
  | 'PENDING'
  | 'JUDGING'
  | 'ACCEPTED'
  | 'WRONG_ANSWER'
  | 'COMPILE_ERROR'
  | 'RUNTIME_ERROR'
  | 'TIME_LIMIT_EXCEEDED'
  | 'MEMORY_LIMIT_EXCEEDED'
  | 'OUTPUT_LIMIT_EXCEEDED'
  /** 채점 환경 문제. 오답이 아니므로 점수가 없고 다시 채점할 수 있다. */
  | 'SYSTEM_ERROR';
export type ChecklistKey = 'OT' | 'MID_SURVEY' | 'SHOWCASE' | 'RESULT_REPORT';

export interface ApiError {
  status: number;
  code: string;
  message: string;
}

/* ---------- 인증 ---------- */
export interface PortalVerifyRequest {
  portalId: string;
  portalPassword: string;
}
export interface PortalVerifyResponse {
  verificationToken: string;
  name: string;
  studentId: string;
  department: string;
  /** 포털이 학년을 주지 않으면 null */
  grade: number | null;
}
export interface SignupRequest {
  verificationToken: string;
  loginId: string;
  password: string;
  /** 1~6. 없으면 포털 값을 쓴다. */
  grade?: number | null;
}
export interface LoginRequest {
  loginId: string;
  password: string;
}
export interface TokenResponse {
  accessToken: string;
  refreshToken: string;
  user: User;
}
export interface User {
  id: number;
  loginId: string;
  name: string;
  studentId: string;
  department: string;
  grade: number | null;
}
export interface UpdateMeRequest {
  grade: number | null;
}

/* ---------- 프로그램 기준 ---------- */
export interface TrackCriteria {
  track: TrackType;
  minSessions: number;
  minMinutesPerSession: number;
  minTotalMinutes: number;
  minOfflineSessions: number;
}
export interface ProgramCriteria {
  program: ProgramType;
  label: string;
  tracks: TrackCriteria[];
  checklist: { key: ChecklistKey; label: string }[];
  /** 주간보고서에 튜티별 활동평가가 필요한지 */
  requiresTuteeEvaluation: boolean;
}

/* ---------- 팀 ---------- */
export interface TeamMember {
  membershipId: number;
  userId: number;
  name: string;
  studentId: string;
  role: TeamRole;
  status: MembershipStatus;
  /** 승인된 시각. 승인된 적이 없으면 null. 회차별 참여 인원과 결석은 lib/compliance 의 countedTutees 로 센다. */
  approvedAt: string | null;
}
export interface TrackChange {
  from: TrackType | null;
  to: TrackType;
  changedAt: string;
}
export interface Team {
  id: number;
  name: string;
  subject: string;
  program: ProgramType;
  track: TrackType;
  inviteCode?: string; // 튜터에게만 내려온다
  /** 센터 선발 결과의 팀 고유번호(순번). 보고서 파일명에 쓴다. */
  centerTeamNumber: number | null;
  myRole: TeamRole;
  myStatus: MembershipStatus;
  members: TeamMember[];
  trackHistory: TrackChange[];
  createdAt: string;
}
export interface CreateTeamRequest {
  name: string;
  subject: string;
  program: ProgramType;
  track: TrackType;
  centerTeamNumber?: number | null;
}

/* ---------- 장소 ---------- */
export interface Place {
  building: string;
  detail: string;
}
export interface FavoritePlace extends Place {
  id: number;
}

/* ---------- 회차 ---------- */
export interface Evidence {
  id: number;
  kind: EvidenceKind;
  source: EvidenceSource;
  imageUrl: string;
  /** 서버가 기록한 촬영 시각(기기 시각 아님) */
  capturedAt: string;
}
export interface Attendance {
  userId: number;
  name: string;
  attendedAt: string;
}
export interface Session {
  id: number;
  teamId: number;
  number: number;
  status: SessionStatus;
  mode: SessionMode;
  place: Place | null;
  /** 온라인 회차에서 쓴 도구(예: Zoom). 오프라인이면 항상 null */
  onlineTool: string | null;
  startedAt: string;
  endedAt: string | null;
  durationMinutes: number | null;
  /** 튜터에게만, 진행 중일 때만 내려온다 */
  attendanceCode?: string;
  attendances: Attendance[];
  evidences: Evidence[];
  weeklyReportStatus: 'NONE' | 'DRAFT' | 'SUBMITTED';
}
export interface StartSessionRequest {
  mode: SessionMode;
  place: Place | null;
  onlineTool?: string | null;
}
export interface UpdatePlaceRequest {
  mode: SessionMode;
  place: Place | null;
  onlineTool?: string | null;
}

/* ---------- 주간보고서 ---------- */
/** 활동평가의 근거가 되는 이 회차 과제 결과(튜터가 입력한 점수와 코멘트, 자동채점 결과) */
export interface EvaluationSource {
  assignmentId: number;
  title: string;
  type: AssignmentType;
  submitted: boolean;
  score: number | null;
  maxScore: number;
  comment: string | null;
  /** CODE 과제: 통과한 테스트케이스 수 / 전체 */
  passed?: number;
  total?: number;
}
/** 신입생SW역량 양식의 튜티별 활동평가. 과제 결과로 자동으로 채워지고 튜터가 다듬는다. */
export interface TuteeEvaluation {
  userId: number;
  name: string;
  sources: EvaluationSource[];
  /** 보고서에 들어갈 문장. 튜터가 고치기 전에는 sources 로 만든 초안 */
  text: string;
  editedByTutor: boolean;
}
export interface WeeklyReport {
  sessionId: number;
  teamId: number;
  program: ProgramType;
  sessionNumber: number;
  /** 센터 팀 고유번호. 파일명 `팀번호[팀명]N회차` 에 쓴다. */
  teamNumber: number | null;
  teamName: string;
  // 자동으로 채워지는 칸
  /** 작성자(튜터). 센터 안내에 따라 참석자 명단에도 들어간다. */
  author: string;
  date: string;
  startedAt: string;
  endedAt: string;
  durationMinutes: number;
  mode: SessionMode;
  place: Place | null;
  onlineTool: string | null;
  /** 작성자(튜터)를 포함한 참석자 */
  attendees: string[];
  /** attendees 와 같은 순서의 이름과 학과. 아직 보내지 않는 서버에서는 없다. */
  participants?: { name: string; department: string }[];
  absentees: string[];
  evidences: Evidence[];
  // 튜터가 입력하는 칸
  learningMethod: string;
  textbook: string;
  topic: string;
  content: string;
  achievements: string;
  /** 개선점 및 건의(재학생학습역량 양식에만 있다) */
  suggestions: string;
  /** 다음 차주 활동계획(신입생SW역량 양식에만 있다) */
  nextPlan: string;
  /** 튜터 활동평가(신입생SW역량 양식에만 있다) */
  tutorEvaluation: string;
  tuteeEvaluations: TuteeEvaluation[];
  status: 'DRAFT' | 'SUBMITTED';
  updatedAt: string;
}
export interface WeeklyReportInput {
  learningMethod: string;
  textbook: string;
  topic: string;
  content: string;
  achievements: string;
  suggestions: string;
  /** 요청에 없으면 서버가 저장된 값을 그대로 둔다. */
  nextPlan?: string;
  tutorEvaluation?: string;
  /** 튜터가 고친 활동평가만 보낸다. 보내지 않은 튜티는 그대로 두고, 빈 문자열이면 자동 초안으로 되돌린다. */
  tuteeEvaluations?: { userId: number; text: string }[];
}

/* ---------- 과제 ---------- */
export interface TestCase {
  id: number;
  input: string;
  expectedOutput: string;
  hidden: boolean;
}
export interface Assignment {
  id: number;
  teamId: number;
  sessionId: number | null;
  sessionNumber: number | null;
  title: string;
  description: string;
  type: AssignmentType;
  dueAt: string;
  maxScore: number;
  /** CODE 과제: 튜터에게는 전체, 튜티에게는 공개 케이스만 */
  testCases: TestCase[];
  timeLimitMs: number;
  memoryLimitMb: number;
  createdAt: string;
  mySubmission?: SubmissionSummary | null;
  submissionCount?: number;
}
export interface CreateAssignmentRequest {
  sessionId: number | null;
  title: string;
  description: string;
  type: AssignmentType;
  dueAt: string;
  maxScore: number;
  testCases: Omit<TestCase, 'id'>[];
  timeLimitMs: number;
  memoryLimitMb: number;
}
export interface TestCaseResult {
  testCaseId: number;
  hidden: boolean;
  verdict: Verdict;
  timeMs: number | null;
  memoryKb: number | null;
  /** 숨김 케이스와 옛 제출에는 입출력이 없을 수 있다(null 또는 생략). */
  input?: string | null;
  expectedOutput?: string | null;
  actualOutput?: string | null;
}
export interface SubmissionFile {
  id: number;
  name: string;
  contentType: string;
  url: string;
}
export interface SubmissionSummary {
  id: number;
  submittedAt: string;
  late: boolean;
  verdict: Verdict | null;
  score: number | null;
  graded: boolean;
}
export interface Submission extends SubmissionSummary {
  assignmentId: number;
  userId: number;
  userName: string;
  files: SubmissionFile[];
  code: string | null;
  compileMessage: string | null;
  results: TestCaseResult[];
  comment: string | null;
}
export interface GradeRequest {
  score: number;
  comment: string;
}

/* ---------- 이수 현황 ---------- */
export interface ChecklistItem {
  key: ChecklistKey;
  label: string;
  done: boolean;
}
export interface DashboardAlert {
  level: 'INFO' | 'WARNING' | 'DANGER';
  message: string;
  link?: string;
}
export interface Dashboard {
  teamId: number;
  program: ProgramType;
  track: TrackType;
  criteria: TrackCriteria;
  sessionCount: number;
  validSessionCount: number;
  totalMinutes: number;
  offlineCount: number;
  checklist: ChecklistItem[];
  alerts: DashboardAlert[];
  pendingWeeklyReports: number[];
}

/* ---------- 결과보고서 ---------- */
export interface ResultReportRow {
  sessionNumber: number;
  date: string;
  startedAt: string;
  endedAt: string;
  durationMinutes: number;
  place: string;
  mode: SessionMode;
  /** 양식의 "운영 방법" 칸. 주간보고서가 없으면 '' */
  learningMethod: string;
  topic: string;
}
export interface TuteeStat {
  userId: number;
  name: string;
  studentId: string;
  absences: number;
  submissionRate: number; // 0~1
  averageScoreRate: number | null; // 0~1
}
export interface AssignmentStat {
  assignmentId: number;
  title: string;
  sessionNumber: number | null;
  submissionRate: number;
  averageScoreRate: number | null;
}
export interface ResultReport {
  teamId: number;
  teamName: string;
  subject: string;
  program: ProgramType;
  track: TrackType;
  tutorName: string;
  periodStart: string | null;
  periodEnd: string | null;
  totalSessions: number;
  totalMinutes: number;
  rows: ResultReportRow[];
  tutees: TuteeStat[];
  assignments: AssignmentStat[];
}

export interface Notification {
  id: number;
  message: string;
  link: string | null;
  read: boolean;
  createdAt: string;
}
