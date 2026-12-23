import React, { useState } from 'react';
import { ArrowRight, GraduationCap, Lock, Moon, Sun } from 'lucide-react';
import { api } from '../utils/api';
import type { ThemeMode } from '../hooks/useTheme';

interface LoginScreenProps {
  onSuccess: () => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
}

const LOGIN_VISUAL = '/src/assets/images/studentos_login_visual_1798044042450.jpg';

export const LoginScreen: React.FC<LoginScreenProps> = ({
  onSuccess,
  theme,
  onToggleTheme,
}) => {
  const [accessCode, setAccessCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessCode.trim()) {
      setError('Please enter the access code to continue.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      await api.login(accessCode.trim());
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to verify access code.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F6F8] text-[#111827] lg:h-screen lg:overflow-hidden dark:bg-[#14161B] dark:text-[#F1F3F7]">
      <div className="grid min-h-screen lg:h-full lg:grid-cols-2">
        {/* Left: calm login column */}
        <div className="flex flex-col justify-between p-6 sm:p-10 lg:p-12">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#2563EB] text-white">
                <GraduationCap className="h-5 w-5" aria-hidden="true" />
              </div>
              <span className="font-display text-lg font-bold tracking-tight text-[#111827] dark:text-[#F1F3F7]">
                StudentOS
              </span>
            </div>
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E3E6EC] bg-white text-[#525B6B] transition-colors hover:bg-[#F0F2F5] hover:text-[#111827] dark:border-[#2D323E] dark:bg-[#1C1F26] dark:text-[#A4ACBA] dark:hover:bg-[#242832] dark:hover:text-[#F1F3F7]"
            >
              {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            </button>
          </div>

          <div className="mx-auto my-12 w-full max-w-md">
            <p className="text-xs font-medium text-[#2563EB] dark:text-blue-400">
              Class 9-A · Academic Year 2026–27
            </p>
            <h1 className="font-display mt-3 text-3xl font-semibold tracking-tight text-[#111827] text-balance sm:text-4xl dark:text-[#F1F3F7]">
              One student record. One intelligent workspace.
            </h1>
            <p className="mt-3 text-[15px] leading-relaxed text-[#525B6B] dark:text-[#A4ACBA]">
              Manage Class 9th attendance, academics, observations, complaints, and fees—or ask the AI assistant in natural language.
            </p>

            <form onSubmit={handleSubmit} className="mt-8 space-y-4">
              <div>
                <label
                  htmlFor="access-code-input"
                  className="mb-1.5 block text-sm font-medium text-[#374151] dark:text-[#D1D5DB]"
                >
                  Demo Access Code
                </label>
                <div className="relative">
                  <Lock
                    className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#6B7485]"
                    aria-hidden="true"
                  />
                  <input
                    id="access-code-input"
                    type="password"
                    autoFocus
                    autoComplete="off"
                    value={accessCode}
                    onChange={(e) => {
                      setAccessCode(e.target.value);
                      if (error) setError('');
                    }}
                    placeholder="Enter access code"
                    className="w-full rounded-xl border border-[#D6DBE4] bg-white py-3 pr-4 pl-10 text-[15px] font-medium tracking-wider text-[#111827] transition-colors placeholder:font-normal placeholder:tracking-normal placeholder:text-[#858E9F] focus:border-[#2563EB] focus:outline-none focus:ring-3 focus:ring-blue-500/15 dark:border-[#323846] dark:bg-[#1C1F26] dark:text-[#F1F3F7] dark:placeholder:text-[#6B7485] dark:focus:border-blue-400"
                  />
                </div>
                {error && (
                  <p role="alert" className="mt-2 text-xs font-medium text-[#B91C1C] dark:text-red-400">
                    {error}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={loading}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 disabled:opacity-60 dark:focus-visible:ring-offset-[#14161B]"
              >
                {loading ? 'Unlocking...' : 'Open StudentOS'}
                {!loading && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
              </button>
            </form>

            <div className="mt-6 flex items-center justify-between border-t border-[#E3E6EC] pt-4 text-xs text-[#6B7485] dark:border-[#262B35] dark:text-[#858E9F]">
              <span>Demo code: <strong className="font-mono text-[#111827] dark:text-[#F1F3F7]">CLASS9</strong></span>
              <button
                type="button"
                onClick={() => {
                  setAccessCode('CLASS9');
                  setError('');
                }}
                className="font-medium text-[#2563EB] hover:underline dark:text-blue-400"
              >
                Fill demo code
              </button>
            </div>
          </div>

          <p className="text-xs text-[#6B7485] dark:text-[#858E9F]">
            Preloaded with fictional Class 9th records for demonstration.
          </p>
        </div>

        {/* Right: calm architectural visual panel */}
        <div className="relative hidden overflow-hidden bg-[#1E293B] lg:block">
          <img
            src={LOGIN_VISUAL}
            alt="Sunlit modern school library and study hall"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-900/25 to-slate-900/10" />
          <div className="absolute inset-x-10 bottom-10 max-w-lg text-white">
            <p className="font-display text-2xl font-semibold leading-snug tracking-tight text-balance">
              Everything about Class 9th, connected and ready to answer.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-200">
              <span>Attendance</span>
              <span aria-hidden="true">·</span>
              <span>Academics</span>
              <span aria-hidden="true">·</span>
              <span>Observations</span>
              <span aria-hidden="true">·</span>
              <span>Fees</span>
              <span aria-hidden="true">·</span>
              <span>AI Assistant</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
