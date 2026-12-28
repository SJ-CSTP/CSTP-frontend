import { describe, expect, it } from 'vitest';
import { essayFileName, fileNameFromDisposition, resultReportFileName, semesterLabel, weeklyReportFileName } from './reportFile';

describe('학기 표기', () => {
  it('3~8월은 1학기, 9~2월은 2학기이고 1, 2월은 지난해 2학기다', () => {
    expect(semesterLabel('2027-03-02T03:00:00Z')).toBe('27-1');
    expect(semesterLabel('2027-08-31T03:00:00Z')).toBe('27-1');
    expect(semesterLabel('2027-09-01T03:00:00Z')).toBe('27-2');
    expect(semesterLabel('2028-02-10T03:00:00Z')).toBe('27-2');
  });
  it('서울 시각으로 학기 경계를 나눈다', () => {
    expect(semesterLabel('2027-02-28T14:59:00Z')).toBe('26-2');
    expect(semesterLabel('2027-02-28T15:00:00Z')).toBe('27-1');
  });
});

describe('파일명', () => {
  const base = { teamNumber: 3, teamName: '고양이', sessionNumber: 4, date: '2027-03-20T03:00:00Z' };
  it('프로그램별 센터 규칙을 따른다', () => {
    expect(weeklyReportFileName({ ...base, program: 'STUDENT_LEARNING' })).toBe('3[고양이]4회차.docx');
    expect(weeklyReportFileName({ ...base, teamNumber: null, program: 'STUDENT_LEARNING' })).toBe('[고양이]4회차.docx');
    expect(weeklyReportFileName({ ...base, program: 'FRESHMAN_SW' })).toBe('[고양이] 27-1 창의나눔튜터링(신입생SW역량) 4주차 주간학습보고서.docx');
    expect(resultReportFileName('FRESHMAN_SW', '고양이', base.date)).toBe('[고양이] 27-1 창의나눔튜터링(신입생SW역량) 결과보고서.docx');
    expect(essayFileName('고양이', '박튜티', base.date)).toBe('[고양이] 박튜티_27-1 창의나눔튜터링(신입생SW역량) 튜티 소감문.docx');
  });
});

describe('fileNameFromDisposition', () => {
  it('filename 이 먼저 와도 filename* 의 한글 이름을 쓴다', () => {
    const korean = encodeURIComponent('3[고양이]4회차.docx');
    expect(fileNameFromDisposition(`attachment; filename="=?UTF-8?Q?3?="; filename*=UTF-8''${korean}`)).toBe('3[고양이]4회차.docx');
  });
  it('헤더가 없거나 읽을 수 없으면 null 이라 대체 이름을 쓴다', () => {
    expect(fileNameFromDisposition(null)).toBeNull();
    expect(fileNameFromDisposition('attachment')).toBeNull();
    expect(fileNameFromDisposition("attachment; filename*=UTF-8''%E0%A4%A")).toBeNull();
    expect(fileNameFromDisposition('attachment; filename="report.docx"')).toBe('report.docx');
  });
});
