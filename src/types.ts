export type NavSection =
  | 'overview'
  | 'studio'
  | 'style'
  | 'surveys'
  | 'inbox'
  | 'connectors'
  | 'team';

export type UserRole = 'owner' | 'admin' | 'editor' | 'creator' | 'analyst' | 'viewer';

export type SocialPlatform =
  | 'instagram'
  | 'x'
  | 'linkedin'
  | 'youtube'
  | 'tiktok'
  | 'threads'
  | 'facebook'
  | 'pinterest'
  | 'discord'
  | 'telegram'
  | 'bluesky';

export type ContentFormat = 'graphic' | 'motion' | 'carousel' | 'reel' | 'thread' | 'voiceover';
export type AspectRatio = '1:1' | '4:5' | '4:3' | '9:16' | '16:9';
export type ResolutionTier = 'HD 1080p' | '2K QHD' | '4K UHD';
export type MotionPreset = 'kinetic_slide' | 'fade_scale' | 'parallax_pan' | 'type_reveal' | 'minimal_zoom';

export interface UserProfile {
  id: string;
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  workspaceName?: string;
  role: UserRole;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TeamMember {
  id: string;
  ownerId: string;
  name: string;
  email: string;
  role: UserRole;
  department?: string;
  status: 'active' | 'invited' | 'suspended';
  permissions: string[];
  avatarUrl?: string;
  lastActive?: string;
}

export interface Channel {
  id: string;
  ownerId: string;
  platform: SocialPlatform;
  handle: string;
  displayName: string;
  status: 'connected' | 'paused' | 'needs_auth';
  followers: number;
  engagementRate: number;
  reach30d: number;
  postingCadence?: string;
  autoPublish: boolean;
  autoReply: boolean;
}

export interface StyleProfile {
  id: string;
  ownerId: string;
  name: string;
  tone: string;
  summary: string;
  hookPatterns: string[];
  ctaStyle: string;
  vocabularyRules?: string[];
  bannedPhrases?: string[];
  emojiPolicy?: string;
  sentenceRhythm?: string;
  sampleCount?: number;
  isActive: boolean;
}

export interface SurveyOption {
  label: string;
  votes: number;
}

export interface Survey {
  id: string;
  ownerId: string;
  title: string;
  question: string;
  channel: string;
  goal?: string;
  status: 'active' | 'draft' | 'closed';
  options: SurveyOption[];
  totalResponses: number;
  aiInsight?: string;
}

export interface ContentIdea {
  title: string;
  channel: string;
  format: string;
  rationale: string;
}

export interface AnalyticsReport {
  id: string;
  ownerId: string;
  title: string;
  timeframe?: string;
  executiveSummary: string;
  recommendations: string[];
  contentIdeas: ContentIdea[];
  topRatioInsight?: string;
}

export interface ContentItem {
  id: string;
  ownerId: string;
  title: string;
  caption: string;
  channels: string[];
  format: ContentFormat;
  aspectRatio?: AspectRatio;
  resolution?: ResolutionTier;
  status: 'draft' | 'scheduled' | 'published' | 'failed';
  scheduledFor?: string;
  imageUrl?: string;
  templateId?: string;
  styleProfileId?: string;
  voiceoverScript?: string;
  views?: number;
  likes?: number;
  comments?: number;
  shares?: number;
  saves?: number;
  clicks?: number;
}

export interface StudioTemplate {
  id: string;
  ownerId: string;
  name: string;
  category: string;
  aspectRatio: AspectRatio;
  motionPreset: MotionPreset;
  headline: string;
  subheadline?: string;
  ctaText?: string;
  backgroundHex: string;
  accentHex: string;
  textHex: string;
  imageUrl?: string;
  durationSec?: number;
}

export interface ReplyPattern {
  id: string;
  ownerId: string;
  name: string;
  triggerKeywords?: string[];
  structure: string;
  tone: string;
  maxChars?: number;
  signature?: string;
  autoSend: boolean;
  enabled: boolean;
}

export interface InboxItem {
  id: string;
  ownerId: string;
  channel: string;
  type: 'comment' | 'dm' | 'mention';
  author: string;
  handle: string;
  message: string;
  postTitle?: string;
  sentiment: 'positive' | 'neutral' | 'question' | 'urgent';
  status: 'needs_reply' | 'drafted' | 'replied';
  draftReply?: string;
  matchedPatternName?: string;
  repliedAt?: string;
}

export interface WebhookConfig {
  id: string;
  ownerId: string;
  name: string;
  direction: 'inbound' | 'outbound';
  url: string;
  events: string[];
  enabled: boolean;
  lastStatus?: string;
  lastTriggeredAt?: string;
}

export interface McpServer {
  id: string;
  ownerId: string;
  name: string;
  endpoint: string;
  transport: 'sse' | 'streamable_http' | 'stdio_bridge';
  tools: string[];
  status: 'connected' | 'pending' | 'error' | 'disabled';
  enabled: boolean;
}

export interface ApiKeyRecord {
  id: string;
  ownerId: string;
  label: string;
  direction: 'inbound' | 'outbound';
  provider: string;
  prefix: string;
  keyHash?: string;
  scopes: string[];
  status: 'active' | 'revoked';
  lastUsedAt?: string;
}

export interface WorkspaceMeta {
  id: string;
  ownerId: string;
  name: string;
  seedCompleted: boolean;
  autoPilotEnabled: boolean;
}
