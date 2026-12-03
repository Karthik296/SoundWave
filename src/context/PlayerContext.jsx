import { createContext, useContext, useRef, useState, useCallback, useEffect } from 'react';
import { getSongStreamUrl } from '../services/saavnApi';
import { dolbyEngine, PRESETS } from '../services/audioEngine';
import { useMediaSession } from '../hooks/useMediaSession';

const PlayerContext = createContext(null);

const RECENT_KEY = 'soundwave_recently_played';
const PROFILE_KEY = 'soundwave_listening_profile';

function readStorageJson(key, fallback) {
    try {
        const raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : fallback;
    } catch {
        return fallback;
    }
}

function writeStorageJson(key, value) {
    try {
        localStorage.setItem(key, JSON.stringify(value));
    } catch {
        // ignore storage quota errors
    }
}

function detectSongMood(song) {
    const text = `${song?.name || ''} ${song?.album?.name || ''}`.toLowerCase();
    if (/love|prema|ishq|pyaar|heart|romance|kadhal|dil/.test(text)) return 'love';
    if (/party|dance|dj|club|remix|peppy|beat/.test(text)) return 'party';
    if (/sad|breakup|alone|cry|pain|miss|biraha/.test(text)) return 'sad';
    if (/devotional|bhakti|mantra|stotra|shiva|rama|krishna|sai|hanuman|aarti/.test(text)) return 'devotional';
    if (/mass|item|folk|jathara|dappu|kuthu/.test(text)) return 'mass';
    if (/melody|acoustic|unplugged|lofi|chill|soothing/.test(text)) return 'melody';
    return '';
}

function detectIos() {
    if (typeof navigator === 'undefined') return false;
    const ua = navigator.userAgent || '';
    return /iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

function setPlaybackAudioSession() {
    if (typeof navigator !== 'undefined' && 'audioSession' in navigator) {
        try {
            navigator.audioSession.type = 'playback';
        } catch {
            // ignore on browsers where audioSession is read-only
        }
    }
}

export function PlayerProvider({ children }) {
    const [isIos] = useState(() => detectIos());
    const audioRef = useRef(null);

    const [currentSong, setCurrentSong] = useState(null);
    const [queue, setQueue] = useState([]);
    const [queueIndex, setQueueIndex] = useState(0);
    const [isPlaying, setIsPlaying] = useState(false);
    const [progress, setProgress] = useState(0);
    const [duration, setDuration] = useState(0);
    const [volume, setVolume] = useState(0.8);
    const [currentPreset, setCurrentPreset] = useState('dolby');
    const [eqBands, setEqBands] = useState([...PRESETS.dolby.bands]);
    // On iOS Safari, native HTML5 <audio> plays reliably in background & lockscreen;
    // Web Audio createMediaElementSource can be suspended by iOS when leaving Safari.
    const [dolbyEnabled, setDolbyEnabled] = useState(() => !detectIos());
    const [recentlyPlayed, setRecentlyPlayed] = useState(() => readStorageJson(RECENT_KEY, []));
    const [listeningProfile, setListeningProfile] = useState(() =>
        readStorageJson(PROFILE_KEY, { languages: {}, artists: {}, moods: {} })
    );
    const [toastMessage, setToastMessage] = useState('');
    const toastTimerRef = useRef(null);

    const showToast = useCallback((msg) => {
        setToastMessage(msg);
        if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
        toastTimerRef.current = setTimeout(() => setToastMessage(''), 2200);
    }, []);

    const recordSongPlay = useCallback((song) => {
        if (!song?.id) return;

        setRecentlyPlayed(prev => {
            const entry = {
                id: song.id,
                name: song.name,
                album: song.album,
                year: song.year,
                language: song.language || '',
                music: song.music || '',
                artists: song.artists,
                image: song.image,
                downloadUrl: song.downloadUrl,
                playedAt: Date.now(),
            };
            const next = [entry, ...prev.filter(s => s.id !== song.id)].slice(0, 20);
            writeStorageJson(RECENT_KEY, next);
            return next;
        });

        setListeningProfile(prev => {
            const languages = { ...(prev.languages || {}) };
            const artists = { ...(prev.artists || {}) };
            const moods = { ...(prev.moods || {}) };

            const lang = (song.language || '').toLowerCase().trim();
            if (lang) languages[lang] = (languages[lang] || 0) + 1;

            const artist = song.artists?.primary?.[0]?.name?.trim();
            if (artist) artists[artist] = (artists[artist] || 0) + 1;

            const mood = detectSongMood(song);
            if (mood) moods[mood] = (moods[mood] || 0) + 1;

            const next = { languages, artists, moods };
            writeStorageJson(PROFILE_KEY, next);
            return next;
        });
    }, []);

    const engineInitRef = useRef(false);
    const isPlayingRef = useRef(false);
    const playNextRef = useRef(null);

    useEffect(() => {
        isPlayingRef.current = isPlaying;
    }, [isPlaying]);

    // Init Dolby/Spatial engine only when enabled (preserves native iOS background playback when OFF)
    const initEngine = useCallback(() => {
        const audio = audioRef.current;
        if (!audio || engineInitRef.current) return;

        const savedSrc = audio.src;
        const savedTime = audio.currentTime || 0;
        const wasPlaying = !audio.paused && Boolean(savedSrc);

        audio.crossOrigin = 'anonymous';
        dolbyEngine.init(audio, {
            enabled: true,
            presetKey: currentPreset,
            bands: eqBands,
            volume,
        });
        audio.volume = 1; // Master volume handled by dolbyEngine gainNode
        engineInitRef.current = true;
        dolbyEngine.resume();

        // iOS WebKit can mute an already-playing <audio> when MediaElementSource attaches mid-stream;
        // re-attaching src inside the user tap keeps the audio pipeline active and resumes at savedTime.
        if (isIos && savedSrc) {
            const onReady = () => {
                if (savedTime > 0 && isFinite(audio.duration)) {
                    try { audio.currentTime = Math.min(savedTime, audio.duration); } catch { /* ignore */ }
                }
            };
            audio.addEventListener('loadedmetadata', onReady, { once: true });
            audio.src = savedSrc;
            audio.load();
            if (wasPlaying) {
                audio.play().catch(console.error);
            }
        }
    }, [currentPreset, eqBands, volume, isIos]);

    const playSong = useCallback((song, songQueue = [], index = 0) => {
        const audio = audioRef.current;
        if (!song || !audio) return;

        setPlaybackAudioSession();

        if (currentSong?.id === song.id) {
            if (engineInitRef.current) dolbyEngine.resume();
            if (isPlaying) {
                audio.pause();
            } else {
                audio.play().catch(console.error);
            }
            return;
        }

        const url = getSongStreamUrl(song);
        if (!url) { console.warn('No stream URL for:', song.name); return; }

        if (dolbyEnabled) {
            initEngine();
            dolbyEngine.resume();
        } else {
            audio.volume = volume;
        }

        // Set src and call play() synchronously inside user tap gesture for iOS Safari
        audio.src = url;
        audio.play().catch(console.error);
        setCurrentSong(song);
        recordSongPlay(song);
        if (songQueue.length) { setQueue(songQueue); setQueueIndex(index); }
    }, [initEngine, currentSong, isPlaying, dolbyEnabled, volume, recordSongPlay]);

    const handleMediaPlay = useCallback(() => {
        const audio = audioRef.current;
        if (!audio) return;
        setPlaybackAudioSession();
        if (engineInitRef.current) dolbyEngine.resume();
        audio.play().catch(console.error);
    }, []);

    const handleMediaPause = useCallback(() => {
        const audio = audioRef.current;
        if (!audio) return;
        audio.pause();
    }, []);

    const togglePlayPause = useCallback(() => {
        const audio = audioRef.current;
        if (!audio) return;
        if (isPlaying) {
            handleMediaPause();
        } else {
            handleMediaPlay();
        }
    }, [isPlaying, handleMediaPause, handleMediaPlay]);

    const playNext = useCallback(() => {
        const next = queueIndex + 1;
        if (next < queue.length) { setQueueIndex(next); playSong(queue[next], queue, next); }
    }, [queue, queueIndex, playSong]);

    useEffect(() => {
        playNextRef.current = playNext;
    }, [playNext]);

    const playPrev = useCallback(() => {
        const audio = audioRef.current;
        if (!audio) return;
        if (audio.currentTime > 3) { audio.currentTime = 0; return; }
        const prev = queueIndex - 1;
        if (prev >= 0) { setQueueIndex(prev); playSong(queue[prev], queue, prev); }
    }, [queue, queueIndex, playSong]);

    const seek = useCallback((time) => {
        const audio = audioRef.current;
        if (audio) audio.currentTime = time;
    }, []);

    const changeVolume = useCallback((v) => {
        setVolume(v);
        if (engineInitRef.current) {
            dolbyEngine.setVolume(v);
        } else if (audioRef.current) {
            audioRef.current.volume = v;
        }
    }, []);

    const applyPreset = useCallback((presetKey) => {
        if (!PRESETS[presetKey]) return;
        setDolbyEnabled(true);
        if (!engineInitRef.current && audioRef.current?.src) {
            initEngine();
        }
        dolbyEngine.setEnabled(true);
        dolbyEngine.applyPreset(presetKey);
        setCurrentPreset(presetKey);
        setEqBands([...PRESETS[presetKey].bands]);
    }, [initEngine]);

    const setEqBand = useCallback((index, gain) => {
        setDolbyEnabled(true);
        if (!engineInitRef.current && audioRef.current?.src) {
            initEngine();
        }
        dolbyEngine.setEnabled(true);
        dolbyEngine.setBand(index, gain);
        setEqBands(prev => {
            const next = [...prev];
            next[index] = gain;
            return next;
        });
        setCurrentPreset('custom');
    }, [initEngine]);

    const toggleDolby = useCallback(() => {
        const next = !dolbyEnabled;
        setDolbyEnabled(next);
        if (next && !engineInitRef.current && audioRef.current?.src) {
            initEngine();
        }
        dolbyEngine.setEnabled(next);
    }, [dolbyEnabled, initEngine]);

    const addToQueue = useCallback((song) => {
        if (!song) return;
        if (!currentSong) {
            playSong(song, [song], 0);
            showToast(`Playing: ${song.name}`);
            return;
        }
        setQueue(prev => (prev.length ? [...prev, song] : [currentSong, song]));
        showToast(`Added to queue: ${song.name}`);
    }, [currentSong, playSong, showToast]);

    const playNextQueue = useCallback((song) => {
        if (!song) return;
        if (!currentSong) {
            playSong(song, [song], 0);
            showToast(`Playing: ${song.name}`);
            return;
        }
        setQueue(prev => {
            const base = prev.length ? [...prev] : [currentSong];
            const insertAt = Math.min(queueIndex + 1, base.length);
            base.splice(insertAt, 0, song);
            return base;
        });
        showToast(`Playing next: ${song.name}`);
    }, [currentSong, queueIndex, playSong, showToast]);

    const removeFromQueue = useCallback((idx) => {
        if (idx === queueIndex) return;
        setQueue(prev => prev.filter((_, i) => i !== idx));
        if (idx < queueIndex) {
            setQueueIndex(prev => Math.max(0, prev - 1));
        }
    }, [queueIndex]);

    const clearQueue = useCallback(() => {
        if (currentSong) {
            setQueue([currentSong]);
            setQueueIndex(0);
        } else {
            setQueue([]);
            setQueueIndex(0);
        }
        showToast('Queue cleared');
    }, [currentSong, showToast]);

    // Sync React state with native <audio> events (so lockscreen / Control Center stay in sync)
    useEffect(() => {
        const audio = audioRef.current;
        if (!audio) return;

        audio.volume = volume;
        setPlaybackAudioSession();

        const onPlay = () => setIsPlaying(true);
        const onPause = () => setIsPlaying(false);
        const onTimeUpdate = () => setProgress(audio.currentTime);
        const onDurationChange = () => setDuration(audio.duration);
        const onEnded = () => {
            setIsPlaying(false);
            if (playNextRef.current) playNextRef.current();
        };

        const handleVisibilityChange = () => {
            if (document.visibilityState === 'visible' && isPlayingRef.current && engineInitRef.current) {
                dolbyEngine.resume();
            }
        };

        audio.addEventListener('play', onPlay);
        audio.addEventListener('pause', onPause);
        audio.addEventListener('timeupdate', onTimeUpdate);
        audio.addEventListener('durationchange', onDurationChange);
        audio.addEventListener('ended', onEnded);
        document.addEventListener('visibilitychange', handleVisibilityChange);

        return () => {
            audio.removeEventListener('play', onPlay);
            audio.removeEventListener('pause', onPause);
            audio.removeEventListener('timeupdate', onTimeUpdate);
            audio.removeEventListener('durationchange', onDurationChange);
            audio.removeEventListener('ended', onEnded);
            document.removeEventListener('visibilitychange', handleVisibilityChange);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // MediaSession integration for iOS Lock Screen & Android Notification controls
    useMediaSession({
        currentSong,
        isPlaying,
        duration,
        progress,
        onPlay: handleMediaPlay,
        onPause: handleMediaPause,
        playNext,
        playPrev,
        onSeek: seek,
    });

    return (
        <PlayerContext.Provider value={{
            currentSong, isPlaying, progress, duration, volume, queue, queueIndex,
            playSong, togglePlayPause, playNext, playPrev, seek, changeVolume,
            addToQueue, playNextQueue, removeFromQueue, clearQueue, toastMessage,
            currentPreset, eqBands, applyPreset, setEqBand, dolbyEnabled, toggleDolby,
            isIos, recentlyPlayed, listeningProfile,
        }}>
            {/* Mounted DOM audio element with CORS enabled up-front so Web Audio EQ never taints mid-song */}
            <audio ref={audioRef} crossOrigin="anonymous" playsInline preload="auto" style={{ display: 'none' }} />
            {children}
        </PlayerContext.Provider>
    );
}

// eslint-disable-next-line react-refresh/only-export-components
export function usePlayer() { return useContext(PlayerContext); }
