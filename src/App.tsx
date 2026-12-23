import React, { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { AnimatePresence, motion, MotionConfig } from 'framer-motion';
import {
  BarChart3,
  ClipboardList,
  Feather,
  Inbox,
  LayoutGrid,
  LogOut,
  Moon,
  Plug,
  Sun,
  Users,
  Wand2,
} from 'lucide-react';
import {
  AnalyticsReport,
  ApiKeyRecord,
  Channel,
  ContentItem,
  InboxItem,
  McpServer,
  NavSection,
  ReplyPattern,
  StudioTemplate,
  StyleProfile,
  Survey,
  TeamMember,
  WebhookConfig,
} from './types';
import { auth, signInWithGoogle, signOutUser, testConnection } from './lib/firebase';
import {
  createOwnedDoc,
  deleteOwnedDoc,
  ensureUserProfile,
  fetchOwnedCollection,
  patchOwnedFields,
} from './lib/db';
import { STUDIO_ASSETS } from './lib/assets';
import { ErrorBoundary } from './components/ErrorBoundary';
import { APPLE_SPRING, PageReveal, SafeImg, SheetModal, ToastBanner } from './components/AppleMotion';
import { SignInScreen } from './components/SignInScreen';
import { OverviewView } from './components/OverviewView';
import { StudioView } from './components/StudioView';
import { StyleView } from './components/StyleView';
import { SurveysView } from './components/SurveysView';
import { InboxView } from './components/InboxView';
import { ConnectorsView } from './components/ConnectorsView';
import { TeamView } from './components/TeamView';

const NAV_ITEMS: { id: NavSection; label: string; shortLabel: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'overview', label: 'Overview', shortLabel: 'Overview', icon: BarChart3 },
  { id: 'studio', label: 'Studio & Templates', shortLabel: 'Studio', icon: Wand2 },
  { id: 'style', label: 'Style Learning', shortLabel: 'Style', icon: Feather },
  { id: 'surveys', label: 'Surveys & Reports', shortLabel: 'Surveys', icon: ClipboardList },
  { id: 'inbox', label: 'Smart Inbox', shortLabel: 'Inbox', icon: Inbox },
  { id: 'connectors', label: 'Channels & API', shortLabel: 'Connect', icon: Plug },
  { id: 'team', label: 'User Management', shortLabel: 'Team', icon: Users },
];

const PAGE_TITLES: Record<NavSection, string> = {
  overview: 'Overview',
  studio: 'Studio & Templates',
  style: 'Brand Style Learning',
  surveys: 'Surveys & Reports',
  inbox: 'Smart Inbox',
  connectors: 'Channels, Webhooks & MCP',
  team: 'User Management',
};

function CadenceWorkspace() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [darkMode, setDarkMode] = useState(false);

  const [section, setSection] = useState<NavSection>('overview');
  const [moreOpen, setMoreOpen] = useState(false);
  const [prefillTopic, setPrefillTopic] = useState<string | undefined>(undefined);
  const [toast, setToast] = useState<{ message: string; tone?: 'neutral' | 'success' | 'error' } | null>(null);

  // Domain collections
  const [channels, setChannels] = useState<Channel[]>([]);
  const [styleProfiles, setStyleProfiles] = useState<StyleProfile[]>([]);
  const [surveys, setSurveys] = useState<Survey[]>([]);
  const [reports, setReports] = useState<AnalyticsReport[]>([]);
  const [contentItems, setContentItems] = useState<ContentItem[]>([]);
  const [templates, setTemplates] = useState<StudioTemplate[]>([]);
  const [replyPatterns, setReplyPatterns] = useState<ReplyPattern[]>([]);
  const [inboxItems, setInboxItems] = useState<InboxItem[]>([]);
  const [webhooks, setWebhooks] = useState<WebhookConfig[]>([]);
  const [mcpServers, setMcpServers] = useState<McpServer[]>([]);
  const [apiKeys, setApiKeys] = useState<ApiKeyRecord[]>([]);
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);

  const notify = useCallback((message: string, tone: 'neutral' | 'success' | 'error' = 'neutral') => {
    setToast({ message, tone });
    window.setTimeout(() => {
      setToast((curr) => (curr?.message === message ? null : curr));
    }, 3600);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  useEffect(() => {
    testConnection();
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const loadWorkspace = useCallback(async (u: User) => {
    setLoadingData(true);
    try {
      await ensureUserProfile(
        u.uid,
        u.email || 'user@example.com',
        u.displayName || 'Workspace Owner',
        u.photoURL || ''
      );

      const [
        chs,
        styles,
        srvs,
        rpts,
        posts,
        tpls,
        patterns,
        inbox,
        whs,
        mcps,
        keys,
        members,
      ] = await Promise.all([
        fetchOwnedCollection<Channel>('channels', u.uid),
        fetchOwnedCollection<StyleProfile>('styleProfiles', u.uid),
        fetchOwnedCollection<Survey>('surveys', u.uid),
        fetchOwnedCollection<AnalyticsReport>('analyticsReports', u.uid),
        fetchOwnedCollection<ContentItem>('contentItems', u.uid),
        fetchOwnedCollection<StudioTemplate>('templates', u.uid),
        fetchOwnedCollection<ReplyPattern>('replyPatterns', u.uid),
        fetchOwnedCollection<InboxItem>('inboxItems', u.uid),
        fetchOwnedCollection<WebhookConfig>('webhooks', u.uid),
        fetchOwnedCollection<McpServer>('mcpServers', u.uid),
        fetchOwnedCollection<ApiKeyRecord>('apiKeys', u.uid),
        fetchOwnedCollection<TeamMember>('teamMembers', u.uid),
      ]);

      setChannels(chs);
      setStyleProfiles(styles);
      setSurveys(srvs);
      setReports(rpts);
      setContentItems(posts);
      setTemplates(tpls);
      setReplyPatterns(patterns);
      setInboxItems(inbox);
      setWebhooks(whs);
      setMcpServers(mcps);
      setApiKeys(keys);
      setTeamMembers(members);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to load workspace data', 'error');
    } finally {
      setLoadingData(false);
    }
  }, [notify]);

  useEffect(() => {
    if (authReady && user) {
      loadWorkspace(user);
    }
  }, [authReady, user, loadWorkspace]);

  const handleSignIn = async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign-in cancelled or blocked.');
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
    setChannels([]);
    setContentItems([]);
    setSurveys([]);
    setReports([]);
    setStyleProfiles([]);
    setTemplates([]);
    setInboxItems([]);
    setReplyPatterns([]);
    setWebhooks([]);
    setMcpServers([]);
    setApiKeys([]);
    setTeamMembers([]);
  };

  const dispatchPublishWebhooks = async (postTitle: string, channelsList: string[]) => {
    const targets = webhooks.filter((w) => w.direction === 'outbound' && w.enabled && w.url.startsWith('http'));
    for (const wh of targets) {
      fetch('/api/connectors/test-webhook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: wh.url,
          event: 'post.published',
          payload: { title: postTitle, channels: channelsList },
        }),
      }).catch(() => {});
    }
  };

  const handleToggleChannelAuto = async (ch: Channel, field: 'autoPublish' | 'autoReply') => {
    const nextVal = !ch[field];
    setChannels((prev) => prev.map((c) => (c.id === ch.id ? { ...c, [field]: nextVal } : c)));
    await patchOwnedFields('channels', ch.id, { [field]: nextVal });
    notify(`${ch.platform} ${field === 'autoPublish' ? 'auto-publish' : 'auto-reply'} ${nextVal ? 'enabled' : 'paused'}`);
  };

  const handleRequestPaidKey = (model: string) => {
    notify(`Select a billing-enabled API key in Settings > Secrets to use ${model}.`, 'neutral');
  };

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F5F5F7] dark:bg-[#0D0D0F]">
        <p className="text-sm text-[#6E6E73]">Loading Cadence...</p>
      </div>
    );
  }

  if (!user) {
    return <SignInScreen onSignIn={handleSignIn} loading={signingIn} error={authError} />;
  }

  const uid = user.uid;
  const unreadCount = inboxItems.filter((i) => i.status !== 'replied').length;

  return (
    <div className="min-h-screen bg-[#F5F5F7] dark:bg-[#0D0D0F] text-[#1D1D1F] dark:text-[#F5F5F7] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex flex-col w-[252px] shrink-0 sticky top-0 h-screen bg-white/80 dark:bg-[#141416]/90 backdrop-blur-xl border-r border-black/[0.06] dark:border-white/[0.08] p-4">
        <div className="px-3 pt-2 pb-6 flex items-center justify-between">
          <span className="font-display text-xl font-semibold tracking-tight">Cadence</span>
          <button
            onClick={() => setDarkMode((d) => !d)}
            aria-label="Toggle color theme"
            className="w-8 h-8 rounded-full flex items-center justify-center text-[#6E6E73] hover:bg-black/[0.05] dark:hover:bg-white/[0.08] transition-colors"
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>

        <nav className="space-y-1 flex-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setSection(item.id)}
                className={`relative w-full min-h-[42px] px-3 rounded-xl flex items-center justify-between text-sm font-medium transition-colors ${
                  active
                    ? 'text-[#1D1D1F] dark:text-[#F5F5F7]'
                    : 'text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="sidebarActiveBg"
                    transition={APPLE_SPRING}
                    className="absolute inset-0 bg-black/[0.06] dark:bg-white/[0.09] rounded-xl"
                  />
                )}
                <span className="relative z-10 flex items-center gap-2.5 truncate">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.id === 'inbox' && unreadCount > 0 && (
                  <span className="relative z-10 font-mono text-[11px] text-[#0071E3] dark:text-[#0A84FF] tabular-nums">
                    {unreadCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="pt-4 border-t border-black/[0.06] dark:border-white/[0.08] flex items-center gap-2.5 px-2">
          <SafeImg
            src={user.photoURL || STUDIO_ASSETS.avatarDirector}
            alt={user.displayName || 'Account'}
            className="w-9 h-9 rounded-full object-cover shrink-0"
          />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold truncate">{user.displayName || 'Owner'}</p>
            <p className="text-[11px] text-[#6E6E73] truncate">{user.email}</p>
          </div>
          <button
            onClick={handleSignOut}
            aria-label="Sign out"
            className="min-w-[34px] min-h-[34px] rounded-full flex items-center justify-center text-[#6E6E73] hover:text-red-600 hover:bg-black/[0.04] transition-colors"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Compact Sticky Top Bar (52px on mobile to respect 15% sticky cap) */}
        <header className="sticky top-0 z-30 h-[54px] lg:h-[64px] glass-surface border-b border-black/[0.06] dark:border-white/[0.08] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="lg:hidden font-display text-base font-semibold tracking-tight shrink-0">
              Cadence
            </span>
            <h1 className="font-display text-base lg:text-xl font-semibold tracking-tight truncate hidden lg:block">
              {PAGE_TITLES[section]}
            </h1>
            <span className="lg:hidden text-xs text-[#6E6E73] truncate">
              {PAGE_TITLES[section]}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => setDarkMode((d) => !d)}
              aria-label="Toggle theme"
              className="lg:hidden min-w-[38px] min-h-[38px] rounded-full flex items-center justify-center text-[#6E6E73]"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              onClick={() => setSection('studio')}
              className="min-h-[36px] px-4 rounded-full bg-[#1D1D1F] dark:bg-white text-white dark:text-[#1D1D1F] text-xs font-medium hover:opacity-90 active:scale-[0.97] transition-all whitespace-nowrap shrink-0"
            >
              New post
            </button>
          </div>
        </header>

        {/* Scrollable Workspace Viewport */}
        <main className="flex-1 w-full max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 pt-5 pb-[calc(5.75rem+env(safe-area-inset-bottom))] lg:py-8 lg:pb-10">
          {loadingData ? (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 animate-pulse">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="h-28 rounded-3xl bg-black/[0.05] dark:bg-white/[0.06]" />
              ))}
              <div className="col-span-2 lg:col-span-4 h-72 rounded-3xl bg-black/[0.05] dark:bg-white/[0.06]" />
            </div>
          ) : (
            <AnimatePresence mode="wait">
              <PageReveal key={section}>
                {section === 'overview' && (
                  <OverviewView
                    channels={channels}
                    contentItems={contentItems}
                    surveys={surveys}
                    inboxItems={inboxItems}
                    onNavigate={setSection}
                    onToggleChannelAuto={handleToggleChannelAuto}
                    onNotify={notify}
                  />
                )}
                {section === 'studio' && (
                  <StudioView
                    channels={channels}
                    contentItems={contentItems}
                    templates={templates}
                    styleProfiles={styleProfiles}
                    reports={reports}
                    prefillTopic={prefillTopic}
                    onClearPrefill={() => setPrefillTopic(undefined)}
                    onSaveContent={async (item) => {
                      const id = await createOwnedDoc('contentItems', uid, item);
                      setContentItems((prev) => [{ id, ownerId: uid, ...item }, ...prev]);
                      if (item.status === 'published') {
                        dispatchPublishWebhooks(item.title, item.channels);
                      }
                    }}
                    onPublishItem={async (item) => {
                      await patchOwnedFields('contentItems', item.id, { status: 'published' });
                      setContentItems((prev) =>
                        prev.map((c) => (c.id === item.id ? { ...c, status: 'published' } : c))
                      );
                      dispatchPublishWebhooks(item.title, item.channels);
                      notify(`Published "${item.title}"`, 'success');
                    }}
                    onDeleteContent={async (id) => {
                      await deleteOwnedDoc('contentItems', id);
                      setContentItems((prev) => prev.filter((c) => c.id !== id));
                      notify('Content deleted');
                    }}
                    onSaveTemplate={async (tpl) => {
                      const id = await createOwnedDoc('templates', uid, tpl);
                      setTemplates((prev) => [{ id, ownerId: uid, ...tpl }, ...prev]);
                    }}
                    onDeleteTemplate={async (id) => {
                      await deleteOwnedDoc('templates', id);
                      setTemplates((prev) => prev.filter((t) => t.id !== id));
                      notify('Template removed');
                    }}
                    onRequestPaidKey={handleRequestPaidKey}
                    onNavigate={setSection}
                    onNotify={notify}
                  />
                )}
                {section === 'style' && (
                  <StyleView
                    styleProfiles={styleProfiles}
                    onCreateStyle={async (profile) => {
                      const id = await createOwnedDoc('styleProfiles', uid, profile);
                      setStyleProfiles((prev) => [{ id, ownerId: uid, ...profile }, ...prev]);
                    }}
                    onActivateStyle={async (id) => {
                      await Promise.all(
                        styleProfiles.map((p) =>
                          patchOwnedFields('styleProfiles', p.id, { isActive: p.id === id })
                        )
                      );
                      setStyleProfiles((prev) => prev.map((p) => ({ ...p, isActive: p.id === id })));
                      notify('Active style profile updated', 'success');
                    }}
                    onDeleteStyle={async (id) => {
                      await deleteOwnedDoc('styleProfiles', id);
                      setStyleProfiles((prev) => prev.filter((p) => p.id !== id));
                      notify('Style profile deleted');
                    }}
                    onNotify={notify}
                  />
                )}
                {section === 'surveys' && (
                  <SurveysView
                    surveys={surveys}
                    reports={reports}
                    channels={channels}
                    styleProfiles={styleProfiles}
                    onCreateSurvey={async (survey) => {
                      const id = await createOwnedDoc('surveys', uid, survey);
                      setSurveys((prev) => [{ id, ownerId: uid, ...survey }, ...prev]);
                    }}
                    onVoteSurvey={async (survey, optIdx) => {
                      const nextOptions = survey.options.map((o, idx) =>
                        idx === optIdx ? { ...o, votes: o.votes + 1 } : o
                      );
                      const nextTotal = (survey.totalResponses || 0) + 1;
                      setSurveys((prev) =>
                        prev.map((s) =>
                          s.id === survey.id ? { ...s, options: nextOptions, totalResponses: nextTotal } : s
                        )
                      );
                      await patchOwnedFields('surveys', survey.id, {
                        options: nextOptions,
                        totalResponses: nextTotal,
                      });
                      notify('Vote recorded', 'success');
                    }}
                    onDeleteSurvey={async (id) => {
                      await deleteOwnedDoc('surveys', id);
                      setSurveys((prev) => prev.filter((s) => s.id !== id));
                      notify('Survey removed');
                    }}
                    onCreateReport={async (report) => {
                      const id = await createOwnedDoc('analyticsReports', uid, report);
                      setReports((prev) => [{ id, ownerId: uid, ...report }, ...prev]);
                    }}
                    onBuildIdeaInStudio={(ideaTitle) => {
                      setPrefillTopic(ideaTitle);
                      setSection('studio');
                    }}
                    onNotify={notify}
                  />
                )}
                {section === 'inbox' && (
                  <InboxView
                    inboxItems={inboxItems}
                    replyPatterns={replyPatterns}
                    styleProfiles={styleProfiles}
                    onUpdateInboxItem={async (item, patch) => {
                      await patchOwnedFields('inboxItems', item.id, patch);
                      setInboxItems((prev) =>
                        prev.map((i) => (i.id === item.id ? { ...i, ...patch } : i))
                      );
                    }}
                    onCreatePattern={async (pattern) => {
                      const id = await createOwnedDoc('replyPatterns', uid, pattern);
                      setReplyPatterns((prev) => [{ id, ownerId: uid, ...pattern }, ...prev]);
                    }}
                    onTogglePattern={async (p) => {
                      const enabled = !p.enabled;
                      await patchOwnedFields('replyPatterns', p.id, { enabled });
                      setReplyPatterns((prev) =>
                        prev.map((x) => (x.id === p.id ? { ...x, enabled } : x))
                      );
                    }}
                    onDeletePattern={async (id) => {
                      await deleteOwnedDoc('replyPatterns', id);
                      setReplyPatterns((prev) => prev.filter((p) => p.id !== id));
                      notify('Reply pattern deleted');
                    }}
                    onNotify={notify}
                  />
                )}
                {section === 'connectors' && (
                  <ConnectorsView
                    channels={channels}
                    webhooks={webhooks}
                    mcpServers={mcpServers}
                    apiKeys={apiKeys}
                    onAddChannel={async (ch) => {
                      const id = await createOwnedDoc('channels', uid, ch);
                      setChannels((prev) => [{ id, ownerId: uid, ...ch }, ...prev]);
                    }}
                    onToggleChannelAuto={handleToggleChannelAuto}
                    onDeleteChannel={async (id) => {
                      await deleteOwnedDoc('channels', id);
                      setChannels((prev) => prev.filter((c) => c.id !== id));
                      notify('Channel removed');
                    }}
                    onAddWebhook={async (wh) => {
                      const id = await createOwnedDoc('webhooks', uid, wh);
                      setWebhooks((prev) => [{ id, ownerId: uid, ...wh }, ...prev]);
                    }}
                    onUpdateWebhookStatus={async (id, lastStatus) => {
                      await patchOwnedFields('webhooks', id, { lastStatus });
                      setWebhooks((prev) =>
                        prev.map((w) => (w.id === id ? { ...w, lastStatus } : w))
                      );
                    }}
                    onDeleteWebhook={async (id) => {
                      await deleteOwnedDoc('webhooks', id);
                      setWebhooks((prev) => prev.filter((w) => w.id !== id));
                      notify('Webhook removed');
                    }}
                    onAddMcp={async (mcp) => {
                      const id = await createOwnedDoc('mcpServers', uid, mcp);
                      setMcpServers((prev) => [{ id, ownerId: uid, ...mcp }, ...prev]);
                    }}
                    onUpdateMcpStatus={async (id, status) => {
                      await patchOwnedFields('mcpServers', id, { status });
                      setMcpServers((prev) => prev.map((m) => (m.id === id ? { ...m, status } : m)));
                    }}
                    onDeleteMcp={async (id) => {
                      await deleteOwnedDoc('mcpServers', id);
                      setMcpServers((prev) => prev.filter((m) => m.id !== id));
                      notify('MCP server removed');
                    }}
                    onAddApiKey={async (rec) => {
                      const id = await createOwnedDoc('apiKeys', uid, rec);
                      setApiKeys((prev) => [{ id, ownerId: uid, ...rec }, ...prev]);
                    }}
                    onRevokeApiKey={async (id) => {
                      await patchOwnedFields('apiKeys', id, { status: 'revoked' });
                      setApiKeys((prev) => prev.map((k) => (k.id === id ? { ...k, status: 'revoked' } : k)));
                      notify('API key revoked');
                    }}
                    onDeleteApiKey={async (id) => {
                      await deleteOwnedDoc('apiKeys', id);
                      setApiKeys((prev) => prev.filter((k) => k.id !== id));
                      notify('API key removed');
                    }}
                    onNotify={notify}
                  />
                )}
                {section === 'team' && (
                  <TeamView
                    members={teamMembers}
                    onInviteMember={async (member) => {
                      const id = await createOwnedDoc('teamMembers', uid, member);
                      setTeamMembers((prev) => [{ id, ownerId: uid, ...member }, ...prev]);
                    }}
                    onUpdateMember={async (member, patch) => {
                      await patchOwnedFields('teamMembers', member.id, patch);
                      setTeamMembers((prev) =>
                        prev.map((m) => (m.id === member.id ? { ...m, ...patch } : m))
                      );
                    }}
                    onDeleteMember={async (id) => {
                      await deleteOwnedDoc('teamMembers', id);
                      setTeamMembers((prev) => prev.filter((m) => m.id !== id));
                      notify('Team member removed');
                    }}
                    onClearWorkspace={async () => {
                      const batches: [string, { id: string }[]][] = [
                        ['channels', channels],
                        ['styleProfiles', styleProfiles],
                        ['surveys', surveys],
                        ['analyticsReports', reports],
                        ['contentItems', contentItems],
                        ['templates', templates],
                        ['replyPatterns', replyPatterns],
                        ['inboxItems', inboxItems],
                        ['webhooks', webhooks],
                        ['mcpServers', mcpServers],
                        ['apiKeys', apiKeys],
                        ['teamMembers', teamMembers],
                      ];
                      await Promise.all(
                        batches.flatMap(([col, items]) =>
                          items.map((item) => deleteOwnedDoc(col, item.id))
                        )
                      );
                      setChannels([]);
                      setStyleProfiles([]);
                      setSurveys([]);
                      setReports([]);
                      setContentItems([]);
                      setTemplates([]);
                      setReplyPatterns([]);
                      setInboxItems([]);
                      setWebhooks([]);
                      setMcpServers([]);
                      setApiKeys([]);
                      setTeamMembers([]);
                      notify('Workspace cleared — ready to configure', 'success');
                    }}
                    onNotify={notify}
                  />
                )}
              </PageReveal>
            </AnimatePresence>
          )}
        </main>
      </div>

      {/* Mobile Fixed Bottom Tab Bar (58px compact thumb bar) */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 glass-surface border-t border-black/[0.08] dark:border-white/[0.1] pb-safe"
      >
        <div className="grid grid-cols-5 h-[56px] items-center">
          {(
            [
              { id: 'overview', label: 'Overview', icon: BarChart3 },
              { id: 'studio', label: 'Studio', icon: Wand2 },
              { id: 'inbox', label: 'Inbox', icon: Inbox },
              { id: 'surveys', label: 'Surveys', icon: ClipboardList },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <motion.button
                key={item.id}
                whileTap={{ scale: 0.9 }}
                onClick={() => setSection(item.id)}
                className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 ${
                  active ? 'text-[#0071E3] dark:text-[#0A84FF]' : 'text-[#6E6E73] dark:text-[#98989D]'
                }`}
              >
                <Icon className="w-[20px] h-[20px]" />
                <span className="text-[10px] font-medium leading-none">{item.label}</span>
              </motion.button>
            );
          })}
          <motion.button
            whileTap={{ scale: 0.9 }}
            onClick={() => setMoreOpen(true)}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 ${
              ['style', 'connectors', 'team'].includes(section)
                ? 'text-[#0071E3] dark:text-[#0A84FF]'
                : 'text-[#6E6E73] dark:text-[#98989D]'
            }`}
          >
            <LayoutGrid className="w-[20px] h-[20px]" />
            <span className="text-[10px] font-medium leading-none">More</span>
          </motion.button>
        </div>
      </nav>

      {/* Mobile "More" Bottom Sheet */}
      <SheetModal
        open={moreOpen}
        onClose={() => setMoreOpen(false)}
        title="More tools"
        subtitle={user.email || 'Workspace'}
      >
        <div className="space-y-2">
          {(
            [
              { id: 'style', label: 'Brand Style Learning', icon: Feather },
              { id: 'connectors', label: 'Channels, Webhooks & MCP', icon: Plug },
              { id: 'team', label: 'User Management', icon: Users },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setSection(item.id);
                  setMoreOpen(false);
                }}
                className="w-full min-h-[52px] px-4 rounded-2xl bg-black/[0.04] dark:bg-white/[0.06] flex items-center gap-3 text-sm font-medium text-[#1D1D1F] dark:text-[#F5F5F7]"
              >
                <Icon className="w-4 h-4 text-[#0071E3]" />
                {item.label}
              </button>
            );
          })}
          <button
            onClick={handleSignOut}
            className="w-full min-h-[48px] px-4 rounded-2xl text-sm font-medium text-red-600 flex items-center gap-3 mt-2"
          >
            <LogOut className="w-4 h-4" />
            Sign out
          </button>
        </div>
      </SheetModal>

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <CadenceWorkspace />
      </MotionConfig>
    </ErrorBoundary>
  );
}
