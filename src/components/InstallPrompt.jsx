import { useState, useEffect } from 'react';
import './InstallPrompt.css';

const DISMISS_KEY = 'soundwave_install_dismissed_at';

function isStandaloneMode() {
    return (
        window.matchMedia('(display-mode: standalone)').matches ||
        window.navigator.standalone === true
    );
}

function detectPlatform() {
    const ua = window.navigator.userAgent || '';
    const isIosDevice =
        /iphone|ipad|ipod/i.test(ua) ||
        (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1);
    const isAndroid = /android/i.test(ua);
    return { isIos: isIosDevice, isAndroid };
}

export default function InstallPrompt() {
    const [deferredPrompt, setDeferredPrompt] = useState(null);
    const [showPrompt, setShowPrompt] = useState(false);
    const [showManualGuide, setShowManualGuide] = useState(false);
    const [installed, setInstalled] = useState(() => isStandaloneMode());
    const [{ isIos, isAndroid }] = useState(() => detectPlatform());

    useEffect(() => {
        if (installed) return;

        const handler = (e) => {
            e.preventDefault();
            setDeferredPrompt(e);
            const dismissedAt = Number(localStorage.getItem(DISMISS_KEY) || 0);
            const sevenDays = 7 * 24 * 60 * 60 * 1000;
            if (Date.now() - dismissedAt > sevenDays) {
                setShowPrompt(true);
            }
        };

        const onInstalled = () => {
            setInstalled(true);
            setShowPrompt(false);
            setShowManualGuide(false);
            setDeferredPrompt(null);
        };

        const onManualTrigger = () => {
            if (isStandaloneMode()) return;
            setShowManualGuide(true);
            setShowPrompt(true);
        };

        window.addEventListener('beforeinstallprompt', handler);
        window.addEventListener('appinstalled', onInstalled);
        window.addEventListener('soundwave-open-install', onManualTrigger);

        // On iOS Safari, beforeinstallprompt never fires — show helpful Add to Home Screen banner once
        let iosTimer;
        if (isIos) {
            const dismissedAt = Number(localStorage.getItem(DISMISS_KEY) || 0);
            const sevenDays = 7 * 24 * 60 * 60 * 1000;
            if (Date.now() - dismissedAt > sevenDays) {
                iosTimer = setTimeout(() => setShowPrompt(true), 3000);
            }
        }

        return () => {
            window.removeEventListener('beforeinstallprompt', handler);
            window.removeEventListener('appinstalled', onInstalled);
            window.removeEventListener('soundwave-open-install', onManualTrigger);
            if (iosTimer) clearTimeout(iosTimer);
        };
    }, [installed, isIos]);

    const handleInstallClick = async () => {
        if (deferredPrompt) {
            deferredPrompt.prompt();
            const { outcome } = await deferredPrompt.userChoice;
            if (outcome === 'accepted') {
                setShowPrompt(false);
                setShowManualGuide(false);
            }
            setDeferredPrompt(null);
            return;
        }
        setShowManualGuide(true);
    };

    const handleDismiss = () => {
        try {
            localStorage.setItem(DISMISS_KEY, String(Date.now()));
        } catch {
            // ignore storage errors
        }
        setShowPrompt(false);
        setShowManualGuide(false);
    };

    if (installed || !showPrompt) return null;

    return (
        <div className="install-prompt-banner" role="dialog" aria-label="Install SoundWave App">
            <div className="install-prompt-content">
                <img src="/soundwave-192.png" alt="SoundWave" className="install-icon-img" />
                <div className="install-text">
                    <h4>Install SoundWave App</h4>
                    {isIos ? (
                        <p>
                            On iPhone/iPad Safari: tap <strong>Share (⬆️)</strong> and select <strong>Add to Home Screen</strong>.
                        </p>
                    ) : deferredPrompt ? (
                        <p>Download to your phone home screen for full-screen app mode &amp; faster launch.</p>
                    ) : showManualGuide ? (
                        <p>
                            {isAndroid
                                ? <>In Chrome: tap <strong>⋮ Menu</strong> (top right) → <strong>Install app</strong> or <strong>Add to Home screen</strong>.</>
                                : <>In your browser address bar or menu, choose <strong>Install SoundWave</strong> / <strong>Add to Home screen</strong>.</>}
                        </p>
                    ) : (
                        <p>Add to your home screen for quick access and mobile app mode.</p>
                    )}
                </div>
            </div>

            <div className="install-prompt-actions">
                {!isIos && !showManualGuide && (
                    <button className="install-btn" onClick={handleInstallClick}>
                        {deferredPrompt ? '📲 Install App' : '📲 How to Install'}
                    </button>
                )}
                <button className="dismiss-btn" onClick={handleDismiss}>
                    {isIos || showManualGuide ? 'Got it' : 'Later'}
                </button>
            </div>
        </div>
    );
}
