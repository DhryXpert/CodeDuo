import { useEffect, useRef, useState } from 'react';
import Editor from '@monaco-editor/react';
import toast from 'react-hot-toast';
import { LuCode, LuCopy, LuMinus, LuPlus, LuRotateCcw } from 'react-icons/lu';
import { useTheme } from '../../context/ThemeContext';

const LANGUAGES = [
  { value: 'javascript', label: 'JavaScript' },
  { value: 'typescript', label: 'TypeScript' },
  { value: 'python', label: 'Python' },
  { value: 'java', label: 'Java' },
  { value: 'cpp', label: 'C++' },
  { value: 'html', label: 'HTML' },
  { value: 'css', label: 'CSS' },
];

const DEFAULT_SNIPPETS = {
  javascript: '// Welcome to CodeDuo! Start coding together...\n',
  typescript: '// Welcome to CodeDuo! Start coding together...\n',
  python: '# Welcome to CodeDuo! Start coding together...\n',
  java: '// Welcome to CodeDuo! Start coding together...\npublic class Main {\n  public static void main(String[] args) {\n    \n  }\n}\n',
  cpp: '// Welcome to CodeDuo! Start coding together...\n#include <iostream>\nusing namespace std;\n\nint main() {\n  return 0;\n}\n',
  html: '<!-- Welcome to CodeDuo! -->\n<div>Hello CodeDuo</div>\n',
  css: '/* Welcome to CodeDuo! */\nbody {\n  margin: 0;\n}\n',
};

const THROTTLE_MS = 120;

export default function SharedCodeEditor({
  code,
  language,
  isRemoteUpdateRef,
  onCodeChange,
  onLanguageChange,
  readOnly = false,
  socketConnected = false,
}) {
  const { theme } = useTheme();
  const [fontSize, setFontSize] = useState(14);
  const throttleTimerRef = useRef(null);
  const latestCodeRef = useRef(code);

  useEffect(() => {
    latestCodeRef.current = code;
  }, [code]);

  useEffect(() => {
    return () => {
      if (throttleTimerRef.current) {
        clearTimeout(throttleTimerRef.current);
      }
    };
  }, []);

  const handleEditorChange = (value) => {
    const nextCode = value ?? '';

    // Suppress echo loop when applying remote Socket.io updates
    if (isRemoteUpdateRef?.current) {
      isRemoteUpdateRef.current = false;
      return;
    }

    latestCodeRef.current = nextCode;

    if (throttleTimerRef.current) {
      clearTimeout(throttleTimerRef.current);
    }

    throttleTimerRef.current = setTimeout(() => {
      onCodeChange?.(latestCodeRef.current);
    }, THROTTLE_MS);
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(latestCodeRef.current || '');
      toast.success('Code copied to clipboard!');
    } catch {
      toast.error('Failed to copy code');
    }
  };

  const handleResetCode = () => {
    if (readOnly) return;
    const starter = DEFAULT_SNIPPETS[language] || DEFAULT_SNIPPETS.javascript;
    if (throttleTimerRef.current) {
      clearTimeout(throttleTimerRef.current);
    }
    onCodeChange?.(starter);
    toast.success('Editor reset to starter template');
  };

  return (
    <section className="card p-0 overflow-hidden flex flex-col h-full min-h-[480px]">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-gray-200/70 dark:border-slate-800">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
            <LuCode className="text-[#875cf5] text-lg" />
            <span>Shared Editor</span>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 text-[11px] font-medium rounded-full ${
              readOnly
                ? 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                : socketConnected
                  ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                  : 'bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                readOnly
                  ? 'bg-slate-500'
                  : socketConnected
                    ? 'bg-emerald-500'
                    : 'bg-amber-500'
              }`}
            />
            {readOnly ? 'Read-only' : socketConnected ? 'Live Sync' : 'Connecting...'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Language Selector */}
          <select
            value={language}
            disabled={readOnly}
            onChange={(e) => onLanguageChange?.(e.target.value)}
            aria-label="Select Language"
            className="text-xs font-medium text-slate-800 dark:text-slate-100 bg-slate-100 dark:bg-[#252532] rounded-lg px-3 py-1.5 border border-slate-200 dark:border-slate-700 outline-none focus:border-[#875cf5] disabled:opacity-60 cursor-pointer"
          >
            {LANGUAGES.map((lang) => (
              <option key={lang.value} value={lang.value}>
                {lang.label}
              </option>
            ))}
          </select>

          {/* Font Size Controls */}
          <div className="flex items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#252532]">
            <button
              type="button"
              onClick={() => setFontSize((s) => Math.max(12, s - 1))}
              title="Decrease font size"
              className="p-1.5 text-slate-600 dark:text-slate-300 hover:text-[#875cf5] cursor-pointer"
            >
              <LuMinus size={14} />
            </button>
            <span className="px-2 text-xs font-medium text-slate-700 dark:text-slate-200 select-none">
              {fontSize}px
            </span>
            <button
              type="button"
              onClick={() => setFontSize((s) => Math.min(22, s + 1))}
              title="Increase font size"
              className="p-1.5 text-slate-600 dark:text-slate-300 hover:text-[#875cf5] cursor-pointer"
            >
              <LuPlus size={14} />
            </button>
          </div>

          {/* Copy Code */}
          <button
            type="button"
            onClick={handleCopyCode}
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#252532] cursor-pointer"
          >
            <LuCopy size={14} />
            <span>Copy</span>
          </button>

          {/* Reset Code */}
          {!readOnly && (
            <button
              type="button"
              onClick={handleResetCode}
              className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#252532] cursor-pointer"
            >
              <LuRotateCcw size={14} />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      {/* Monaco Editor */}
      <div className="flex-1 min-h-[480px]">
        <Editor
          height="100%"
          minHeight="480px"
          language={language}
          value={code}
          theme={theme === 'dark' ? 'vs-dark' : 'light'}
          onChange={handleEditorChange}
          options={{
            fontSize,
            minimap: { enabled: false },
            wordWrap: 'on',
            scrollBeyondLastLine: false,
            automaticLayout: true,
            tabSize: 2,
            readOnly,
            padding: { top: 14, bottom: 14 },
          }}
        />
      </div>
    </section>
  );
}
