import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowUp,
  Bot,
  CheckCircle2,
  Eraser,
  ExternalLink,
  Loader2,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import type {
  AIChatMessage,
  AIToolExecution,
  DashboardSummary,
} from '../../shared/types';
import { api } from '../utils/api';
import { formatCurrency } from '../utils/calculations';
import { MarkdownText } from './MarkdownText';

interface AIAssistantViewProps {
  summary: DashboardSummary | null;
  initialPrompt?: string | null;
  onConsumeInitialPrompt: () => void;
  onOpenStudent: (studentId: string) => void;
  onDataChanged: (toastMsg?: string) => void;
}

const PROMPT_GROUPS: Array<{ title: string; prompts: string[] }> = [
  {
    title: 'Demo Highlights',
    prompts: [
      'Class 9 ka complete analysis do',
      'Aaj Rahul ko absent mark karo aur Aman ki positive observation record karo',
      'Attendance aur academic performance ke beech patterns batao',
    ],
  },
  {
    title: 'Students & Attendance',
    prompts: [
      'Rahul ka complete profile dikhao',
      'Sabse achhe academic performers kaun hain?',
      'Kaun-kaun regularly absent rehta hai?',
    ],
  },
  {
    title: 'Observations, Complaints & Fees',
    prompts: [
      'Aaj ki saari complaints dikhao',
      'Jinki fees pending hai unki list dikhao',
      'Aman ki fees paid mark karo',
    ],
  },
];

const WELCOME_MESSAGE: AIChatMessage = {
  id: 'welcome',
  role: 'assistant',
  timestamp: new Date().toISOString(),
  content: `Welcome to **StudentOS AI Assistant** for Class 9-A. I am connected directly to the live student database—anything you ask or update here reflects immediately on your dashboard, profiles, attendance, and reports.

You can write naturally in **English** or **Hinglish**. For sensitive actions like fee updates or deleting a student, I will always ask for your confirmation before executing.`,
};

export const AIAssistantView: React.FC<AIAssistantViewProps> = ({
  summary,
  initialPrompt,
  onConsumeInitialPrompt,
  onOpenStudent,
  onDataChanged,
}) => {
  const [messages, setMessages] = useState<AIChatMessage[]>([WELCOME_MESSAGE]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [actionLog, setActionLog] = useState<AIToolExecution[]>([]);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const sentInitialRef = useRef<string | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, sending]);

  const sendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || sending) return;

    const userMsg: AIChatMessage = {
      id: `usr-${Date.now()}`,
      role: 'user',
      content: trimmed,
      timestamp: new Date().toISOString(),
    };

    const historyForApi = messages
      .filter((m) => m.id !== 'welcome' && !m.error)
      .slice(-8)
      .map((m) => ({ role: m.role, content: m.content }));

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setSending(true);

    try {
      const res = await api.sendAIMessage(trimmed, historyForApi);
      const assistantMsg: AIChatMessage = {
        id: `ast-${Date.now()}`,
        role: 'assistant',
        content: res.reply,
        timestamp: new Date().toISOString(),
        toolExecutions: res.toolExecutions,
        pendingAction: res.pendingAction,
      };
      setMessages((prev) => [...prev, assistantMsg]);

      if (res.toolExecutions?.length) {
        setActionLog((prev) => [...res.toolExecutions, ...prev].slice(0, 12));
        const mutated = res.toolExecutions.some(
          (t) =>
            t.status === 'executed' &&
            [
              'mark_attendance',
              'add_observation',
              'add_complaint',
              'update_complaint_status',
              'update_student_marks',
            ].includes(t.toolName)
        );
        if (mutated) {
          onDataChanged('AI updated Class 9-A records.');
        }
      }
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Unable to reach StudentOS AI Assistant right now.';
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          content: message,
          timestamp: new Date().toISOString(),
          error: true,
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  useEffect(() => {
    if (initialPrompt && initialPrompt !== sentInitialRef.current) {
      sentInitialRef.current = initialPrompt;
      onConsumeInitialPrompt();
      sendMessage(initialPrompt);
    }
  }, [initialPrompt]);

  const handleConfirmDecision = async (
    msgId: string,
    actionId: string,
    decision: 'confirm' | 'cancel'
  ) => {
    setConfirmingId(actionId);
    try {
      const res = await api.confirmAIAction(actionId, decision);
      setMessages((prev) =>
        prev.map((m) =>
          m.id === msgId && m.pendingAction
            ? { ...m, pendingAction: res.action }
            : m
        )
      );
      setMessages((prev) => [
        ...prev,
        {
          id: `cfm-${Date.now()}`,
          role: 'assistant',
          content: res.message,
          timestamp: new Date().toISOString(),
          toolExecutions: [
            {
              toolName: res.action.actionType,
              label: decision === 'confirm' ? 'Action Confirmed' : 'Action Cancelled',
              status: decision === 'confirm' ? 'executed' : 'clarification',
              studentId: decision === 'confirm' && res.action.actionType !== 'delete_student' ? res.action.studentId : undefined,
              studentName: res.action.studentName,
              summary: res.message,
            },
          ],
        },
      ]);
      if (decision === 'confirm') {
        onDataChanged('Confirmed AI action saved to database.');
      }
    } catch (err) {
      onDataChanged(undefined);
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          content: err instanceof Error ? err.message : 'Unable to process confirmation.',
          timestamp: new Date().toISOString(),
          error: true,
        },
      ]);
    } finally {
      setConfirmingId(null);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage(input);
    }
  };

  const handleClear = () => {
    setMessages([WELCOME_MESSAGE]);
    setActionLog([]);
    sentInitialRef.current = null;
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
      {/* Chat Workspace */}
      <section className="flex h-[calc(100vh-11rem)] min-h-[520px] flex-col overflow-hidden rounded-xl border border-[#E3E6EC] bg-white lg:h-[calc(100vh-8.5rem)] dark:border-[#262B35] dark:bg-[#1C1F26]">
        {/* Chat header */}
        <div className="flex items-center justify-between border-b border-[#ECEEF2] px-5 py-3.5 dark:border-[#262B35]">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#2563EB] text-white">
              <Bot className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h2 className="font-display text-sm font-semibold text-[#111827] dark:text-[#F1F3F7]">
                Class 9-A Operator
              </h2>
              <p className="text-xs text-[#6B7485] dark:text-[#858E9F]">
                Connected to live StudentOS records
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClear}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E3E6EC] px-2.5 py-1.5 text-xs font-medium text-[#525B6B] hover:bg-[#F5F6F8] dark:border-[#323846] dark:text-[#A4ACBA] dark:hover:bg-[#242832]"
          >
            <Eraser className="h-3.5 w-3.5" />
            Clear chat
          </button>
        </div>

        {/* Messages stream */}
        <div className="flex-1 space-y-5 overflow-y-auto px-4 py-5 sm:px-6">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
            >
              {msg.role === 'user' ? (
                <div className="max-w-[85%] rounded-2xl rounded-br-md bg-[#2563EB] px-4 py-2.5 text-sm leading-relaxed text-white sm:max-w-[75%]">
                  {msg.content}
                </div>
              ) : (
                <div className="w-full max-w-[92%] space-y-2.5 sm:max-w-[86%]">
                  {/* Tool execution summary strip */}
                  {msg.toolExecutions && msg.toolExecutions.length > 0 && (
                    <div className="space-y-1.5 rounded-lg border border-[#E3E6EC] bg-[#F8F9FB] p-3 dark:border-[#2D323E] dark:bg-[#14161B]">
                      {msg.toolExecutions.map((tool, idx) => (
                        <div
                          key={`${tool.toolName}-${idx}`}
                          className="flex items-start justify-between gap-3 text-xs"
                        >
                          <div className="flex items-start gap-2">
                            {tool.status === 'executed' ? (
                              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#15803D] dark:text-emerald-400" />
                            ) : tool.status === 'awaiting_confirmation' ? (
                              <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#B45309] dark:text-amber-400" />
                            ) : (
                              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#6B7485]" />
                            )}
                            <div>
                              <span className="font-semibold text-[#111827] dark:text-[#F1F3F7]">
                                {tool.label}
                              </span>
                              <span className="text-[#525B6B] dark:text-[#A4ACBA]">
                                {' '}
                                — {tool.summary}
                              </span>
                            </div>
                          </div>
                          {tool.studentId && tool.toolName !== 'request_delete_student_confirmation' && (
                            <button
                              type="button"
                              onClick={() => onOpenStudent(tool.studentId!)}
                              className="inline-flex shrink-0 items-center gap-1 font-medium text-[#2563EB] hover:underline dark:text-blue-400"
                            >
                              Profile
                              <ExternalLink className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Message prose */}
                  <div
                    className={`rounded-2xl rounded-bl-md border px-4 py-3 ${
                      msg.error
                        ? 'border-red-200 bg-red-50 text-[#991B1B] dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300'
                        : 'border-[#ECEEF2] bg-[#FAFBFD] dark:border-[#2A2F3B] dark:bg-[#21252E]'
                    }`}
                  >
                    {msg.error ? (
                      <p className="text-sm">{msg.content}</p>
                    ) : (
                      <MarkdownText content={msg.content} />
                    )}
                  </div>

                  {/* Confirmation Card for Sensitive Actions */}
                  {msg.pendingAction && (
                    <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 dark:border-amber-500/30 dark:bg-amber-500/10">
                      <div className="flex items-start gap-2.5">
                        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#B45309] dark:text-amber-400" />
                        <div className="flex-1">
                          <h4 className="text-sm font-semibold text-[#111827] dark:text-[#F1F3F7]">
                            Confirmation required: {msg.pendingAction.title}
                          </h4>
                          <p className="mt-1 text-xs leading-relaxed text-[#525B6B] dark:text-[#D1D5DB]">
                            {msg.pendingAction.description}
                          </p>
                          <p className="mt-1 text-xs font-medium text-[#92400E] dark:text-amber-300">
                            {msg.pendingAction.impactSummary}
                          </p>

                          {msg.pendingAction.status === 'pending' ? (
                            <div className="mt-3.5 flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                disabled={confirmingId === msg.pendingAction.id}
                                onClick={() =>
                                  handleConfirmDecision(msg.id, msg.pendingAction!.id, 'confirm')
                                }
                                className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                {confirmingId === msg.pendingAction.id
                                  ? 'Executing...'
                                  : 'Confirm & Execute'}
                              </button>
                              <button
                                type="button"
                                disabled={confirmingId === msg.pendingAction.id}
                                onClick={() =>
                                  handleConfirmDecision(msg.id, msg.pendingAction!.id, 'cancel')
                                }
                                className="inline-flex items-center gap-1.5 rounded-lg border border-[#D6DBE4] bg-white px-3.5 py-2 text-xs font-medium text-[#374151] hover:bg-[#F5F6F8] dark:border-[#323846] dark:bg-[#1C1F26] dark:text-[#D1D5DB]"
                              >
                                <XCircle className="h-3.5 w-3.5" />
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <p className="mt-2.5 text-xs font-semibold capitalize text-[#374151] dark:text-[#E5E7EB]">
                              Status: {msg.pendingAction.status}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}

          {sending && (
            <div className="flex items-center gap-2.5 rounded-xl border border-[#ECEEF2] bg-[#FAFBFD] px-4 py-3 text-sm text-[#525B6B] w-fit dark:border-[#2A2F3B] dark:bg-[#21252E] dark:text-[#A4ACBA]">
              <Loader2 className="h-4 w-4 animate-spin text-[#2563EB] dark:text-blue-400" />
              <span>Querying Class 9-A records...</span>
            </div>
          )}
          <div ref={endRef} />
        </div>

        {/* Mobile quick prompts */}
        <div className="flex gap-1.5 overflow-x-auto border-t border-[#ECEEF2] px-4 py-2 lg:hidden dark:border-[#262B35]">
          {PROMPT_GROUPS[0].prompts.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => sendMessage(p)}
              disabled={sending}
              className="shrink-0 rounded-lg bg-[#F5F6F8] px-3 py-1.5 text-xs font-medium text-[#374151] dark:bg-[#242832] dark:text-[#D1D5DB]"
            >
              {p}
            </button>
          ))}
        </div>

        {/* Input Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage(input);
          }}
          className="border-t border-[#ECEEF2] p-3 sm:p-4 dark:border-[#262B35]"
        >
          <div className="flex items-end gap-2 rounded-xl border border-[#D6DBE4] bg-[#F8F9FB] p-2 focus-within:border-[#2563EB] focus-within:bg-white focus-within:ring-2 focus-within:ring-blue-500/15 dark:border-[#323846] dark:bg-[#14161B] dark:focus-within:border-blue-400">
            <textarea
              ref={inputRef}
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder='Ask or command StudentOS (e.g. "Class 9 ka analysis do")...'
              aria-label="Message StudentOS AI Assistant"
              className="max-h-32 flex-1 resize-none bg-transparent px-2 py-1.5 text-sm text-[#111827] placeholder:text-[#858E9F] focus:outline-none dark:text-[#F1F3F7]"
            />
            <button
              type="submit"
              disabled={!input.trim() || sending}
              aria-label="Send message"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#2563EB] text-white transition-colors hover:bg-blue-700 disabled:opacity-40"
            >
              <ArrowUp className="h-4 w-4" />
            </button>
          </div>
        </form>
      </section>

      {/* Right Context Rail (Desktop) */}
      <aside className="hidden space-y-4 lg:flex lg:h-[calc(100vh-8.5rem)] lg:flex-col lg:overflow-y-auto lg:pr-0.5">
        {summary && (
          <div className="rounded-xl border border-[#E3E6EC] bg-white p-4 dark:border-[#262B35] dark:bg-[#1C1F26]">
            <h3 className="font-display text-xs font-semibold text-[#6B7485] dark:text-[#858E9F]">
              Live Class 9-A Context
            </h3>
            <dl className="mt-3 grid grid-cols-2 gap-3 text-xs">
              <div>
                <dt className="text-[#6B7485] dark:text-[#858E9F]">Students</dt>
                <dd className="font-mono-num mt-0.5 text-base font-semibold text-[#111827] dark:text-[#F1F3F7]">
                  {summary.totalStudents}
                </dd>
              </div>
              <div>
                <dt className="text-[#6B7485] dark:text-[#858E9F]">Today Att.</dt>
                <dd className="font-mono-num mt-0.5 text-base font-semibold text-[#111827] dark:text-[#F1F3F7]">
                  {summary.todayAttendancePercentage}%
                </dd>
              </div>
              <div>
                <dt className="text-[#6B7485] dark:text-[#858E9F]">Academic Avg</dt>
                <dd className="font-mono-num mt-0.5 text-base font-semibold text-[#111827] dark:text-[#F1F3F7]">
                  {summary.averageAcademicScore}%
                </dd>
              </div>
              <div>
                <dt className="text-[#6B7485] dark:text-[#858E9F]">Pending Fees</dt>
                <dd className="font-mono-num mt-0.5 text-base font-semibold text-[#111827] dark:text-[#F1F3F7]">
                  {formatCurrency(summary.pendingFeesTotal)}
                </dd>
              </div>
            </dl>
          </div>
        )}

        <div className="rounded-xl border border-[#E3E6EC] bg-white p-4 dark:border-[#262B35] dark:bg-[#1C1F26]">
          <h3 className="font-display text-xs font-semibold text-[#6B7485] dark:text-[#858E9F]">
            Suggested Commands
          </h3>
          <div className="mt-3 space-y-4">
            {PROMPT_GROUPS.map((group) => (
              <div key={group.title}>
                <p className="mb-1.5 text-[11px] font-medium text-[#6B7485] dark:text-[#858E9F]">
                  {group.title}
                </p>
                <div className="space-y-1.5">
                  {group.prompts.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      disabled={sending}
                      onClick={() => sendMessage(prompt)}
                      className="w-full rounded-lg border border-[#ECEEF2] bg-[#F8F9FB] px-3 py-2 text-left text-xs leading-snug text-[#374151] transition-colors hover:border-blue-200 hover:bg-blue-50 hover:text-[#1D4ED8] disabled:opacity-50 dark:border-[#2D323E] dark:bg-[#14161B] dark:text-[#D1D5DB] dark:hover:border-blue-500/30 dark:hover:bg-blue-500/15 dark:hover:text-blue-300"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        {actionLog.length > 0 && (
          <div className="rounded-xl border border-[#E3E6EC] bg-white p-4 dark:border-[#262B35] dark:bg-[#1C1F26]">
            <h3 className="font-display text-xs font-semibold text-[#6B7485] dark:text-[#858E9F]">
              Executed Tools (This Session)
            </h3>
            <ul className="mt-2.5 divide-y divide-[#ECEEF2] dark:divide-[#262B35]">
              {actionLog.slice(0, 6).map((item, i) => (
                <li key={`${item.toolName}-${i}`} className="py-2 text-xs">
                  <p className="font-medium text-[#111827] dark:text-[#F1F3F7]">{item.label}</p>
                  <p className="text-[#6B7485] dark:text-[#858E9F]">{item.summary}</p>
                </li>
              ))}
            </ul>
          </div>
        )}
      </aside>
    </div>
  );
};
