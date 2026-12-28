import type { CodeEditorProps } from './CodeEditor';

/** Monaco 를 불러오지 못했을 때 대신 쓰는 입력창. 코드를 쓰고 제출하는 데 필요한 것만 있다. */
export default function PlainCodeEditor({ value, onChange, height, readOnly }: CodeEditorProps) {
  return (
    <div>
      {!readOnly && <p className="bg-gray-100 px-3 py-2 text-xs text-gray-600">편집기를 불러오지 못해 기본 입력창으로 보여줍니다. 그대로 작성해 제출할 수 있습니다.</p>}
      <textarea
        aria-label="코드"
        className="block w-full resize-y bg-gray-900 p-3 font-mono text-sm text-gray-100"
        style={{ height }}
        value={value}
        readOnly={readOnly}
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
        onChange={(e) => onChange?.(e.target.value)}
      />
    </div>
  );
}
