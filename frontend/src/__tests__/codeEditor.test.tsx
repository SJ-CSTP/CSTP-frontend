import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { expect, it, vi } from 'vitest';
import { CodeEditor } from '@/components/CodeEditor';

// 새 버전을 배포한 뒤 옛 화면에서 편집기 파일을 받지 못하는 경우와 같다.
vi.mock('@/components/MonacoEditor', () => {
  throw new Error('Failed to fetch dynamically imported module');
});

function Harness() {
  const [code, setCode] = useState('int a;');
  return (
    <>
      <CodeEditor value={code} onChange={setCode} />
      <output>{code}</output>
    </>
  );
}

it('편집기를 불러오지 못하면 일반 입력창으로 코드를 쓸 수 있다', async () => {
  const user = userEvent.setup();
  render(<Harness />);
  const input = await screen.findByRole('textbox', { name: '코드' });
  expect(input).toHaveValue('int a;');
  await user.type(input, 'x');
  expect(screen.getByRole('status')).toHaveTextContent('int a;x');
});
