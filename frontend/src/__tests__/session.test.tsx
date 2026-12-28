import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderApp, TUTOR, TUTEE } from '@/test/utils';
import { getDb } from '@/mocks/db';
import { isoToLocalInput } from '@/lib/format';

describe('회차 기록과 출석', () => {
  it('튜터가 회차를 시작하면 출석 코드가 보이고, 튜티는 그 코드로 출석한다', async () => {
    const user = userEvent.setup();
    const { unmount } = renderApp('/teams/1/sessions', { userId: TUTOR });
    await startSession(user);
    const code = (await screen.findByTestId('attendance-code')).textContent!;
    expect(code).toMatch(/^\d{4}$/);
    expect(screen.getByRole('heading', { name: '5회차' })).toBeInTheDocument();
    unmount();

    const live = getDb().sessions.find((s) => s.status === 'IN_PROGRESS')!;
    renderApp(`/teams/1/sessions/${live.id}`, { userId: TUTEE });
    const input = await screen.findByLabelText('출석 코드');
    await user.type(input, code === '0000' ? '1111' : '0000');
    await user.click(screen.getByRole('button', { name: '출석' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('출석 코드가 올바르지 않습니다');

    await user.clear(input);
    await user.type(input, code);
    await user.click(screen.getByRole('button', { name: '출석' }));
    expect(await screen.findByText('출석 완료')).toBeInTheDocument();
  });

  it('90분 전에 종료하려 하면 한 번 더 확인한다', async () => {
    const user = userEvent.setup();
    renderApp('/teams/1/sessions', { userId: TUTOR });
    await startSession(user);
    await user.click(await screen.findByRole('button', { name: '회차 종료' }));
    expect(screen.getByText(/이수 횟수에 포함되지 않습니다/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '종료' }));
    expect(await screen.findByRole('link', { name: '주간보고서 작성' })).toBeInTheDocument();
  });

  it('오프라인 회차는 건물을 입력해야 시작할 수 있고 즐겨찾기로 채울 수 있다', async () => {
    const user = userEvent.setup();
    renderApp('/teams/1/sessions', { userId: TUTOR });
    const building = await screen.findByLabelText('건물');
    await user.clear(building);
    expect(screen.getByRole('button', { name: '회차 시작' })).toBeDisabled();
    await user.click(await screen.findByRole('button', { name: '학술정보원 3층 그룹스터디실' }));
    expect(building).toHaveValue('학술정보원');
    expect(screen.getByRole('button', { name: '회차 시작' })).toBeEnabled();
  });

  it('온라인 회차는 쓴 도구를 적고 장소에 함께 보여준다', async () => {
    const user = userEvent.setup();
    renderApp('/teams/1/sessions', { userId: TUTOR });
    await user.click(await screen.findByRole('radio', { name: '온라인' }));
    await user.type(screen.getByLabelText('온라인 도구'), 'Google Meet');
    await user.click(screen.getByRole('button', { name: '회차 시작' }));
    expect(await screen.findByText('온라인 (Google Meet)')).toBeInTheDocument();
  });
});

describe('현장 촬영 증빙', () => {
  it('회차 화면의 작은 사진도 잘리지 않아 아래쪽 워터마크가 보인다', async () => {
    getDb().sessions.find((s) => s.id === 4)!.evidences = [
      { id: 900, kind: 'GROUP', source: 'CAMERA', imageUrl: 'data:image/jpeg;base64,', capturedAt: new Date().toISOString() },
    ];
    renderApp('/teams/1/sessions/4', { userId: TUTOR });
    expect(await screen.findByRole('img', { name: '단체사진' })).toHaveClass('object-contain');
  });
});

describe('회차 고치기', () => {
  it('회차를 지우기 전에 화면 안에서 확인하고, 지우면 목록으로 간다', async () => {
    const user = userEvent.setup();
    const { router } = renderApp('/teams/1/sessions/4', { userId: TUTOR });
    await user.click(await screen.findByRole('button', { name: '회차 삭제' }));
    expect(screen.getByText(/되돌릴 수 없습니다/)).toBeInTheDocument();
    expect(getDb().sessions.some((s) => s.id === 4)).toBe(true);
    await user.click(screen.getByRole('button', { name: '삭제' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/teams/1/sessions'));
    expect(getDb().sessions.some((s) => s.id === 4)).toBe(false);
    await waitFor(() => expect(screen.queryByText('4회차')).not.toBeInTheDocument());
  });

  it('뒤 회차 보고서를 제출했으면 지울 수 없는 이유를 보여준다', async () => {
    getDb().weekly.find((w) => w.sessionId === 1)!.status = 'DRAFT';
    const user = userEvent.setup();
    renderApp('/teams/1/sessions/1', { userId: TUTOR });
    await user.click(await screen.findByRole('button', { name: '회차 삭제' }));
    await user.click(screen.getByRole('button', { name: '삭제' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('뒤 회차의 보고서를 이미 제출해');
  });

  it('종료 시각은 앞당기기만 할 수 있다', async () => {
    const user = userEvent.setup();
    const s = getDb().sessions.find((x) => x.id === 4)!;
    const at = (min: number) => isoToLocalInput(new Date(new Date(s.startedAt).getTime() + min * 60000).toISOString());
    renderApp('/teams/1/sessions/4', { userId: TUTOR });
    await user.click(await screen.findByRole('button', { name: '종료 시각 앞당기기' }));
    const input = screen.getByLabelText('실제 종료 시각');
    fireEvent.change(input, { target: { value: at(120) } });
    expect(screen.getByRole('button', { name: '앞당기기' })).toBeDisabled();
    fireEvent.change(input, { target: { value: at(61) } });
    await user.click(screen.getByRole('button', { name: '앞당기기' }));
    expect(screen.getByText(/90분에 못 미쳐/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '바꾸기' }));
    await waitFor(() => expect(getDb().sessions.find((x) => x.id === 4)!.durationMinutes).toBe(61));
  });

  it('화면 캡처가 남아 있으면 지운 뒤에 대면으로 바꿀 수 있다', async () => {
    const s = getDb().sessions.find((x) => x.id === 4)!;
    Object.assign(s, { mode: 'ONLINE', place: null, evidences: [{ id: 900, kind: 'GROUP', source: 'SCREEN', imageUrl: 'data:,', capturedAt: s.startedAt }] });
    const user = userEvent.setup();
    renderApp('/teams/1/sessions/4', { userId: TUTOR });
    await user.click(await screen.findByRole('button', { name: '변경' }));
    await user.click(screen.getByRole('radio', { name: '오프라인' }));
    await user.type(screen.getByLabelText('건물'), '학술정보원');
    expect(screen.getByText(/화면 캡처를 지우고 다시 찍어 주세요/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '저장' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: '화면 캡처 지우기' }));
    await waitFor(() => expect(screen.getByRole('button', { name: '저장' })).toBeEnabled());
    await user.click(screen.getByRole('button', { name: '저장' }));
    await waitFor(() => expect(getDb().sessions.find((x) => x.id === 4)).toMatchObject({ mode: 'OFFLINE', evidences: [] }));
  });

  it('튜터는 출석을 직접 처리하고 취소할 수 있다', async () => {
    const user = userEvent.setup();
    renderApp('/teams/1/sessions/4', { userId: TUTOR });
    await user.click(await screen.findByRole('button', { name: '최튜티 출석 처리' }));
    await user.click(await screen.findByRole('button', { name: '최튜티 출석 취소' }));
    const box = screen.getByText(/최튜티의 출석을 취소할까요/).parentElement!;
    await user.click(within(box).getByRole('button', { name: '출석 취소' }));
    expect(await screen.findByRole('button', { name: '최튜티 출석 처리' })).toBeInTheDocument();
  });

  const approveLate = () => Object.assign(getDb().memberships.find((m) => m.id === 4)!, { status: 'APPROVED', approvedAt: new Date().toISOString() });

  it('회차가 끝난 뒤 승인된 튜티는 결석 대신 안내로 보이고, 출석 처리하면 참여 인원에 센다', async () => {
    const user = userEvent.setup();
    approveLate();
    renderApp('/teams/1/sessions/4', { userId: TUTOR });
    expect(await screen.findByText('출석 1 / 2')).toBeInTheDocument();
    expect(screen.getByText(/튜티 2명 중 1명 이상/)).toBeInTheDocument();
    const row = screen.getByText('정튜티').closest('li')!;
    expect(within(row).getByText('이 회차 뒤에 승인됨')).toBeInTheDocument();
    expect(within(row).queryByText('결석')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '정튜티 출석 처리' }));
    expect(await screen.findByText('출석 2 / 3')).toBeInTheDocument();
    expect(screen.getByText(/튜티 3명 중 2명 이상/)).toBeInTheDocument();
    expect(screen.queryByText('이 회차 뒤에 승인됨')).not.toBeInTheDocument();
  });

  it('튜티에게는 나중에 승인된 튜티를 보여주지 않는다', async () => {
    approveLate();
    renderApp('/teams/1/sessions/4', { userId: TUTEE });
    expect(await screen.findByText('출석 1 / 2')).toBeInTheDocument();
    expect(screen.queryByText('정튜티')).not.toBeInTheDocument();
  });

  it('보고서를 제출한 회차는 고치는 버튼 대신 이유를 보여준다', async () => {
    renderApp('/teams/1/sessions/2', { userId: TUTOR });
    expect(await screen.findByRole('note')).toHaveTextContent('다시 수정');
    expect(screen.queryByRole('button', { name: '회차 삭제' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /출석 취소/ })).not.toBeInTheDocument();
  });

  it('튜티에게는 고치는 버튼이 없다', async () => {
    renderApp('/teams/1/sessions/4', { userId: TUTEE });
    expect(await screen.findByRole('heading', { name: '4회차' })).toBeInTheDocument();
    expect(screen.queryByText('회차 기록 고치기')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /출석/ })).not.toBeInTheDocument();
  });
});

async function startSession(user: ReturnType<typeof userEvent.setup>) {
  // 즐겨찾기 장소가 채워져 시작 버튼이 활성화될 때까지 기다린다.
  const btn = await screen.findByRole('button', { name: '회차 시작' });
  await waitFor(() => expect(btn).toBeEnabled());
  await user.click(btn);
}
