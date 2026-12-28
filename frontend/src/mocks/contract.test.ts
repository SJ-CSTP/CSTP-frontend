import { beforeEach, describe, expect, it, vi } from 'vitest';
import { assignmentApi, authApi, dashboardApi, reportApi, sessionApi, teamApi } from '@/api/endpoints';
import { downloadFile, HttpError, tokenStore } from '@/api/client';
import type { WeeklyReportInput } from '@/api/types';
import { weeklyFormRows } from '@/lib/weeklyForm';
import { getDb } from './db';

/** 계약 변경(CSTP-docs tech/api/changes-2026-12-29.md)의 규칙을 목 서버가 그대로 지키는지 본다. */
const as = (id: number) => tokenStore.set(`mock-token-${id}`);
const TUTOR = 1;
const TUTEE = 2;
const PENDING_TUTEE = 4;

async function codeOf(p: Promise<unknown>) {
  const e = await p.then(
    () => null,
    (err: unknown) => err,
  );
  return e instanceof HttpError ? `${e.status} ${e.code}` : e;
}

beforeEach(() => as(TUTOR));

describe('회차 고치기', () => {
  it('보고서를 제출한 회차는 장소, 증빙, 출석, 종료 시각, 보고서, 삭제가 모두 막힌다', async () => {
    const locked = '409 REPORT_SUBMITTED';
    expect(await codeOf(sessionApi.updatePlace(2, { mode: 'ONLINE', place: null }))).toBe(locked);
    expect(await codeOf(sessionApi.deleteEvidence(2, 1))).toBe(locked);
    expect(await codeOf(sessionApi.markAttendance(2, TUTEE))).toBe(locked);
    expect(await codeOf(sessionApi.cancelAttendance(2, TUTEE))).toBe(locked);
    expect(await codeOf(sessionApi.changeEndTime(2, getDb().sessions[1].startedAt))).toBe(locked);
    expect(await codeOf(reportApi.saveWeekly(2, {} as WeeklyReportInput))).toBe(locked);
    expect(await codeOf(sessionApi.remove(2))).toBe(locked);
  });

  it('튜티는 고칠 수 없다', async () => {
    as(TUTEE);
    expect(await codeOf(sessionApi.remove(4))).toBe('403 FORBIDDEN');
    expect(await codeOf(sessionApi.markAttendance(4, 3))).toBe('403 FORBIDDEN');
    expect(await codeOf(reportApi.reopenWeekly(2))).toBe('403 FORBIDDEN');
  });

  it('뒤에 제출한 보고서가 있으면 지울 수 없고, 없으면 뒤 번호를 당기고 과제 연결만 푼다', async () => {
    const db = getDb();
    db.weekly.find((w) => w.sessionId === 2)!.status = 'DRAFT';
    expect(await codeOf(sessionApi.remove(2))).toBe('409 LATER_REPORT_SUBMITTED');
    db.weekly.find((w) => w.sessionId === 3)!.status = 'DRAFT';
    await sessionApi.remove(2);
    expect((await sessionApi.list(1)).map((s) => [s.id, s.number])).toEqual([[4, 3], [3, 2], [1, 1]]);
    expect((await assignmentApi.get(1)).sessionId).toBeNull();
    // 다른 팀의 회차 번호는 그대로다
    expect((await sessionApi.list(2)).map((s) => s.number)).toEqual([2, 1]);
  });

  it('종료 시각은 시작보다 뒤이고 지금보다 앞이어야 하며 활동 시간을 다시 계산한다', async () => {
    const s = await sessionApi.get(4);
    const at = (min: number) => new Date(new Date(s.startedAt).getTime() + min * 60000).toISOString();
    for (const bad of [at(0), at(100), at(101), 'x']) expect(await codeOf(sessionApi.changeEndTime(4, bad))).toBe('400 INVALID_END_TIME');
    expect((await sessionApi.changeEndTime(4, at(95))).durationMinutes).toBe(95);
    const live = await sessionApi.start(1, { mode: 'ONLINE', place: null });
    expect(await codeOf(sessionApi.changeEndTime(live.id, at(1)))).toBe('409 SESSION_NOT_ENDED');
  });

  it('승인된 튜티만 출석 처리하고, 이미 출석이면 시각을 그대로 둔다', async () => {
    expect(await codeOf(sessionApi.markAttendance(4, PENDING_TUTEE))).toBe('400 NOT_TUTEE');
    expect(await codeOf(sessionApi.markAttendance(4, TUTOR))).toBe('400 NOT_TUTEE');
    const before = (await sessionApi.get(4)).attendances;
    expect((await sessionApi.markAttendance(4, TUTEE)).attendances).toEqual(before);
    expect((await sessionApi.markAttendance(4, 3)).attendances.map((a) => a.userId)).toEqual([2, 3]);
    expect((await sessionApi.cancelAttendance(4, TUTEE)).attendances.map((a) => a.userId)).toEqual([3]);
  });

  it('온라인 도구는 온라인일 때만 남는다', async () => {
    const place = { building: '대양AI센터', detail: '' };
    expect((await sessionApi.updatePlace(4, { mode: 'ONLINE', place: null, onlineTool: ' Zoom ' })).onlineTool).toBe('Zoom');
    expect((await sessionApi.updatePlace(4, { mode: 'OFFLINE', place, onlineTool: 'Zoom' })).onlineTool).toBeNull();
    expect(await codeOf(sessionApi.updatePlace(4, { mode: 'ONLINE', place: null, onlineTool: 'a'.repeat(51) }))).toBe('400 VALIDATION_FAILED');
  });

  it('화면 캡처가 남아 있으면 온라인에서 대면으로 바꿀 수 없다', async () => {
    const toOffline = () => sessionApi.updatePlace(4, { mode: 'OFFLINE', place: { building: '대양AI센터', detail: '' } });
    await sessionApi.updatePlace(4, { mode: 'ONLINE', place: null });
    getDb().sessions.find((s) => s.id === 4)!.evidences = [{ id: 900, kind: 'GROUP', source: 'SCREEN', imageUrl: 'data:,', capturedAt: '' }];
    expect(await codeOf(toOffline())).toBe('400 SCREEN_ONLY_ONLINE');
    expect((await sessionApi.get(4)).mode).toBe('ONLINE');
    await sessionApi.deleteEvidence(4, 900);
    expect((await toOffline()).mode).toBe('OFFLINE');
  });

  it('출석 코드를 5번 틀리면 잠시 막는다', async () => {
    const live = await sessionApi.start(1, { mode: 'ONLINE', place: null });
    as(TUTEE);
    for (let i = 0; i < 5; i++) expect(await codeOf(sessionApi.attend(live.id, '0000'))).toBe('400 INVALID_ATTENDANCE_CODE');
    expect(await codeOf(sessionApi.attend(live.id, live.attendanceCode!))).toBe('429 TOO_MANY_ATTEMPTS');
  });
});

describe('보고서', () => {
  it('제출본의 활동평가는 나중에 채점해도 그대로이고, 다시 열면 새 결과를 반영한다', async () => {
    const db = getDb();
    db.sessions[1].evidences = [
      { id: 900, kind: 'GROUP', source: 'CAMERA', imageUrl: 'data:,', capturedAt: '' },
      { id: 901, kind: 'CONTENT', source: 'CAMERA', imageUrl: 'data:,', capturedAt: '' },
    ];
    await reportApi.reopenWeekly(2);
    await reportApi.submitWeekly(2);
    await assignmentApi.grade(1, { score: 1, comment: '다시 채점' });
    expect((await reportApi.weekly(2)).tuteeEvaluations[0].text).toContain('9/10점');
    const reopened = await reportApi.reopenWeekly(2);
    expect(reopened.status).toBe('DRAFT');
    expect(reopened.tuteeEvaluations[0].text).toContain('1/10점');
    expect(await codeOf(reportApi.reopenWeekly(2))).toBe('409 REPORT_NOT_SUBMITTED');
  });

  it('코멘트는 1000자까지, 활동평가 초안은 1000자에서 자르고, 보내지 않은 활동평가는 그대로 둔다', async () => {
    await reportApi.reopenWeekly(2);
    expect(await codeOf(assignmentApi.grade(1, { score: 9, comment: 'a'.repeat(1001) }))).toBe('400 VALIDATION_FAILED');
    await assignmentApi.grade(1, { score: 9, comment: 'a'.repeat(1000) });
    expect((await reportApi.weekly(2)).tuteeEvaluations[0].text).toHaveLength(1000);
    const body = { learningMethod: 'a', textbook: '', topic: 'b', content: 'c', achievements: '', suggestions: '' };
    await reportApi.saveWeekly(2, { ...body, tuteeEvaluations: [{ userId: 3, text: '고침' }] });
    const saved = await reportApi.saveWeekly(2, { ...body, tuteeEvaluations: [{ userId: TUTEE, text: '이것도' }] });
    expect(saved.tuteeEvaluations.map((e) => e.text)).toEqual(['이것도', '고침']);
  });

  it('nextPlan, tutorEvaluation 이 요청에 없으면 저장된 값을 그대로 둔다', async () => {
    const { nextPlan, tutorEvaluation } = await reportApi.reopenWeekly(2);
    const saved = await reportApi.saveWeekly(2, { learningMethod: 'a', textbook: '', topic: 'b', content: 'c', achievements: '', suggestions: '' });
    expect(nextPlan).not.toBe('');
    expect(saved).toMatchObject({ topic: 'b', nextPlan, tutorEvaluation });
  });

  it('참여자는 attendees 와 같은 순서로 학과를 담고, 서버가 보내지 않으면 이름만 보여준다', async () => {
    const r = await reportApi.weekly(2);
    expect(r.participants).toEqual([
      { name: '김튜터', department: '컴퓨터공학과' },
      { name: '박튜티', department: '컴퓨터공학과' },
      { name: '최튜티', department: '소프트웨어학과' },
    ]);
    expect(r.participants?.map((p) => p.name)).toEqual(r.attendees);
    const list = (x: typeof r) => weeklyFormRows(x).find(([k]) => k === '참여자 명단')?.[1];
    expect(list(r)).toBe('1. 컴퓨터공학과 김튜터\n2. 컴퓨터공학과 박튜티\n3. 소프트웨어학과 최튜티');
    expect(list({ ...r, participants: undefined })).toBe('1. 김튜터\n2. 박튜티\n3. 최튜티');
  });

  it('튜티별 활동평가는 튜터와 본인만 보고, 신입생SW역량 주간보고서 파일은 튜터만 받는다', async () => {
    URL.createObjectURL = vi.fn(() => 'blob:x');
    URL.revokeObjectURL = vi.fn();
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    const all = await reportApi.weekly(2);
    expect(all.tuteeEvaluations.map((e) => e.userId)).toEqual([2, 3]);
    await downloadFile(reportApi.weeklyDocxPath(2), 'x');
    expect(click).toHaveBeenCalledTimes(1);

    as(TUTEE);
    const mine = await reportApi.weekly(2);
    expect(mine).toEqual({ ...all, tuteeEvaluations: [all.tuteeEvaluations[0]] });
    expect(await codeOf(downloadFile(reportApi.weeklyDocxPath(2), 'x'))).toBe('403 FORBIDDEN');
    // 재학생학습역량 보고서에는 활동평가가 없어 튜티도 받는다
    await downloadFile(reportApi.weeklyDocxPath(5), 'x');
    expect(click).toHaveBeenCalledTimes(2);
    click.mockRestore();
  });

  it('결과보고서의 운영 방법은 주간보고서의 학습 방식이다', async () => {
    const r = await reportApi.result(1);
    expect(r.rows.map((x) => x.learningMethod)).toEqual(['개념 설명 후 문제 풀이', '개념 설명 후 문제 풀이', '개념 설명 후 문제 풀이', '']);
    expect(r.rows[1].place).toBe('온라인 (Zoom)');
  });

  it('소감문은 신입생SW역량 팀의 튜티만 받는다', async () => {
    URL.createObjectURL = vi.fn(() => 'blob:x');
    URL.revokeObjectURL = vi.fn();
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      names.push(this.download);
    });
    const names: string[] = [];
    expect(await codeOf(downloadFile(reportApi.essayDocxPath(1), 'x'))).toBe('400 NOT_TUTEE');
    as(TUTEE);
    expect(await codeOf(downloadFile(reportApi.essayDocxPath(2), 'x'))).toBe('400 ESSAY_NOT_SUPPORTED');
    await downloadFile(reportApi.essayDocxPath(1), 'x');
    expect(names).toEqual([expect.stringMatching(/^\[C언어 기초 튜터링\] 박튜티_\d\d-[12] 창의나눔튜터링\(신입생SW역량\) 튜티 소감문\.html$/)]);
    click.mockRestore();
  });
});

describe('나중에 승인된 튜티', () => {
  const LATE = PENDING_TUTEE;
  const approve = () => teamApi.approve(1, 4);

  it('출석 기록이 없으면 이미 끝난 회차의 참여 인원과 결석에 세지 않는다', async () => {
    const before = await dashboardApi.get(1);
    expect((await teamApi.get(1)).members.find((m) => m.userId === LATE)?.approvedAt).toBeNull();
    const member = (await approve()).members.find((m) => m.userId === LATE)!;
    expect(member.approvedAt).not.toBeNull();

    const weekly = await reportApi.weekly(4);
    expect(weekly.absentees).toEqual(['최튜티']);
    expect(weekly.tuteeEvaluations.map((e) => e.userId)).toEqual([2, 3]);
    expect((await reportApi.result(1)).tutees.map((t) => [t.userId, t.absences])).toEqual([[2, 0], [3, 1], [LATE, 0]]);
    expect(await dashboardApi.get(1)).toEqual(before);

    // 다시 승인해도 처음 승인된 시각을 지킨다
    expect((await approve()).members.find((m) => m.userId === LATE)?.approvedAt).toBe(member.approvedAt);
  });

  it('승인 뒤에 진행 중인 회차에는 센다', async () => {
    const live = await sessionApi.start(1, { mode: 'ONLINE', place: null });
    await approve();
    expect((await sessionApi.markAttendance(live.id, LATE)).attendances.map((a) => a.userId)).toEqual([LATE]);
  });

  it('튜터가 끝난 회차에 출석을 넣으면 참여 인원과 필요 인원에 세고, 취소하면 다시 뺀다', async () => {
    await approve();
    const before = await dashboardApi.get(1);
    // 2명 중 1명 출석 → 3명 중 2명 출석(필요 2명)
    expect((await sessionApi.markAttendance(4, LATE)).attendances.map((a) => a.userId)).toEqual([2, LATE]);
    const weekly = await reportApi.weekly(4);
    expect(weekly.attendees).toEqual(['김튜터', '박튜티', '정튜티']);
    expect(weekly.absentees).toEqual(['최튜티']);
    expect(weekly.tuteeEvaluations.map((e) => e.userId)).toEqual([2, 3, LATE]);
    expect((await dashboardApi.get(1)).validSessionCount).toBe(before.validSessionCount);
    // 3명 중 1명만 출석이면 인정되지 않는다
    await sessionApi.cancelAttendance(4, TUTEE);
    expect((await dashboardApi.get(1)).validSessionCount).toBe(before.validSessionCount - 1);
    await sessionApi.markAttendance(4, TUTEE);
    await sessionApi.cancelAttendance(4, LATE);
    expect((await reportApi.weekly(4)).absentees).toEqual(['최튜티']);
    expect(await dashboardApi.get(1)).toEqual(before);
  });
});

describe('다시 채점', () => {
  it('채점 오류인 제출만 본인과 튜터가 다시 채점하고 제출 시각은 그대로다', async () => {
    const { submittedAt, late } = await assignmentApi.submission(3);
    as(TUTEE);
    expect(await codeOf(assignmentApi.rejudge(3))).toBe('403 FORBIDDEN');
    as(3);
    expect(await codeOf(assignmentApi.rejudge(2))).toBe('409 NOT_REJUDGEABLE');
    expect(await assignmentApi.rejudge(3)).toMatchObject({ verdict: 'PENDING', submittedAt, late });
    expect(await codeOf(assignmentApi.rejudge(3))).toBe('409 NOT_REJUDGEABLE');
  });

  it('최신 제출은 채점 오류를 건너뛰고, 그것뿐이면 보여준다', async () => {
    const latest = async () => (await assignmentApi.submissions(2)).find((s) => s.userId === 3)?.id;
    expect(await latest()).toBe(3);
    const db = getDb();
    db.submissions.push({ ...db.submissions.find((s) => s.id === 3)!, id: 50, submittedAt: '2020-01-01T00:00:00Z', verdict: 'ACCEPTED', score: 10 });
    expect(await latest()).toBe(50);
  });
});

describe('내 정보와 과제 제한', () => {
  it('코드 제출은 한 사람이 1분에 10번까지다', async () => {
    as(TUTEE);
    for (let i = 0; i < 10; i++) await assignmentApi.submitCode(2, 'int main(){}');
    expect(await codeOf(assignmentApi.submitCode(2, 'int main(){}'))).toBe('429 TOO_MANY_ATTEMPTS');
    as(3);
    expect((await assignmentApi.submitCode(2, 'int main(){}')).verdict).toBe('PENDING');
    // 1분이 지난 제출은 세지 않는다
    getDb()
      .submissions.filter((s) => s.userId === TUTEE && s.code)
      .forEach((s) => (s.submittedAt = new Date(Date.now() - 60_001).toISOString()));
    as(TUTEE);
    expect((await assignmentApi.submitCode(2, 'int main(){}')).verdict).toBe('PENDING');
  });

  it('학년은 1~6 이거나 비운다', async () => {
    expect((await authApi.updateMe({ grade: 5 })).grade).toBe(5);
    expect((await authApi.updateMe({ grade: null })).grade).toBeNull();
    expect(await codeOf(authApi.updateMe({ grade: 7 }))).toBe('400 VALIDATION_FAILED');
  });

  it('테스트케이스 수와 제한이 범위를 벗어나면 막는다', async () => {
    const base = { sessionId: null, title: 'a', description: 'b', type: 'CODE' as const, dueAt: '2030-01-01T00:00:00Z', maxScore: 10, timeLimitMs: 1000, memoryLimitMb: 128 };
    const cases = (n: number) => Array.from({ length: n }, () => ({ input: '', expectedOutput: '1', hidden: false }));
    expect(await codeOf(assignmentApi.create(1, { ...base, testCases: cases(21) }))).toBe('400 VALIDATION_FAILED');
    expect(await codeOf(assignmentApi.create(1, { ...base, testCases: cases(1), timeLimitMs: 99 }))).toBe('400 VALIDATION_FAILED');
    expect((await assignmentApi.create(1, { ...base, testCases: cases(20) })).testCases).toHaveLength(20);
    const big = 'a'.repeat(64 * 1024);
    expect(await codeOf(assignmentApi.create(1, { ...base, testCases: [{ input: big + 'a', expectedOutput: '1', hidden: false }] }))).toBe('400 VALIDATION_FAILED');
    expect(await codeOf(assignmentApi.create(1, { ...base, testCases: Array.from({ length: 9 }, () => ({ input: big, expectedOutput: big, hidden: false })) }))).toBe('400 VALIDATION_FAILED');
  });
});
