const KB = 1024;
export const MAX_CASE_BYTES = 64 * KB;
export const MAX_TOTAL_CASE_BYTES = 1024 * KB;

interface CaseText {
  input: string;
  expectedOutput: string;
}

export interface TestCaseSizeIssues {
  cases: { input?: string; expectedOutput?: string }[];
  total?: string;
  ok: boolean;
}

const bytes = (s: string) => new TextEncoder().encode(s).length;

/** 입력과 기대 출력은 각각 64KB, 한 과제의 합계는 1MB 까지. 한글이 섞여도 맞게 UTF-8 바이트로 잰다. */
export function testCaseSizeIssues(testCases: CaseText[]): TestCaseSizeIssues {
  let sum = 0;
  let ok = true;
  const check = (label: string, text: string) => {
    const size = bytes(text);
    sum += size;
    if (size <= MAX_CASE_BYTES) return undefined;
    ok = false;
    return `${label} 64KB 까지 넣을 수 있습니다. 지금 ${Math.ceil(size / KB)}KB 입니다.`;
  };
  const cases = testCases.map((t) => {
    const input = check('입력은', t.input);
    const expectedOutput = check('기대 출력은', t.expectedOutput);
    return { ...(input && { input }), ...(expectedOutput && { expectedOutput }) };
  });
  const total =
    sum > MAX_TOTAL_CASE_BYTES ? `한 과제의 테스트케이스는 모두 합쳐 1MB 까지 넣을 수 있습니다. 지금 ${Math.ceil(sum / KB)}KB 입니다.` : undefined;
  return { cases, total, ok: ok && !total };
}
