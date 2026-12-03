import { useState, useEffect } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import './PWAUpdatePrompt.css';

export const APP_VERSION = '2.0.0';
const SEEN_VERSION_KEY = 'soundwave_seen_version';

const WHATS_NEW = [
    { icon: '📅', title: 'Date-Wise Latest Songs', desc: 'Newest releases sorted by release date for Telugu, Hindi, Tamil & 7 more languages.' },
    { icon: '🕒', title: 'Recently Played & Suggestions', desc: 'Track your history and get personalized Suggestions For You based on your taste.' },
    { icon: '⋮', title: 'Play Next & Queue Options', desc: 'Tap ⋮ on any song for Play Next, Add to Queue, Album & Artist shortcuts.' },
    { icon: '📱', title: 'Mobile & iOS Background Play', desc: 'Installable Android/iOS app, lock-screen controls & upgraded Spatial 3D EQ.' },
];

export default function PWAUpdatePrompt() {
    const [showWhatsNew, setShowWhatsNew] = useState(() => {
        try {
            return localStorage.getItem(SEEN_VERSION_KEY) !== APP_VERSION;
        } catch {
            return false;
        }
    });

    const {
        needRefresh: [needRefresh, setNeedRefresh],
        updateServiceWorker,
    } = useRegisterSW({
        onRegistered(r) {
            if (r) {
                r.update().catch(() => {});
                setInterval(() => {
                    r.update().catch(() => {});
                }, 5 * 60 * 1000);
            }
        },
        onRegisterError(error) {
            console.log('SW registration error', error);
        },
    });

    useEffect(() => {
        const onOpenWhatsNew = () => setShowWhatsNew(true);
        window.addEventListener('soundwave-open-whatsnew', onOpenWhatsNew);
        return () => window.removeEventListener('soundwave-open-whatsnew', onOpenWhatsNew);
    }, []);

    const dismissWhatsNew = () => {
        try {
            localStorage.setItem(SEEN_VERSION_KEY, APP_VERSION);
            window.dispatchEvent(new Event('soundwave-whatsnew-seen'));
        } catch {
            // ignore storage errors
        }
        setShowWhatsNew(false);
    };

    if (!needRefresh && !showWhatsNew) return null;

    return (
        <div className="pwa-toast" role="dialog" aria-label="SoundWave Update Notification">
            <div className="pwa-header">
                <div className="pwa-badge">{needRefresh ? 'UPDATE READY' : `v${APP_VERSION}`}</div>
                <button
                    className="pwa-x-btn"
                    onClick={() => (needRefresh ? setNeedRefresh(false) : dismissWhatsNew())}
                    aria-label="Close notification"
                >
                    ✕
                </button>
            </div>

            <div className="pwa-message">
                <span>{needRefresh ? '🎉 New SoundWave Update Available!' : '🎉 What’s New in SoundWave'}</span>
                <span className="pwa-desc">
                    {needRefresh
                        ? 'Update now to get these latest features and fixes:'
                        : 'Here are the new features added in this update:'}
                </span>
            </div>

            <ul className="pwa-features-list">
                {WHATS_NEW.map((item, idx) => (
                    <li key={idx} className="pwa-feature-item">
                        <span className="pwa-feature-icon">{item.icon}</span>
                        <div>
                            <div className="pwa-feature-title">{item.title}</div>
                            <div className="pwa-feature-desc">{item.desc}</div>
                        </div>
                    </li>
                ))}
            </ul>

            <div className="pwa-buttons">
                {needRefresh ? (
                    <>
                        <button className="pwa-btn pwa-close" onClick={() => setNeedRefresh(false)}>Later</button>
                        <button
                            className="pwa-btn pwa-reload"
                            onClick={() => {
                                try { localStorage.setItem(SEEN_VERSION_KEY, APP_VERSION); } catch { /* ignore */ }
                                updateServiceWorker(true);
                            }}
                        >
                            Update Now
                        </button>
                    </>
                ) : (
                    <button className="pwa-btn pwa-reload" onClick={dismissWhatsNew}>
                        Awesome, Got it!
                    </button>
                )}
            </div>
        </div>
    );
}
