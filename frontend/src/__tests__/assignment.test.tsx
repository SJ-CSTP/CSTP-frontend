import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderApp, TUTOR, TUTEE } from '@/test/utils';
import { TestResults } from '@/components/TestResults';
import { getDb } from '@/mocks/db';
import type { Submission } from '@/api/types';

// 테스트 환경에서는 Monaco 대신 textarea 로 바꾼다.
vi.mock('@/components/MonacoEditor', () => ({
  default: ({ value, onChange }: { value: string; onChange: (v: string) => void }) => (
    <textarea aria-label="코드" value={value} onChange={(e) => onChange(e.target.value)} />
  ),
}));

describe('과제', () => {
  it('코드 과제는 공개 테스트케이스가 하나 이상 있어야 출제된다', async () => {
    const user = userEvent.setup();
    renderApp('/teams/1/assignments/new', { userId: TUTOR });
    await user.click(await screen.findByRole('radio', { name: 'C언어 (자동채점)' }));
    await user.type(screen.getByLabelText('제목'), '별 찍기');
    await user.type(screen.getByLabelText('설명'), 'N 줄의 별을 출력');
    await user.click(screen.getByLabelText(/숨김/));
    await user.type(screen.getByLabelText('테스트케이스 1 기대 출력'), '*');
    await user.click(screen.getByRole('button', { name: '출제' }));
    expect(await screen.findByText(/공개 테스트케이스가 한 개 이상/)).toBeInTheDocument();

    await user.click(screen.getByLabelText(/숨김/));
    await user.click(screen.getByRole('button', { name: '출제' }));
    expect(await screen.findByRole('heading', { name: '별 찍기' })).toBeInTheDocument();
  });

  it('테스트케이스가 64KB 를 넘으면 출제 전에 알려 준다', async () => {
    const user = userEvent.setup();
    renderApp('/teams/1/assignments/new', { userId: TUTOR });
    await user.click(await screen.findByRole('radio', { name: 'C언어 (자동채점)' }));
    const input = screen.getByLabelText('테스트케이스 1 입력');
    fireEvent.change(input, { target: { value: '1'.repeat(64 * 1024 + 1) } });
    expect(await screen.findByText(/입력은 64KB 까지/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '출제' })).toBeDisabled();
    fireEvent.change(input, { target: { value: '1' } });
    await waitFor(() => expect(screen.getByRole('button', { name: '출제' })).toBeEnabled());
  });

  it('손풀이 과제는 테스트케이스 없이 출제된다', async () => {
    const user = userEvent.setup();
    renderApp('/teams/1/assignments/new', { userId: TUTOR });
    await user.type(await screen.findByLabelText('제목'), '연습문제 3번');
    await user.type(screen.getByLabelText('설명'), '풀이 과정을 적어 주세요');
    await user.click(screen.getByRole('button', { name: '출제' }));
    expect(await screen.findByRole('heading', { name: '연습문제 3번' })).toBeInTheDocument();
  });

  it('튜티가 C 코드를 제출하면 채점 결과가 표시된다', async () => {
    const user = userEvent.setup();
    renderApp('/teams/1/assignments/2', { userId: TUTEE });
    const editor = await screen.findByLabelText('코드');
    await user.clear(editor);
    await user.type(editor, 'int main(){{int a,b;scanf("%d %d",&a,&b);printf("%d",a+b);}');
    await user.click(screen.getByRole('button', { name: '제출' }));
    await waitFor(() => expect(screen.getByText('3 / 3 통과')).toBeInTheDocument(), { timeout: 6000 });
  }, 10000);

  it('같은 기기에서 다른 사람이 쓰던 코드는 보이지 않는다', async () => {
    const user = userEvent.setup();
    const { unmount } = renderApp('/teams/1/assignments/2', { userId: TUTEE });
    const editor = await screen.findByLabelText('코드');
    await user.clear(editor);
    await user.type(editor, 'secret');
    await waitFor(() => expect(Object.values(localStorage)).toContain('secret'));
    unmount();
    renderApp('/teams/1/assignments/2', { userId: 3 });
    expect(await screen.findByLabelText('코드')).not.toHaveValue('secret');
  });

  it('1분에 10번 넘게 코드를 제출하면 이유를 보여주고 쓰던 코드는 그대로 둔다', async () => {
    const db = getDb();
    const base = db.submissions.find((s) => s.id === 3)!;
    for (let i = 0; i < 10; i++) db.submissions.push({ ...base, id: 800 + i, userId: TUTEE, verdict: 'WRONG_ANSWER', submittedAt: new Date().toISOString() });
    const user = userEvent.setup();
    renderApp('/teams/1/assignments/2', { userId: TUTEE });
    const editor = await screen.findByLabelText('코드');
    expect(screen.getByText('1분에 10번까지 제출할 수 있습니다.')).toBeInTheDocument();
    await user.clear(editor);
    await user.type(editor, 'int main()');
    await user.click(screen.getByRole('button', { name: '다시 제출' }));
    expect(await screen.findByText(/너무 자주 제출했습니다/)).toBeInTheDocument();
    expect(editor).toHaveValue('int main()');
  });

  it('풀이 파일의 합계가 25MB 를 넘으면 제출 전에 알려 준다', async () => {
    const user = userEvent.setup();
    renderApp('/teams/1/assignments/1', { userId: TUTEE });
    const file = (name: string, mb: number) => {
      const f = new File(['x'], name, { type: 'image/jpeg' });
      Object.defineProperty(f, 'size', { value: mb * 1024 * 1024 });
      return f;
    };
    const input = await screen.findByLabelText('풀이 파일 선택');
    await user.upload(input, [file('a.jpg', 15), file('b.jpg', 12)]);
    expect(screen.getByRole('alert')).toHaveTextContent('합계 27.0MB / 25MB');
    expect(screen.getByRole('button', { name: '다시 제출' })).toBeDisabled();
    await user.click(screen.getAllByRole('button', { name: '빼기' })[1]);
    expect(screen.getByText('합계 15.0MB / 25MB')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '다시 제출' })).toBeEnabled();
  });

  it.each([
    ['본인', 3, '/teams/1/assignments/2'],
    ['튜터', TUTOR, '/teams/1/assignments/2/submissions/3'],
  ])('채점 오류는 오답과 구분해 보여주고 다시 채점할 수 있다(%s)', async (_who, userId, path) => {
    const user = userEvent.setup();
    renderApp(path, { userId });
    expect(await screen.findByText('채점 오류')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '다시 채점' }));
    await waitFor(() => expect(screen.getByText('3 / 3 통과')).toBeInTheDocument(), { timeout: 6000 });
    expect(screen.queryByRole('button', { name: '다시 채점' })).not.toBeInTheDocument();
  }, 10000);

  it('튜터는 제출물을 채점한다', async () => {
    const user = userEvent.setup();
    renderApp('/teams/1/assignments/1/submissions/2', { userId: TUTOR });
    const score = await screen.findByLabelText('점수 (0~10)');
    await user.clear(score);
    await user.type(score, '11');
    expect(screen.getByRole('button', { name: '채점 저장' })).toBeDisabled();
    await user.clear(score);
    await user.type(score, '8');
    await user.click(screen.getByRole('button', { name: '채점 저장' }));
    await waitFor(() => expect(getDb().submissions.find((s) => s.id === 2)?.score).toBe(8));
  });

  it('코멘트는 1000자까지 쓸 수 있다', async () => {
    renderApp('/teams/1/assignments/1/submissions/2', { userId: TUTOR });
    const comment = await screen.findByLabelText('코멘트');
    fireEvent.change(comment, { target: { value: '가'.repeat(1001) } });
    expect(screen.getByText(/1000자까지 쓸 수 있습니다. 지금 1001자/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '채점 저장' })).toBeDisabled();
    fireEvent.change(comment, { target: { value: '가'.repeat(1000) } });
    expect(screen.getByText('1000 / 1000자')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '채점 저장' })).toBeEnabled();
  });
});

describe('TestResults', () => {
  const base: Submission = {
    id: 1, assignmentId: 2, userId: 2, userName: 'a', submittedAt: '', late: false, verdict: 'WRONG_ANSWER', score: 0, graded: false,
    files: [], code: '', compileMessage: null, comment: null,
    results: [
      { testCaseId: 1, hidden: false, verdict: 'WRONG_ANSWER', timeMs: 1, memoryKb: 1, input: '1 2', expectedOutput: '3', actualOutput: '0' },
      { testCaseId: 2, hidden: true, verdict: 'ACCEPTED', timeMs: 1, memoryKb: 1 },
    ],
  };
  it('공개 케이스의 오답만 입출력을 보여주고 숨김 케이스는 결과만 보여준다', () => {
    render(<TestResults submission={base} />);
    expect(screen.getByText('1 / 2 통과')).toBeInTheDocument();
    expect(screen.getByText('(숨김)')).toBeInTheDocument();
    expect(screen.getAllByText('기대 출력')).toHaveLength(1);
  });
  it.each([undefined, null])('옛 제출처럼 입출력이 %s 이면 빈 칸 대신 결과만 보여준다', (none) => {
    const results = [{ ...base.results[0], input: none, expectedOutput: none, actualOutput: none }, base.results[1]];
    render(<TestResults submission={{ ...base, results }} />);
    expect(screen.getByText('1 / 2 통과')).toBeInTheDocument();
    expect(screen.queryByText('기대 출력')).not.toBeInTheDocument();
  });
  it('케이스 목록이 오지 않아도 깨지지 않는다', () => {
    const { container } = render(<TestResults submission={{ ...base, results: null as unknown as Submission['results'] }} />);
    expect(container).toBeEmptyDOMElement();
  });
  it('컴파일 오류 메시지를 보여준다', () => {
    render(<TestResults submission={{ ...base, verdict: 'COMPILE_ERROR', compileMessage: 'error: expected ;', results: [] }} />);
    expect(screen.getByText('error: expected ;')).toBeInTheDocument();
  });
});
