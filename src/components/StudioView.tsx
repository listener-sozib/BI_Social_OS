import React, { useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Download,
  FileJson,
  Film,
  Image as ImageIcon,
  Mic,
  Play,
  Send,
  Sparkles,
  Trash2,
  Upload,
  Wand2,
} from 'lucide-react';
import {
  AnalyticsReport,
  AspectRatio,
  Channel,
  ContentFormat,
  ContentItem,
  MotionPreset,
  NavSection,
  ResolutionTier,
  StudioTemplate,
  StyleProfile,
} from '../types';
import { BUILTIN_TEMPLATES } from '../lib/seedData';
import { STUDIO_ASSETS } from '../lib/assets';
import { APPLE_SPRING, SafeImg, SheetModal } from './AppleMotion';

type StudioTab = 'create' | 'templates' | 'voiceover' | 'queue';

interface LanguageOption {
  code: string;
  label: string;
}

const DEFAULT_LANGUAGES: LanguageOption[] = [
  { code: 'en-US', label: 'English (US)' },
  { code: 'en-GB', label: 'English (UK)' },
  { code: 'es-ES', label: 'Spanish' },
  { code: 'fr-FR', label: 'French' },
  { code: 'de-DE', label: 'German' },
  { code: 'it-IT', label: 'Italian' },
  { code: 'pt-BR', label: 'Portuguese (BR)' },
  { code: 'hi-IN', label: 'Hindi' },
  { code: 'ar-SA', label: 'Arabic' },
  { code: 'ja-JP', label: 'Japanese' },
  { code: 'ko-KR', label: 'Korean' },
  { code: 'zh-CN', label: 'Chinese (Simplified)' },
  { code: 'nl-NL', label: 'Dutch' },
  { code: 'tr-TR', label: 'Turkish' },
  { code: 'id-ID', label: 'Indonesian' },
  { code: 'ru-RU', label: 'Russian' },
];

const QUICK_PLATFORMS = [
  'instagram',
  'linkedin',
  'x',
  'youtube',
  'tiktok',
  'threads',
  'facebook',
];

interface StudioViewProps {
  channels: Channel[];
  contentItems: ContentItem[];
  templates: StudioTemplate[];
  styleProfiles: StyleProfile[];
  reports: AnalyticsReport[];
  prefillTopic?: string;
  onClearPrefill?: () => void;
  onSaveContent: (item: Omit<ContentItem, 'id' | 'ownerId'>) => Promise<void>;
  onPublishItem: (item: ContentItem) => Promise<void>;
  onDeleteContent: (id: string) => Promise<void>;
  onSaveTemplate: (tpl: Omit<StudioTemplate, 'id' | 'ownerId'>) => Promise<void>;
  onDeleteTemplate: (id: string) => Promise<void>;
  onRequestPaidKey?: (model: string) => void;
  onNavigate?: (section: NavSection) => void;
  onNotify: (msg: string, tone?: 'neutral' | 'success' | 'error') => void;
}

const ASPECT_CLASSES: Record<AspectRatio, string> = {
  '1:1': 'aspect-square',
  '4:5': 'aspect-[4/5]',
  '4:3': 'aspect-[4/3]',
  '9:16': 'aspect-[9/16] max-h-[500px]',
  '16:9': 'aspect-video',
};

const CANVAS_DIMS: Record<AspectRatio, { w: number; h: number }> = {
  '1:1': { w: 1080, h: 1080 },
  '4:5': { w: 1080, h: 1350 },
  '4:3': { w: 1440, h: 1080 },
  '9:16': { w: 1080, h: 1920 },
  '16:9': { w: 1920, h: 1080 },
};

const MOTION_CLASS: Record<MotionPreset, string> = {
  kinetic_slide: 'anim-kinetic-slide',
  fade_scale: 'anim-fade-scale',
  parallax_pan: 'anim-parallax-pan',
  type_reveal: 'anim-kinetic-slide',
  minimal_zoom: 'anim-minimal-zoom',
};

export function StudioView({
  channels,
  contentItems,
  templates,
  styleProfiles,
  reports,
  prefillTopic,
  onClearPrefill,
  onSaveContent,
  onPublishItem,
  onDeleteContent,
  onSaveTemplate,
  onDeleteTemplate,
  onRequestPaidKey,
  onNavigate,
  onNotify,
}: StudioViewProps) {
  const [tab, setTab] = useState<StudioTab>('create');
  const activeStyle = useMemo(
    () => styleProfiles.find((s) => s.isActive) || styleProfiles[0],
    [styleProfiles]
  );

  // Composer state (starts clean until configured or a template is imported)
  const [topic, setTopic] = useState(prefillTopic || '');
  const [title, setTitle] = useState('');
  const [headline, setHeadline] = useState('');
  const [subheadline, setSubheadline] = useState('');
  const [ctaText, setCtaText] = useState('');
  const [caption, setCaption] = useState('');
  const [voiceoverScript, setVoiceoverScript] = useState('');
  const [visualPrompt, setVisualPrompt] = useState('');
  const [selectedChannels, setSelectedChannels] = useState<string[]>([]);
  const [format, setFormat] = useState<ContentFormat>('graphic');
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>('16:9');
  const [resolution, setResolution] = useState<ResolutionTier>('2K QHD');
  const [motionPreset, setMotionPreset] = useState<MotionPreset>('fade_scale');
  const [bgHex, setBgHex] = useState('#F5F5F7');
  const [accentHex, setAccentHex] = useState('#0071E3');
  const [textHex, setTextHex] = useState('#1D1D1F');
  const [previewImage, setPreviewImage] = useState<string>('');
  const [generatedVideoUrl, setGeneratedVideoUrl] = useState<string | null>(null);
  const [scheduledFor, setScheduledFor] = useState('');
  const [animKey, setAnimKey] = useState(0);

  // Loading states
  const [busyCopy, setBusyCopy] = useState(false);
  const [busyImage, setBusyImage] = useState(false);
  const [busyVideo, setBusyVideo] = useState(false);
  const [busyExport, setBusyExport] = useState(false);
  const [savingPost, setSavingPost] = useState(false);

  // Template import modal
  const [importOpen, setImportOpen] = useState(false);
  const [importJson, setImportJson] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Shared language settings & import modal (Studio + Voice-Over)
  const [languages, setLanguages] = useState<LanguageOption[]>(DEFAULT_LANGUAGES);
  const [selectedLang, setSelectedLang] = useState('en-US');
  const [langModalOpen, setLangModalOpen] = useState(false);
  const [customLangCode, setCustomLangCode] = useState('');
  const [customLangLabel, setCustomLangLabel] = useState('');
  const [importLangJson, setImportLangJson] = useState('');
  const langFileInputRef = useRef<HTMLInputElement>(null);

  // Voice-over lab (synced with composer)
  const [voScript, setVoScript] = useState('');
  const [voVoice, setVoVoice] = useState<'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr'>('Kore');
  const [voStyle, setVoStyle] = useState('Warm, clear studio narrator');
  const [voMode, setVoMode] = useState<'single' | 'dialogue'>('single');
  const [voBusy, setVoBusy] = useState(false);
  const [voAudioUrl, setVoAudioUrl] = useState<string | null>(null);

  const activeLanguage = useMemo(
    () => languages.find((l) => l.code === selectedLang) || { code: selectedLang, label: selectedLang },
    [languages, selectedLang]
  );

  // Queue filter
  const [queueFilter, setQueueFilter] = useState<'all' | 'draft' | 'scheduled' | 'published'>('all');

  React.useEffect(() => {
    if (prefillTopic) {
      setTopic(prefillTopic);
      setTitle(prefillTopic.slice(0, 80));
      setTab('create');
      onClearPrefill?.();
    }
  }, [prefillTopic, onClearPrefill]);

  const allTemplates = useMemo(() => {
    const builtIns: StudioTemplate[] = BUILTIN_TEMPLATES.map((t, i) => ({
      ...t,
      id: `builtin-${i}`,
      ownerId: 'builtin',
    }));
    return [...templates, ...builtIns];
  }, [templates]);

  const toggleChannel = (platform: string) => {
    setSelectedChannels((prev) =>
      prev.includes(platform) ? prev.filter((p) => p !== platform) : [...prev, platform]
    );
  };

  const applyTemplateToStudio = (tpl: StudioTemplate) => {
    setTitle(tpl.name);
    setHeadline(tpl.headline);
    setSubheadline(tpl.subheadline || '');
    setCtaText(tpl.ctaText || 'Learn more');
    setAspectRatio(tpl.aspectRatio);
    setMotionPreset(tpl.motionPreset);
    setBgHex(tpl.backgroundHex);
    setAccentHex(tpl.accentHex);
    setTextHex(tpl.textHex);
    if (tpl.imageUrl) setPreviewImage(tpl.imageUrl);
    setGeneratedVideoUrl(null);
    setAnimKey((k) => k + 1);
    setTab('create');
    onNotify(`Imported "${tpl.name}" into Studio`, 'success');
  };

  const exportCurrentAsTemplate = () => {
    const payload = {
      name: title || 'Custom Studio Template',
      category: format === 'motion' ? 'Motion' : 'Custom',
      aspectRatio,
      motionPreset,
      headline,
      subheadline,
      ctaText,
      backgroundHex: bgHex,
      accentHex,
      textHex,
      imageUrl: previewImage.startsWith('data:') ? '' : previewImage,
      durationSec: 6,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(title || 'template').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify('Template JSON downloaded', 'success');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setImportJson(text);
  };

  const handleConfirmImport = async (saveToLibrary: boolean) => {
    try {
      const raw = JSON.parse(importJson) as Partial<StudioTemplate>;
      if (!raw.headline || !raw.aspectRatio) {
        onNotify('Template JSON must include at least "headline" and "aspectRatio".', 'error');
        return;
      }
      const allowedRatios: AspectRatio[] = ['1:1', '4:5', '4:3', '9:16', '16:9'];
      const allowedMotions: MotionPreset[] = [
        'kinetic_slide',
        'fade_scale',
        'parallax_pan',
        'type_reveal',
        'minimal_zoom',
      ];
      const normalized: Omit<StudioTemplate, 'id' | 'ownerId'> = {
        name: String(raw.name || 'Imported Template').slice(0, 120),
        category: String(raw.category || 'Imported').slice(0, 60),
        aspectRatio: allowedRatios.includes(raw.aspectRatio) ? raw.aspectRatio : '4:5',
        motionPreset:
          raw.motionPreset && allowedMotions.includes(raw.motionPreset)
            ? raw.motionPreset
            : 'kinetic_slide',
        headline: String(raw.headline).slice(0, 160),
        subheadline: raw.subheadline ? String(raw.subheadline).slice(0, 240) : '',
        ctaText: raw.ctaText ? String(raw.ctaText).slice(0, 60) : 'Explore',
        backgroundHex: String(raw.backgroundHex || '#F5F5F7').slice(0, 20),
        accentHex: String(raw.accentHex || '#0071E3').slice(0, 20),
        textHex: String(raw.textHex || '#1D1D1F').slice(0, 20),
        imageUrl:
          typeof raw.imageUrl === 'string' && !raw.imageUrl.startsWith('javascript:')
            ? raw.imageUrl.slice(0, 600)
            : '',
        durationSec: Number(raw.durationSec) || 6,
      };
      if (saveToLibrary) {
        await onSaveTemplate(normalized);
      }
      applyTemplateToStudio({ ...normalized, id: 'imported-local', ownerId: 'local' });
      setImportOpen(false);
      setImportJson('');
    } catch {
      onNotify('Invalid JSON format. Please check your template payload.', 'error');
    }
  };

  const handleGenerateCopy = async () => {
    if (!topic.trim()) {
      onNotify('Enter a topic or campaign brief first.', 'error');
      return;
    }
    setBusyCopy(true);
    try {
      const styleGuide = activeStyle
        ? `Tone: ${activeStyle.tone}. Summary: ${activeStyle.summary}. Hooks: ${activeStyle.hookPatterns.join('; ')}. CTA: ${activeStyle.ctaStyle}. Avoid: ${(activeStyle.bannedPhrases || []).join(', ')}.`
        : '';
      const reportContext = reports[0]?.executiveSummary || '';
      const resp = await fetch('/api/ai/generate-content', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic,
          channel: selectedChannels[0] || 'instagram',
          format,
          aspectRatio,
          styleGuide,
          reportContext,
          language: activeLanguage.code,
          languageLabel: activeLanguage.label,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Generation failed');
      const c = data.content;
      setTitle(c.title || title);
      setHeadline(c.headline || headline);
      setSubheadline(c.subheadline || subheadline);
      setCtaText(c.ctaText || ctaText);
      setCaption(c.caption || '');
      setVoiceoverScript(c.voiceoverScript || '');
      if (c.voiceoverScript) setVoScript(c.voiceoverScript);
      if (c.visualPrompt) setVisualPrompt(c.visualPrompt);
      setAnimKey((k) => k + 1);
      onNotify('Copy & motion script generated using active style profile', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to generate copy', 'error');
    } finally {
      setBusyCopy(false);
    }
  };

  const handleGenerateImage = async () => {
    if (!visualPrompt.trim()) {
      onNotify('Describe the graphic you want to create.', 'error');
      return;
    }
    setBusyImage(true);
    try {
      const resp = await fetch('/api/ai/generate-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: visualPrompt, aspectRatio, resolution }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        if (data.needsPaidKey && onRequestPaidKey) {
          onRequestPaidKey('gemini-nano-banana-3');
        }
        throw new Error(data.error || 'Image generation failed');
      }
      setPreviewImage(data.imageDataUrl);
      setGeneratedVideoUrl(null);
      setAnimKey((k) => k + 1);
      onNotify(`${resolution} graphic generated`, 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to generate graphic', 'error');
    } finally {
      setBusyImage(false);
    }
  };

  const handleGenerateVideo = async () => {
    if (!visualPrompt.trim()) {
      onNotify('Describe the motion scene to render.', 'error');
      return;
    }
    setBusyVideo(true);
    try {
      const resp = await fetch('/api/ai/generate-video', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: visualPrompt,
          aspectRatio: aspectRatio === '9:16' ? '9:16' : '16:9',
          duration: '6s',
          resolution: resolution === 'HD 1080p' ? '1080p' : '720p',
        }),
      });
      if (!resp.ok) {
        const data = await resp.json().catch(() => ({ error: 'Video generation failed' }));
        if (data.needsPaidKey && onRequestPaidKey) {
          onRequestPaidKey('gemini-omni-1.2-flash');
        }
        throw new Error(data.error || 'Video generation failed');
      }
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      setGeneratedVideoUrl(url);
      onNotify('Motion video generated', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to generate video', 'error');
    } finally {
      setBusyVideo(false);
    }
  };

  // Native HD/UHD Canvas PNG & Animated Motion WebM Exporter
  const renderFrameToCanvas = async (
    canvas: HTMLCanvasElement,
    progress = 1,
    imgEl?: HTMLImageElement | null
  ) => {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const { width: w, height: h } = canvas;
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, w, h);

    if (imgEl) {
      const scale = motionPreset === 'minimal_zoom' ? 1 + progress * 0.06 : motionPreset === 'parallax_pan' ? 1.1 : 1.02;
      const dx = motionPreset === 'parallax_pan' ? (progress - 0.5) * w * 0.04 : 0;
      const ratio = Math.max(w / imgEl.width, h / imgEl.height) * scale;
      const iw = imgEl.width * ratio;
      const ih = imgEl.height * ratio;
      ctx.save();
      ctx.drawImage(imgEl, (w - iw) / 2 + dx, (h - ih) / 2, iw, ih);
      const grad = ctx.createLinearGradient(0, h * 0.3, 0, h);
      grad.addColorStop(0, 'rgba(0,0,0,0.08)');
      grad.addColorStop(1, 'rgba(0,0,0,0.72)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }

    const pad = Math.round(w * 0.08);
    const ease = 1 - Math.pow(1 - Math.min(progress * 1.4, 1), 3);
    const slideY = (1 - ease) * 32;
    ctx.save();
    ctx.globalAlpha = ease;
    const fg = imgEl ? '#FFFFFF' : textHex;

    ctx.fillStyle = accentHex;
    ctx.font = `600 ${Math.round(w * 0.022)}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText(ctaText.toUpperCase(), pad, h - pad * 2.5 + slideY);

    ctx.fillStyle = fg;
    const headSize = Math.round(w * (aspectRatio === '9:16' ? 0.072 : 0.056));
    ctx.font = `700 ${headSize}px "Plus Jakarta Sans", sans-serif`;
    const words = headline.split(' ');
    const lines: string[] = [];
    let current = '';
    for (const word of words) {
      const test = current ? `${current} ${word}` : word;
      if (ctx.measureText(test).width > w - pad * 2 && current) {
        lines.push(current);
        current = word;
      } else {
        current = test;
      }
    }
    if (current) lines.push(current);
    let y = h - pad * 2.1 - (lines.length - 1) * (headSize * 1.12) + slideY;
    for (const line of lines.slice(0, 3)) {
      ctx.fillText(line, pad, y);
      y += headSize * 1.12;
    }

    if (subheadline) {
      ctx.fillStyle = imgEl ? 'rgba(255,255,255,0.85)' : fg;
      ctx.font = `400 ${Math.round(w * 0.026)}px "DM Sans", sans-serif`;
      ctx.fillText(subheadline.slice(0, 72), pad, h - pad * 0.95 + slideY);
    }
    ctx.restore();
  };

  const loadPreviewImg = () =>
    new Promise<HTMLImageElement | null>((resolve) => {
      if (!previewImage) return resolve(null);
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = previewImage;
    });

  const handleExportPng = async () => {
    setBusyExport(true);
    try {
      const base = CANVAS_DIMS[aspectRatio];
      const mult = resolution === '4K UHD' ? 2 : 1;
      const canvas = document.createElement('canvas');
      canvas.width = base.w * mult;
      canvas.height = base.h * mult;
      const imgEl = await loadPreviewImg();
      await renderFrameToCanvas(canvas, 1, imgEl);
      const a = document.createElement('a');
      a.download = `cadence-${aspectRatio.replace(':', 'x')}-${resolution.replace(/\s+/g, '-')}.png`;
      a.href = canvas.toDataURL('image/png');
      a.click();
      onNotify(`Exported ${resolution} PNG`, 'success');
    } catch {
      onNotify('Unable to export PNG frame.', 'error');
    } finally {
      setBusyExport(false);
    }
  };

  const handleExportMotionWebm = async () => {
    if (typeof MediaRecorder === 'undefined') {
      onNotify('Motion WebM recording is not supported in this browser.', 'error');
      return;
    }
    setBusyExport(true);
    try {
      const base = CANVAS_DIMS[aspectRatio];
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(base.w * 0.75);
      canvas.height = Math.round(base.h * 0.75);
      const imgEl = await loadPreviewImg();
      const stream = canvas.captureStream(30);
      const recorder = new MediaRecorder(stream, { mimeType: 'video/webm' });
      const chunks: Blob[] = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };
      recorder.start();
      const start = performance.now();
      const durationMs = 3000;
      await new Promise<void>((resolve) => {
        const tick = () => {
          const p = Math.min((performance.now() - start) / durationMs, 1);
          renderFrameToCanvas(canvas, p, imgEl);
          if (p < 1) requestAnimationFrame(tick);
          else resolve();
        };
        tick();
      });
      recorder.stop();
      await new Promise<void>((resolve) => {
        recorder.onstop = () => resolve();
      });
      const blob = new Blob(chunks, { type: 'video/webm' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `cadence-motion-${aspectRatio.replace(':', 'x')}.webm`;
      a.click();
      URL.revokeObjectURL(url);
      onNotify('Motion graphic WebM exported', 'success');
    } catch {
      onNotify('Unable to export motion graphic.', 'error');
    } finally {
      setBusyExport(false);
    }
  };

  const handleSavePost = async (status: 'draft' | 'scheduled' | 'published') => {
    setSavingPost(true);
    try {
      const safeTitle = title.trim().slice(0, 160) || headline.trim().slice(0, 160) || 'Untitled Draft';
      const safeCaption = caption.trim() || [headline.trim(), subheadline.trim()].filter(Boolean).join('\n\n') || safeTitle;
      await onSaveContent({
        title: safeTitle,
        caption: safeCaption.slice(0, 2900),
        channels: selectedChannels.length ? selectedChannels : ['instagram'],
        format,
        aspectRatio,
        resolution,
        status,
        scheduledFor,
        imageUrl: previewImage.startsWith('data:') ? STUDIO_ASSETS.productHero : previewImage,
        styleProfileId: activeStyle?.id,
        voiceoverScript: voiceoverScript.trim().slice(0, 1900) || undefined,
        views: 0,
        likes: 0,
        comments: 0,
        shares: 0,
        saves: 0,
        clicks: 0,
      });
      onNotify(
        status === 'published'
          ? 'Post published and queued for connected channels'
          : status === 'scheduled'
          ? scheduledFor
            ? `Scheduled for ${scheduledFor}`
            : 'Added to scheduled queue'
          : 'Saved to drafts',
        'success'
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to save content.', 'error');
    } finally {
      setSavingPost(false);
    }
  };

  const handleAddLanguage = () => {
    const code = customLangCode.trim().slice(0, 20);
    const label = customLangLabel.trim().slice(0, 60) || code;
    if (!code) {
      onNotify('Enter a language code (for example: es-MX or ta-IN).', 'error');
      return;
    }
    setLanguages((prev) =>
      prev.some((l) => l.code.toLowerCase() === code.toLowerCase())
        ? prev
        : [...prev, { code, label }]
    );
    setSelectedLang(code);
    setCustomLangCode('');
    setCustomLangLabel('');
    setLangModalOpen(false);
    onNotify(`Added & selected ${label} (${code})`, 'success');
  };

  const handleImportLangFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setImportLangJson(text);
  };

  const handleConfirmImportLanguages = () => {
    try {
      const parsed = JSON.parse(importLangJson) as
        | { code: string; label?: string }[]
        | { code: string; label?: string; languages?: { code: string; label?: string }[] };
      const list = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.languages)
        ? parsed.languages
        : parsed?.code
        ? [parsed]
        : [];
      const valid = list
        .filter((item) => typeof item?.code === 'string' && item.code.trim())
        .map((item) => ({
          code: item.code.trim().slice(0, 20),
          label: (item.label || item.code).trim().slice(0, 60),
        }));
      if (valid.length === 0) {
        onNotify('Provide valid JSON like [{"code":"es-MX","label":"Spanish (MX)"}].', 'error');
        return;
      }
      setLanguages((prev) => {
        const next = [...prev];
        for (const item of valid) {
          if (!next.some((l) => l.code.toLowerCase() === item.code.toLowerCase())) {
            next.push(item);
          }
        }
        return next;
      });
      setSelectedLang(valid[0].code);
      setImportLangJson('');
      setLangModalOpen(false);
      onNotify(`Imported ${valid.length} language${valid.length > 1 ? 's' : ''}`, 'success');
    } catch {
      onNotify('Invalid JSON format for languages.', 'error');
    }
  };

  const handleGenerateVoiceover = async (overrideScript?: string) => {
    const scriptToUse = overrideScript?.trim() || voScript.trim() || voiceoverScript.trim();
    if (!scriptToUse) {
      onNotify('Enter a script to synthesize voice-over audio.', 'error');
      return;
    }
    setVoBusy(true);
    try {
      const resp = await fetch('/api/ai/voiceover', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          script: scriptToUse,
          voice: voVoice,
          style: voStyle,
          mode: voMode,
          language: activeLanguage.code,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Voice-over synthesis failed');
      const bin = atob(data.audioBase64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const blob = new Blob([bytes], { type: data.mimeType || 'audio/wav' });
      const url = URL.createObjectURL(blob);
      setVoAudioUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return url;
      });
      onNotify(`Studio voice-over synthesized (${activeLanguage.label})`, 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Voice-over failed', 'error');
    } finally {
      setVoBusy(false);
    }
  };

  const filteredQueue = useMemo(
    () => (queueFilter === 'all' ? contentItems : contentItems.filter((c) => c.status === queueFilter)),
    [contentItems, queueFilter]
  );

  const subTabs: { id: StudioTab; label: string }[] = [
    { id: 'create', label: 'Create' },
    { id: 'templates', label: `Templates (${allTemplates.length})` },
    { id: 'voiceover', label: 'Voice-Over' },
    { id: 'queue', label: `Queue (${contentItems.length})` },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex p-1 rounded-2xl bg-black/[0.05] dark:bg-white/[0.07] overflow-x-auto no-scrollbar max-w-full">
          {subTabs.map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`relative px-4 py-2 min-h-[38px] text-sm font-medium rounded-xl whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'text-[#1D1D1F] dark:text-[#F5F5F7]'
                    : 'text-[#6E6E73] dark:text-[#98989D]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="studioTabPill"
                    transition={APPLE_SPRING}
                    className="absolute inset-0 bg-white dark:bg-[#2C2C2E] rounded-xl shadow-sm"
                  />
                )}
                <span className="relative z-10">{t.label}</span>
              </button>
            );
          })}
        </div>

        <button
          onClick={() => setImportOpen(true)}
          className="min-h-[40px] px-4 py-2 rounded-full bg-white dark:bg-[#161618] border border-black/[0.08] dark:border-white/[0.1] text-sm font-medium text-[#1D1D1F] dark:text-[#F5F5F7] hover:bg-black/[0.03] inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition-colors"
        >
          <Upload className="w-4 h-4" />
          Import template
        </button>
      </div>

      {/* CREATE STUDIO */}
      {tab === 'create' && (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* Left: Live Canvas Preview */}
          <div className="lg:col-span-7 space-y-4">
            <div className="rounded-3xl bg-white dark:bg-[#161618] border border-black/[0.06] dark:border-white/[0.08] p-4 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <p className="text-xs text-[#6E6E73] dark:text-[#98989D]">
                  Live preview · {aspectRatio} · {resolution} · {motionPreset.replace('_', ' ')}
                </p>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setAnimKey((k) => k + 1)}
                    className="px-3 py-1.5 rounded-lg text-xs font-medium bg-black/[0.05] dark:bg-white/[0.08] text-[#1D1D1F] dark:text-[#F5F5F7] inline-flex items-center gap-1"
                  >
                    <Play className="w-3 h-3" />
                    Replay
                  </button>
                  <button
                    onClick={exportCurrentAsTemplate}
                    className="px-3 py-1.5 rounded-lg text-xs font-medium bg-black/[0.05] dark:bg-white/[0.08] text-[#1D1D1F] dark:text-[#F5F5F7] inline-flex items-center gap-1"
                  >
                    <FileJson className="w-3 h-3" />
                    Save JSON
                  </button>
                </div>
              </div>

              <div className="flex justify-center">
                <div
                  key={animKey}
                  className={`relative w-full overflow-hidden rounded-2xl border border-black/[0.08] dark:border-white/[0.1] ${ASPECT_CLASSES[aspectRatio]}`}
                  style={{ backgroundColor: bgHex }}
                >
                  {generatedVideoUrl ? (
                    <video
                      src={generatedVideoUrl}
                      controls
                      autoPlay
                      loop
                      muted
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <>
                      {previewImage && (
                        <SafeImg
                          src={previewImage}
                          alt={headline}
                          className={`absolute inset-0 w-full h-full object-cover ${
                            motionPreset === 'parallax_pan' || motionPreset === 'minimal_zoom'
                              ? MOTION_CLASS[motionPreset]
                              : ''
                          }`}
                        />
                      )}
                      <div
                        className={`absolute inset-0 flex flex-col justify-end p-6 sm:p-8 ${
                          previewImage
                            ? 'bg-gradient-to-t from-black/80 via-black/30 to-transparent'
                            : ''
                        }`}
                      >
                        {!previewImage && !headline && !subheadline ? (
                          <div className="m-auto text-center max-w-xs space-y-1.5">
                            <p className="font-display text-base font-medium text-[#1D1D1F] dark:text-[#1D1D1F]">
                              Blank canvas ready
                            </p>
                            <p className="text-xs text-[#6E6E73]">
                              Import a template, generate AI copy/graphics, or enter your headline on the right.
                            </p>
                          </div>
                        ) : (
                          <div className={MOTION_CLASS[motionPreset]}>
                            <p
                              className="text-xs font-semibold tracking-wide mb-2"
                              style={{ color: previewImage ? '#FFFFFF' : accentHex }}
                            >
                              {ctaText}
                            </p>
                            <h3
                              className="font-display text-2xl sm:text-3xl font-semibold leading-tight"
                              style={{ color: previewImage ? '#FFFFFF' : textHex }}
                            >
                              {headline}
                            </h3>
                            {subheadline && (
                              <p
                                className="text-xs sm:text-sm mt-2 max-w-md leading-relaxed"
                                style={{
                                  color: previewImage ? 'rgba(255,255,255,0.85)' : textHex,
                                  opacity: previewImage ? 1 : 0.78,
                                }}
                              >
                                {subheadline}
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    </>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-4">
                <button
                  onClick={handleGenerateImage}
                  disabled={busyImage}
                  className="min-h-[42px] px-3 py-2 rounded-xl bg-black/[0.05] dark:bg-white/[0.08] hover:bg-black/[0.09] text-xs font-medium text-[#1D1D1F] dark:text-[#F5F5F7] inline-flex items-center justify-center gap-1.5 disabled:opacity-60 transition-colors"
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  {busyImage ? 'Rendering...' : 'AI Graphic'}
                </button>
                <button
                  onClick={handleGenerateVideo}
                  disabled={busyVideo}
                  className="min-h-[42px] px-3 py-2 rounded-xl bg-black/[0.05] dark:bg-white/[0.08] hover:bg-black/[0.09] text-xs font-medium text-[#1D1D1F] dark:text-[#F5F5F7] inline-flex items-center justify-center gap-1.5 disabled:opacity-60 transition-colors"
                >
                  <Film className="w-3.5 h-3.5" />
                  {busyVideo ? 'Generating...' : 'AI Motion'}
                </button>
                <button
                  onClick={handleExportPng}
                  disabled={busyExport}
                  className="min-h-[42px] px-3 py-2 rounded-xl bg-black/[0.05] dark:bg-white/[0.08] hover:bg-black/[0.09] text-xs font-medium text-[#1D1D1F] dark:text-[#F5F5F7] inline-flex items-center justify-center gap-1.5 disabled:opacity-60 transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export PNG
                </button>
                <button
                  onClick={handleExportMotionWebm}
                  disabled={busyExport}
                  className="min-h-[42px] px-3 py-2 rounded-xl bg-black/[0.05] dark:bg-white/[0.08] hover:bg-black/[0.09] text-xs font-medium text-[#1D1D1F] dark:text-[#F5F5F7] inline-flex items-center justify-center gap-1.5 disabled:opacity-60 transition-colors"
                >
                  <Film className="w-3.5 h-3.5" />
                  Export WebM
                </button>
              </div>
            </div>
          </div>

          {/* Right: Composer Controls */}
          <div className="lg:col-span-5 rounded-3xl bg-white dark:bg-[#161618] border border-black/[0.06] dark:border-white/[0.08] p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                Content composer
              </h2>
              <span className="text-xs text-[#6E6E73] dark:text-[#98989D]">
                Style: {activeStyle?.name || 'Default'}
              </span>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-medium text-[#6E6E73] dark:text-[#98989D]">
                Campaign brief or topic
              </label>
              <div className="flex gap-2">
                <input
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="e.g. Launch teaser for minimalist audio series"
                  className="flex-1 min-h-[42px] px-3.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] text-sm text-[#1D1D1F] dark:text-[#F5F5F7] focus:outline-none focus:ring-2 focus:ring-[#0071E3]/40"
                />
                <button
                  onClick={handleGenerateCopy}
                  disabled={busyCopy}
                  className="min-h-[42px] px-4 rounded-xl bg-[#0071E3] hover:bg-[#0077ED] text-white text-xs font-medium inline-flex items-center gap-1.5 shrink-0 disabled:opacity-60 transition-colors"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  {busyCopy ? 'Writing...' : 'Generate'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              <div>
                <label className="text-[11px] text-[#6E6E73] block mb-1">Format</label>
                <select
                  value={format}
                  onChange={(e) => setFormat(e.target.value as ContentFormat)}
                  className="w-full min-h-[38px] px-2.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] text-xs font-medium text-[#1D1D1F] dark:text-[#F5F5F7]"
                >
                  <option value="graphic">Graphic</option>
                  <option value="motion">Motion</option>
                  <option value="carousel">Carousel</option>
                  <option value="reel">Reel</option>
                  <option value="thread">Thread</option>
                  <option value="voiceover">Voice-over</option>
                </select>
              </div>
              <div>
                <label className="text-[11px] text-[#6E6E73] block mb-1">Ratio</label>
                <select
                  value={aspectRatio}
                  onChange={(e) => setAspectRatio(e.target.value as AspectRatio)}
                  className="w-full min-h-[38px] px-2.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] text-xs font-medium text-[#1D1D1F] dark:text-[#F5F5F7]"
                >
                  <option value="16:9">16:9</option>
                  <option value="4:5">4:5</option>
                  <option value="4:3">4:3</option>
                  <option value="9:16">9:16</option>
                  <option value="1:1">1:1</option>
                </select>
              </div>
              <div className="col-span-2 sm:col-span-1">
                <label className="text-[11px] text-[#6E6E73] block mb-1">Output</label>
                <select
                  value={resolution}
                  onChange={(e) => setResolution(e.target.value as ResolutionTier)}
                  className="w-full min-h-[38px] px-2.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] text-xs font-medium text-[#1D1D1F] dark:text-[#F5F5F7]"
                >
                  <option value="HD 1080p">HD 1080p</option>
                  <option value="2K QHD">2K QHD</option>
                  <option value="4K UHD">4K UHD</option>
                </select>
              </div>
            </div>

            <div className="flex items-end gap-2">
              <div className="flex-1 min-w-0">
                <label className="text-[11px] text-[#6E6E73] block mb-1">Language</label>
                <select
                  value={selectedLang}
                  onChange={(e) => setSelectedLang(e.target.value)}
                  className="w-full min-h-[38px] px-2.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] text-xs font-medium text-[#1D1D1F] dark:text-[#F5F5F7]"
                >
                  {languages.map((lang) => (
                    <option key={lang.code} value={lang.code}>
                      {lang.label} ({lang.code})
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                onClick={() => setLangModalOpen(true)}
                className="min-h-[38px] px-3 rounded-xl bg-black/[0.05] dark:bg-white/[0.08] hover:bg-black/[0.09] text-xs font-medium text-[#1D1D1F] dark:text-[#F5F5F7] inline-flex items-center gap-1.5 shrink-0 transition-colors"
              >
                <Upload className="w-3.5 h-3.5" />
                Import
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[11px] text-[#6E6E73] block mb-1">Headline</label>
                <input
                  value={headline}
                  onChange={(e) => setHeadline(e.target.value)}
                  className="w-full min-h-[38px] px-3 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] text-xs text-[#1D1D1F] dark:text-[#F5F5F7]"
                />
              </div>
              <div>
                <label className="text-[11px] text-[#6E6E73] block mb-1">Motion preset</label>
                <select
                  value={motionPreset}
                  onChange={(e) => {
                    setMotionPreset(e.target.value as MotionPreset);
                    setAnimKey((k) => k + 1);
                  }}
                  className="w-full min-h-[38px] px-2.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] text-xs font-medium text-[#1D1D1F] dark:text-[#F5F5F7]"
                >
                  <option value="fade_scale">Fade & scale</option>
                  <option value="kinetic_slide">Kinetic slide</option>
                  <option value="parallax_pan">Parallax pan</option>
                  <option value="minimal_zoom">Minimal zoom</option>
                </select>
              </div>
            </div>

            <div>
              <label className="text-[11px] text-[#6E6E73] block mb-1">Visual AI prompt (HD / 2K / 4K)</label>
              <textarea
                rows={2}
                value={visualPrompt}
                onChange={(e) => setVisualPrompt(e.target.value)}
                className="w-full p-3 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] text-xs text-[#1D1D1F] dark:text-[#F5F5F7] resize-none"
              />
            </div>

            <div>
              <label className="text-[11px] text-[#6E6E73] block mb-1">Caption</label>
              <textarea
                rows={3}
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="Generated or custom social caption..."
                className="w-full p-3 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] text-xs text-[#1D1D1F] dark:text-[#F5F5F7] resize-none"
              />
            </div>

            {/* Inline Voice-Over inside Content Composer */}
            <div className="rounded-2xl bg-black/[0.03] dark:bg-white/[0.04] p-3.5 space-y-2.5 border border-black/[0.05] dark:border-white/[0.06]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#1D1D1F] dark:text-[#F5F5F7] inline-flex items-center gap-1.5">
                  <Mic className="w-3.5 h-3.5 text-[#0071E3]" />
                  Voice-over
                </span>
                <button
                  type="button"
                  onClick={() => setTab('voiceover')}
                  className="text-[11px] font-medium text-[#0071E3] hover:underline"
                >
                  Open Voice-Over lab
                </button>
              </div>
              <textarea
                rows={2}
                value={voiceoverScript}
                onChange={(e) => {
                  setVoiceoverScript(e.target.value);
                  setVoScript(e.target.value);
                }}
                placeholder={`Narration script in ${activeLanguage.label}...`}
                className="w-full p-2.5 rounded-xl bg-white dark:bg-[#161618] border border-black/[0.06] dark:border-white/[0.08] text-xs text-[#1D1D1F] dark:text-[#F5F5F7] resize-none"
              />
              <div className="flex items-center gap-2">
                <select
                  value={voVoice}
                  onChange={(e) => setVoVoice(e.target.value as typeof voVoice)}
                  aria-label="Voice actor"
                  className="flex-1 min-h-[34px] px-2.5 rounded-lg bg-white dark:bg-[#161618] border border-black/[0.06] dark:border-white/[0.08] text-xs text-[#1D1D1F] dark:text-[#F5F5F7]"
                >
                  <option value="Kore">Kore</option>
                  <option value="Puck">Puck</option>
                  <option value="Charon">Charon</option>
                  <option value="Fenrir">Fenrir</option>
                  <option value="Zephyr">Zephyr</option>
                </select>
                <button
                  type="button"
                  disabled={voBusy}
                  onClick={() => handleGenerateVoiceover(voiceoverScript || voScript)}
                  className="min-h-[34px] px-3.5 rounded-lg bg-[#0071E3] hover:bg-[#0077ED] text-white text-xs font-medium inline-flex items-center gap-1.5 shrink-0 disabled:opacity-60 transition-colors"
                >
                  <Mic className="w-3 h-3" />
                  {voBusy ? 'Synthesizing...' : 'Generate VO'}
                </button>
              </div>
              {voAudioUrl && (
                <div className="space-y-2 pt-1">
                  <audio controls src={voAudioUrl} className="w-full h-9" />
                  <a
                    href={voAudioUrl}
                    download={`cadence-voiceover-${activeLanguage.code}-${voVoice.toLowerCase()}.wav`}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#0071E3] hover:underline"
                  >
                    <Download className="w-3 h-3" />
                    Download WAV ({activeLanguage.label})
                  </a>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="text-[11px] text-[#6E6E73]">Publish channels</label>
                {onNavigate && (
                  <button
                    type="button"
                    onClick={() => onNavigate('connectors')}
                    className="text-[11px] font-medium text-[#0071E3] hover:underline"
                  >
                    {channels.length === 0 ? 'Connect channels' : 'Manage channels'}
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {channels.length > 0
                  ? channels.map((ch) => {
                      const active = selectedChannels.includes(ch.platform);
                      return (
                        <button
                          key={ch.id}
                          type="button"
                          onClick={() => toggleChannel(ch.platform)}
                          className={`px-3 py-1.5 rounded-full text-xs font-medium capitalize transition-colors ${
                            active
                              ? 'bg-[#1D1D1F] dark:bg-white text-white dark:text-[#1D1D1F]'
                              : 'bg-black/[0.05] dark:bg-white/[0.08] text-[#6E6E73] dark:text-[#98989D]'
                          }`}
                        >
                          {ch.platform}
                        </button>
                      );
                    })
                  : QUICK_PLATFORMS.map((platform) => {
                      const active = selectedChannels.includes(platform);
                      return (
                        <button
                          key={platform}
                          type="button"
                          onClick={() => toggleChannel(platform)}
                          className={`px-3 py-1.5 rounded-full text-xs font-medium capitalize transition-colors ${
                            active
                              ? 'bg-[#1D1D1F] dark:bg-white text-white dark:text-[#1D1D1F]'
                              : 'bg-black/[0.05] dark:bg-white/[0.08] text-[#6E6E73] dark:text-[#98989D]'
                          }`}
                        >
                          {platform}
                        </button>
                      );
                    })}
              </div>
              <div className="rounded-xl bg-black/[0.03] dark:bg-white/[0.04] px-3 py-2 text-[11px] text-[#6E6E73] dark:text-[#98989D] leading-relaxed">
                <span className="font-medium text-[#1D1D1F] dark:text-[#F5F5F7]">Output target:</span>{' '}
                {selectedChannels.length > 0 ? selectedChannels.map((c) => c.charAt(0).toUpperCase() + c.slice(1)).join(', ') : 'None selected (defaults to Instagram)'}
                {' · '}{resolution}{' · '}{aspectRatio}{' · '}{activeLanguage.label}
                {voAudioUrl ? ' · Voice-over attached' : ''}
                {channels.length === 0 && ' · Draft/queue ready until accounts are connected'}
              </div>
            </div>

            <div>
              <label className="text-[11px] text-[#6E6E73] block mb-1">Schedule slot (optional)</label>
              <input
                value={scheduledFor}
                onChange={(e) => setScheduledFor(e.target.value)}
                placeholder="e.g. Tomorrow · 9:00 AM"
                className="w-full min-h-[38px] px-3 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] text-xs text-[#1D1D1F] dark:text-[#F5F5F7]"
              />
            </div>

            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-black/[0.06] dark:border-white/[0.08]">
              <button
                onClick={() => handleSavePost('draft')}
                disabled={savingPost}
                className="min-h-[42px] rounded-xl bg-black/[0.06] dark:bg-white/[0.08] text-xs font-medium text-[#1D1D1F] dark:text-[#F5F5F7]"
              >
                Save draft
              </button>
              <button
                onClick={() => handleSavePost('scheduled')}
                disabled={savingPost}
                className="min-h-[42px] rounded-xl bg-[#1D1D1F] dark:bg-white text-xs font-medium text-white dark:text-[#1D1D1F]"
              >
                Schedule
              </button>
              <button
                onClick={() => handleSavePost('published')}
                disabled={savingPost}
                className="min-h-[42px] rounded-xl bg-[#0071E3] hover:bg-[#0077ED] text-xs font-medium text-white inline-flex items-center justify-center gap-1"
              >
                <Send className="w-3.5 h-3.5" />
                Publish
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TEMPLATES GALLERY */}
      {tab === 'templates' && (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {allTemplates.map((tpl) => {
            const isCustom = !tpl.id.startsWith('builtin-');
            return (
              <motion.div
                key={tpl.id}
                whileTap={{ scale: 0.985 }}
                className="rounded-3xl bg-white dark:bg-[#161618] border border-black/[0.06] dark:border-white/[0.08] overflow-hidden flex flex-col"
              >
                <div
                  className="aspect-[16/10] relative overflow-hidden flex flex-col justify-end p-5"
                  style={{ backgroundColor: tpl.backgroundHex }}
                >
                  {tpl.imageUrl && (
                    <SafeImg src={tpl.imageUrl} alt={tpl.name} className="absolute inset-0 w-full h-full object-cover" />
                  )}
                  <div
                    className={`relative z-10 ${
                      tpl.imageUrl ? 'bg-gradient-to-t from-black/75 via-black/30 to-transparent -m-5 p-5 pt-14' : ''
                    }`}
                  >
                    <p
                      className="text-[11px] font-medium mb-1"
                      style={{ color: tpl.imageUrl ? 'rgba(255,255,255,0.85)' : tpl.accentHex }}
                    >
                      {tpl.category} · {tpl.aspectRatio}
                    </p>
                    <p
                      className="font-display text-lg font-semibold leading-snug"
                      style={{ color: tpl.imageUrl ? '#FFFFFF' : tpl.textHex }}
                    >
                      {tpl.headline}
                    </p>
                  </div>
                </div>
                <div className="p-4 flex items-center justify-between gap-3 mt-auto">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#1D1D1F] dark:text-[#F5F5F7] truncate">{tpl.name}</p>
                    <p className="text-xs text-[#6E6E73] dark:text-[#98989D] capitalize">
                      {tpl.motionPreset.replace('_', ' ')} · {tpl.durationSec || 6}s
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {isCustom && (
                      <button
                        onClick={() => onDeleteTemplate(tpl.id)}
                        aria-label="Delete template"
                        className="min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center text-[#6E6E73] hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      onClick={() => applyTemplateToStudio(tpl)}
                      className="min-h-[36px] px-3.5 rounded-xl bg-[#0071E3] hover:bg-[#0077ED] text-white text-xs font-medium whitespace-nowrap transition-colors"
                    >
                      Import
                    </button>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* VOICE-OVER LAB */}
      {tab === 'voiceover' && (
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 rounded-3xl bg-white dark:bg-[#161618] border border-black/[0.06] dark:border-white/[0.08] p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                Studio voice-over generator
              </h2>
              <span className="text-xs text-[#6E6E73] dark:text-[#98989D]">
                Language: {activeLanguage.label} ({activeLanguage.code})
              </span>
            </div>
            <textarea
              rows={5}
              value={voScript}
              onChange={(e) => {
                setVoScript(e.target.value);
                setVoiceoverScript(e.target.value);
              }}
              placeholder={`Write your narration script in ${activeLanguage.label} (or switch to dialogue mode for two speakers, one line per turn)...`}
              className="w-full p-4 rounded-2xl bg-black/[0.04] dark:bg-white/[0.06] text-sm text-[#1D1D1F] dark:text-[#F5F5F7] resize-none leading-relaxed"
            />
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-[#6E6E73] block mb-1">Language</label>
                <div className="flex gap-2">
                  <select
                    value={selectedLang}
                    onChange={(e) => setSelectedLang(e.target.value)}
                    className="flex-1 min-w-0 min-h-[42px] px-3 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] text-sm text-[#1D1D1F] dark:text-[#F5F5F7]"
                  >
                    {languages.map((lang) => (
                      <option key={lang.code} value={lang.code}>
                        {lang.label} ({lang.code})
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => setLangModalOpen(true)}
                    className="min-h-[42px] px-3.5 rounded-xl bg-black/[0.05] dark:bg-white/[0.08] hover:bg-black/[0.09] text-xs font-medium text-[#1D1D1F] dark:text-[#F5F5F7] inline-flex items-center gap-1.5 shrink-0 transition-colors"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    Import
                  </button>
                </div>
              </div>
              <div>
                <label className="text-xs text-[#6E6E73] block mb-1">Mode</label>
                <select
                  value={voMode}
                  onChange={(e) => setVoMode(e.target.value as 'single' | 'dialogue')}
                  className="w-full min-h-[42px] px-3 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] text-sm text-[#1D1D1F] dark:text-[#F5F5F7]"
                >
                  <option value="single">Single narrator</option>
                  <option value="dialogue">Dual-speaker podcast</option>
                </select>
              </div>
              <div>
                <label className="text-xs text-[#6E6E73] block mb-1">Voice</label>
                <select
                  value={voVoice}
                  onChange={(e) => setVoVoice(e.target.value as typeof voVoice)}
                  className="w-full min-h-[42px] px-3 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] text-sm text-[#1D1D1F] dark:text-[#F5F5F7]"
                >
                  <option value="Kore">Kore (Balanced)</option>
                  <option value="Puck">Puck (Bright)</option>
                  <option value="Charon">Charon (Deep)</option>
                  <option value="Fenrir">Fenrir (Crisp)</option>
                  <option value="Zephyr">Zephyr (Warm)</option>
                </select>
              </div>
              <div>
                <label className="text-xs text-[#6E6E73] block mb-1">Delivery style</label>
                <input
                  value={voStyle}
                  onChange={(e) => setVoStyle(e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] text-sm text-[#1D1D1F] dark:text-[#F5F5F7]"
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                onClick={() => handleGenerateVoiceover(voScript)}
                disabled={voBusy}
                className="min-h-[46px] px-6 rounded-full bg-[#0071E3] hover:bg-[#0077ED] text-white text-sm font-medium inline-flex items-center gap-2 disabled:opacity-60 transition-colors"
              >
                <Mic className="w-4 h-4" />
                {voBusy ? 'Synthesizing WAV...' : 'Generate voice-over'}
              </button>
              <button
                type="button"
                onClick={() => setTab('create')}
                className="min-h-[46px] px-5 rounded-full bg-black/[0.05] dark:bg-white/[0.08] text-sm font-medium text-[#1D1D1F] dark:text-[#F5F5F7]"
              >
                Use in Studio composer
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 rounded-3xl bg-white dark:bg-[#161618] border border-black/[0.06] dark:border-white/[0.08] p-6 flex flex-col justify-between gap-4">
            <div>
              <h3 className="text-base font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                Audio output
              </h3>
              <p className="text-xs text-[#6E6E73] dark:text-[#98989D] mt-1">
                24kHz mono studio WAV ({activeLanguage.label}) ready for reels, ads, and keynote motion exports.
              </p>
            </div>
            {voAudioUrl ? (
              <div className="space-y-4">
                <audio controls src={voAudioUrl} className="w-full" />
                <a
                  href={voAudioUrl}
                  download={`cadence-voiceover-${activeLanguage.code}-${voVoice.toLowerCase()}.wav`}
                  className="min-h-[42px] w-full rounded-xl bg-[#1D1D1F] dark:bg-white text-white dark:text-[#1D1D1F] text-sm font-medium inline-flex items-center justify-center gap-2"
                >
                  <Download className="w-4 h-4" />
                  Download WAV
                </a>
              </div>
            ) : (
              <div className="py-10 text-center rounded-2xl bg-black/[0.03] dark:bg-white/[0.04] text-sm text-[#6E6E73] dark:text-[#98989D]">
                Your generated voice-over track will appear here.
              </div>
            )}
          </div>
        </div>
      )}

      {/* QUEUE */}
      {tab === 'queue' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {(['all', 'draft', 'scheduled', 'published'] as const).map((f) => (
              <button
                key={f}
                onClick={() => setQueueFilter(f)}
                className={`px-4 py-1.5 rounded-full text-xs font-medium capitalize transition-colors ${
                  queueFilter === f
                    ? 'bg-[#1D1D1F] dark:bg-white text-white dark:text-[#1D1D1F]'
                    : 'bg-white dark:bg-[#161618] border border-black/[0.08] dark:border-white/[0.1] text-[#6E6E73]'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
          <div className="rounded-3xl bg-white dark:bg-[#161618] border border-black/[0.06] dark:border-white/[0.08] divide-y divide-black/[0.06] dark:divide-white/[0.08]">
            {filteredQueue.length === 0 ? (
              <p className="p-8 text-sm text-[#6E6E73] text-center">No posts match this filter.</p>
            ) : (
              filteredQueue.map((item) => (
                <div key={item.id} className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-4">
                  <SafeImg
                    src={item.imageUrl}
                    alt={item.title}
                    className="w-full sm:w-20 h-36 sm:h-16 rounded-xl object-cover shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] truncate">{item.title}</p>
                    <p className="text-xs text-[#6E6E73] dark:text-[#98989D] capitalize mt-0.5">
                      {item.format} · {item.aspectRatio || '4:5'} · {item.channels.join(', ')} · {item.status}
                    </p>
                    <p className="text-xs text-[#6E6E73] dark:text-[#98989D] line-clamp-1 mt-1">{item.caption}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {item.status !== 'published' && (
                      <button
                        onClick={() => onPublishItem(item)}
                        className="min-h-[38px] px-4 rounded-xl bg-[#0071E3] text-white text-xs font-medium inline-flex items-center gap-1.5"
                      >
                        <Wand2 className="w-3.5 h-3.5" />
                        Publish now
                      </button>
                    )}
                    <button
                      onClick={() => onDeleteContent(item.id)}
                      aria-label="Delete content"
                      className="min-w-[38px] min-h-[38px] rounded-xl text-[#6E6E73] hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 flex items-center justify-center transition-colors"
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

      {/* Import Template Modal / Bottom Sheet */}
      <SheetModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title="Import template into Studio"
        subtitle="Upload a Cadence .json template file or paste a template definition"
      >
        <div className="space-y-4">
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportFile}
            className="hidden"
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            className="w-full min-h-[48px] rounded-2xl border border-dashed border-black/20 dark:border-white/20 text-sm font-medium text-[#1D1D1F] dark:text-[#F5F5F7] hover:bg-black/[0.03] dark:hover:bg-white/[0.04] inline-flex items-center justify-center gap-2 transition-colors"
          >
            <Upload className="w-4 h-4" />
            Choose JSON template file
          </button>
          <div>
            <label className="text-xs text-[#6E6E73] block mb-1.5">Or paste template JSON</label>
            <textarea
              rows={7}
              value={importJson}
              onChange={(e) => setImportJson(e.target.value)}
              placeholder={`{\n  "name": "Q1 Reveal Card",\n  "category": "Motion",\n  "aspectRatio": "4:5",\n  "motionPreset": "kinetic_slide",\n  "headline": "Clarity drives saves",\n  "subheadline": "Based on 1,042 survey votes.",\n  "ctaText": "Read report",\n  "backgroundHex": "#1D1D1F",\n  "accentHex": "#0A84FF",\n  "textHex": "#FFFFFF"\n}`}
              className="w-full p-3.5 rounded-2xl bg-black/[0.04] dark:bg-white/[0.06] font-mono text-xs text-[#1D1D1F] dark:text-[#F5F5F7] resize-none"
            />
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <button
              onClick={() => handleConfirmImport(false)}
              className="flex-1 min-h-[44px] rounded-xl bg-black/[0.06] dark:bg-white/[0.08] text-sm font-medium text-[#1D1D1F] dark:text-[#F5F5F7]"
            >
              Load once
            </button>
            <button
              onClick={() => handleConfirmImport(true)}
              className="flex-1 min-h-[44px] rounded-xl bg-[#0071E3] text-white text-sm font-medium"
            >
              Save & import to Studio
            </button>
          </div>
        </div>
      </SheetModal>

      {/* Import / Add Language Modal */}
      <SheetModal
        open={langModalOpen}
        onClose={() => setLangModalOpen(false)}
        title="Import or add language"
        subtitle="Add a custom BCP-47 locale or import a JSON language list for Studio copy and Voice-Over"
      >
        <div className="space-y-5">
          <div className="space-y-3">
            <p className="text-xs font-medium text-[#1D1D1F] dark:text-[#F5F5F7]">Add single language</p>
            <div className="grid grid-cols-2 gap-2.5">
              <input
                value={customLangLabel}
                onChange={(e) => setCustomLangLabel(e.target.value)}
                placeholder="Label (e.g. Tamil)"
                className="min-h-[40px] px-3 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] text-sm text-[#1D1D1F] dark:text-[#F5F5F7]"
              />
              <input
                value={customLangCode}
                onChange={(e) => setCustomLangCode(e.target.value)}
                placeholder="Code (e.g. ta-IN)"
                className="min-h-[40px] px-3 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] font-mono text-sm text-[#1D1D1F] dark:text-[#F5F5F7]"
              />
            </div>
            <button
              type="button"
              onClick={handleAddLanguage}
              className="w-full min-h-[42px] rounded-full bg-[#0071E3] hover:bg-[#0077ED] text-white text-sm font-medium transition-colors"
            >
              Add &amp; select language
            </button>
          </div>

          <div className="pt-4 border-t border-black/[0.06] dark:border-white/[0.08] space-y-3">
            <p className="text-xs font-medium text-[#1D1D1F] dark:text-[#F5F5F7]">Import JSON file or list</p>
            <input
              ref={langFileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleImportLangFile}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => langFileInputRef.current?.click()}
              className="w-full min-h-[44px] rounded-2xl border border-dashed border-black/20 dark:border-white/20 text-sm font-medium text-[#1D1D1F] dark:text-[#F5F5F7] hover:bg-black/[0.03] dark:hover:bg-white/[0.04] inline-flex items-center justify-center gap-2 transition-colors"
            >
              <Upload className="w-4 h-4" />
              Choose languages JSON file
            </button>
            <textarea
              rows={4}
              value={importLangJson}
              onChange={(e) => setImportLangJson(e.target.value)}
              placeholder={`[\n  { "code": "es-MX", "label": "Spanish (Mexico)" },\n  { "code": "ta-IN", "label": "Tamil" }\n]`}
              className="w-full p-3 rounded-2xl bg-black/[0.04] dark:bg-white/[0.06] font-mono text-xs text-[#1D1D1F] dark:text-[#F5F5F7] resize-none"
            />
            <button
              type="button"
              onClick={handleConfirmImportLanguages}
              className="w-full min-h-[42px] rounded-full bg-[#1D1D1F] dark:bg-white text-white dark:text-[#1D1D1F] text-sm font-medium transition-colors"
            >
              Import languages
            </button>
          </div>
        </div>
      </SheetModal>
    </div>
  );
}
