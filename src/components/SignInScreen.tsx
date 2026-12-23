import { motion } from 'framer-motion';
import { ArrowRight, BarChart3, Layers, MessageSquareText, Mic, ShieldCheck } from 'lucide-react';
import { STUDIO_ASSETS } from '../lib/assets';
import { APPLE_SPRING, SafeImg } from './AppleMotion';

interface SignInScreenProps {
  onSignIn: () => void;
  loading: boolean;
  error?: string | null;
}

export function SignInScreen({ onSignIn, loading, error }: SignInScreenProps) {
  return (
    <div className="min-h-screen bg-[#F5F5F7] dark:bg-[#0D0D0F] flex flex-col justify-between">
      <header className="w-full max-w-6xl mx-auto px-6 py-5 flex items-center justify-between gap-8">
        <span className="font-display text-lg font-semibold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7] whitespace-nowrap shrink-0">
          Cadence
        </span>
        <button
          onClick={onSignIn}
          disabled={loading}
          className="min-h-[40px] px-5 py-2 rounded-full bg-[#1D1D1F] dark:bg-white text-white dark:text-[#1D1D1F] text-sm font-medium hover:opacity-90 active:scale-[0.98] transition-all whitespace-nowrap shrink-0 disabled:opacity-60"
        >
          {loading ? 'Signing in...' : 'Sign in'}
        </button>
      </header>

      <main className="w-full max-w-6xl mx-auto px-6 py-10 lg:py-16 grid lg:grid-cols-12 gap-10 lg:gap-12 items-center">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={APPLE_SPRING}
          className="lg:col-span-6 space-y-6"
        >
          <p className="text-sm font-medium text-[#0071E3] dark:text-[#0A84FF]">
            Automated Social Media Studio
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7] leading-[1.08]">
            Create, analyze, and reply in one calm workspace.
          </h1>
          <p className="text-base sm:text-lg text-[#6E6E73] dark:text-[#98989D] leading-relaxed max-w-xl">
            Learn your brand voice, survey audience demand, generate UHD graphics and voice-overs, import motion templates, and connect channels, webhooks, and MCP servers with role-based team access.
          </p>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-2">
            <motion.button
              whileTap={{ scale: 0.97 }}
              onClick={onSignIn}
              disabled={loading}
              className="min-h-[48px] px-7 py-3 rounded-full bg-[#0071E3] hover:bg-[#0077ED] text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors shadow-sm disabled:opacity-60"
            >
              {loading ? 'Connecting Google...' : 'Continue with Google'}
              <ArrowRight className="w-4 h-4" />
            </motion.button>
          </div>

          {error && (
            <p className="text-sm text-red-600 dark:text-red-400 pt-1">{error}</p>
          )}

          <div className="grid grid-cols-2 gap-x-6 gap-y-4 pt-6 border-t border-black/[0.08] dark:border-white/[0.09] text-sm">
            <div className="flex items-start gap-2.5 text-[#1D1D1F] dark:text-[#F5F5F7]">
              <BarChart3 className="w-4 h-4 mt-0.5 text-[#0071E3] shrink-0" />
              <span>Charts, tables & ratios</span>
            </div>
            <div className="flex items-start gap-2.5 text-[#1D1D1F] dark:text-[#F5F5F7]">
              <Layers className="w-4 h-4 mt-0.5 text-[#0071E3] shrink-0" />
              <span>Importable motion templates</span>
            </div>
            <div className="flex items-start gap-2.5 text-[#1D1D1F] dark:text-[#F5F5F7]">
              <Mic className="w-4 h-4 mt-0.5 text-[#0071E3] shrink-0" />
              <span>HD/UHD graphics & voice-over</span>
            </div>
            <div className="flex items-start gap-2.5 text-[#1D1D1F] dark:text-[#F5F5F7]">
              <MessageSquareText className="w-4 h-4 mt-0.5 text-[#0071E3] shrink-0" />
              <span>Pattern-matched auto replies</span>
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ ...APPLE_SPRING, delay: 0.08 }}
          className="lg:col-span-6"
        >
          <div className="rounded-3xl overflow-hidden bg-white dark:bg-[#161618] border border-black/[0.08] dark:border-white/[0.09] shadow-xl">
            <div className="aspect-[16/10] overflow-hidden relative">
              <SafeImg
                src={STUDIO_ASSETS.productHero}
                alt="Minimalist studio showcase"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent flex flex-col justify-end p-6 sm:p-8 text-white">
                <p className="text-xs text-white/80 mb-1">Studio Preview · 4K UHD · Auto-Publish Ready</p>
                <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight">
                  Designed for effortless clarity
                </h2>
              </div>
            </div>
            <div className="p-5 sm:p-6 grid grid-cols-3 gap-4 border-t border-black/[0.06] dark:border-white/[0.08]">
              <div>
                <p className="text-xs text-[#6E6E73] dark:text-[#98989D]">Channels</p>
                <p className="font-display text-sm sm:text-base font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] mt-0.5">
                  Ready to connect
                </p>
              </div>
              <div>
                <p className="text-xs text-[#6E6E73] dark:text-[#98989D]">Templates</p>
                <p className="font-display text-sm sm:text-base font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] mt-0.5">
                  Import JSON
                </p>
              </div>
              <div>
                <p className="text-xs text-[#6E6E73] dark:text-[#98989D]">Automation</p>
                <p className="font-display text-sm sm:text-base font-semibold text-[#0071E3] dark:text-[#0A84FF] mt-0.5">
                  Configurable
                </p>
              </div>
            </div>
          </div>
        </motion.div>
      </main>

      <footer className="w-full max-w-6xl mx-auto px-6 py-6 flex flex-wrap items-center justify-between gap-4 text-xs text-[#6E6E73] dark:text-[#98989D]">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>Protected workspace synced with Firebase Auth & Firestore</span>
        </div>
        <span>Cadence Studio</span>
      </footer>
    </div>
  );
}
