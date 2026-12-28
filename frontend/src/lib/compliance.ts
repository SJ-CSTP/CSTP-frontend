import type { TeamMember, TrackCriteria } from '@/api/types';

export interface SessionLike {
  durationMinutes: number | null;
  mode: 'OFFLINE' | 'ONLINE';
  status: 'IN_PROGRESS' | 'ENDED';
  /** 이 회차에서 세는 튜티 수(countedTutees)와 그중 출석한 수. 없으면 출석 기준은 보지 않는다. */
  tuteeCount?: number;
  attendedTuteeCount?: number;
}

export type CountableMember = Pick<TeamMember, 'userId' | 'role' | 'status' | 'approvedAt'>;

/**
 * 회차의 참여 대상. 참여 인원, 필요 인원, 결석을 모두 이 집합으로 센다(화면과 목 서버 공용).
 * 회차가 끝나기 전에 승인된 튜티와, 승인이 늦었어도 출석 기록이 있는 튜티다.
 * 진행 중인 회차는 지금 승인된 튜티가 모두 대상이다.
 */
export function countedTutees<T extends CountableMember>(members: T[], session: { endedAt: string | null }, attendedIds: number[]): T[] {
  const end = session.endedAt == null ? null : Date.parse(session.endedAt);
  const inTime = (m: T) => m.status === 'APPROVED' && (end == null || (m.approvedAt != null && Date.parse(m.approvedAt) < end));
  return members.filter((m) => m.role === 'TUTEE' && (inTime(m) || attendedIds.includes(m.userId)));
}

/**
 * 활동으로 인정되는 최소 튜티 참여 인원(센터 공지: 튜티 4명 → 3명, 3명 → 2명, 2명 → 1명 이상).
 * 5명 이상은 과반수로 본다.
 */
export function minTuteeAttendance(tuteeCount: number): number {
  if (tuteeCount <= 0) return 0;
  if (tuteeCount <= 2) return 1;
  if (tuteeCount === 3) return 2;
  if (tuteeCount === 4) return 3;
  return Math.floor(tuteeCount / 2) + 1;
}

export function attendanceMet(s: Pick<SessionLike, 'tuteeCount' | 'attendedTuteeCount'>): boolean {
  if (s.tuteeCount == null || s.attendedTuteeCount == null) return true;
  return s.attendedTuteeCount >= minTuteeAttendance(s.tuteeCount);
}

export interface MetricProgress {
  key: 'sessions' | 'minutes' | 'offline';
  label: string;
  current: number;
  target: number;
  unit: string;
  ratio: number; // 0~1
  met: boolean;
}

export interface ComplianceSummary {
  metrics: MetricProgress[];
  shortSessions: number; // 회당 기준 미달 회차 수
  lowAttendanceSessions: number; // 시간은 채웠지만 튜티 참여 인원이 부족한 회차 수
  allMet: boolean;
}

/** 종료된 회차 중 회당 최소 시간과 튜티 참여 인원을 채운 회차만 이수 횟수로 센다. */
export function summarizeCompliance(sessions: SessionLike[], criteria: TrackCriteria): ComplianceSummary {
  const ended = sessions.filter((s) => s.status === 'ENDED' && s.durationMinutes != null);
  const longEnough = ended.filter((s) => (s.durationMinutes ?? 0) >= criteria.minMinutesPerSession);
  const valid = longEnough.filter(attendanceMet);
  const totalMinutes = valid.reduce((sum, s) => sum + (s.durationMinutes ?? 0), 0);
  const offline = valid.filter((s) => s.mode === 'OFFLINE').length;

  const metric = (
    key: MetricProgress['key'],
    label: string,
    current: number,
    target: number,
    unit: string,
  ): MetricProgress => ({
    key,
    label,
    current,
    target,
    unit,
    ratio: target <= 0 ? 1 : Math.min(1, current / target),
    met: current >= target,
  });

  const metrics = [
    metric('sessions', '활동 횟수', valid.length, criteria.minSessions, '회'),
    metric('minutes', '총 활동 시간', totalMinutes, criteria.minTotalMinutes, '분'),
    metric('offline', '오프라인 횟수', offline, criteria.minOfflineSessions, '회'),
  ];
  return {
    metrics,
    shortSessions: ended.length - longEnough.length,
    lowAttendanceSessions: longEnough.length - valid.length,
    allMet: metrics.every((m) => m.met),
  };
}

/**
 * 남은 주 수 안에 기준을 채울 수 있는지 예측한다.
 * 주 1회 활동을 가정하고, 남은 횟수가 남은 주보다 많으면 미달 위험으로 본다.
 */
export function predictShortfall(summary: ComplianceSummary, remainingWeeks: number): string[] {
  const warnings: string[] = [];
  const sessions = summary.metrics.find((m) => m.key === 'sessions')!;
  const offline = summary.metrics.find((m) => m.key === 'offline')!;
  const needSessions = sessions.target - sessions.current;
  const needOffline = offline.target - offline.current;
  if (needSessions > remainingWeeks) {
    warnings.push(`남은 ${remainingWeeks}주 동안 주 1회로는 활동 횟수 ${needSessions}회를 채우기 어렵습니다.`);
  }
  if (needOffline > remainingWeeks) {
    warnings.push(`남은 ${remainingWeeks}주 동안 오프라인 ${needOffline}회를 채우기 어렵습니다.`);
  }
  return warnings;
}
