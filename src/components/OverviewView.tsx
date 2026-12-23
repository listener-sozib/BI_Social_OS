import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowUpDown,
  ArrowUpRight,
  Download,
  Search,
} from 'lucide-react';
import {
  Channel,
  ContentItem,
  InboxItem,
  NavSection,
  Survey,
} from '../types';
import { APPLE_SPRING, SafeImg } from './AppleMotion';

type OverviewMode = 'glance' | 'charts' | 'tables' | 'ratios';
type SortField = 'title' | 'views' | 'saves' | 'clicks' | 'er';

interface OverviewViewProps {
  channels: Channel[];
  contentItems: ContentItem[];
  surveys: Survey[];
  inboxItems: InboxItem[];
  onNavigate: (section: NavSection) => void;
  onToggleChannelAuto: (channel: Channel, field: 'autoPublish' | 'autoReply') => void;
  onNotify: (msg: string, tone?: 'neutral' | 'success' | 'error') => void;
}

const CHART_COLORS = ['#0071E3', '#1D1D1F', '#5E5CE6', '#34C759', '#FF9F0A', '#8E8E93'];

function formatCompact(num: number): string {
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(2)}M`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1)}K`;
  return String(Math.round(num));
}

function ProgressRing({ value, max = 100, size = 40, stroke = 3.5, color = '#0071E3' }: {
  value: number;
  max?: number;
  size?: number;
  stroke?: number;
  color?: string;
}) {
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const pct = Math.min(Math.max(value / max, 0), 1);
  return (
    <svg width={size} height={size} className="-rotate-90 shrink-0" aria-hidden="true">
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke="currentColor"
        strokeWidth={stroke}
        className="text-black/[0.07] dark:text-white/[0.1]"
      />
      <motion.circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke={color}
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={circ}
        initial={{ strokeDashoffset: circ }}
        animate={{ strokeDashoffset: circ * (1 - pct) }}
        transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
      />
    </svg>
  );
}

export function OverviewView({
  channels,
  contentItems,
  surveys,
  inboxItems,
  onNavigate,
  onToggleChannelAuto,
  onNotify,
}: OverviewViewProps) {
  const [mode, setMode] = useState<OverviewMode>('glance');
  const [range, setRange] = useState<'7d' | '30d' | '90d'>('30d');
  const [channelFilter, setChannelFilter] = useState<string>('all');
  const [tableSearch, setTableSearch] = useState('');
  const [sortField, setSortField] = useState<SortField>('views');
  const [sortAsc, setSortAsc] = useState(false);

  const filteredChannels = useMemo(
    () => (channelFilter === 'all' ? channels : channels.filter((c) => c.platform === channelFilter)),
    [channels, channelFilter]
  );

  const stats = useMemo(() => {
    const followers = filteredChannels.reduce((sum, c) => sum + (c.followers || 0), 0);
    const reach30d = filteredChannels.reduce((sum, c) => sum + (c.reach30d || 0), 0);
    const avgEr = filteredChannels.length
      ? filteredChannels.reduce((sum, c) => sum + (c.engagementRate || 0), 0) / filteredChannels.length
      : 0;
    const published = contentItems.filter((c) => c.status === 'published');
    const totalViews = published.reduce((s, p) => s + (p.views || 0), 0) || 1;
    const totalLikes = published.reduce((s, p) => s + (p.likes || 0), 0);
    const totalComments = published.reduce((s, p) => s + (p.comments || 0), 0);
    const totalShares = published.reduce((s, p) => s + (p.shares || 0), 0);
    const totalSaves = published.reduce((s, p) => s + (p.saves || 0), 0);
    const totalClicks = published.reduce((s, p) => s + (p.clicks || 0), 0);
    const saveRatio = (totalSaves / totalViews) * 100;
    const shareRatio = (totalShares / totalViews) * 100;
    const ctrRatio = (totalClicks / totalViews) * 100;
    const contentEr = ((totalLikes + totalComments + totalShares + totalSaves) / totalViews) * 100;
    const repliedCount = inboxItems.filter((i) => i.status === 'replied').length;
    const replyRatio = inboxItems.length ? (repliedCount / inboxItems.length) * 100 : 100;
    const autoPubCount = channels.filter((c) => c.autoPublish).length;
    const autoPubRatio = channels.length ? (autoPubCount / channels.length) * 100 : 0;
    const totalVotes = surveys.reduce((s, sv) => s + (sv.totalResponses || 0), 0);

    return {
      followers,
      reach30d,
      avgEr,
      totalViews,
      totalLikes,
      totalComments,
      totalShares,
      totalSaves,
      totalClicks,
      saveRatio,
      shareRatio,
      ctrRatio,
      contentEr,
      repliedCount,
      replyRatio,
      autoPubCount,
      autoPubRatio,
      totalVotes,
    };
  }, [filteredChannels, contentItems, inboxItems, channels, surveys]);

  const trendData = useMemo(() => {
    const filtered = contentItems.filter(
      (item) => channelFilter === 'all' || item.channels.includes(channelFilter)
    );
    return filtered.map((item, idx) => {
      const views = item.views || 0;
      const saves = item.saves || 0;
      const clicks = item.clicks || 0;
      const engagement = (item.likes || 0) + (item.comments || 0) + (item.shares || 0) + saves;
      return {
        label: item.title.length > 12 ? `${item.title.slice(0, 12)}…` : item.title || `Post ${idx + 1}`,
        reach: views,
        engagement,
        saves,
        clicks,
        er: views > 0 ? Number(((engagement / views) * 100).toFixed(1)) : 0,
      };
    });
  }, [contentItems, channelFilter]);

  const pieData = useMemo(
    () =>
      channels.map((c) => ({
        name: c.platform.charAt(0).toUpperCase() + c.platform.slice(1),
        value: c.reach30d || 0,
      })),
    [channels]
  );

  const tableRows = useMemo(() => {
    const q = tableSearch.trim().toLowerCase();
    const rows = contentItems
      .filter((item) => {
        if (channelFilter !== 'all' && !item.channels.includes(channelFilter)) return false;
        if (q && !item.title.toLowerCase().includes(q) && !item.format.toLowerCase().includes(q)) return false;
        return true;
      })
      .map((item) => {
        const views = item.views || 0;
        const eng = (item.likes || 0) + (item.comments || 0) + (item.shares || 0) + (item.saves || 0);
        const er = views > 0 ? (eng / views) * 100 : 0;
        const saveRatio = views > 0 ? ((item.saves || 0) / views) * 100 : 0;
        const ctr = views > 0 ? ((item.clicks || 0) / views) * 100 : 0;
        return { ...item, views, er, saveRatio, ctr };
      });
    rows.sort((a, b) => {
      const av = sortField === 'title' ? a.title : a[sortField] || 0;
      const bv = sortField === 'title' ? b.title : b[sortField] || 0;
      if (typeof av === 'string' && typeof bv === 'string') {
        return sortAsc ? av.localeCompare(bv) : bv.localeCompare(av);
      }
      return sortAsc ? Number(av) - Number(bv) : Number(bv) - Number(av);
    });
    return rows;
  }, [contentItems, channelFilter, tableSearch, sortField, sortAsc]);

  const formatEfficiency = useMemo(() => {
    const map = new Map<string, { format: string; count: number; views: number; saves: number; eng: number }>();
    for (const item of contentItems) {
      if (item.status !== 'published') continue;
      const entry = map.get(item.format) || { format: item.format, count: 0, views: 0, saves: 0, eng: 0 };
      entry.count += 1;
      entry.views += item.views || 0;
      entry.saves += item.saves || 0;
      entry.eng += (item.likes || 0) + (item.comments || 0) + (item.shares || 0) + (item.saves || 0);
      map.set(item.format, entry);
    }
    return Array.from(map.values()).map((r) => ({
      ...r,
      er: r.views > 0 ? (r.eng / r.views) * 100 : 0,
      saveRate: r.views > 0 ? (r.saves / r.views) * 100 : 0,
    }));
  }, [contentItems]);

  const handleSort = (field: SortField) => {
    if (sortField === field) setSortAsc(!sortAsc);
    else {
      setSortField(field);
      setSortAsc(false);
    }
  };

  const exportCsv = () => {
    const header = 'Title,Format,Status,Views,Saves,Clicks,Engagement Rate %,Save Ratio %\n';
    const body = tableRows
      .map(
        (r) =>
          `"${r.title.replace(/"/g, '""')}",${r.format},${r.status},${r.views},${r.saves || 0},${r.clicks || 0},${r.er.toFixed(2)},${r.saveRatio.toFixed(2)}`
      )
      .join('\n');
    const blob = new Blob([header + body], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cadence-analytics-${range}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify('Analytics report exported to CSV', 'success');
  };

  const modeTabs: { id: OverviewMode; label: string }[] = [
    { id: 'glance', label: 'At a Glance' },
    { id: 'charts', label: 'Charts' },
    { id: 'tables', label: 'Tables' },
    { id: 'ratios', label: 'Ratios' },
  ];

  const kpiCards = [
    {
      label: '30d Reach',
      value: formatCompact(stats.reach30d),
      sub: `${filteredChannels.length} channels`,
      ring: stats.reach30d > 0 ? 78 : 0,
      color: '#0071E3',
    },
    {
      label: 'Engagement Rate',
      value: `${stats.avgEr.toFixed(1)}%`,
      sub: 'Cross-channel avg',
      ring: Math.min(stats.avgEr * 10, 100),
      color: '#34C759',
    },
    {
      label: 'Save-to-View',
      value: `${stats.saveRatio.toFixed(2)}%`,
      sub: `${formatCompact(stats.totalSaves)} saves`,
      ring: Math.min(stats.saveRatio * 18, 100),
      color: '#5E5CE6',
    },
    {
      label: 'Audience',
      value: formatCompact(stats.followers),
      sub: `${formatCompact(stats.totalVotes)} survey votes`,
      ring: stats.followers > 0 ? 68 : 0,
      color: '#1D1D1F',
    },
  ];

  const ratioCards = [
    {
      label: 'Engagement Rate',
      value: `${stats.contentEr.toFixed(2)}%`,
      formula: '(Likes + Comments + Shares + Saves) / Views',
      pct: Math.min(stats.contentEr * 8, 100),
      color: '#0071E3',
    },
    {
      label: 'Save-to-View Ratio',
      value: `${stats.saveRatio.toFixed(2)}%`,
      formula: 'Saves / Total Views',
      pct: Math.min(stats.saveRatio * 16, 100),
      color: '#5E5CE6',
    },
    {
      label: 'Share-to-View Ratio',
      value: `${stats.shareRatio.toFixed(2)}%`,
      formula: 'Shares / Total Views',
      pct: Math.min(stats.shareRatio * 35, 100),
      color: '#34C759',
    },
    {
      label: 'Click-Through Ratio',
      value: `${stats.ctrRatio.toFixed(2)}%`,
      formula: 'Link Clicks / Total Views',
      pct: Math.min(stats.ctrRatio * 28, 100),
      color: '#FF9F0A',
    },
    {
      label: 'Inbox Reply Ratio',
      value: `${stats.replyRatio.toFixed(0)}%`,
      formula: `${stats.repliedCount} of ${inboxItems.length} replied`,
      pct: stats.replyRatio,
      color: '#0A84FF',
    },
    {
      label: 'Auto-Publish Coverage',
      value: `${stats.autoPubRatio.toFixed(0)}%`,
      formula: `${stats.autoPubCount} of ${channels.length} channels automated`,
      pct: stats.autoPubRatio,
      color: '#1D1D1F',
    },
  ];

  const pendingInbox = inboxItems.filter((i) => i.status !== 'replied').slice(0, 3);
  const recentPosts = contentItems.slice(0, 4);

  return (
    <div className="space-y-6">
      {/* Toolbar: Segmented View Modes + Timeframe + Channel + Export */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div
          className="inline-flex p-1 rounded-2xl bg-black/[0.05] dark:bg-white/[0.07] overflow-x-auto no-scrollbar max-w-full"
          role="tablist"
          aria-label="Dashboard view modes"
        >
          {modeTabs.map((tab) => {
            const active = mode === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                aria-selected={active}
                onClick={() => setMode(tab.id)}
                className={`relative px-4 py-2 min-h-[38px] text-sm font-medium rounded-xl whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'text-[#1D1D1F] dark:text-[#F5F5F7]'
                    : 'text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="overviewModePill"
                    transition={APPLE_SPRING}
                    className="absolute inset-0 bg-white dark:bg-[#2C2C2E] rounded-xl shadow-sm"
                  />
                )}
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex p-1 rounded-xl bg-black/[0.05] dark:bg-white/[0.07]">
            {(['7d', '30d', '90d'] as const).map((r) => (
              <button
                key={r}
                onClick={() => setRange(r)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  range === r
                    ? 'bg-white dark:bg-[#2C2C2E] text-[#1D1D1F] dark:text-[#F5F5F7] shadow-sm'
                    : 'text-[#6E6E73] dark:text-[#98989D]'
                }`}
              >
                {r.toUpperCase()}
              </button>
            ))}
          </div>

          <select
            value={channelFilter}
            onChange={(e) => setChannelFilter(e.target.value)}
            aria-label="Filter by channel"
            className="min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-medium bg-white dark:bg-[#161618] border border-black/[0.08] dark:border-white/[0.1] text-[#1D1D1F] dark:text-[#F5F5F7]"
          >
            <option value="all">All channels</option>
            {channels.map((c) => (
              <option key={c.id} value={c.platform}>
                {c.platform.charAt(0).toUpperCase() + c.platform.slice(1)} ({c.handle})
              </option>
            ))}
          </select>

          <button
            onClick={exportCsv}
            className="min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-medium bg-white dark:bg-[#161618] border border-black/[0.08] dark:border-white/[0.1] text-[#1D1D1F] dark:text-[#F5F5F7] hover:bg-black/[0.03] dark:hover:bg-white/[0.06] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {/* KPI Strip (Always visible in Glance & Ratios) */}
      {(mode === 'glance' || mode === 'charts') && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {kpiCards.map((kpi, idx) => (
            <motion.div
              key={kpi.label}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...APPLE_SPRING, delay: idx * 0.04 }}
              className="rounded-2xl sm:rounded-3xl bg-white dark:bg-[#161618] border border-black/[0.06] dark:border-white/[0.08] p-4 sm:p-5 flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <p className="text-xs text-[#6E6E73] dark:text-[#98989D] truncate">{kpi.label}</p>
                <p className="font-display text-2xl sm:text-3xl font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] tabular-nums mt-1 tracking-tight">
                  {kpi.value}
                </p>
                <p className="text-[11px] sm:text-xs text-[#6E6E73] dark:text-[#98989D] mt-1 truncate">
                  {kpi.sub}
                </p>
              </div>
              <div className="hidden sm:block">
                <ProgressRing value={kpi.ring} color={kpi.color} size={44} stroke={4} />
              </div>
            </motion.div>
          ))}
        </div>
      )}

      {/* AT A GLANCE */}
      {mode === 'glance' && (
        <div className="space-y-6">
          <div className="grid lg:grid-cols-12 gap-4">
            <div className="lg:col-span-8 rounded-3xl bg-white dark:bg-[#161618] border border-black/[0.06] dark:border-white/[0.08] p-5 sm:p-6">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-base font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                    Reach and engagement trend
                  </h2>
                  <p className="text-xs text-[#6E6E73] dark:text-[#98989D]">
                    {range.toUpperCase()} rolling performance · {channelFilter === 'all' ? 'All channels' : channelFilter}
                  </p>
                </div>
                <button
                  onClick={() => setMode('charts')}
                  className="text-xs font-medium text-[#0071E3] dark:text-[#0A84FF] inline-flex items-center gap-1 hover:underline"
                >
                  Open charts
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="h-[240px] w-full">
                {trendData.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center px-4">
                    <p className="text-sm font-medium text-[#1D1D1F] dark:text-[#F5F5F7]">No analytics data yet</p>
                    <p className="text-xs text-[#6E6E73] dark:text-[#98989D] mt-1 max-w-xs">
                      Publish content or connect channels to populate trend charts automatically.
                    </p>
                    <button
                      onClick={() => onNavigate('connectors')}
                      className="mt-4 min-h-[38px] px-4 rounded-full bg-[#0071E3] text-white text-xs font-medium"
                    >
                      Connect channels
                    </button>
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={trendData} margin={{ top: 8, right: 8, left: -6, bottom: 0 }}>
                      <defs>
                        <linearGradient id="reachGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#0071E3" stopOpacity={0.2} />
                          <stop offset="95%" stopColor="#0071E3" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(128,128,128,0.12)" vertical={false} />
                      <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#8E8E93' }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 11, fill: '#8E8E93' }} axisLine={false} tickLine={false} tickFormatter={(v) => formatCompact(Number(v))} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#1C1C1E',
                          border: 'none',
                          borderRadius: '14px',
                          color: '#F5F5F7',
                          fontSize: '12px',
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="reach"
                        name="Reach"
                        stroke="#0071E3"
                        strokeWidth={2.5}
                        fillOpacity={1}
                        fill="url(#reachGrad)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>

            <div className="lg:col-span-4 rounded-3xl bg-white dark:bg-[#161618] border border-black/[0.06] dark:border-white/[0.08] p-5 sm:p-6 flex flex-col">
              <div className="flex items-center justify-between mb-2">
                <h2 className="text-base font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                  Channel mix
                </h2>
                <button
                  onClick={() => setMode('ratios')}
                  className="text-xs font-medium text-[#0071E3] dark:text-[#0A84FF] hover:underline"
                >
                  Ratios
                </button>
              </div>
              <div className="h-[175px] w-full">
                {pieData.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-center text-xs text-[#6E6E73] dark:text-[#98989D] px-4">
                    Connect channels to view reach distribution.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={pieData}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={52}
                        outerRadius={76}
                        paddingAngle={2}
                        stroke="none"
                      >
                        {pieData.map((_, i) => (
                          <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(v) => formatCompact(Number(v))}
                        contentStyle={{
                          backgroundColor: '#1C1C1E',
                          border: 'none',
                          borderRadius: '12px',
                          color: '#F5F5F7',
                          fontSize: '12px',
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                )}
              </div>
              <div className="space-y-2 mt-auto pt-2 border-t border-black/[0.06] dark:border-white/[0.08]">
                {channels.length === 0 ? (
                  <p className="text-xs text-[#6E6E73] dark:text-[#98989D]">No channels connected yet.</p>
                ) : (
                  channels.slice(0, 4).map((c, idx) => (
                    <div key={c.id} className="flex items-center justify-between text-xs">
                      <span className="flex items-center gap-2 text-[#1D1D1F] dark:text-[#F5F5F7] capitalize">
                        <span
                          className="w-2.5 h-2.5 rounded-sm shrink-0"
                          style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }}
                        />
                        {c.platform}
                      </span>
                      <span className="font-mono text-[#6E6E73] dark:text-[#98989D] tabular-nums">
                        {formatCompact(c.reach30d)} · {c.engagementRate.toFixed(1)}%
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          <div className="grid lg:grid-cols-12 gap-4">
            {/* Recent Content Pipeline */}
            <div className="lg:col-span-7 rounded-3xl bg-white dark:bg-[#161618] border border-black/[0.06] dark:border-white/[0.08] p-5 sm:p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                  Recent and scheduled content
                </h2>
                <button
                  onClick={() => onNavigate('studio')}
                  className="text-xs font-medium text-[#0071E3] dark:text-[#0A84FF] hover:underline"
                >
                  Open Studio
                </button>
              </div>
              <div className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
                {recentPosts.length === 0 ? (
                  <p className="py-6 text-sm text-[#6E6E73] dark:text-[#98989D]">
                    No posts yet. Open Studio to create your first asset.
                  </p>
                ) : (
                  recentPosts.map((post) => (
                    <div
                      key={post.id}
                      onClick={() => onNavigate('studio')}
                      className="py-3 first:pt-0 last:pb-0 flex items-center gap-3.5 cursor-pointer group"
                    >
                      <SafeImg
                        src={post.imageUrl}
                        alt={post.title}
                        className="w-14 h-14 rounded-xl object-cover shrink-0 border border-black/[0.06] dark:border-white/[0.08]"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-[#1D1D1F] dark:text-[#F5F5F7] truncate group-hover:text-[#0071E3] transition-colors">
                          {post.title}
                        </p>
                        <p className="text-xs text-[#6E6E73] dark:text-[#98989D] truncate mt-0.5 capitalize">
                          {post.format} · {post.channels.join(', ')} · {post.status}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="font-mono text-sm font-medium text-[#1D1D1F] dark:text-[#F5F5F7] tabular-nums">
                          {post.views ? formatCompact(post.views) : '—'}
                        </p>
                        <p className="text-[11px] text-[#6E6E73] dark:text-[#98989D]">
                          {post.views ? `${formatCompact(post.saves || 0)} saves` : post.scheduledFor || 'Draft'}
                        </p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Smart Inbox Snapshot */}
            <div className="lg:col-span-5 rounded-3xl bg-white dark:bg-[#161618] border border-black/[0.06] dark:border-white/[0.08] p-5 sm:p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                  Replies needing attention
                </h2>
                <button
                  onClick={() => onNavigate('inbox')}
                  className="text-xs font-medium text-[#0071E3] dark:text-[#0A84FF] hover:underline"
                >
                  Open Inbox
                </button>
              </div>
              <div className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
                {pendingInbox.length === 0 ? (
                  <p className="py-6 text-sm text-[#6E6E73] dark:text-[#98989D]">
                    All comments and messages have been answered.
                  </p>
                ) : (
                  pendingInbox.map((item) => (
                    <div
                      key={item.id}
                      onClick={() => onNavigate('inbox')}
                      className="py-3 first:pt-0 last:pb-0 cursor-pointer group"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs text-[#6E6E73] dark:text-[#98989D]">
                        <span className="font-medium text-[#1D1D1F] dark:text-[#F5F5F7] group-hover:text-[#0071E3] transition-colors">
                          {item.author}
                        </span>
                        <span className="capitalize">
                          {item.channel} · {item.type}
                        </span>
                      </div>
                      <p className="text-xs text-[#6E6E73] dark:text-[#98989D] line-clamp-2 mt-1 leading-relaxed">
                        {item.message}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* CHARTS VIEW */}
      {mode === 'charts' && (
        <div className="space-y-4">
          <div className="grid lg:grid-cols-12 gap-4">
            <div className="lg:col-span-7 rounded-3xl bg-white dark:bg-[#161618] border border-black/[0.06] dark:border-white/[0.08] p-5 sm:p-6">
              <h2 className="text-base font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] mb-1">
                Saves, clicks, and engagement rate
              </h2>
              <p className="text-xs text-[#6E6E73] dark:text-[#98989D] mb-4">
                High-intent conversions overlaid against overall ER%
              </p>
              <div className="h-[260px]">
                {trendData.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-center text-xs text-[#6E6E73] dark:text-[#98989D] px-4">
                    No post performance data yet. Publish content from Studio to populate this chart.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart data={trendData} margin={{ top: 8, right: 8, left: -6, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(128,128,128,0.12)" vertical={false} />
                      <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#8E8E93' }} axisLine={false} tickLine={false} />
                      <YAxis yAxisId="left" tick={{ fontSize: 11, fill: '#8E8E93' }} axisLine={false} tickLine={false} tickFormatter={(v) => formatCompact(Number(v))} />
                      <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11, fill: '#8E8E93' }} axisLine={false} tickLine={false} tickFormatter={(v) => `${v}%`} />
                      <Tooltip
                        contentStyle={{ backgroundColor: '#1C1C1E', border: 'none', borderRadius: '14px', color: '#F5F5F7', fontSize: '12px' }}
                      />
                      <Bar yAxisId="left" dataKey="saves" name="Saves" fill="#0071E3" radius={[6, 6, 0, 0]} />
                      <Bar yAxisId="left" dataKey="clicks" name="Clicks" fill="#5E5CE6" radius={[6, 6, 0, 0]} />
                      <Line yAxisId="right" type="monotone" dataKey="er" name="ER %" stroke="#34C759" strokeWidth={2.5} dot={{ r: 3.5 }} />
                    </ComposedChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>

            <div className="lg:col-span-5 rounded-3xl bg-white dark:bg-[#161618] border border-black/[0.06] dark:border-white/[0.08] p-5 sm:p-6">
              <h2 className="text-base font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] mb-1">
                Engagement rate by channel
              </h2>
              <p className="text-xs text-[#6E6E73] dark:text-[#98989D] mb-4">
                30-day average percentage
              </p>
              <div className="h-[260px]">
                {channels.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-center text-xs text-[#6E6E73] dark:text-[#98989D] px-4">
                    No channels connected yet. Connect accounts in Channels &amp; API to compare engagement.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={channels.map((c) => ({
                        platform: c.platform.charAt(0).toUpperCase() + c.platform.slice(1),
                        er: c.engagementRate,
                      }))}
                      margin={{ top: 8, right: 8, left: -6, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(128,128,128,0.12)" vertical={false} />
                      <XAxis dataKey="platform" tick={{ fontSize: 12, fill: '#8E8E93' }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 11, fill: '#8E8E93' }} axisLine={false} tickLine={false} tickFormatter={(v) => `${v}%`} />
                      <Tooltip
                        contentStyle={{ backgroundColor: '#1C1C1E', border: 'none', borderRadius: '14px', color: '#F5F5F7', fontSize: '12px' }}
                      />
                      <Bar dataKey="er" name="Engagement %" fill="#1D1D1F" radius={[8, 8, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>
          </div>

          <div className="grid lg:grid-cols-12 gap-4">
            {/* Publishing Schedule Slot Summary */}
            <div className="lg:col-span-7 rounded-3xl bg-white dark:bg-[#161618] border border-black/[0.06] dark:border-white/[0.08] p-5 sm:p-6 overflow-x-auto">
              <h2 className="text-base font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] mb-1">
                Publishing cadence overview
              </h2>
              <p className="text-xs text-[#6E6E73] dark:text-[#98989D] mb-4">
                Active schedules configured across your connected channels
              </p>
              {channels.length === 0 ? (
                <div className="py-10 text-center text-xs text-[#6E6E73] dark:text-[#98989D]">
                  No publishing schedules configured yet. Add channels in Channels &amp; API to see cadence slots here.
                </div>
              ) : (
                <div className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
                  {channels.map((ch) => (
                    <div key={ch.id} className="py-3 flex items-center justify-between gap-3 text-sm">
                      <div>
                        <p className="font-medium capitalize text-[#1D1D1F] dark:text-[#F5F5F7]">{ch.platform}</p>
                        <p className="text-xs text-[#6E6E73] dark:text-[#98989D]">{ch.handle}</p>
                      </div>
                      <p className="text-xs font-mono text-[#6E6E73] dark:text-[#98989D]">
                        {ch.postingCadence || 'Not scheduled'}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Survey Results Quick Bars */}
            <div className="lg:col-span-5 rounded-3xl bg-white dark:bg-[#161618] border border-black/[0.06] dark:border-white/[0.08] p-5 sm:p-6">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-base font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                    Active survey breakdown
                  </h2>
                  <p className="text-xs text-[#6E6E73] dark:text-[#98989D]">
                    {surveys[0]?.title || 'No active survey'}
                  </p>
                </div>
                <button
                  onClick={() => onNavigate('surveys')}
                  className="text-xs font-medium text-[#0071E3] hover:underline"
                >
                  All surveys
                </button>
              </div>
              {surveys[0] ? (
                <div className="space-y-3.5">
                  {surveys[0].options.map((opt) => {
                    const total = surveys[0].totalResponses || 1;
                    const pct = Math.round((opt.votes / total) * 100);
                    return (
                      <div key={opt.label}>
                        <div className="flex items-center justify-between text-xs mb-1.5 gap-2">
                          <span className="text-[#1D1D1F] dark:text-[#F5F5F7] truncate">{opt.label}</span>
                          <span className="font-mono text-[#6E6E73] dark:text-[#98989D] tabular-nums shrink-0">
                            {pct}% · {opt.votes}
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-black/[0.06] dark:bg-white/[0.08] overflow-hidden">
                          <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: `${pct}%` }}
                            transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
                            className="h-full rounded-full bg-[#0071E3]"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-sm text-[#6E6E73] py-8">Create a survey in Growth & Surveys to chart audience responses.</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TABLES VIEW */}
      {mode === 'tables' && (
        <div className="space-y-5">
          <div className="rounded-3xl bg-white dark:bg-[#161618] border border-black/[0.06] dark:border-white/[0.08] overflow-hidden">
            <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-black/[0.06] dark:border-white/[0.08]">
              <div>
                <h2 className="text-base font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                  Content performance table
                </h2>
                <p className="text-xs text-[#6E6E73] dark:text-[#98989D]">
                  {tableRows.length} items · Sort by metrics to inspect top performers
                </p>
              </div>
              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-[#6E6E73] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={tableSearch}
                  onChange={(e) => setTableSearch(e.target.value)}
                  placeholder="Search posts..."
                  className="w-full min-h-[40px] pl-9 pr-3 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] text-sm text-[#1D1D1F] dark:text-[#F5F5F7] placeholder:text-[#6E6E73] focus:outline-none focus:ring-2 focus:ring-[#0071E3]/40"
                />
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm min-w-[720px]">
                <thead>
                  <tr className="text-xs text-[#6E6E73] dark:text-[#98989D] border-b border-black/[0.06] dark:border-white/[0.08]">
                    <th className="text-left font-medium px-5 py-3">
                      <button onClick={() => handleSort('title')} className="inline-flex items-center gap-1 hover:text-[#1D1D1F] dark:hover:text-white">
                        Title <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="text-left font-medium px-4 py-3">Format · Status</th>
                    <th className="text-left font-medium px-4 py-3">Channels</th>
                    <th className="text-right font-medium px-4 py-3">
                      <button onClick={() => handleSort('views')} className="inline-flex items-center gap-1 hover:text-[#1D1D1F] dark:hover:text-white">
                        Views <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="text-right font-medium px-4 py-3">
                      <button onClick={() => handleSort('saves')} className="inline-flex items-center gap-1 hover:text-[#1D1D1F] dark:hover:text-white">
                        Saves <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="text-right font-medium px-4 py-3">
                      <button onClick={() => handleSort('clicks')} className="inline-flex items-center gap-1 hover:text-[#1D1D1F] dark:hover:text-white">
                        Clicks <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="text-right font-medium px-5 py-3">
                      <button onClick={() => handleSort('er')} className="inline-flex items-center gap-1 hover:text-[#1D1D1F] dark:hover:text-white">
                        ER% / Save% <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.06]">
                  {tableRows.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-5 py-10 text-center text-xs text-[#6E6E73] dark:text-[#98989D]">
                        No content performance records yet. Publish from Studio to populate this table.
                      </td>
                    </tr>
                  ) : tableRows.map((row) => (
                    <tr key={row.id} className="hover:bg-black/[0.02] dark:hover:bg-white/[0.03] transition-colors">
                      <td className="px-5 py-3 font-medium text-[#1D1D1F] dark:text-[#F5F5F7]">
                        <div className="flex items-center gap-3">
                          <SafeImg src={row.imageUrl} alt={row.title} className="w-9 h-9 rounded-lg object-cover shrink-0" />
                          <span className="truncate max-w-[210px]">{row.title}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-[#6E6E73] dark:text-[#98989D] capitalize whitespace-nowrap">
                        {row.format} · {row.status}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#6E6E73] dark:text-[#98989D] capitalize">
                        {row.channels.join(', ')}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7]">
                        {formatCompact(row.views)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7]">
                        {formatCompact(row.saves || 0)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7]">
                        {formatCompact(row.clicks || 0)}
                      </td>
                      <td className="px-5 py-3 text-right font-mono tabular-nums text-xs">
                        <span className="text-[#1D1D1F] dark:text-[#F5F5F7] font-medium">{row.er.toFixed(1)}%</span>
                        <span className="text-[#6E6E73] dark:text-[#98989D]"> / {row.saveRatio.toFixed(1)}%</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-3xl bg-white dark:bg-[#161618] border border-black/[0.06] dark:border-white/[0.08] overflow-hidden">
            <div className="p-5 border-b border-black/[0.06] dark:border-white/[0.08]">
              <h2 className="text-base font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                Channel automation ledger
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm min-w-[640px]">
                <thead>
                  <tr className="text-xs text-[#6E6E73] dark:text-[#98989D] border-b border-black/[0.06] dark:border-white/[0.08]">
                    <th className="text-left font-medium px-5 py-3">Channel</th>
                    <th className="text-right font-medium px-4 py-3">Followers</th>
                    <th className="text-right font-medium px-4 py-3">30d Reach</th>
                    <th className="text-right font-medium px-4 py-3">ER%</th>
                    <th className="text-center font-medium px-4 py-3">Auto-Publish</th>
                    <th className="text-center font-medium px-5 py-3">Auto-Reply</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.06]">
                  {channels.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-5 py-10 text-center text-xs text-[#6E6E73] dark:text-[#98989D]">
                        No connected channels yet. Add accounts in Channels &amp; API to manage automation rules here.
                      </td>
                    </tr>
                  ) : channels.map((ch) => (
                    <tr key={ch.id} className="hover:bg-black/[0.02] dark:hover:bg-white/[0.03]">
                      <td className="px-5 py-3">
                        <p className="font-medium text-[#1D1D1F] dark:text-[#F5F5F7] capitalize">{ch.platform}</p>
                        <p className="text-xs text-[#6E6E73] dark:text-[#98989D]">{ch.handle} · {ch.status}</p>
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">{formatCompact(ch.followers)}</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">{formatCompact(ch.reach30d)}</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">{ch.engagementRate.toFixed(1)}%</td>
                      <td className="px-4 py-3 text-center">
                        <button
                          onClick={() => onToggleChannelAuto(ch, 'autoPublish')}
                          className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                            ch.autoPublish
                              ? 'bg-[#0071E3] text-white'
                              : 'bg-black/[0.06] dark:bg-white/[0.1] text-[#6E6E73] dark:text-[#98989D]'
                          }`}
                        >
                          {ch.autoPublish ? 'On' : 'Off'}
                        </button>
                      </td>
                      <td className="px-5 py-3 text-center">
                        <button
                          onClick={() => onToggleChannelAuto(ch, 'autoReply')}
                          className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                            ch.autoReply
                              ? 'bg-[#1D1D1F] dark:bg-white text-white dark:text-[#1D1D1F]'
                              : 'bg-black/[0.06] dark:bg-white/[0.1] text-[#6E6E73] dark:text-[#98989D]'
                          }`}
                        >
                          {ch.autoReply ? 'On' : 'Off'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* RATIOS VIEW */}
      {mode === 'ratios' && (
        <div className="space-y-6">
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {ratioCards.map((r, idx) => (
              <motion.div
                key={r.label}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ ...APPLE_SPRING, delay: idx * 0.04 }}
                className="rounded-3xl bg-white dark:bg-[#161618] border border-black/[0.06] dark:border-white/[0.08] p-6 flex items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <p className="text-xs text-[#6E6E73] dark:text-[#98989D]">{r.label}</p>
                  <p className="font-display text-3xl font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] tabular-nums mt-1">
                    {r.value}
                  </p>
                  <p className="text-[11px] text-[#6E6E73] dark:text-[#98989D] mt-2 leading-snug">
                    {r.formula}
                  </p>
                </div>
                <ProgressRing value={r.pct} size={60} stroke={5.5} color={r.color} />
              </motion.div>
            ))}
          </div>

          <div className="rounded-3xl bg-white dark:bg-[#161618] border border-black/[0.06] dark:border-white/[0.08] p-5 sm:p-6">
            <h2 className="text-base font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] mb-1">
              Format efficiency ratio comparison
            </h2>
            <p className="text-xs text-[#6E6E73] dark:text-[#98989D] mb-5">
              Compare how each content format converts views into saves and engagement
            </p>
            {formatEfficiency.length === 0 ? (
              <p className="text-xs text-[#6E6E73] dark:text-[#98989D] py-6 text-center">
                No format metrics yet. Efficiency ratios will calculate automatically as content gathers views and saves.
              </p>
            ) : (
              <div className="space-y-4">
                {formatEfficiency.map((f) => (
                  <div key={f.format} className="grid grid-cols-12 gap-3 items-center text-sm">
                    <div className="col-span-3 sm:col-span-2 font-medium capitalize text-[#1D1D1F] dark:text-[#F5F5F7]">
                      {f.format}
                    </div>
                    <div className="col-span-6 sm:col-span-7">
                      <div className="h-3 rounded-full bg-black/[0.05] dark:bg-white/[0.08] overflow-hidden">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${Math.min(f.er * 7, 100)}%` }}
                          transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
                          className="h-full rounded-full bg-[#0071E3]"
                        />
                      </div>
                    </div>
                    <div className="col-span-3 text-right font-mono tabular-nums text-xs text-[#6E6E73] dark:text-[#98989D]">
                      <span className="text-[#1D1D1F] dark:text-[#F5F5F7] font-medium">{f.er.toFixed(1)}%</span> ER · {f.saveRate.toFixed(1)}% Save
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
