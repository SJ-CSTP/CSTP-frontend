import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderApp, TUTEE } from '@/test/utils';
import { getDb } from '@/mocks/db';

describe('알림', () => {
  it('알림을 열면 읽음으로 바뀌고 안 읽은 개수가 준다', async () => {
    const user = userEvent.setup();
    const createdAt = new Date().toISOString();
    getDb().notifications.push(
      { id: 901, userId: TUTEE, message: '회차로 가는 알림', link: '/teams/1/sessions', read: false, createdAt },
      { id: 902, userId: TUTEE, message: '갈 곳이 없는 알림', link: null, read: false, createdAt },
    );
    const { router } = renderApp('/notifications', { userId: TUTEE });
    await user.click(await screen.findByRole('button', { name: /갈 곳이 없는 알림/ }));
    expect(await screen.findByRole('link', { name: '알림 1개' })).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: /회차로 가는 알림/ }));
    expect(router.state.location.pathname).toBe('/teams/1/sessions');
    expect(await screen.findByRole('link', { name: '알림 0개' })).toBeInTheDocument();
    await waitFor(() => expect(getDb().notifications.every((n) => n.read)).toBe(true));
  });
});
