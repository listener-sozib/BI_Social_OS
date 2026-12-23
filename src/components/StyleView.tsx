import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Check, Sparkles, Trash2 } from 'lucide-react';
import { StyleProfile } from '../types';
import { APPLE_SPRING } from './AppleMotion';

interface StyleViewProps {
  styleProfiles: StyleProfile[];
  onCreateStyle: (profile: Omit<StyleProfile, 'id' | 'ownerId'>) => Promise<void>;
  onActivateStyle: (id: string) => Promise<void>;
  onDeleteStyle: (id: string) => Promise<void>;
  onNotify: (msg: string, tone?: 'neutral' | 'success' | 'error') => void;
}

export function StyleView({
  styleProfiles,
  onCreateStyle,
  onActivateStyle,
  onDeleteStyle,
  onNotify,
}: StyleViewProps) {
  const [name, setName] = useState('');
  const [samples, setSamples] = useState('');
  const [learning, setLearning] = useState(false);

  const handleLearn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!samples.trim() || samples.trim().length < 20) {
      onNotify('Paste at least a few sentences of sample posts to learn from.', 'error');
      return;
    }
    setLearning(true);
    try {
      const resp = await fetch('/api/ai/learn-style', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim() || 'Custom Brand Voice', samples }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Style learning failed');
      const p = data.profile;
      const sampleCount = samples.split(/\n\s*\n/).filter(Boolean).length || 1;
      await onCreateStyle({
        name: (name.trim() || 'Learned Brand Voice').slice(0, 120),
        tone: String(p.tone || 'Clear and confident').slice(0, 200),
        summary: String(p.summary || '').slice(0, 1200),
        hookPatterns: Array.isArray(p.hookPatterns) ? p.hookPatterns.slice(0, 10) : [],
        ctaStyle: String(p.ctaStyle || '').slice(0, 400),
        vocabularyRules: Array.isArray(p.vocabularyRules) ? p.vocabularyRules.slice(0, 12) : [],
        bannedPhrases: Array.isArray(p.bannedPhrases) ? p.bannedPhrases.slice(0, 12) : [],
        emojiPolicy: String(p.emojiPolicy || '').slice(0, 160),
        sentenceRhythm: String(p.sentenceRhythm || '').slice(0, 200),
        sampleCount,
        isActive: styleProfiles.length === 0,
      });
      setName('');
      setSamples('');
      onNotify('Brand style profile learned and saved', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to analyze writing style', 'error');
    } finally {
      setLearning(false);
    }
  };

  return (
    <div className="grid lg:grid-cols-12 gap-6 items-start">
      {/* Left: Style Learner Form */}
      <form
        onSubmit={handleLearn}
        className="lg:col-span-5 rounded-3xl bg-white dark:bg-[#161618] border border-black/[0.06] dark:border-white/[0.08] p-5 sm:p-6 space-y-4"
      >
        <div>
          <h2 className="text-base font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
            Learn a content style
          </h2>
          <p className="text-xs text-[#6E6E73] dark:text-[#98989D] mt-1 leading-relaxed">
            Paste 2 to 6 example posts or captions. Cadence extracts tone, hook formulas, rhythm, and words to avoid — then applies it across Studio and Smart Inbox.
          </p>
        </div>

        <div>
          <label className="text-xs font-medium text-[#6E6E73] block mb-1">Profile name</label>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Executive LinkedIn Voice"
            className="w-full min-h-[42px] px-3.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] text-sm text-[#1D1D1F] dark:text-[#F5F5F7]"
          />
        </div>

        <div>
          <label className="text-xs font-medium text-[#6E6E73] block mb-1">Writing samples</label>
          <textarea
            rows={8}
            value={samples}
            onChange={(e) => setSamples(e.target.value)}
            placeholder="Paste past high-performing posts, scripts, or threads separated by blank lines..."
            className="w-full p-3.5 rounded-2xl bg-black/[0.04] dark:bg-white/[0.06] text-sm text-[#1D1D1F] dark:text-[#F5F5F7] resize-none leading-relaxed"
          />
        </div>

        <button
          type="submit"
          disabled={learning}
          className="w-full min-h-[46px] rounded-full bg-[#0071E3] hover:bg-[#0077ED] text-white text-sm font-medium inline-flex items-center justify-center gap-2 disabled:opacity-60 transition-colors"
        >
          <Sparkles className="w-4 h-4" />
          {learning ? 'Analyzing style...' : 'Analyze & save style profile'}
        </button>
      </form>

      {/* Right: Saved Profiles */}
      <div className="lg:col-span-7 space-y-4">
        {styleProfiles.length === 0 ? (
          <div className="rounded-3xl bg-white dark:bg-[#161618] border border-black/[0.06] dark:border-white/[0.08] p-10 text-center text-sm text-[#6E6E73]">
            No style profiles learned yet. Paste a few sample posts on the left to build your first brand voice.
          </div>
        ) : (
          styleProfiles.map((profile, idx) => (
            <motion.div
              key={profile.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...APPLE_SPRING, delay: idx * 0.04 }}
              className="rounded-3xl bg-white dark:bg-[#161618] border border-black/[0.06] dark:border-white/[0.08] p-6 space-y-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-lg font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                      {profile.name}
                    </h3>
                  </div>
                  <p className="text-xs text-[#6E6E73] dark:text-[#98989D] mt-0.5">
                    {profile.tone} · {profile.sampleCount || 1} samples · {profile.isActive ? 'Active default' : 'Standby'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => onActivateStyle(profile.id)}
                    className={`min-h-[36px] px-3.5 rounded-full text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
                      profile.isActive
                        ? 'bg-[#1D1D1F] dark:bg-white text-white dark:text-[#1D1D1F]'
                        : 'bg-black/[0.05] dark:bg-white/[0.08] text-[#1D1D1F] dark:text-[#F5F5F7]'
                    }`}
                  >
                    {profile.isActive && <Check className="w-3.5 h-3.5" />}
                    {profile.isActive ? 'Active' : 'Set active'}
                  </button>
                  <button
                    onClick={() => onDeleteStyle(profile.id)}
                    aria-label="Delete style profile"
                    className="min-w-[36px] min-h-[36px] rounded-full flex items-center justify-center text-[#6E6E73] hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <p className="text-sm text-[#1D1D1F] dark:text-[#E5E5EA] leading-relaxed">
                {profile.summary}
              </p>

              <div className="grid sm:grid-cols-2 gap-4 pt-3 border-t border-black/[0.06] dark:border-white/[0.08] text-xs">
                <div>
                  <p className="font-medium text-[#1D1D1F] dark:text-[#F5F5F7] mb-1.5">Hook patterns</p>
                  <ul className="space-y-1 text-[#6E6E73] dark:text-[#98989D]">
                    {profile.hookPatterns.map((h) => (
                      <li key={h}>· {h}</li>
                    ))}
                  </ul>
                </div>
                <div className="space-y-3">
                  <div>
                    <p className="font-medium text-[#1D1D1F] dark:text-[#F5F5F7] mb-1">Call to action</p>
                    <p className="text-[#6E6E73] dark:text-[#98989D]">{profile.ctaStyle}</p>
                  </div>
                  {profile.sentenceRhythm && (
                    <div>
                      <p className="font-medium text-[#1D1D1F] dark:text-[#F5F5F7] mb-1">Sentence rhythm</p>
                      <p className="text-[#6E6E73] dark:text-[#98989D]">{profile.sentenceRhythm}</p>
                    </div>
                  )}
                </div>
              </div>

              {(profile.vocabularyRules?.length || profile.bannedPhrases?.length) ? (
                <div className="grid sm:grid-cols-2 gap-4 pt-3 border-t border-black/[0.06] dark:border-white/[0.08] text-xs">
                  {profile.vocabularyRules && profile.vocabularyRules.length > 0 && (
                    <div>
                      <p className="font-medium text-[#1D1D1F] dark:text-[#F5F5F7] mb-1">Favored language</p>
                      <p className="text-[#6E6E73] dark:text-[#98989D]">{profile.vocabularyRules.join(', ')}</p>
                    </div>
                  )}
                  {profile.bannedPhrases && profile.bannedPhrases.length > 0 && (
                    <div>
                      <p className="font-medium text-[#1D1D1F] dark:text-[#F5F5F7] mb-1">Avoid</p>
                      <p className="text-[#6E6E73] dark:text-[#98989D]">{profile.bannedPhrases.join(', ')}</p>
                    </div>
                  )}
                </div>
              ) : null}
            </motion.div>
          ))
        )}
      </div>
    </div>
  );
}
