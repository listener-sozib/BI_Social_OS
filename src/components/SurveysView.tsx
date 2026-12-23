import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Plus, Sparkles, Trash2 } from 'lucide-react';
import { AnalyticsReport, Channel, StyleProfile, Survey } from '../types';
import { SheetModal } from './AppleMotion';

interface SurveysViewProps {
  surveys: Survey[];
  reports: AnalyticsReport[];
  channels: Channel[];
  styleProfiles: StyleProfile[];
  onCreateSurvey: (survey: Omit<Survey, 'id' | 'ownerId'>) => Promise<void>;
  onVoteSurvey: (survey: Survey, optionIndex: number) => Promise<void>;
  onDeleteSurvey: (id: string) => Promise<void>;
  onCreateReport: (report: Omit<AnalyticsReport, 'id' | 'ownerId'>) => Promise<void>;
  onBuildIdeaInStudio: (title: string) => void;
  onNotify: (msg: string, tone?: 'neutral' | 'success' | 'error') => void;
}

export function SurveysView({
  surveys,
  reports,
  channels,
  styleProfiles,
  onCreateSurvey,
  onVoteSurvey,
  onDeleteSurvey,
  onCreateReport,
  onBuildIdeaInStudio,
  onNotify,
}: SurveysViewProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [question, setQuestion] = useState('');
  const [channel, setChannel] = useState('instagram');
  const [goal, setGoal] = useState('Guide next sprint content');
  const [optionsText, setOptionsText] = useState(
    'Deep-dive carousel guides\nShort motion reels with voice-over\nBehind-the-scenes templates\nWeekly metric teardown'
  );
  const [generatingReport, setGeneratingReport] = useState(false);

  const handleAddSurvey = async (e: React.FormEvent) => {
    e.preventDefault();
    const opts = optionsText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .slice(0, 6)
      .map((label) => ({ label, votes: 0 }));
    if (!title.trim() || !question.trim() || opts.length < 2) {
      onNotify('Provide a title, question, and at least 2 options.', 'error');
      return;
    }
    await onCreateSurvey({
      title: title.trim().slice(0, 160),
      question: question.trim().slice(0, 400),
      channel,
      goal: goal.trim().slice(0, 120),
      status: 'active',
      options: opts,
      totalResponses: 0,
    });
    setTitle('');
    setQuestion('');
    setModalOpen(false);
    onNotify('Engagement survey created', 'success');
  };

  const handleGenerateReport = async () => {
    setGeneratingReport(true);
    try {
      const analyticsSummary = channels
        .map((c) => `${c.platform}: ${c.followers} followers, ${c.reach30d} 30d reach, ${c.engagementRate}% ER`)
        .join('\n');
      const surveysSummary = surveys
        .map(
          (s) =>
            `${s.title} (${s.totalResponses} responses): ${s.question} -> ${s.options
              .map((o) => `${o.label}: ${o.votes}`)
              .join(', ')}`
        )
        .join('\n');
      const activeStyle = styleProfiles.find((s) => s.isActive);
      const resp = await fetch('/api/ai/strategy-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          timeframe: '30d',
          analyticsSummary,
          surveysSummary,
          styleName: activeStyle?.name || '',
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Report generation failed');
      const r = data.report;
      await onCreateReport({
        title: String(r.title || '30-Day Strategy Report').slice(0, 160),
        timeframe: '30d',
        executiveSummary: String(r.executiveSummary || '').slice(0, 2000),
        topRatioInsight: String(r.topRatioInsight || '').slice(0, 400),
        recommendations: Array.isArray(r.recommendations) ? r.recommendations.slice(0, 8) : [],
        contentIdeas: Array.isArray(r.contentIdeas) ? r.contentIdeas.slice(0, 6) : [],
      });
      onNotify('Survey & analytics report synthesized', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to generate report', 'error');
    } finally {
      setGeneratingReport(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
            Audience surveys & strategy reports
          </h2>
          <p className="text-xs text-[#6E6E73] dark:text-[#98989D]">
            Collect audience votes, synthesize analytics, and send winning ideas straight into Studio
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setModalOpen(true)}
            className="min-h-[42px] px-4 rounded-full bg-white dark:bg-[#161618] border border-black/[0.08] dark:border-white/[0.1] text-sm font-medium text-[#1D1D1F] dark:text-[#F5F5F7] inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            New survey
          </button>
          <button
            onClick={handleGenerateReport}
            disabled={generatingReport}
            className="min-h-[42px] px-5 rounded-full bg-[#0071E3] hover:bg-[#0077ED] text-white text-sm font-medium inline-flex items-center gap-1.5 disabled:opacity-60 transition-colors"
          >
            <Sparkles className="w-4 h-4" />
            {generatingReport ? 'Synthesizing...' : 'Generate strategy report'}
          </button>
        </div>
      </div>

      {/* Surveys Grid */}
      <div className="grid md:grid-cols-2 gap-4">
        {surveys.map((survey) => (
          <div
            key={survey.id}
            className="rounded-3xl bg-white dark:bg-[#161618] border border-black/[0.06] dark:border-white/[0.08] p-6 space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs text-[#6E6E73] dark:text-[#98989D] capitalize">
                  {survey.channel} · {survey.status} · {survey.totalResponses.toLocaleString()} responses
                </p>
                <h3 className="text-base font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] mt-1">
                  {survey.title}
                </h3>
                <p className="text-sm text-[#6E6E73] dark:text-[#98989D] mt-1">{survey.question}</p>
              </div>
              <button
                onClick={() => onDeleteSurvey(survey.id)}
                aria-label="Delete survey"
                className="min-w-[36px] min-h-[36px] rounded-full flex items-center justify-center text-[#6E6E73] hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors shrink-0"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5">
              {survey.options.map((opt, idx) => {
                const total = survey.totalResponses || 1;
                const pct = survey.totalResponses ? Math.round((opt.votes / total) * 100) : 0;
                return (
                  <motion.button
                    key={opt.label}
                    whileTap={{ scale: 0.985 }}
                    onClick={() => onVoteSurvey(survey, idx)}
                    className="w-full text-left p-3 rounded-2xl bg-black/[0.03] dark:bg-white/[0.04] hover:bg-black/[0.05] dark:hover:bg-white/[0.07] transition-colors relative overflow-hidden"
                  >
                    <div
                      className="absolute inset-y-0 left-0 bg-[#0071E3]/10 dark:bg-[#0A84FF]/20 transition-all duration-500"
                      style={{ width: `${pct}%` }}
                    />
                    <div className="relative z-10 flex items-center justify-between gap-2 text-xs sm:text-sm">
                      <span className="text-[#1D1D1F] dark:text-[#F5F5F7] font-medium">{opt.label}</span>
                      <span className="font-mono text-[#6E6E73] dark:text-[#98989D] tabular-nums shrink-0">
                        {pct}% ({opt.votes})
                      </span>
                    </div>
                  </motion.button>
                );
              })}
            </div>
            {survey.aiInsight && (
              <p className="text-xs text-[#6E6E73] dark:text-[#98989D] pt-3 border-t border-black/[0.06] dark:border-white/[0.08] leading-relaxed">
                {survey.aiInsight}
              </p>
            )}
          </div>
        ))}
      </div>

      {/* Strategy Reports */}
      <div className="space-y-4">
        <h3 className="text-base font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
          Generated strategy reports
        </h3>
        {reports.length === 0 ? (
          <div className="rounded-3xl bg-white dark:bg-[#161618] border border-black/[0.06] dark:border-white/[0.08] p-8 text-center text-sm text-[#6E6E73]">
            Click &ldquo;Generate strategy report&rdquo; to combine your live analytics and survey votes into ready-to-build Studio campaigns.
          </div>
        ) : (
          reports.map((report) => (
            <div
              key={report.id}
              className="rounded-3xl bg-white dark:bg-[#161618] border border-black/[0.06] dark:border-white/[0.08] p-6 space-y-5"
            >
              <div>
                <p className="text-xs text-[#0071E3] dark:text-[#0A84FF] font-medium">
                  Strategy Report · {report.timeframe || '30d'}
                </p>
                <h4 className="text-xl font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] mt-1">
                  {report.title}
                </h4>
                <p className="text-sm text-[#6E6E73] dark:text-[#98989D] mt-2 leading-relaxed">
                  {report.executiveSummary}
                </p>
              </div>

              {report.topRatioInsight && (
                <p className="text-xs text-[#1D1D1F] dark:text-[#E5E5EA] pt-3 border-t border-black/[0.06] dark:border-white/[0.08]">
                  <span className="font-semibold">Key ratio takeaway:</span> {report.topRatioInsight}
                </p>
              )}

              <div className="grid lg:grid-cols-12 gap-5 pt-2">
                <div className="lg:col-span-5 space-y-2">
                  <p className="text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">Recommended moves</p>
                  <ul className="space-y-1.5 text-xs text-[#6E6E73] dark:text-[#98989D]">
                    {report.recommendations.map((rec, i) => (
                      <li key={i}>· {rec}</li>
                    ))}
                  </ul>
                </div>
                <div className="lg:col-span-7 space-y-2">
                  <p className="text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">Ready-to-build content ideas</p>
                  <div className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
                    {report.contentIdeas.map((idea, i) => (
                      <div key={i} className="py-2.5 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
                            {idea.title}
                          </p>
                          <p className="text-xs text-[#6E6E73] dark:text-[#98989D] capitalize">
                            {idea.channel} · {idea.format} — {idea.rationale}
                          </p>
                        </div>
                        <button
                          onClick={() => onBuildIdeaInStudio(idea.title)}
                          className="min-h-[34px] px-3 rounded-full bg-black/[0.05] dark:bg-white/[0.08] hover:bg-[#0071E3] hover:text-white text-xs font-medium inline-flex items-center gap-1 shrink-0 transition-colors"
                        >
                          Build
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Create Survey Sheet */}
      <SheetModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="New engagement survey"
        subtitle="Poll your audience across any connected channel"
      >
        <form onSubmit={handleAddSurvey} className="space-y-4">
          <div>
            <label className="text-xs font-medium text-[#6E6E73] block mb-1">Survey title</label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. February Tutorial Focus"
              className="w-full min-h-[42px] px-3.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] text-sm text-[#1D1D1F] dark:text-[#F5F5F7]"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-[#6E6E73] block mb-1">Question</label>
            <input
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="What should we break down next?"
              className="w-full min-h-[42px] px-3.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] text-sm text-[#1D1D1F] dark:text-[#F5F5F7]"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-[#6E6E73] block mb-1">Channel</label>
              <select
                value={channel}
                onChange={(e) => setChannel(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] text-sm text-[#1D1D1F] dark:text-[#F5F5F7]"
              >
                <option value="instagram">Instagram</option>
                <option value="linkedin">LinkedIn</option>
                <option value="x">X</option>
                <option value="youtube">YouTube</option>
                <option value="tiktok">TikTok</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-medium text-[#6E6E73] block mb-1">Goal</label>
              <input
                value={goal}
                onChange={(e) => setGoal(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] text-sm text-[#1D1D1F] dark:text-[#F5F5F7]"
              />
            </div>
          </div>
          <div>
            <label className="text-xs font-medium text-[#6E6E73] block mb-1">Options (one per line)</label>
            <textarea
              rows={4}
              value={optionsText}
              onChange={(e) => setOptionsText(e.target.value)}
              className="w-full p-3.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] text-sm text-[#1D1D1F] dark:text-[#F5F5F7] resize-none"
            />
          </div>
          <button
            type="submit"
            className="w-full min-h-[46px] rounded-full bg-[#0071E3] text-white text-sm font-medium"
          >
            Launch survey
          </button>
        </form>
      </SheetModal>
    </div>
  );
}
