import type { ProgramType } from '@/api/types';

/*
 * 서버가 Content-Disposition 으로 파일명을 주면 그것을 쓰고, 여기 이름은 헤더가 없을 때의 대체 이름과 목 서버에서 쓴다.
 * 신입생SW역량은 센터 원본 파일명([팀명] 26-2 창의나눔튜터링(신입생SW역량) ...) 규칙을 따른다.
 */

/** 회차 날짜(Asia/Seoul)의 학기: 3~8월은 그해 1학기, 9~2월은 2학기(1, 2월은 지난해 2학기). 예: 27-1 */
export function semesterLabel(iso: string): string {
  const seoul = new Date(new Date(iso).getTime() + 9 * 3600_000);
  const month = seoul.getUTCMonth() + 1;
  const year = seoul.getUTCFullYear() - (month <= 2 ? 1 : 0);
  return `${String(year % 100).padStart(2, '0')}-${month >= 3 && month <= 8 ? 1 : 2}`;
}

const freshmanTitle = (iso: string) => `${semesterLabel(iso)} 창의나눔튜터링(신입생SW역량)`;

export interface WeeklyFileInfo {
  program: ProgramType;
  /** 센터 팀 번호. 모르면 비워 둔다. */
  teamNumber: number | null;
  teamName: string;
  sessionNumber: number;
  date: string;
}

/** 재학생: 팀번호[팀명]N회차, 신입생SW: [팀명] 27-1 창의나눔튜터링(신입생SW역량) N주차 주간학습보고서 */
export function weeklyReportFileName(r: WeeklyFileInfo, ext = 'docx') {
  if (r.program === 'FRESHMAN_SW') return `[${r.teamName}] ${freshmanTitle(r.date)} ${r.sessionNumber}주차 주간학습보고서.${ext}`;
  return `${r.teamNumber ?? ''}[${r.teamName}]${r.sessionNumber}회차.${ext}`;
}

export function resultReportFileName(program: ProgramType, teamName: string, date: string, ext = 'docx') {
  if (program === 'FRESHMAN_SW') return `[${teamName}] ${freshmanTitle(date)} 결과보고서.${ext}`;
  return `[${teamName}]창의나눔튜터링_결과보고서(튜터용).${ext}`;
}

export function essayFileName(teamName: string, tuteeName: string, date: string, ext = 'docx') {
  return `[${teamName}] ${tuteeName}_${freshmanTitle(date)} 튜티 소감문.${ext}`;
}

/** 한글 이름은 filename* 에 들어 있으므로 함께 온 filename(ASCII 대체 이름)보다 먼저 본다. */
export function fileNameFromDisposition(header: string | null): string | null {
  if (!header) return null;
  const encoded = /filename\*\s*=\s*UTF-8''([^;]+)/i.exec(header)?.[1];
  if (encoded) {
    try {
      return decodeURIComponent(encoded.trim());
    } catch {
      /* 잘못 인코딩된 값이면 아래 이름을 쓴다 */
    }
  }
  const plain = /filename\s*=\s*(?:"([^"]+)"|([^;]+))/i.exec(header);
  const name = (plain?.[1] ?? plain?.[2])?.trim();
  return name && !name.startsWith('=?') ? name : null;
}
