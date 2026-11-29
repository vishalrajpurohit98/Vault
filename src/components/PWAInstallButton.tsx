import React, { useState } from 'react';
import { Download, MonitorSmartphone, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'header' | 'card';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'header',
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    if (variant === 'card') {
      return (
        <span className="inline-flex items-center px-3 py-1.5 text-[11px] font-bold uppercase tracking-widest border-2 border-emerald-700 text-emerald-700 dark:text-emerald-400">
          Installed as App
        </span>
      );
    }
    return null;
  }

  const buttonClass =
    variant === 'card'
      ? 'w-full sm:w-auto min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-4 py-2 text-[11px] font-bold uppercase tracking-widest text-[#F8F7F4] bg-[#111113] hover:bg-[#E34A27] dark:bg-[#F8F7F4] dark:text-[#111113] dark:hover:bg-[#E34A27] dark:hover:text-[#F8F7F4] transition-colors whitespace-nowrap shrink-0 cursor-pointer'
      : 'min-h-[40px] md:min-h-0 inline-flex items-center gap-1.5 px-3 py-1.5 sm:py-2 text-[11px] font-bold uppercase tracking-widest border-2 border-[#111113] dark:border-[#F8F7F4] bg-[#F8F7F4] dark:bg-[#111113] hover:bg-[#E34A27] hover:border-[#E34A27] hover:text-[#F8F7F4] transition-colors whitespace-nowrap shrink-0 cursor-pointer';

  const handleClick = () => {
    if (isInstallable) {
      void install();
    } else {
      setShowGuide(true);
    }
  };

  if (!isInstallable && !isIOS && variant === 'header') {
    return (
      <>
        <button type="button" onClick={handleClick} className={buttonClass}>
          <Download className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Install App</span>
          <span className="sm:hidden">Install</span>
        </button>
        {showGuide && (
          <InstallGuideModal
            isIOS={false}
            onClose={() => setShowGuide(false)}
          />
        )}
      </>
    );
  }

  return (
    <>
      <button type="button" onClick={handleClick} className={buttonClass}>
        <Download className="w-3.5 h-3.5" />
        <span>{isIOS ? 'Install on iOS' : 'Install App'}</span>
      </button>

      {showGuide && (
        <InstallGuideModal isIOS={isIOS} onClose={() => setShowGuide(false)} />
      )}
    </>
  );
};

function InstallGuideModal({
  isIOS,
  onClose,
}: {
  isIOS: boolean;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="w-full max-w-sm bg-[#F8F7F4] dark:bg-[#18181B] text-[#111113] dark:text-[#F8F7F4] border-2 border-[#111113] dark:border-[#F8F7F4] p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <MonitorSmartphone className="w-4 h-4 text-[#E34A27]" />
            <h3 className="font-display text-lg font-semibold uppercase tracking-tight">
              {isIOS ? 'Install on iPhone / iPad' : 'Install Keystone Vault'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close install instructions"
            className="p-1 opacity-70 hover:opacity-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {isIOS ? (
          <ol className="text-xs space-y-2 leading-relaxed list-decimal list-inside">
            <li>
              Tap the <span className="font-bold">Share</span> icon in the Safari toolbar.
            </li>
            <li>
              Scroll down and tap <span className="font-bold">Add to Home Screen</span>.
            </li>
            <li>
              Tap <span className="font-bold">Add</span> to launch Keystone Vault as a standalone app.
            </li>
          </ol>
        ) : (
          <div className="text-xs space-y-2 leading-relaxed">
            <p>
              To install Keystone Vault as a desktop or mobile web app:
            </p>
            <ul className="list-disc list-inside space-y-1">
              <li>
                In <span className="font-bold">Chrome / Edge</span>: click the install icon in the address bar or open the browser menu → <span className="font-bold">Save and share / Apps → Install Keystone Vault</span>.
              </li>
              <li>
                In <span className="font-bold">Android Chrome</span>: tap the menu (⋮) → <span className="font-bold">Add to Home screen / Install app</span>.
              </li>
            </ul>
          </div>
        )}

        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-[40px] px-4 py-2 text-[11px] font-bold uppercase tracking-widest text-[#F8F7F4] bg-[#111113] hover:bg-[#E34A27] dark:bg-[#F8F7F4] dark:text-[#111113] dark:hover:bg-[#E34A27] dark:hover:text-[#F8F7F4] transition-colors cursor-pointer"
        >
          Close
        </button>
      </div>
    </div>
  );
}

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-16 lg:bottom-5 left-4 lg:left-5 z-50 flex items-center gap-2 px-3 py-2 bg-[#111113] text-[#F8F7F4] dark:bg-[#F8F7F4] dark:text-[#111113] border-2 border-[#E34A27] text-[11px] font-bold uppercase tracking-wider"
    >
      <span className="h-2 w-2 bg-[#E34A27] animate-pulse" />
      <span>Offline Mode</span>
    </div>
  );
};
