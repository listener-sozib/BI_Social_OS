import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Plus, Send, Sparkles, Trash2 } from 'lucide-react';
import { InboxItem, ReplyPattern, StyleProfile } from '../types';
import { APPLE_SPRING, SheetModal } from './AppleMotion';

interface InboxViewProps {
  inboxItems: InboxItem[];
  replyPatterns: ReplyPattern[];
  styleProfiles: StyleProfile[];
  onUpdateInboxItem: (item: InboxItem, patch: Partial<InboxItem>) => Promise<void>;
  onCreatePattern: (pattern: Omit<ReplyPattern, 'id' | 'ownerId'>) => Promise<void>;
  onTogglePattern: (pattern: ReplyPattern) => Promise<void>;
  onDeletePattern: (id: string) => Promise<void>;
  onNotify: (msg: string, tone?: 'neutral' | 'success' | 'error') => void;
}

export function InboxView({
  inboxItems,
  replyPatterns,
  styleProfiles,
  onUpdateInboxItem,
  onCreatePattern,
  onTogglePattern,
  onDeletePattern,
  onNotify,
}: InboxViewProps) {
  const [filter, setFilter] = useState<'all' | 'needs_reply' | 'replied'>('all');
  const [tab, setTab] = useState<'messages' | 'patterns'>('messages');
  const [draftingId, setDraftingId] = useState<string | null>(null);
  const [patternModalOpen, setPatternModalOpen] = useState(false);

  // Pattern form
  const [pName, setPName] = useState('');
  const [pKeywords, setPKeywords] = useState('');
  const [pStructure, setPStructure] = useState(
    'Friendly greeting -> Direct helpful answer -> Clear next step'
  );
  const [pTone, setPTone] = useState('Calm, warm, concise');
  const [pSignature, setPSignature] = useState('— Cadence Team');
  const [pMaxChars, setPMaxChars] = useState(280);
  const [pAutoSend, setPAutoSend] = useState(false);

  const activeStyle = useMemo(
    () => styleProfiles.find((s) => s.isActive) || styleProfiles[0],
    [styleProfiles]
  );

  const filteredItems = useMemo(
    () =>
      filter === 'all'
        ? inboxItems
        : filter === 'replied'
        ? inboxItems.filter((i) => i.status === 'replied')
        : inboxItems.filter((i) => i.status !== 'replied'),
    [inboxItems, filter]
  );

  const matchPattern = (message: string): ReplyPattern | undefined => {
    const lower = message.toLowerCase();
    return replyPatterns.find(
      (p) =>
        p.enabled &&
        (p.triggerKeywords || []).some((kw) => lower.includes(kw.toLowerCase()))
    ) || replyPatterns.find((p) => p.enabled);
  };

  const handleDraftReply = async (item: InboxItem) => {
    setDraftingId(item.id);
    try {
      const pattern = matchPattern(item.message);
      const styleGuide = activeStyle
        ? `Tone: ${activeStyle.tone}. Summary: ${activeStyle.summary}. Avoid: ${(activeStyle.bannedPhrases || []).join(', ')}.`
        : '';
      const resp = await fetch('/api/ai/draft-reply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: item.message,
          channel: item.channel,
          type: item.type,
          author: item.author,
          patternStructure: pattern?.structure || '',
          patternTone: pattern?.tone || '',
          signature: pattern?.signature || '',
          maxChars: pattern?.maxChars || 280,
          styleGuide,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Failed to draft reply');
      await onUpdateInboxItem(item, {
        draftReply: data.reply,
        matchedPatternName: pattern?.name || 'Brand Default',
        status: pattern?.autoSend ? 'replied' : 'drafted',
        repliedAt: pattern?.autoSend ? 'Just now' : undefined,
      });
      onNotify(
        pattern?.autoSend
          ? `Auto-replied using "${pattern.name}"`
          : `Draft ready using "${pattern?.name || 'Brand Default'}"`,
        'success'
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to draft reply', 'error');
    } finally {
      setDraftingId(null);
    }
  };

  const handleSendReply = async (item: InboxItem) => {
    if (!item.draftReply?.trim()) {
      onNotify('Draft a reply first before sending.', 'error');
      return;
    }
    await onUpdateInboxItem(item, {
      status: 'replied',
      repliedAt: 'Just now',
    });
    onNotify(`Reply sent to ${item.author}`, 'success');
  };

  const handleSavePattern = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pName.trim() || !pStructure.trim()) {
      onNotify('Provide a pattern name and required structure.', 'error');
      return;
    }
    await onCreatePattern({
      name: pName.trim().slice(0, 120),
      triggerKeywords: pKeywords
        .split(',')
        .map((k) => k.trim())
        .filter(Boolean)
        .slice(0, 15),
      structure: pStructure.trim().slice(0, 600),
      tone: pTone.trim().slice(0, 120),
      maxChars: Number(pMaxChars) || 280,
      signature: pSignature.trim().slice(0, 120),
      autoSend: pAutoSend,
      enabled: true,
    });
    setPName('');
    setPKeywords('');
    setPatternModalOpen(false);
    onNotify('Reply pattern saved', 'success');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex p-1 rounded-2xl bg-black/[0.05] dark:bg-white/[0.07]">
          {(['messages', 'patterns'] as const).map((t) => {
            const active = tab === t;
            return (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`relative px-4 py-2 min-h-[38px] text-sm font-medium rounded-xl capitalize whitespace-nowrap transition-colors ${
                  active ? 'text-[#1D1D1F] dark:text-[#F5F5F7]' : 'text-[#6E6E73]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="inboxTabPill"
                    transition={APPLE_SPRING}
                    className="absolute inset-0 bg-white dark:bg-[#2C2C2E] rounded-xl shadow-sm"
                  />
                )}
                <span className="relative z-10">
                  {t === 'messages' ? `Messages (${inboxItems.length})` : `Reply patterns (${replyPatterns.length})`}
                </span>
              </button>
            );
          })}
        </div>

        <button
          onClick={() => setPatternModalOpen(true)}
          className="min-h-[40px] px-4 rounded-full bg-[#0071E3] hover:bg-[#0077ED] text-white text-sm font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          New reply pattern
        </button>
      </div>

      {tab === 'messages' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {(['all', 'needs_reply', 'replied'] as const).map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`px-4 py-1.5 rounded-full text-xs font-medium transition-colors ${
                  filter === f
                    ? 'bg-[#1D1D1F] dark:bg-white text-white dark:text-[#1D1D1F]'
                    : 'bg-white dark:bg-[#161618] border border-black/[0.08] dark:border-white/[0.1] text-[#6E6E73]'
                }`}
              >
                {f === 'all' ? 'All' : f === 'needs_reply' ? 'Needs reply' : 'Replied'}
              </button>
            ))}
          </div>

          <div className="space-y-3">
            {filteredItems.length === 0 ? (
              <div className="rounded-3xl bg-white dark:bg-[#161618] border border-black/[0.06] dark:border-white/[0.08] p-10 text-center text-sm text-[#6E6E73]">
                No messages or comments yet. Connect channels or inbound webhooks when you are ready to automate replies.
              </div>
            ) : filteredItems.map((item) => (
              <div
                key={item.id}
                className="rounded-3xl bg-white dark:bg-[#161618] border border-black/[0.06] dark:border-white/[0.08] p-5 sm:p-6 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                      {item.author}
                      <span className="font-normal text-[#6E6E73] dark:text-[#98989D] ml-2 text-xs">
                        {item.handle}
                      </span>
                    </p>
                    <p className="text-xs text-[#6E6E73] dark:text-[#98989D] capitalize mt-0.5">
                      {item.channel} · {item.type} · {item.sentiment} · {item.status.replace('_', ' ')}
                      {item.repliedAt ? ` · ${item.repliedAt}` : ''}
                    </p>
                  </div>
                  {item.matchedPatternName && (
                    <span className="text-xs text-[#0071E3] dark:text-[#0A84FF] font-medium">
                      Pattern: {item.matchedPatternName}
                    </span>
                  )}
                </div>

                <p className="text-sm text-[#1D1D1F] dark:text-[#E5E5EA] leading-relaxed">
                  {item.message}
                </p>

                {item.draftReply && (
                  <div className="p-4 rounded-2xl bg-[#F5F5F7] dark:bg-white/[0.05] text-sm text-[#1D1D1F] dark:text-[#F5F5F7] leading-relaxed">
                    <p className="text-[11px] font-medium text-[#6E6E73] mb-1">
                      {item.status === 'replied' ? 'Sent reply' : 'Drafted reply'}
                    </p>
                    {item.draftReply}
                  </div>
                )}

                {item.status !== 'replied' && (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      onClick={() => handleDraftReply(item)}
                      disabled={draftingId === item.id}
                      className="min-h-[40px] px-4 rounded-full bg-black/[0.06] dark:bg-white/[0.09] hover:bg-black/[0.1] text-xs font-medium text-[#1D1D1F] dark:text-[#F5F5F7] inline-flex items-center gap-1.5 disabled:opacity-60 transition-colors"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      {draftingId === item.id ? 'Drafting...' : 'Draft AI reply'}
                    </button>
                    {item.draftReply && (
                      <button
                        onClick={() => handleSendReply(item)}
                        className="min-h-[40px] px-4 rounded-full bg-[#0071E3] hover:bg-[#0077ED] text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors"
                      >
                        <Send className="w-3.5 h-3.5" />
                        Send reply
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'patterns' && (
        replyPatterns.length === 0 ? (
          <div className="rounded-3xl bg-white dark:bg-[#161618] border border-black/[0.06] dark:border-white/[0.08] p-10 text-center text-sm text-[#6E6E73]">
            No reply patterns created yet. Click &ldquo;New reply pattern&rdquo; to define tone and structure rules.
          </div>
        ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {replyPatterns.map((p) => (
            <div
              key={p.id}
              className="rounded-3xl bg-white dark:bg-[#161618] border border-black/[0.06] dark:border-white/[0.08] p-6 space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-base font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">{p.name}</h3>
                  <p className="text-xs text-[#6E6E73] dark:text-[#98989D] mt-0.5">
                    {p.tone} · Max {p.maxChars || 280} chars · {p.autoSend ? 'Auto-send' : 'Draft only'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => onTogglePattern(p)}
                    className={`px-3 py-1 rounded-full text-xs font-medium ${
                      p.enabled
                        ? 'bg-[#0071E3] text-white'
                        : 'bg-black/[0.06] dark:bg-white/[0.1] text-[#6E6E73]'
                    }`}
                  >
                    {p.enabled ? 'On' : 'Off'}
                  </button>
                  <button
                    onClick={() => onDeletePattern(p.id)}
                    aria-label="Delete pattern"
                    className="min-w-[34px] min-h-[34px] rounded-full flex items-center justify-center text-[#6E6E73] hover:text-red-600"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <p className="text-xs text-[#1D1D1F] dark:text-[#E5E5EA] leading-relaxed">{p.structure}</p>
              {p.triggerKeywords && p.triggerKeywords.length > 0 && (
                <p className="text-xs text-[#6E6E73] dark:text-[#98989D] pt-2 border-t border-black/[0.06] dark:border-white/[0.08]">
                  Triggers: {p.triggerKeywords.join(', ')}
                </p>
              )}
            </div>
          ))}
        </div>
        )
      )}

      <SheetModal
        open={patternModalOpen}
        onClose={() => setPatternModalOpen(false)}
        title="New reply pattern"
        subtitle="Lock tone, structure, and sign-off for automated comments & DMs"
      >
        <form onSubmit={handleSavePattern} className="space-y-4">
          <div>
            <label className="text-xs font-medium text-[#6E6E73] block mb-1">Pattern name</label>
            <input
              value={pName}
              onChange={(e) => setPName(e.target.value)}
              placeholder="e.g. Partnership Inquiry"
              className="w-full min-h-[42px] px-3.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-[#6E6E73] block mb-1">Trigger keywords (comma separated)</label>
            <input
              value={pKeywords}
              onChange={(e) => setPKeywords(e.target.value)}
              placeholder="collab, sponsor, partnership, press"
              className="w-full min-h-[42px] px-3.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] text-sm"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-[#6E6E73] block mb-1">Required reply structure</label>
            <textarea
              rows={3}
              value={pStructure}
              onChange={(e) => setPStructure(e.target.value)}
              className="w-full p-3 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] text-sm resize-none"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-[#6E6E73] block mb-1">Tone</label>
              <input
                value={pTone}
                onChange={(e) => setPTone(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-[#6E6E73] block mb-1">Max chars</label>
              <input
                type="number"
                value={pMaxChars}
                onChange={(e) => setPMaxChars(Number(e.target.value))}
                className="w-full min-h-[42px] px-3 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] text-sm font-mono"
              />
            </div>
          </div>
          <div>
            <label className="text-xs font-medium text-[#6E6E73] block mb-1">Sign-off signature</label>
            <input
              value={pSignature}
              onChange={(e) => setPSignature(e.target.value)}
              className="w-full min-h-[42px] px-3 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] text-sm"
            />
          </div>
          <label className="flex items-center gap-2.5 text-sm text-[#1D1D1F] dark:text-[#F5F5F7]">
            <input
              type="checkbox"
              checked={pAutoSend}
              onChange={(e) => setPAutoSend(e.target.checked)}
              className="w-4 h-4 rounded"
            />
            Auto-send reply immediately when matched
          </label>
          <button
            type="submit"
            className="w-full min-h-[46px] rounded-full bg-[#0071E3] text-white text-sm font-medium"
          >
            Save reply pattern
          </button>
        </form>
      </SheetModal>
    </div>
  );
}
