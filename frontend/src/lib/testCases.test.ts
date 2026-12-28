import { describe, expect, it } from 'vitest';
import { testCaseSizeIssues } from './testCases';

const KB = 1024;
const c = (input: string, expectedOutput = '1') => ({ input, expectedOutput });

describe('테스트케이스 크기', () => {
  it('입력과 기대 출력은 각각 64KB 까지다', () => {
    expect(testCaseSizeIssues([c('a'.repeat(64 * KB), 'b'.repeat(64 * KB))])).toEqual({ cases: [{}], total: undefined, ok: true });
    const over = testCaseSizeIssues([c('1'), c('a'.repeat(64 * KB + 1), 'b'.repeat(65 * KB))]);
    expect(over.ok).toBe(false);
    expect(over.cases[0]).toEqual({});
    expect(over.cases[1].input).toMatch(/64KB/);
    expect(over.cases[1].expectedOutput).toMatch(/64KB/);
  });

  it('글자 수가 아니라 UTF-8 바이트로 잰다', () => {
    expect(testCaseSizeIssues([c('가'.repeat(21845))]).ok).toBe(true); // 65535바이트
    expect(testCaseSizeIssues([c('가'.repeat(21846))]).ok).toBe(false);
  });

  it('과제 전체는 1MB 까지다', () => {
    const full = Array.from({ length: 8 }, () => c('a'.repeat(64 * KB), 'b'.repeat(64 * KB)));
    expect(testCaseSizeIssues(full).ok).toBe(true);
    const over = testCaseSizeIssues([...full, c('', '1')]);
    expect(over.ok).toBe(false);
    expect(over.total).toMatch(/1MB/);
  });
});
