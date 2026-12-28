import { describe, expect, it } from 'vitest';
import { countedTutees, minTuteeAttendance, predictShortfall, summarizeCompliance, type CountableMember, type SessionLike } from './compliance';
import { findTrack } from './programs';

const core = findTrack('STUDENT_LEARNING', 'CORE');
const s = (min: number, mode: 'OFFLINE' | 'ONLINE' = 'OFFLINE', status: 'ENDED' | 'IN_PROGRESS' = 'ENDED'): SessionLike => ({
  durationMinutes: status === 'ENDED' ? min : null,
  mode,
  status,
});

describe('summarizeCompliance', () => {
  it('90분 미만 회차와 진행 중 회차는 횟수, 시간에서 뺀다', () => {
    const r = summarizeCompliance([s(100), s(80), s(95, 'ONLINE'), s(0, 'OFFLINE', 'IN_PROGRESS')], core);
    expect(r.metrics.find((m) => m.key === 'sessions')?.current).toBe(2);
    expect(r.metrics.find((m) => m.key === 'minutes')?.current).toBe(195);
    expect(r.metrics.find((m) => m.key === 'offline')?.current).toBe(1);
    expect(r.shortSessions).toBe(1);
    expect(r.allMet).toBe(false);
  });

  it('코어형 기준(7회, 630분, 오프라인 6회)을 모두 채우면 충족', () => {
    const list = [...Array(6)].map(() => s(90)).concat(s(90, 'ONLINE'));
    const r = summarizeCompliance(list, core);
    expect(r.allMet).toBe(true);
    expect(r.metrics.every((m) => m.ratio === 1)).toBe(true);
  });
});

describe('predictShortfall', () => {
  it('남은 주보다 필요한 횟수가 많으면 경고한다', () => {
    const r = summarizeCompliance([s(100)], core);
    expect(predictShortfall(r, 3)).toHaveLength(2);
    expect(predictShortfall(r, 10)).toHaveLength(0);
  });
});

describe('튜티 참여 인원 기준', () => {
  it('센터 공지 기준(4명→3명, 3명→2명, 2명→1명)을 따른다', () => {
    expect([1, 2, 3, 4, 5].map(minTuteeAttendance)).toEqual([1, 1, 2, 3, 3]);
  });

  it('시간을 채워도 참여 인원이 부족한 회차는 횟수에서 뺀다', () => {
    const r = summarizeCompliance(
      [
        { ...s(100), tuteeCount: 4, attendedTuteeCount: 3 },
        { ...s(100), tuteeCount: 4, attendedTuteeCount: 2 },
      ],
      core,
    );
    expect(r.metrics[0].current).toBe(1);
    expect(r.lowAttendanceSessions).toBe(1);
    expect(r.shortSessions).toBe(0);
  });
});

describe('회차에서 세는 튜티', () => {
  const m = (userId: number, approvedAt: string | null, over: Partial<CountableMember> = {}) => ({ userId, role: 'TUTEE' as const, status: 'APPROVED' as const, approvedAt, ...over });
  const members = [
    m(1, '2026-03-01T00:00:00Z', { role: 'TUTOR' }),
    m(2, '2026-03-01T00:00:00Z'),
    m(3, '2026-03-10T11:59:59Z'),
    m(4, '2026-03-10T12:00:00Z'),
    m(5, null, { status: 'PENDING' }),
    m(6, null),
    m(7, '2026-03-01T00:00:00Z', { status: 'REJECTED' }),
  ];
  const ids = (endedAt: string | null, attended: number[] = []) => countedTutees(members, { endedAt }, attended).map((x) => x.userId);

  it('끝난 회차는 끝나기 전에 승인된 튜티만 센다. 끝난 순간에 승인된 튜티는 세지 않는다', () => {
    expect(ids('2026-03-10T12:00:00Z')).toEqual([2, 3]);
    expect(ids('2026-03-10T21:00:00.001+09:00')).toEqual([2, 3, 4]);
  });

  it('출석 기록이 있는 튜티는 나중에 승인됐어도 센다. 튜터는 세지 않는다', () => {
    expect(ids('2026-03-10T12:00:00Z', [1, 4])).toEqual([2, 3, 4]);
  });

  it('진행 중인 회차는 지금 승인된 튜티를 모두 센다', () => {
    expect(ids(null)).toEqual([2, 3, 4, 6]);
  });
});
