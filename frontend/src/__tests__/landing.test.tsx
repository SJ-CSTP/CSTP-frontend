import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderApp, TUTOR } from '@/test/utils';

describe('서비스 소개 화면', () => {
  it('로그인하지 않고 첫 화면으로 오면 소개 화면을 보여 준다', async () => {
    const { router } = renderApp('/');
    expect(await screen.findByRole('heading', { level: 1, name: /흩어진 튜터링 기록이/ })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/intro');
  });

  it('스크롤 없이도 이용 방법 세 단계와 시작 버튼이 보인다', async () => {
    renderApp('/intro');
    await screen.findByRole('heading', { level: 2, name: '세 단계면 보고서까지 끝나요' });
    for (const title of ['회차를 시작해요', '현장을 찍어요', '보고서가 완성돼요']) {
      expect(screen.getByRole('heading', { level: 3, name: title })).toBeInTheDocument();
    }
    expect(screen.getByRole('img', { name: '체크 항목이 모두 채워지고 완료 도장이 찍힌 주간보고서 그림' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '로그인하고 시작하기' })).toHaveAttribute('href', '/login');
  });

  it('로그인 버튼을 누르면 로그인 화면으로 간다', async () => {
    renderApp('/intro');
    const user = userEvent.setup();
    const header = await screen.findByRole('banner');
    await user.click(within(header).getByRole('link', { name: '로그인' }));
    expect(await screen.findByRole('heading', { level: 1, name: '로그인' })).toBeInTheDocument();
  });

  it('로그인한 사용자는 소개 화면 대신 팀 목록으로 간다', async () => {
    renderApp('/intro', { userId: TUTOR });
    expect(await screen.findByText('C언어 기초 튜터링')).toBeInTheDocument();
  });
});
