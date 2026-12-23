import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Copy, KeyRound, Plus, Radio, RefreshCw, Server, Trash2, Webhook } from 'lucide-react';
import {
  ApiKeyRecord,
  Channel,
  McpServer,
  SocialPlatform,
  WebhookConfig,
} from '../types';
import { APPLE_SPRING, SheetModal } from './AppleMotion';

type ConnectorTab = 'channels' | 'webhooks' | 'mcp' | 'keys';

interface ConnectorsViewProps {
  channels: Channel[];
  webhooks: WebhookConfig[];
  mcpServers: McpServer[];
  apiKeys: ApiKeyRecord[];
  onAddChannel: (ch: Omit<Channel, 'id' | 'ownerId'>) => Promise<void>;
  onToggleChannelAuto: (ch: Channel, field: 'autoPublish' | 'autoReply') => Promise<void>;
  onDeleteChannel: (id: string) => Promise<void>;
  onAddWebhook: (wh: Omit<WebhookConfig, 'id' | 'ownerId'>) => Promise<void>;
  onUpdateWebhookStatus: (id: string, lastStatus: string) => Promise<void>;
  onDeleteWebhook: (id: string) => Promise<void>;
  onAddMcp: (mcp: Omit<McpServer, 'id' | 'ownerId'>) => Promise<void>;
  onUpdateMcpStatus: (id: string, status: McpServer['status']) => Promise<void>;
  onDeleteMcp: (id: string) => Promise<void>;
  onAddApiKey: (rec: Omit<ApiKeyRecord, 'id' | 'ownerId'>) => Promise<void>;
  onRevokeApiKey: (id: string) => Promise<void>;
  onDeleteApiKey: (id: string) => Promise<void>;
  onNotify: (msg: string, tone?: 'neutral' | 'success' | 'error') => void;
}

const PLATFORMS: SocialPlatform[] = [
  'instagram',
  'linkedin',
  'x',
  'youtube',
  'tiktok',
  'threads',
  'facebook',
  'pinterest',
  'discord',
  'telegram',
  'bluesky',
];

export function ConnectorsView({
  channels,
  webhooks,
  mcpServers,
  apiKeys,
  onAddChannel,
  onToggleChannelAuto,
  onDeleteChannel,
  onAddWebhook,
  onUpdateWebhookStatus,
  onDeleteWebhook,
  onAddMcp,
  onUpdateMcpStatus,
  onDeleteMcp,
  onAddApiKey,
  onRevokeApiKey,
  onDeleteApiKey,
  onNotify,
}: ConnectorsViewProps) {
  const [tab, setTab] = useState<ConnectorTab>('channels');
  const [modalOpen, setModalOpen] = useState(false);

  // Channel form
  const [platform, setPlatform] = useState<SocialPlatform>('threads');
  const [handle, setHandle] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [cadence, setCadence] = useState('Daily · 12:00 PM');

  // Webhook form
  const [whName, setWhName] = useState('');
  const [whDir, setWhDir] = useState<'inbound' | 'outbound'>('outbound');
  const [whUrl, setWhUrl] = useState('');
  const [whEvents, setWhEvents] = useState('post.published, comment.created');
  const [testingWhId, setTestingWhId] = useState<string | null>(null);

  // MCP form
  const [mcpName, setMcpName] = useState('');
  const [mcpEndpoint, setMcpEndpoint] = useState('');
  const [mcpTransport, setMcpTransport] = useState<McpServer['transport']>('sse');
  const [mcpTools, setMcpTools] = useState('publish_post, fetch_metrics, search_assets');
  const [testingMcpId, setTestingMcpId] = useState<string | null>(null);

  // External / automation API Key form (never for AI model keys)
  const [keyLabel, setKeyLabel] = useState('');
  const [keyDir, setKeyDir] = useState<'inbound' | 'outbound'>('inbound');
  const [keyProvider, setKeyProvider] = useState('Cadence Automation');
  const [keyScopes, setKeyScopes] = useState('posts:write, webhooks:read');
  const [oncePlainKey, setOncePlainKey] = useState<string | null>(null);

  const tabs: { id: ConnectorTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'channels', label: `Channels (${channels.length})`, icon: Radio },
    { id: 'webhooks', label: `Webhooks (${webhooks.length})`, icon: Webhook },
    { id: 'mcp', label: `MCP (${mcpServers.length})`, icon: Server },
    { id: 'keys', label: `API Keys (${apiKeys.length})`, icon: KeyRound },
  ];

  const handleSubmitChannel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!handle.trim()) {
      onNotify('Enter the account handle or page URL.', 'error');
      return;
    }
    await onAddChannel({
      platform,
      handle: handle.trim().slice(0, 100),
      displayName: (displayName.trim() || handle.trim()).slice(0, 120),
      status: 'connected',
      followers: 0,
      engagementRate: 0,
      reach30d: 0,
      postingCadence: cadence,
      autoPublish: true,
      autoReply: false,
    });
    setHandle('');
    setDisplayName('');
    setModalOpen(false);
    onNotify(`Connected ${platform} channel`, 'success');
  };

  const handleSubmitWebhook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!whName.trim()) {
      onNotify('Provide a webhook name.', 'error');
      return;
    }
    const slug = whName.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32) || 'hook';
    const url = whDir === 'inbound' ? `/api/webhooks/inbound/${slug}` : whUrl.trim();
    if (whDir === 'outbound' && !url) {
      onNotify('Enter a destination https:// URL.', 'error');
      return;
    }
    await onAddWebhook({
      name: whName.trim().slice(0, 120),
      direction: whDir,
      url: url.slice(0, 500),
      events: whEvents
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 10),
      enabled: true,
      lastStatus: whDir === 'inbound' ? 'Listening' : 'Ready',
    });
    setWhName('');
    setWhUrl('');
    setModalOpen(false);
    onNotify('Webhook configured', 'success');
  };

  const handleTestWebhook = async (wh: WebhookConfig) => {
    if (wh.direction === 'inbound') {
      const fullUrl = `${window.location.origin}${wh.url}`;
      await navigator.clipboard?.writeText(fullUrl).catch(() => {});
      onNotify('Inbound webhook endpoint copied to clipboard', 'success');
      return;
    }
    setTestingWhId(wh.id);
    try {
      const resp = await fetch('/api/connectors/test-webhook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: wh.url, event: wh.events[0] || 'cadence.ping' }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Webhook test blocked');
      const label = data.ok ? `HTTP ${data.statusCode} · ${data.latencyMs}ms` : `Failed (${data.statusText || data.statusCode})`;
      await onUpdateWebhookStatus(wh.id, label);
      onNotify(data.ok ? `Webhook delivered (${label})` : `Webhook failed: ${label}`, data.ok ? 'success' : 'error');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to test webhook', 'error');
    } finally {
      setTestingWhId(null);
    }
  };

  const handleSubmitMcp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mcpName.trim() || !mcpEndpoint.trim()) {
      onNotify('Provide an MCP server name and endpoint.', 'error');
      return;
    }
    await onAddMcp({
      name: mcpName.trim().slice(0, 120),
      endpoint: mcpEndpoint.trim().slice(0, 500),
      transport: mcpTransport,
      tools: mcpTools
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 20),
      status: 'pending',
      enabled: true,
    });
    setMcpName('');
    setMcpEndpoint('');
    setModalOpen(false);
    onNotify('MCP server added', 'success');
  };

  const handleTestMcp = async (srv: McpServer) => {
    setTestingMcpId(srv.id);
    try {
      const resp = await fetch('/api/connectors/test-mcp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ endpoint: srv.endpoint }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Endpoint check rejected');
      await onUpdateMcpStatus(srv.id, data.ok ? 'connected' : 'error');
      onNotify(data.ok ? `MCP server reachable (${data.latencyMs}ms)` : `MCP unreachable: ${data.statusText || data.statusCode}`, data.ok ? 'success' : 'error');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Check failed', 'error');
    } finally {
      setTestingMcpId(null);
    }
  };

  const handleGenerateApiKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!keyLabel.trim()) {
      onNotify('Enter a label for this key.', 'error');
      return;
    }
    try {
      if (keyDir === 'inbound') {
        const resp = await fetch('/api/connectors/generate-inbound-key', { method: 'POST' });
        const data = await resp.json();
        await onAddApiKey({
          label: keyLabel.trim().slice(0, 120),
          direction: 'inbound',
          provider: keyProvider.trim().slice(0, 80) || 'Cadence Inbound',
          prefix: data.prefix,
          keyHash: data.keyHash,
          scopes: keyScopes
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
            .slice(0, 12),
          status: 'active',
        });
        setOncePlainKey(data.plainKeyOnce);
        onNotify('Inbound API key created — copy it now', 'success');
      } else {
        const tag = Math.random().toString(36).slice(2, 6).toUpperCase();
        await onAddApiKey({
          label: keyLabel.trim().slice(0, 120),
          direction: 'outbound',
          provider: keyProvider.trim().slice(0, 80) || 'External Service',
          prefix: `out_${tag}••••managed`,
          scopes: keyScopes
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
            .slice(0, 12),
          status: 'active',
        });
        setModalOpen(false);
        onNotify('Outbound integration key reference saved (store credentials in server secrets)', 'success');
      }
      setKeyLabel('');
    } catch {
      onNotify('Unable to create API key record', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex p-1 rounded-2xl bg-black/[0.05] dark:bg-white/[0.07] overflow-x-auto no-scrollbar max-w-full">
          {tabs.map((t) => {
            const active = tab === t.id;
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`relative px-3.5 py-2 min-h-[38px] text-xs sm:text-sm font-medium rounded-xl inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                  active ? 'text-[#1D1D1F] dark:text-[#F5F5F7]' : 'text-[#6E6E73]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="connectorTabPill"
                    transition={APPLE_SPRING}
                    className="absolute inset-0 bg-white dark:bg-[#2C2C2E] rounded-xl shadow-sm"
                  />
                )}
                <Icon className="w-3.5 h-3.5 relative z-10" />
                <span className="relative z-10">{t.label}</span>
              </button>
            );
          })}
        </div>

        <button
          onClick={() => {
            setOncePlainKey(null);
            setModalOpen(true);
          }}
          className="min-h-[40px] px-4 rounded-full bg-[#0071E3] hover:bg-[#0077ED] text-white text-sm font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          Add {tab === 'channels' ? 'channel' : tab === 'webhooks' ? 'webhook' : tab === 'mcp' ? 'MCP server' : 'API key'}
        </button>
      </div>

      {/* CHANNELS */}
      {tab === 'channels' && (
        channels.length === 0 ? (
          <div className="rounded-3xl bg-white dark:bg-[#161618] border border-black/[0.06] dark:border-white/[0.08] p-10 text-center text-sm text-[#6E6E73]">
            No channels connected yet. Click &ldquo;Add channel&rdquo; when you are ready to configure production accounts.
          </div>
        ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {channels.map((ch) => (
            <div
              key={ch.id}
              className="rounded-3xl bg-white dark:bg-[#161618] border border-black/[0.06] dark:border-white/[0.08] p-5 space-y-4"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-base font-semibold capitalize text-[#1D1D1F] dark:text-[#F5F5F7]">
                    {ch.platform}
                  </h3>
                  <p className="text-xs text-[#6E6E73] dark:text-[#98989D]">
                    {ch.handle} · {ch.status}
                  </p>
                </div>
                <button
                  onClick={() => onDeleteChannel(ch.id)}
                  aria-label="Disconnect channel"
                  className="min-w-[34px] min-h-[34px] rounded-full flex items-center justify-center text-[#6E6E73] hover:text-red-600"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs pt-2 border-t border-black/[0.06] dark:border-white/[0.08]">
                <div>
                  <p className="text-[#6E6E73]">Followers</p>
                  <p className="font-mono text-sm font-semibold tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7]">
                    {ch.followers.toLocaleString()}
                  </p>
                </div>
                <div>
                  <p className="text-[#6E6E73]">Engagement</p>
                  <p className="font-mono text-sm font-semibold tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7]">
                    {ch.engagementRate.toFixed(1)}%
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-black/[0.06] dark:border-white/[0.08]">
                <button
                  onClick={() => onToggleChannelAuto(ch, 'autoPublish')}
                  className={`flex-1 min-h-[34px] rounded-xl text-xs font-medium transition-colors ${
                    ch.autoPublish
                      ? 'bg-[#0071E3] text-white'
                      : 'bg-black/[0.05] dark:bg-white/[0.08] text-[#6E6E73]'
                  }`}
                >
                  Auto-Publish: {ch.autoPublish ? 'On' : 'Off'}
                </button>
                <button
                  onClick={() => onToggleChannelAuto(ch, 'autoReply')}
                  className={`flex-1 min-h-[34px] rounded-xl text-xs font-medium transition-colors ${
                    ch.autoReply
                      ? 'bg-[#1D1D1F] dark:bg-white text-white dark:text-[#1D1D1F]'
                      : 'bg-black/[0.05] dark:bg-white/[0.08] text-[#6E6E73]'
                  }`}
                >
                  Auto-Reply: {ch.autoReply ? 'On' : 'Off'}
                </button>
              </div>
            </div>
          ))}
        </div>
        )
      )}

      {/* WEBHOOKS */}
      {tab === 'webhooks' && (
        <div className="rounded-3xl bg-white dark:bg-[#161618] border border-black/[0.06] dark:border-white/[0.08] divide-y divide-black/[0.06] dark:divide-white/[0.08]">
          {webhooks.length === 0 ? (
            <p className="p-10 text-sm text-[#6E6E73] text-center">
              No webhooks configured yet. Click &ldquo;Add webhook&rdquo; to set up inbound or outbound endpoints later.
            </p>
          ) : webhooks.map((wh) => (
            <div key={wh.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                  {wh.name}
                  <span className="ml-2 text-xs font-normal text-[#6E6E73] capitalize">
                    {wh.direction} · {wh.lastStatus || 'Ready'}
                  </span>
                </p>
                <p className="font-mono text-xs text-[#6E6E73] truncate mt-1">{wh.url}</p>
                <p className="text-xs text-[#6E6E73] mt-1">Events: {wh.events.join(', ')}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() => handleTestWebhook(wh)}
                  disabled={testingWhId === wh.id}
                  className="min-h-[36px] px-3.5 rounded-xl bg-black/[0.05] dark:bg-white/[0.08] text-xs font-medium inline-flex items-center gap-1.5"
                >
                  {wh.direction === 'inbound' ? <Copy className="w-3.5 h-3.5" /> : <RefreshCw className="w-3.5 h-3.5" />}
                  {wh.direction === 'inbound' ? 'Copy URL' : testingWhId === wh.id ? 'Pinging...' : 'Test ping'}
                </button>
                <button
                  onClick={() => onDeleteWebhook(wh.id)}
                  aria-label="Delete webhook"
                  className="min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center text-[#6E6E73] hover:text-red-600"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* MCP SERVERS */}
      {tab === 'mcp' && (
        mcpServers.length === 0 ? (
          <div className="rounded-3xl bg-white dark:bg-[#161618] border border-black/[0.06] dark:border-white/[0.08] p-10 text-center text-sm text-[#6E6E73]">
            No MCP servers configured yet. Click &ldquo;Add MCP server&rdquo; when ready to attach external tools.
          </div>
        ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {mcpServers.map((srv) => (
            <div
              key={srv.id}
              className="rounded-3xl bg-white dark:bg-[#161618] border border-black/[0.06] dark:border-white/[0.08] p-5 space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="text-base font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] truncate">{srv.name}</h3>
                  <p className="text-xs text-[#6E6E73] capitalize">
                    {srv.transport.replace('_', ' ')} · {srv.status}
                  </p>
                </div>
                <button
                  onClick={() => onDeleteMcp(srv.id)}
                  aria-label="Remove MCP server"
                  className="min-w-[34px] min-h-[34px] rounded-full flex items-center justify-center text-[#6E6E73] hover:text-red-600"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
              <p className="font-mono text-xs text-[#6E6E73] truncate">{srv.endpoint}</p>
              <p className="text-xs text-[#6E6E73]">Tools: {srv.tools.join(', ')}</p>
              <button
                onClick={() => handleTestMcp(srv)}
                disabled={testingMcpId === srv.id}
                className="min-h-[36px] px-3.5 rounded-xl bg-black/[0.05] dark:bg-white/[0.08] text-xs font-medium inline-flex items-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                {testingMcpId === srv.id ? 'Checking...' : 'Check endpoint'}
              </button>
            </div>
          ))}
        </div>
        )
      )}

      {/* INBOUND / OUTBOUND AUTOMATION API KEYS */}
      {tab === 'keys' && (
        <div className="space-y-4">
          <div className="rounded-3xl bg-white dark:bg-[#161618] border border-black/[0.06] dark:border-white/[0.08] p-5 text-xs text-[#6E6E73] dark:text-[#98989D] leading-relaxed">
            Inbound Cadence keys authenticate external workflows (CMS, Zapier, Make, n8n) and are shown once upon creation. Only hashed metadata and masked prefixes are stored. Outbound connector secrets are referenced here and configured through server environment variables.
          </div>

          <div className="rounded-3xl bg-white dark:bg-[#161618] border border-black/[0.06] dark:border-white/[0.08] divide-y divide-black/[0.06] dark:divide-white/[0.08]">
            {apiKeys.length === 0 ? (
              <p className="p-8 text-sm text-[#6E6E73] text-center">
                No automation keys yet. Click &ldquo;Add API key&rdquo; to generate an inbound key or register an outbound connector reference.
              </p>
            ) : (
              apiKeys.map((k) => (
                <div key={k.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                      {k.label}
                      <span className="ml-2 text-xs font-normal text-[#6E6E73] capitalize">
                        {k.direction} · {k.provider} · {k.status}
                      </span>
                    </p>
                    <p className="font-mono text-xs text-[#6E6E73] mt-1">{k.prefix}</p>
                    <p className="text-xs text-[#6E6E73] mt-0.5">Scopes: {k.scopes.join(', ')}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {k.status === 'active' && (
                      <button
                        onClick={() => onRevokeApiKey(k.id)}
                        className="min-h-[34px] px-3 rounded-xl bg-black/[0.05] dark:bg-white/[0.08] text-xs font-medium"
                      >
                        Revoke
                      </button>
                    )}
                    <button
                      onClick={() => onDeleteApiKey(k.id)}
                      aria-label="Delete key metadata"
                      className="min-w-[34px] min-h-[34px] rounded-xl flex items-center justify-center text-[#6E6E73] hover:text-red-600"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Add Connector Sheet */}
      <SheetModal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setOncePlainKey(null);
        }}
        title={
          tab === 'channels'
            ? 'Connect social channel'
            : tab === 'webhooks'
            ? 'Add webhook endpoint'
            : tab === 'mcp'
            ? 'Add MCP server'
            : oncePlainKey
            ? 'Copy your inbound key'
            : 'Add automation API key'
        }
      >
        {tab === 'channels' && (
          <form onSubmit={handleSubmitChannel} className="space-y-4">
            <div>
              <label className="text-xs font-medium text-[#6E6E73] block mb-1">Platform</label>
              <select
                value={platform}
                onChange={(e) => setPlatform(e.target.value as SocialPlatform)}
                className="w-full min-h-[42px] px-3 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] text-sm capitalize"
              >
                {PLATFORMS.map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-medium text-[#6E6E73] block mb-1">Account handle</label>
              <input
                value={handle}
                onChange={(e) => setHandle(e.target.value)}
                placeholder="@yourbrand"
                className="w-full min-h-[42px] px-3.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-[#6E6E73] block mb-1">Display name</label>
              <input
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Brand Studio"
                className="w-full min-h-[42px] px-3.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-[#6E6E73] block mb-1">Posting cadence</label>
              <input
                value={cadence}
                onChange={(e) => setCadence(e.target.value)}
                className="w-full min-h-[42px] px-3.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] text-sm"
              />
            </div>
            <button type="submit" className="w-full min-h-[46px] rounded-full bg-[#0071E3] text-white text-sm font-medium">
              Connect channel
            </button>
          </form>
        )}

        {tab === 'webhooks' && (
          <form onSubmit={handleSubmitWebhook} className="space-y-4">
            <div>
              <label className="text-xs font-medium text-[#6E6E73] block mb-1">Direction</label>
              <select
                value={whDir}
                onChange={(e) => setWhDir(e.target.value as 'inbound' | 'outbound')}
                className="w-full min-h-[42px] px-3 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] text-sm"
              >
                <option value="outbound">Outbound (Cadence pushes events)</option>
                <option value="inbound">Inbound (Receive events in Cadence)</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-medium text-[#6E6E73] block mb-1">Name</label>
              <input
                value={whName}
                onChange={(e) => setWhName(e.target.value)}
                placeholder="e.g. n8n Publishing Flow"
                className="w-full min-h-[42px] px-3.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] text-sm"
              />
            </div>
            {whDir === 'outbound' && (
              <div>
                <label className="text-xs font-medium text-[#6E6E73] block mb-1">Destination HTTPS URL</label>
                <input
                  value={whUrl}
                  onChange={(e) => setWhUrl(e.target.value)}
                  placeholder="https://hooks.yourservice.com/cadence"
                  className="w-full min-h-[42px] px-3.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] text-sm font-mono"
                />
              </div>
            )}
            <div>
              <label className="text-xs font-medium text-[#6E6E73] block mb-1">Events (comma separated)</label>
              <input
                value={whEvents}
                onChange={(e) => setWhEvents(e.target.value)}
                className="w-full min-h-[42px] px-3.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] text-sm"
              />
            </div>
            <button type="submit" className="w-full min-h-[46px] rounded-full bg-[#0071E3] text-white text-sm font-medium">
              Save webhook
            </button>
          </form>
        )}

        {tab === 'mcp' && (
          <form onSubmit={handleSubmitMcp} className="space-y-4">
            <div>
              <label className="text-xs font-medium text-[#6E6E73] block mb-1">Server name</label>
              <input
                value={mcpName}
                onChange={(e) => setMcpName(e.target.value)}
                placeholder="e.g. Notion Content Calendar MCP"
                className="w-full min-h-[42px] px-3.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-[#6E6E73] block mb-1">Server endpoint URL</label>
              <input
                value={mcpEndpoint}
                onChange={(e) => setMcpEndpoint(e.target.value)}
                placeholder="https://mcp.yourserver.com/sse"
                className="w-full min-h-[42px] px-3.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] text-sm font-mono"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-[#6E6E73] block mb-1">Transport</label>
              <select
                value={mcpTransport}
                onChange={(e) => setMcpTransport(e.target.value as McpServer['transport'])}
                className="w-full min-h-[42px] px-3 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] text-sm"
              >
                <option value="sse">SSE</option>
                <option value="streamable_http">Streamable HTTP</option>
                <option value="stdio_bridge">Stdio Bridge</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-medium text-[#6E6E73] block mb-1">Tools (comma separated)</label>
              <input
                value={mcpTools}
                onChange={(e) => setMcpTools(e.target.value)}
                className="w-full min-h-[42px] px-3.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] text-sm"
              />
            </div>
            <button type="submit" className="w-full min-h-[46px] rounded-full bg-[#0071E3] text-white text-sm font-medium">
              Add MCP server
            </button>
          </form>
        )}

        {tab === 'keys' && (oncePlainKey ? (
          <div className="space-y-4">
            <p className="text-sm text-[#6E6E73] leading-relaxed">
              This inbound key will only be shown once. Store it securely in your external automation tool.
            </p>
            <div className="p-4 rounded-2xl bg-black/[0.05] dark:bg-white/[0.08] font-mono text-xs break-all select-all">
              {oncePlainKey}
            </div>
            <button
              onClick={async () => {
                await navigator.clipboard?.writeText(oncePlainKey).catch(() => {});
                onNotify('Key copied to clipboard', 'success');
              }}
              className="w-full min-h-[46px] rounded-full bg-[#0071E3] text-white text-sm font-medium inline-flex items-center justify-center gap-2"
            >
              <Copy className="w-4 h-4" />
              Copy key
            </button>
          </div>
        ) : (
          <form onSubmit={handleGenerateApiKey} className="space-y-4">
            <div>
              <label className="text-xs font-medium text-[#6E6E73] block mb-1">Direction</label>
              <select
                value={keyDir}
                onChange={(e) => setKeyDir(e.target.value as 'inbound' | 'outbound')}
                className="w-full min-h-[42px] px-3 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] text-sm"
              >
                <option value="inbound">Inbound (Generate key for external apps)</option>
                <option value="outbound">Outbound (Reference external connector)</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-medium text-[#6E6E73] block mb-1">Label</label>
              <input
                value={keyLabel}
                onChange={(e) => setKeyLabel(e.target.value)}
                placeholder="e.g. Zapier Content Trigger"
                className="w-full min-h-[42px] px-3.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-[#6E6E73] block mb-1">Service / Provider</label>
              <input
                value={keyProvider}
                onChange={(e) => setKeyProvider(e.target.value)}
                className="w-full min-h-[42px] px-3.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-[#6E6E73] block mb-1">Scopes (comma separated)</label>
              <input
                value={keyScopes}
                onChange={(e) => setKeyScopes(e.target.value)}
                className="w-full min-h-[42px] px-3.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] text-sm"
              />
            </div>
            <button type="submit" className="w-full min-h-[46px] rounded-full bg-[#0071E3] text-white text-sm font-medium">
              {keyDir === 'inbound' ? 'Generate inbound key' : 'Save connector reference'}
            </button>
          </form>
        ))}
      </SheetModal>
    </div>
  );
}
