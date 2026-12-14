import { useState, useEffect } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import './PWAUpdatePrompt.css';

export const APP_VERSION = '2.6.1';
const SEEN_VERSION_KEY = 'soundwave_seen_version';

const RELEASE_NOTES = {
    '2.6.1': [
        { icon: '🎶', title: 'Top Songs 4 + 4 Columns & Card Alignment', desc: 'Fixed long song titles overlapping artwork across cards & lists, plus 4-per-side Top Songs columns in Language Hubs.' },
    ],
    '2.6.0': [
        { icon: '🌏', title: 'Apple Music-Style Language Hubs', desc: 'Opening Telugu, Hindi, Tamil or any language now starts at the top with Editorial Spotlights, Top Songs Charts, New Releases & Curated Moods.' },
        { icon: '☀️', title: 'White & Dark Theme Switcher', desc: 'Switch between White Mode & Dark Mode anytime from the Navbar or Account page.' },
    ],
    '2.5.9': [
        { icon: '☀️', title: 'White & Dark Theme Switcher', desc: 'Switch anytime between crisp White Mode and Dark Mode from the top bar Sun/Moon button or Account Settings.' },
        { icon: '📱', title: 'iPhone Full-Screen Polish', desc: 'Native scroll bar collapse in Safari & zero tap-to-zoom on mobile search inputs.' },
    ],
    '2.5.8': [
        { icon: '📱', title: 'iPhone Safari & PWA Full-Screen Fix', desc: 'Enabled native document scroll on mobile so iPhone Safari hides the address bar when scrolling, prevented tap-to-zoom on search inputs & edge-to-edge notch fit.' },
    ],
    '2.5.7': [
        { icon: '📲', title: 'Adaptive Full-Screen Fit (All Phone Models)', desc: 'Edge-to-edge 100dvh root layout, notch/punch-hole safe areas & fluid clamp sizing from compact SE to flagship Ultra phones.' },
        { icon: '💊', title: 'Floating Capsule Dock', desc: 'Sleek 4-tab floating capsule navigation with Home, Search, Library & Profile Avatar.' },
    ],
    '2.5.6': [
        { icon: '💊', title: 'Floating Capsule Bottom Dock', desc: 'Sleek floating pill navigation bar with Home, Search, Library & Profile Avatar tabs + matching floating mini-player.' },
        { icon: '🧭', title: 'Navbar & WelcomeNote Polish', desc: 'Fixed top search/bell alignment and full-screen WelcomeNote mobile fit.' },
    ],
    '2.5.5': [
        { icon: '📱', title: 'Full Mobile Screen-Fit Audit', desc: 'Fixed responsive layouts on Album, Artist, Account, Category, Login & 3D Spatial views with zero horizontal overflow.' },
        { icon: '🔋', title: 'Battery Saver + Full 320kbps Quality', desc: 'Eliminated background/idle re-renders and GPU blur loops while preserving full native-rate Dolby Atmos, DTS:X & 320kbps downloads.' },
    ],
    '2.5.4': [
        { icon: '⬇️', title: 'Direct 320kbps Song Downloads', desc: 'Download songs straight to your device from the player bar, 3-dot card menu, Album rows & Liked Songs.' },
        { icon: '🔋', title: 'Battery Saver Engine', desc: 'Eliminated full-app playback re-renders, idle AudioContext wakeups & heavy GPU blurs.' },
    ],
    '2.5.3': [
        { icon: '🔋', title: 'Battery Saver Engine & Zero Re-Render Playback', desc: 'Split progress context so home cards stop re-rendering every second, auto-sleeps AudioContext on pause, caps canvas FPS & removes heavy GPU blur loops.' },
        { icon: '🎧', title: 'Studio-Grade Dolby Atmos & DTS:X', desc: 'Clean headroom & phase-coherent spatial sound with mobile-fit Equalizer.' },
    ],
    '2.5.2': [
        { icon: '🎧', title: 'Studio-Grade Dolby Atmos & DTS:X Audio', desc: 'Fixed clipping distortion & Haas comb-filtering with phase-coherent M/S imaging, clean sub-bass punch, and zero-pump headroom.' },
        { icon: '📱', title: 'Mobile Equalizer Screen-Fit Fix', desc: 'Equalizer header, 10-band sliders & presets now fit cleanly inside phone screens without overflowing.' },
    ],
    '2.5.1': [
        { icon: '🔍', title: 'Live Search Bar & All/Songs/Albums/Artists Tabs', desc: 'Type directly in the top Navbar search bar on desktop or mobile, filter by All/Songs/Albums/Artists counts, and revisit Recent Searches.' },
        { icon: '🎨', title: 'Restored Flagship Emerald UI', desc: 'Reverted back to SoundWave\'s crisp dark emerald Lucide UI with Split Hero & Studio DSP Equalizer.' },
    ],
    '2.5.0': [
        { icon: '🎨', title: 'Flagship Vector UI & Split Hero Card', desc: 'Replaced all emojis with crisp Lucide vector icons, Plus Jakarta Sans headings & blurred split spotlight Hero.' },
        { icon: '💿', title: 'Studio DSP Console & In-Player Queue', desc: 'Matte Studio Equalizer with Dolby Atmos & DTS:X badges + switch between Album Art & Up Next inside fullscreen player.' },
        { icon: '🔀', title: 'Spotify Controls & Library Hero', desc: 'Shuffle, Repeat, Sleep Timer, Quick Picks tiles & gradient Liked Songs header.' },
    ],
    '2.4.0': [
        { icon: '✨', title: 'Luxury Spotify × JioSaavn Redesign', desc: 'Frosted obsidian glass UI, Time Greeting + Quick Picks tiles, floating Play FABs & Spotify Liked Songs hero.' },
        { icon: '🔀', title: 'Shuffle, Repeat & Sleep Timer', desc: 'Full 5-button Spotify transport bar, Repeat One/Queue, Sleep Timer (15m/30m/60m), Share & live Dolby/DTS pill.' },
        { icon: '💥', title: 'High-Output Dolby Atmos & DTS:X', desc: 'Boosted 68Hz beat punch, makeup loudness gain & endless autoplay in your listening language.' },
    ],
    '2.3.2': [
        { icon: '💥', title: 'High-Output Dolby Atmos & DTS:X Engine', desc: 'Re-tuned 68Hz beat punch, makeup loudness boost, crisp vocal clarity & brickwall limiter for louder, distortion-free sound.' },
        { icon: '🔊', title: 'Zero-Glitch Audio & Endless Autoplay', desc: 'Instant AudioContext recovery across app switches + nonstop songs in your listening language.' },
    ],
    '2.3.1': [
        { icon: '🔊', title: 'Zero-Glitch Audio & App Switch Fix', desc: 'Fixed silent playback after switching apps or rapidly changing tracks, plus automatic stream quality fallback.' },
        { icon: '📻', title: 'Endless Language Radio Autoplay', desc: 'Music never stops at the end of a playlist — auto-queues fresh tracks in your listening language.' },
    ],
    '2.3.0': [
        { icon: '💌', title: 'Personal Welcome Note', desc: 'Logged-in users receive a personalized in-app Welcome Note & email greeting with their account name.' },
        { icon: '🎧', title: 'Dolby Atmos, DTS:X & 3D Logos', desc: 'Showcases authentic Dolby Atmos, DTS:X & 3D Spatial Audio badges and SoundWave features.' },
    ],
    '2.2.1': [
        { icon: '🆕', title: 'Complete Latest & Trending Feed', desc: 'Home Latest sections now pull official JioSaavn new trending albums, charts & releases.' },
        { icon: '💿', title: 'Full Movie & Star Catalog', desc: 'Searching movie names (like RRR, Peddi, Devara), heroes or directors now loads full album & top-songs tracklists.' },
        { icon: '🎶', title: 'Balanced Genre Search', desc: 'Improved Melody, Mass, Love & star+genre searches across all languages.' },
    ],
    '2.2.0': [
        { icon: '🎶', title: 'Genre & Mood Search', desc: 'Search "melody", "mass", "telugu mass songs", "telugu melody", or "love songs" to get curated playlists.' },
        { icon: '🏷️', title: 'Quick Genre Chips', desc: 'Tap instant genre & mood chips right inside the Search screen.' },
        { icon: '🕺', title: 'Heroes, Heroines & Directors', desc: 'Browse and search separate star collections across all 10 languages.' },
    ],
    '2.1.0': [
        { icon: '🕺', title: 'Heroes & Heroines Songs', desc: 'Separate Hero and Heroine song collections added for all 10 languages.' },
        { icon: '🎼', title: 'Music Directors Section', desc: 'Browse songs by top Music Directors (DSP, Thaman, Anirudh, AR Rahman, Pritam & more).' },
        { icon: '🔍', title: 'Search Any Hero or Star', desc: 'Type any Hero, Heroine, or Music Director name in Search to get their songs.' },
        { icon: '📱', title: 'Mobile Intro & Polish', desc: 'Fixed SoundWave splash animation clipping on mobile screens.' },
    ],
    '2.0.0': [
        { icon: '📅', title: 'Date-Wise Latest Songs', desc: 'Newest releases sorted by release date across all languages.' },
        { icon: '🕒', title: 'Recently Played & Suggestions', desc: 'Personalized Suggestions For You based on your listening.' },
    ],
};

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

    const features = RELEASE_NOTES[APP_VERSION] || [];

    return (
        <div className="pwa-toast" role="dialog" aria-label="SoundWave Update Notification">
            <div className="pwa-header">
                <div className="pwa-badge">{needRefresh ? `UPDATE v${APP_VERSION} READY` : `NEW IN v${APP_VERSION}`}</div>
                <button
                    className="pwa-x-btn"
                    onClick={() => (needRefresh ? setNeedRefresh(false) : dismissWhatsNew())}
                    aria-label="Close notification"
                >
                    ✕
                </button>
            </div>

            <div className="pwa-message">
                <span>
                    {needRefresh
                        ? `🎉 SoundWave v${APP_VERSION} Update Ready!`
                        : `🎉 What’s New in SoundWave v${APP_VERSION}`}
                </span>
                <span className="pwa-desc">
                    {needRefresh
                        ? `Update now to get these new v${APP_VERSION} features:`
                        : `New features added in this v${APP_VERSION} release:`}
                </span>
            </div>

            <ul className="pwa-features-list">
                {features.map((item, idx) => (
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
