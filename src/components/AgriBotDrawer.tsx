import React, { useState } from 'react';
import { Bot, Send, X, Sparkles } from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import { PrimaryButton } from './FioriPrimitives.tsx';

interface ChatMessage {
  role: 'user' | 'model';
  text: string;
}

const SUGGESTED_PROMPTS = [
  'Which materials are currently low on stock or expiring soon?',
  'Analyze farmer performance, average moisture, and grades.',
  'Forecast next month crop procurement needs based on inventory and sales.',
  'Summarize crop price trends from our ERP procurement orders.',
  'Give an executive summary of our P&L, GST position, and pending payments.',
];

export function AgriBotDrawer({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'model',
      text: 'Hello! I am AgriBot, connected to your live AgriProcure 360 ERP database. Ask me about inventory levels, low-stock alerts, crop procurement forecasts, farmer grading performance, or financial summaries. Note: baseline seeded records are clearly identified as sample ERP data.',
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  async function sendPrompt(promptText: string) {
    const trimmed = promptText.trim();
    if (!trimmed || loading) return;
    setError(null);
    const nextHistory: ChatMessage[] = [...messages, { role: 'user', text: trimmed }];
    setMessages(nextHistory);
    setInput('');
    setLoading(true);
    try {
      const res = await apiRequest<{ reply: string; model: string }>('/api/agribot/chat', {
        method: 'POST',
        body: JSON.stringify({ prompt: trimmed, history: messages }),
      });
      setMessages([...nextHistory, { role: 'model', text: res.reply }]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reach AgriBot.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-y-0 right-0 z-50 w-full max-w-md bg-white border-l border-[#DDE3DD] shadow-2xl flex flex-col">
      <div className="px-5 py-4 bg-[#156134] text-white flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <Bot className="w-5 h-5" />
          <div>
            <h2 className="text-sm font-semibold">AgriBot ERP Assistant</h2>
            <p className="text-[11px] text-emerald-100">Grounded on live AgriProcure 360 records</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-md hover:bg-white/15 cursor-pointer"
          aria-label="Close AgriBot"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="px-4 py-2.5 bg-[#F5F7F5] border-b border-[#DDE3DD] flex flex-wrap gap-1.5">
        {SUGGESTED_PROMPTS.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => sendPrompt(p)}
            disabled={loading}
            className="text-left text-[11px] px-2.5 py-1 bg-white border border-[#CDD6CD] hover:border-[#156134] hover:text-[#156134] rounded-md text-slate-700 transition-colors cursor-pointer"
          >
            {p}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {messages.map((m, idx) => (
          <div
            key={idx}
            className={`p-3 rounded-lg text-xs leading-relaxed whitespace-pre-wrap ${
              m.role === 'user'
                ? 'bg-[#156134] text-white ml-8'
                : 'bg-[#F5F7F5] border border-[#DDE3DD] text-slate-800 mr-6'
            }`}
          >
            {m.role === 'model' && (
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#156134] mb-1">
                <Sparkles className="w-3 h-3" />
                <span>AgriBot</span>
              </div>
            )}
            {m.text}
          </div>
        ))}
        {loading && (
          <div className="p-3 rounded-lg bg-[#F5F7F5] border border-[#DDE3DD] text-xs text-slate-500 mr-6">
            Analyzing live inventory, procurement, and ledger data...
          </div>
        )}
        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
            {error}
          </div>
        )}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendPrompt(input);
        }}
        className="p-3 border-t border-[#DDE3DD] bg-white flex items-center gap-2"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about stock, forecasts, or farmer grades..."
          className="flex-1 px-3 py-2 text-xs border border-[#CDD6CD] rounded-md focus:outline-none focus:border-[#156134]"
        />
        <PrimaryButton type="submit" disabled={loading || !input.trim()}>
          <Send className="w-3.5 h-3.5" />
          <span>Send</span>
        </PrimaryButton>
      </form>
    </div>
  );
}
