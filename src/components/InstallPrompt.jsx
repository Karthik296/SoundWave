import { useState, useEffect, useRef, useCallback } from 'react';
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
    const deferredPromptRef = useRef(null);
    const [showPrompt, setShowPrompt] = useState(false);
    const [showManualGuide, setShowManualGuide] = useState(false);
    const [installed, setInstalled] = useState(() => isStandaloneMode());
    const [{ isIos, isAndroid }] = useState(() => detectPlatform());

    const canNativeShare = isIos && typeof navigator !== 'undefined' && typeof navigator.share === 'function';

    const triggerIosShareSheet = useCallback(async () => {
        if (!canNativeShare) {
            setShowManualGuide(true);
            setShowPrompt(true);
            return;
        }
        try {
            await navigator.share({
                title: 'SoundWave',
                text: 'Tap "Add to Home Screen" to install SoundWave.',
                url: window.location.origin,
            });
        } catch (err) {
            // AbortError just means user closed the share sheet
            if (err?.name !== 'AbortError') {
                setShowManualGuide(true);
                setShowPrompt(true);
            }
        }
    }, [canNativeShare]);

    const handleInstallClick = useCallback(async () => {
        const promptEvent = deferredPromptRef.current;
        if (promptEvent) {
            promptEvent.prompt();
            const { outcome } = await promptEvent.userChoice;
            if (outcome === 'accepted') {
                setShowPrompt(false);
                setShowManualGuide(false);
            }
            deferredPromptRef.current = null;
            setDeferredPrompt(null);
            return;
        }

        if (isIos) {
            await triggerIosShareSheet();
            return;
        }

        setShowManualGuide(true);
        setShowPrompt(true);
    }, [isIos, triggerIosShareSheet]);

    useEffect(() => {
        if (installed) return;

        const handler = (e) => {
            e.preventDefault();
            deferredPromptRef.current = e;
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
            deferredPromptRef.current = null;
            setDeferredPrompt(null);
        };

        const onManualTrigger = () => {
            if (isStandaloneMode()) return;
            if (deferredPromptRef.current) {
                handleInstallClick();
                return;
            }
            if (isIos) {
                triggerIosShareSheet();
                return;
            }
            setShowManualGuide(true);
            setShowPrompt(true);
        };

        window.addEventListener('beforeinstallprompt', handler);
        window.addEventListener('appinstalled', onInstalled);
        window.addEventListener('soundwave-open-install', onManualTrigger);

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
    }, [installed, isIos, handleInstallClick, triggerIosShareSheet]);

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
                        showManualGuide || !canNativeShare ? (
                            <p>
                                Tap <strong>Share (⬆️)</strong> in Safari and choose <strong>Add to Home Screen</strong>.
                            </p>
                        ) : (
                            <p>Tap <strong>Install App</strong> below, then select <strong>Add to Home Screen</strong>.</p>
                        )
                    ) : deferredPrompt ? (
                        <p>Install to your phone home screen for full-screen app mode &amp; faster launch.</p>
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
                {((isIos && canNativeShare && !showManualGuide) || (!isIos && !showManualGuide)) && (
                    <button className="install-btn" onClick={handleInstallClick}>
                        {deferredPrompt || isIos ? '📲 Install App' : '📲 How to Install'}
                    </button>
                )}
                <button className="dismiss-btn" onClick={handleDismiss}>
                    {showManualGuide ? 'Got it' : 'Later'}
                </button>
            </div>
        </div>
    );
}
