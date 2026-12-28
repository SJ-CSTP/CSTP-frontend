import { lazy, Suspense } from 'react';
import PlainCodeEditor from './PlainCodeEditor';
import { Loading } from './ui';

const LOAD_TIMEOUT_MS = 15_000;

/** 편집기 파일을 받지 못하거나 너무 오래 걸리면 일반 입력창으로 바꿔, 코드 제출이 막히지 않게 한다. */
const Monaco = lazy(() =>
  Promise.race([
    import('./MonacoEditor'),
    new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), LOAD_TIMEOUT_MS)),
  ]).catch(() => ({ default: PlainCodeEditor })),
);

export const C_TEMPLATE = `#include <stdio.h>

int main(void) {
    
    return 0;
}
`;

export interface CodeEditorProps {
  value: string;
  onChange?: (v: string) => void;
  readOnly?: boolean;
  height?: number | string;
}

/** Monaco Editor 기반 C 코드 편집기. 무거운 편집기 번들은 필요할 때만 불러온다. */
export function CodeEditor({ value, onChange, readOnly, height = 360 }: CodeEditorProps) {
  return (
    <div className="overflow-hidden rounded-xl border border-gray-300" data-testid="code-editor">
      <Suspense fallback={<Loading label="편집기를 불러오는 중" />}>
        <Monaco value={value} onChange={onChange} readOnly={readOnly} height={height} />
      </Suspense>
    </div>
  );
}
