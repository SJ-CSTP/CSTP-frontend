import Editor, { loader } from '@monaco-editor/react';
import * as monaco from 'monaco-editor/editor/editor.api';
import 'monaco-editor/features/register.all';
import 'monaco-editor/languages/definitions/cpp/register';
import EditorWorker from 'monaco-editor/editor/editor.worker?worker';
import type { CodeEditorProps } from './CodeEditor';

/*
 * 편집기를 외부 CDN 이 아니라 우리 빌드에서 불러온다. 언어는 C(cpp 정의)만, worker 는 기본 편집기 것만 넣는다.
 * 수 MB 라서 이 파일은 CodeEditor 에서 지연 로딩으로만 불러온다.
 */
self.MonacoEnvironment = { getWorker: () => new EditorWorker() };
loader.config({ monaco });

export default function MonacoEditor({ value, onChange, readOnly, height }: CodeEditorProps) {
  return (
    <Editor
      height={height}
      language="c"
      theme="vs-dark"
      value={value}
      onChange={(v) => onChange?.(v ?? '')}
      options={{
        ariaLabel: '코드',
        readOnly,
        minimap: { enabled: false },
        fontSize: 14,
        tabSize: 4,
        scrollBeyondLastLine: false,
        automaticLayout: true,
        wordWrap: 'on',
      }}
    />
  );
}
