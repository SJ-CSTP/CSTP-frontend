import type { WeeklyReport } from '@/api/types';
import { formatDate, formatFormDate, formatTime, placeToString, sessionPlace } from './format';

type Row = [label: string, value: string];

/**
 * 프로그램별 센터 주간 학습보고서 양식의 칸 순서대로 값을 만든다.
 * 미리보기 화면과 목 서버 파일이 같이 쓰고, 백엔드의 docx 템플릿 매핑도 이 순서를 따른다.
 */
export function weeklyFormRows(r: WeeklyReport): Row[] {
  return r.program === 'FRESHMAN_SW' ? freshmanRows(r) : studentRows(r);
}

const topicAndContent = (r: WeeklyReport) => [r.topic, r.content].filter(Boolean).join('\n') || '-';

function studentRows(r: WeeklyReport): Row[] {
  const time = `${formatTime(r.startedAt)}~${formatTime(r.endedAt)} (${r.durationMinutes}분)`;
  return [
    ['팀 명', r.teamName],
    ['작성자', r.author],
    ['참석자', r.attendees.join(', ') || '-'],
    ['모임날짜', formatFormDate(r.date)],
    ['시간(온라인)', r.mode === 'ONLINE' ? time : '-'],
    ['시간(오프라인)', r.mode === 'OFFLINE' ? time : '-'],
    ['차수', `${r.sessionNumber}차`],
    ['모임장소', sessionPlace(r)],
    ['학습방식', r.learningMethod || '-'],
    ['교재 및 참고자료', r.textbook || '-'],
    ['주제 및 내용', topicAndContent(r)],
    ['주요 성과', r.achievements || '-'],
    ['개선점 및 건의', r.suggestions || '-'],
  ];
}

/** 양식의 칸 순서(순서, 학과명, 이름)대로 한 줄씩. 서버가 학과를 보내지 않으면 이름만 쓴다. */
function participantLines(r: WeeklyReport) {
  const people = r.participants ?? r.attendees.map((name) => ({ name, department: '' }));
  return people.map((p, i) => `${i + 1}. ${[p.department, p.name].filter(Boolean).join(' ')}`).join('\n');
}

function freshmanRows(r: WeeklyReport): Row[] {
  return [
    ['팀명', r.teamName],
    ['활동일시', `${formatDate(r.date)} (${formatTime(r.startedAt)}~${formatTime(r.endedAt)})`],
    ['학습방법(장소) 온라인', r.mode === 'ONLINE' ? r.onlineTool || '온라인' : '-'],
    ['학습방법(장소) 오프라인', r.mode === 'OFFLINE' ? placeToString(r.place) : '-'],
    ['차수', `${r.sessionNumber}차`],
    ['참여자 명단', participantLines(r) || '-'],
    ['학습 방식', r.learningMethod || '-'],
    ['교재 및 참고자료', r.textbook || '-'],
    ['주제 및 내용', topicAndContent(r)],
    ['주요 성과', r.achievements || '-'],
    [`튜터 ${r.author}`, r.tutorEvaluation || '-'],
    ...r.tuteeEvaluations.map((e): Row => [`튜티 ${e.name}`, e.text || '-']),
    ['다음 차주 활동계획', r.nextPlan || '-'],
  ];
}
