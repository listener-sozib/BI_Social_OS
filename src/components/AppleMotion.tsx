import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';

export const APPLE_SPRING = {
  type: 'spring' as const,
  stiffness: 380,
  damping: 34,
  mass: 0.9,
};

export const APPLE_EASE = [0.16, 1, 0.3, 1] as const;

export function PageReveal({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.28, ease: APPLE_EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

interface SheetModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidth?: string;
}

/**
 * Responsive Apple-style modal on desktop, slide-up rounded-t-3xl bottom sheet on mobile.
 */
export function SheetModal({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidth = 'max-w-lg',
}: SheetModalProps) {
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end lg:items-center justify-center">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/40 backdrop-blur-sm"
          />
          <motion.div
            initial={{ opacity: 0, y: 48, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 48, scale: 0.98 }}
            transition={APPLE_SPRING}
            className={`relative z-10 w-full ${maxWidth} max-h-[90vh] flex flex-col bg-white dark:bg-[#1C1C1E] rounded-t-3xl lg:rounded-3xl border border-black/[0.08] dark:border-white/[0.1] shadow-2xl overflow-hidden`}
          >
            <div className="lg:hidden flex justify-center pt-3 pb-1">
              <div className="w-10 h-1.5 rounded-full bg-black/15 dark:bg-white/20" />
            </div>
            <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-black/[0.06] dark:border-white/[0.08]">
              <div>
                <h3 className="text-lg font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] leading-tight">
                  {title}
                </h3>
                {subtitle && (
                  <p className="text-xs text-[#6E6E73] dark:text-[#98989D] mt-0.5">{subtitle}</p>
                )}
              </div>
              <button
                onClick={onClose}
                aria-label="Close"
                className="min-w-[40px] min-h-[40px] -mr-2 rounded-full flex items-center justify-center text-[#6E6E73] hover:bg-black/[0.05] dark:hover:bg-white/[0.08] transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="overflow-y-auto px-6 pt-5 pb-sheet-safe">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

export function ToastBanner({
  toast,
  onDismiss,
}: {
  toast: { message: string; tone?: 'neutral' | 'success' | 'error' } | null;
  onDismiss: () => void;
}) {
  return (
    <AnimatePresence>
      {toast && (
        <motion.div
          initial={{ opacity: 0, y: 20, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 12, scale: 0.96 }}
          transition={APPLE_SPRING}
          className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-[60] max-w-md w-[calc(100%-2rem)]"
        >
          <button
            onClick={onDismiss}
            className={`w-full px-5 py-3 rounded-2xl text-sm font-medium shadow-lg flex items-center justify-center text-center border backdrop-blur-xl transition-opacity ${
              toast.tone === 'error'
                ? 'bg-red-600 text-white border-red-500/40'
                : toast.tone === 'success'
                ? 'bg-[#1D1D1F] dark:bg-white text-white dark:text-[#1D1D1F] border-transparent'
                : 'bg-white/95 dark:bg-[#1C1C1E]/95 text-[#1D1D1F] dark:text-[#F5F5F7] border-black/10 dark:border-white/10'
            }`}
          >
            {toast.message}
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function SafeImg({
  src,
  alt,
  className = '',
  fallbackTitle,
}: {
  src?: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
}) {
  const [failed, setFailed] = React.useState(false);
  React.useEffect(() => {
    setFailed(false);
  }, [src]);
  if (!src || failed) {
    return (
      <div
        className={`flex items-center justify-center bg-gradient-to-br from-[#ECEEF2] to-[#DCE0E8] dark:from-[#1F1F24] dark:to-[#16161A] text-[#6E6E73] dark:text-[#98989D] text-xs font-medium p-4 text-center ${className}`}
      >
        {fallbackTitle || alt}
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
