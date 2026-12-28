import { describe, expect, it } from 'vitest';
import { alignEndTime, elapsedMinutes, formatMinutes, isoToLocalInput, percent, placeToString, sessionPlace } from './format';

describe('format', () => {
  it('분을 시간과 분으로 보여준다', () => {
    expect(formatMinutes(45)).toBe('45분');
    expect(formatMinutes(120)).toBe('2시간');
    expect(formatMinutes(95)).toBe('1시간 35분');
    expect(formatMinutes(null)).toBe('-');
  });
  it('경과 분은 내림하고 음수가 되지 않는다', () => {
    const start = new Date('2027-03-02T10:00:00Z');
    expect(elapsedMinutes(start.toISOString(), new Date('2027-03-02T11:30:59Z'))).toBe(90);
    expect(elapsedMinutes(start.toISOString(), new Date('2027-03-02T09:00:00Z'))).toBe(0);
  });
  it('분 단위로 고른 종료 시각이 시작 시각의 초 때문에 1분 줄지 않는다', () => {
    const start = '2027-03-02T10:00:30.000Z';
    const input = isoToLocalInput('2027-03-02T11:30:00Z');
    expect(elapsedMinutes(start, alignEndTime(input, start, '2027-03-02T12:00:00Z'))).toBe(90);
    // 맞춘 값이 지금 종료 시각을 넘기면 고른 값을 쓴다
    expect(alignEndTime(input, start, '2027-03-02T11:30:20Z').toISOString()).toBe('2027-03-02T11:30:00.000Z');
  });
  it('온라인 장소는 도구 이름을 붙인다', () => {
    expect(sessionPlace({ mode: 'ONLINE', place: null, onlineTool: 'Zoom' })).toBe('온라인 (Zoom)');
    expect(sessionPlace({ mode: 'ONLINE', place: null, onlineTool: null })).toBe('온라인');
  });
  it('기타', () => {
    expect(percent(0.756)).toBe('76%');
    expect(placeToString({ building: '대양AI센터', detail: '' })).toBe('대양AI센터');
  });
});
