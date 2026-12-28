import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderApp, TUTOR, TUTEE } from '@/test/utils';
import { getDb } from '@/mocks/db';

describe('주간보고서', () => {
  it('자동 항목을 채워 보여주고, 증빙사진이 없으면 완료할 수 없다', async () => {
    renderApp('/teams/1/sessions/4/report', { userId: TUTOR });
    expect(await screen.findByRole('heading', { name: '4회차 주간보고서' })).toBeInTheDocument();
    const dl = screen.getByText('참석자').closest('dl')!;
    expect(dl).toHaveTextContent('작성자김튜터');
    expect(dl).toHaveTextContent('참석자김튜터, 박튜티');
    expect(dl).toHaveTextContent('결석자최튜티');
    expect(screen.getByRole('button', { name: '작성 완료' })).toBeDisabled();
  });

  it('필수 항목을 검증하고, 사진이 모두 있으면 제출된다', async () => {
    const s = getDb().sessions.find((x) => x.id === 4)!;
    s.evidences = [
      { id: 900, kind: 'GROUP', source: 'CAMERA', imageUrl: 'data:,', capturedAt: s.startedAt },
      { id: 901, kind: 'CONTENT', source: 'CAMERA', imageUrl: 'data:,', capturedAt: s.startedAt },
    ];
    const user = userEvent.setup();
    renderApp('/teams/1/sessions/4/report', { userId: TUTOR });
    await user.click(await screen.findByRole('button', { name: '작성 완료' }));
    expect(await screen.findByText('주제를 입력해 주세요.')).toBeInTheDocument();

    await user.type(screen.getByLabelText('학습 방식'), '문제 풀이');
    await user.type(screen.getByLabelText('주제'), '함수와 재귀');
    await user.type(screen.getByLabelText('내용'), '재귀 함수로 팩토리얼과 피보나치를 구현했다.');
    await user.type(screen.getByLabelText('주요 성과'), '재귀 호출 흐름을 이해했다.');
    expect(screen.queryByLabelText('개선점 및 건의')).not.toBeInTheDocument();
    expect(screen.getByText('튜터 활동평가를 입력해 주세요.')).toBeInTheDocument();
    expect(screen.getByText('다음 차주 활동계획을 입력해 주세요.')).toBeInTheDocument();
    await user.type(screen.getByLabelText('튜터 활동평가'), '난이도 조절이 필요했다.');
    await user.type(screen.getByLabelText('다음 차주 활동계획'), '포인터 예제를 푼다.');
    await user.click(screen.getByRole('button', { name: /온라인 동시 참여 진행/ }));
    await user.click(screen.getByRole('button', { name: '작성 완료' }));
    expect(await screen.findByText('제출 완료')).toBeInTheDocument();
    const preview = screen.getByRole('article', { name: '주간보고서 미리보기' });
    expect(preview).toHaveTextContent('함수와 재귀');
    expect(preview).toHaveTextContent('차수4차');
    expect(preview).toHaveTextContent(/주제 및 내용.*구현했다\. ?온라인 동시 참여 진행/);
    expect(preview).toHaveTextContent('튜터 김튜터난이도 조절이 필요했다.');
    expect(preview).toHaveTextContent('다음 차주 활동계획포인터 예제를 푼다.');
    expect(preview).toHaveTextContent(/참여자 명단1\. 컴퓨터공학과 김튜터\s*2\. 컴퓨터공학과 박튜티/);
    expect(preview).not.toHaveTextContent('개선점');

    await user.click(screen.getByRole('button', { name: '다시 수정' }));
    expect(await screen.findByLabelText('다음 차주 활동계획')).toHaveValue('포인터 예제를 푼다.');
    expect(screen.getByText('작성 중')).toBeInTheDocument();
  }, 15000);

  it('재학생학습역량은 개선점 및 건의를 쓰고 신입생SW역량 칸은 없다', async () => {
    const s = getDb().sessions.find((x) => x.id === 6)!;
    s.evidences = [
      { id: 900, kind: 'GROUP', source: 'CAMERA', imageUrl: 'data:,', capturedAt: s.startedAt },
      { id: 901, kind: 'CONTENT', source: 'CAMERA', imageUrl: 'data:,', capturedAt: s.startedAt },
    ];
    const user = userEvent.setup();
    renderApp('/teams/2/sessions/6/report', { userId: TUTOR });
    await user.type(await screen.findByLabelText('학습 방식'), '문제 풀이');
    expect(screen.queryByLabelText('튜터 활동평가')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('다음 차주 활동계획')).not.toBeInTheDocument();
    await user.type(screen.getByLabelText('주제'), '스택');
    await user.type(screen.getByLabelText('내용'), '스택을 배열로 구현하고 괄호 검사에 썼다.');
    await user.type(screen.getByLabelText('주요 성과'), '스택을 구현했다.');
    await user.click(screen.getByRole('button', { name: /온라인 동시 참여 진행/ }));
    await user.click(screen.getByRole('button', { name: '작성 완료' }));
    expect(await screen.findByText('제출 완료')).toBeInTheDocument();
    const preview = screen.getByRole('article', { name: '주간보고서 미리보기' });
    expect(preview).toHaveTextContent('개선점 및 건의온라인 동시 참여 진행');
    expect(preview).not.toHaveTextContent('다음 차주 활동계획');
  }, 15000);

  it('쓰던 글은 보고서를 다시 받아도 지워지지 않는다', async () => {
    const user = userEvent.setup();
    const { client } = renderApp('/teams/1/sessions/4/report', { userId: TUTOR });
    await user.type(await screen.findByLabelText('주제'), '함수');
    getDb().sessions.find((x) => x.id === 4)!.evidences = [{ id: 900, kind: 'GROUP', source: 'CAMERA', imageUrl: 'data:,', capturedAt: '' }];
    await client.invalidateQueries();
    expect(await screen.findByText('단체사진 있음')).toBeInTheDocument();
    expect(screen.getByLabelText('주제')).toHaveValue('함수');
  });

  it('신입생SW역량 튜티는 튜터 평가와 자기 활동평가만 보고 파일은 받지 않는다', async () => {
    renderApp('/teams/1/sessions/2/report', { userId: TUTEE });
    const preview = await screen.findByRole('article', { name: '주간보고서 미리보기' });
    expect(preview).toHaveTextContent('튜터 김튜터');
    expect(preview).toHaveTextContent('튜티 박튜티');
    expect(preview).not.toHaveTextContent('튜티 최튜티');
    expect(screen.queryByRole('button', { name: '양식 파일 내려받기' })).not.toBeInTheDocument();
    expect(screen.getByText(/활동평가는 튜터와 본인 것만/)).toBeInTheDocument();
  });

  it('재학생학습역량 튜티는 주간보고서 파일을 받을 수 있다', async () => {
    renderApp('/teams/2/sessions/5/report', { userId: TUTEE });
    expect(await screen.findByRole('button', { name: '양식 파일 내려받기' })).toBeInTheDocument();
    expect(screen.queryByText(/활동평가는 튜터와 본인 것만/)).not.toBeInTheDocument();
  });

  it('튜티에게는 다시 수정 버튼이 없다', async () => {
    renderApp('/teams/1/sessions/2/report', { userId: TUTEE });
    expect(await screen.findByText('제출 완료')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '다시 수정' })).not.toBeInTheDocument();
  });

  it('신입생SW역량 활동평가는 튜터가 과제에 남긴 점수와 코멘트로 채워지고, 튜터가 다듬을 수 있다', async () => {
    const db = getDb();
    db.weekly.find((w) => w.sessionId === 2)!.status = 'DRAFT';
    db.submissions = db.submissions.filter((x) => x.userId !== 3);
    const user = userEvent.setup();
    renderApp('/teams/1/sessions/2/report', { userId: TUTOR });
    const first = await screen.findByLabelText('박튜티 활동평가');
    expect(first).toHaveValue('반복문 손풀이: 9/10점. 풀이 과정이 깔끔합니다.');
    expect(screen.getByLabelText('최튜티 활동평가')).toHaveValue('반복문 손풀이: 미제출');

    await user.clear(first);
    await user.type(first, '반복문 손풀이 9점, 풀이 과정을 깔끔하게 정리함.');
    await user.click(screen.getByRole('button', { name: '임시 저장' }));
    await waitFor(() =>
      expect(getDb().evaluations).toContainEqual({ sessionId: 2, userId: TUTEE, text: '반복문 손풀이 9점, 풀이 과정을 깔끔하게 정리함.' }),
    );
    expect(await screen.findByText('수정함')).toBeInTheDocument();
  });

  it('고친 활동평가만 보내서, 열어 둔 사이 채점이 바뀐 튜티는 새 초안을 따른다', async () => {
    const db = getDb();
    db.weekly.find((w) => w.sessionId === 2)!.status = 'DRAFT';
    const user = userEvent.setup();
    const { client } = renderApp('/teams/1/sessions/2/report', { userId: TUTOR });
    const mine = await screen.findByLabelText('박튜티 활동평가');
    await user.clear(mine);
    await user.type(mine, '직접 쓴 평가');
    db.submissions.find((s) => s.id === 2)!.score = 3;
    // 저장할 때까지 화면이 새 채점을 모르는 경우
    await user.click(screen.getByRole('button', { name: '임시 저장' }));
    expect(await screen.findByText('수정함')).toBeInTheDocument();
    expect(getDb().evaluations).toEqual([{ sessionId: 2, userId: TUTEE, text: '직접 쓴 평가' }]);
    await waitFor(() => expect((screen.getByLabelText('최튜티 활동평가') as HTMLTextAreaElement).value).toContain('3/10점'));

    // 다른 칸을 쓰는 중에 새 채점을 받으면 고치지 않은 평가만 새 초안으로 바뀐다
    await user.type(screen.getByLabelText('주제'), ' 추가');
    db.submissions.find((s) => s.id === 2)!.score = 4;
    await client.invalidateQueries();
    await waitFor(() => expect((screen.getByLabelText('최튜티 활동평가') as HTMLTextAreaElement).value).toContain('4/10점'));
    expect((screen.getByLabelText('주제') as HTMLInputElement).value).toMatch(/ 추가$/);

    // 고친 것을 비우면 자동 초안으로 돌아간다
    await user.clear(screen.getByLabelText('박튜티 활동평가'));
    await user.click(screen.getByRole('button', { name: '임시 저장' }));
    await waitFor(() => expect(getDb().evaluations).toEqual([]));
    await waitFor(() => expect((screen.getByLabelText('박튜티 활동평가') as HTMLTextAreaElement).value).toContain('9/10점'));
  });

  it('결과보고서는 차시별 표와 튜티별 결석을 집계한다', async () => {
    renderApp('/teams/1/result-report', { userId: TUTOR });
    expect(await screen.findByText('4차시 / 6시간 20분')).toBeInTheDocument();
    expect(screen.getByText('주간보고서 미작성')).toBeInTheDocument();
    expect(screen.getAllByText('개념 설명 후 문제 풀이')).toHaveLength(3);
    const rows = screen.getAllByRole('row');
    expect(rows.some((r) => /최튜티\s*1회/.test(r.textContent ?? ''))).toBe(true);
  });
});
