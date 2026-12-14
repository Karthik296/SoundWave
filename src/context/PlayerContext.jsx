import { createContext, useContext, useRef, useState, useCallback, useEffect, useMemo } from 'react';
import { getAutoplaySongs, getSongStreamUrls } from '../services/saavnApi';
import { downloadSongFile } from '../services/downloadSong';
import { dolbyEngine, PRESETS } from '../services/audioEngine';
import { useMediaSession } from '../hooks/useMediaSession';

const PlayerContext = createContext(null);
const PlayerProgressContext = createContext({ progress: 0, duration: 0 });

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
    const [volume, setVolume] = useState(1.0);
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
    const [downloadingIds, setDownloadingIds] = useState([]);
    const downloadingRef = useRef(new Set());
    const [shuffle, setShuffle] = useState(false);
    const [repeatMode, setRepeatMode] = useState('off'); // 'off' | 'all' | 'one'
    const [sleepMinutes, setSleepMinutes] = useState(null);
    const sleepTimerRef = useRef(null);
    const shuffleRef = useRef(false);
    const repeatModeRef = useRef('off');

    const engineInitRef = useRef(false);
    const isPlayingRef = useRef(false);
    const playNextRef = useRef(null);
    const playSongRef = useRef(null);
    const currentSongRef = useRef(null);
    const queueRef = useRef([]);
    const queueIndexRef = useRef(0);
    const profileRef = useRef(listeningProfile);
    const recentRef = useRef(recentlyPlayed);
    const streamFallbackRef = useRef({ songId: null, urls: [], idx: 0 });
    const autoFetchPromiseRef = useRef(null);
    const lastProgressRef = useRef(0);

    useEffect(() => {
        currentSongRef.current = currentSong;
        queueRef.current = queue;
        queueIndexRef.current = queueIndex;
        profileRef.current = listeningProfile;
        recentRef.current = recentlyPlayed;
    }, [currentSong, queue, queueIndex, listeningProfile, recentlyPlayed]);

    useEffect(() => {
        isPlayingRef.current = isPlaying;
    }, [isPlaying]);

    useEffect(() => {
        shuffleRef.current = shuffle;
        repeatModeRef.current = repeatMode;
    }, [shuffle, repeatMode]);

    const showToast = useCallback((msg) => {
        setToastMessage(msg);
        if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
        toastTimerRef.current = setTimeout(() => setToastMessage(''), 2400);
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
        dolbyEngine.setPlaybackActive(true);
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

    const startAudioPlayback = useCallback((audio, resumeTime = 0) => {
        if (!audio) return;
        setPlaybackAudioSession();
        if (engineInitRef.current) {
            dolbyEngine.setPlaybackActive(true);
            dolbyEngine.resume();
        }
        const playPromise = audio.play();
        if (playPromise && typeof playPromise.then === 'function') {
            playPromise
                .then(() => {
                    if (resumeTime > 0 && isFinite(audio.duration) && Math.abs(audio.currentTime - resumeTime) > 1.5) {
                        try { audio.currentTime = Math.min(resumeTime, audio.duration); } catch { /* ignore */ }
                    }
                    if (engineInitRef.current) dolbyEngine.resume();
                })
                .catch((err) => {
                    if (err?.name === 'AbortError') return;
                    console.warn('Playback blocked or failed:', err);
                    setIsPlaying(false);
                });
        }
    }, []);

    const playSong = useCallback((song, songQueue = [], index = 0) => {
        const audio = audioRef.current;
        if (!song || !audio) return;

        setPlaybackAudioSession();

        // Same song tapped: toggle pause/play or recover evicted buffer after switching apps
        if (currentSongRef.current?.id === song.id) {
            if (engineInitRef.current) {
                dolbyEngine.setPlaybackActive(true);
                dolbyEngine.resume();
            }
            const bufferLost = !audio.currentSrc || Boolean(audio.error) || audio.networkState === 3;
            if (bufferLost) {
                const urls = getSongStreamUrls(song);
                if (urls.length) {
                    streamFallbackRef.current = { songId: song.id, urls, idx: 0 };
                    audio.src = urls[0];
                    audio.load();
                    startAudioPlayback(audio, lastProgressRef.current || 0);
                    return;
                }
            }
            if (!audio.paused) {
                audio.pause();
            } else {
                startAudioPlayback(audio);
            }
            return;
        }

        const urls = getSongStreamUrls(song);
        if (!urls.length) {
            console.warn('No stream URL for:', song.name);
            return;
        }

        streamFallbackRef.current = { songId: song.id, urls, idx: 0 };
        lastProgressRef.current = 0;

        if (dolbyEnabled) {
            initEngine();
            dolbyEngine.setPlaybackActive(true);
            dolbyEngine.resume();
        } else {
            if (engineInitRef.current) {
                dolbyEngine.setPlaybackActive(true);
                dolbyEngine.resume();
            }
            audio.volume = engineInitRef.current ? 1 : volume;
        }

        // Reset media element cleanly before playing next URL so rapid clicks never go silent
        try { audio.pause(); } catch { /* ignore */ }
        audio.src = urls[0];
        audio.load();
        startAudioPlayback(audio);

        currentSongRef.current = song;
        setCurrentSong(song);
        setProgress(0);
        recordSongPlay(song);

        if (songQueue.length) {
            queueRef.current = songQueue;
            queueIndexRef.current = index;
            setQueue(songQueue);
            setQueueIndex(index);
        } else {
            const single = [song];
            queueRef.current = single;
            queueIndexRef.current = 0;
            setQueue(single);
            setQueueIndex(0);
        }
    }, [initEngine, dolbyEnabled, volume, recordSongPlay, startAudioPlayback]);

    useEffect(() => {
        playSongRef.current = playSong;
    }, [playSong]);

    // Fetch & append fresh tracks in the user's listening language so playback never stops
    const appendAutoplayTracks = useCallback(async ({ autoAdvance = false, notify = false } = {}) => {
        if (autoFetchPromiseRef.current) {
            const pending = await autoFetchPromiseRef.current;
            if (autoAdvance && pending?.added > 0) {
                const latestQ = queueRef.current;
                const nextIdx = queueIndexRef.current + 1;
                if (nextIdx < latestQ.length) {
                    setQueueIndex(nextIdx);
                    playSongRef.current?.(latestQ[nextIdx], latestQ, nextIdx);
                }
            }
            return pending;
        }

        const promise = (async () => {
            try {
                const { songs, language } = await getAutoplaySongs({
                    currentSong: currentSongRef.current,
                    profile: profileRef.current,
                    recentlyPlayed: recentRef.current,
                    excludeIds: queueRef.current.map(s => s.id),
                    limit: 15,
                });

                if (!songs?.length) return { added: 0, language };

                const base = queueRef.current.length
                    ? queueRef.current
                    : (currentSongRef.current ? [currentSongRef.current] : []);
                const seen = new Set(base.map(s => s.id));
                const fresh = songs.filter(s => s?.id && !seen.has(s.id));
                if (!fresh.length) return { added: 0, language };

                const mergedQueue = [...base, ...fresh];
                queueRef.current = mergedQueue;
                setQueue(mergedQueue);

                if (notify && language) {
                    const label = language.charAt(0).toUpperCase() + language.slice(1);
                    showToast(`📻 Autoplay: More ${label} songs`);
                }

                if (autoAdvance) {
                    const nextIdx = queueIndexRef.current + 1;
                    if (nextIdx < mergedQueue.length) {
                        setQueueIndex(nextIdx);
                        playSongRef.current?.(mergedQueue[nextIdx], mergedQueue, nextIdx);
                    }
                }
                return { added: fresh.length, language };
            } catch (err) {
                console.warn('Autoplay fetch error:', err);
                return { added: 0, language: '' };
            } finally {
                autoFetchPromiseRef.current = null;
            }
        })();

        autoFetchPromiseRef.current = promise;
        return promise;
    }, [showToast]);

    // Proactively top up queue when nearing the end so background/locked transition stays seamless
    useEffect(() => {
        if (!currentSong) return;
        const remaining = queue.length - 1 - queueIndex;
        if (remaining <= 1) {
            appendAutoplayTracks({ autoAdvance: false, notify: false });
        }
    }, [currentSong, queueIndex, queue.length, appendAutoplayTracks]);

    const handleMediaPlay = useCallback(() => {
        const audio = audioRef.current;
        if (!audio) return;
        setPlaybackAudioSession();
        if (engineInitRef.current) {
            dolbyEngine.setPlaybackActive(true);
            dolbyEngine.resume();
        }
        const bufferLost = !audio.currentSrc || Boolean(audio.error) || audio.networkState === 3;
        if (bufferLost && currentSongRef.current) {
            const urls = getSongStreamUrls(currentSongRef.current);
            if (urls.length) {
                streamFallbackRef.current = { songId: currentSongRef.current.id, urls, idx: 0 };
                audio.src = urls[0];
                audio.load();
                startAudioPlayback(audio, lastProgressRef.current || 0);
                return;
            }
        }
        startAudioPlayback(audio);
    }, [startAudioPlayback]);

    const handleMediaPause = useCallback(() => {
        const audio = audioRef.current;
        if (!audio) return;
        if (engineInitRef.current) dolbyEngine.setPlaybackActive(false);
        audio.pause();
    }, []);

    const togglePlayPause = useCallback(() => {
        const audio = audioRef.current;
        if (!audio) return;
        if (!audio.paused) {
            handleMediaPause();
        } else {
            handleMediaPlay();
        }
    }, [handleMediaPause, handleMediaPlay]);

    const toggleShuffle = useCallback(() => {
        setShuffle(prev => {
            const next = !prev;
            shuffleRef.current = next;
            showToast(next ? '🔀 Shuffle ON' : '🔀 Shuffle OFF');
            return next;
        });
    }, [showToast]);

    const cycleRepeat = useCallback(() => {
        setRepeatMode(prev => {
            const next = prev === 'off' ? 'all' : prev === 'all' ? 'one' : 'off';
            repeatModeRef.current = next;
            const msg = next === 'one' ? '🔂 Repeat One' : next === 'all' ? '🔁 Repeat Queue' : '🔁 Repeat OFF';
            showToast(msg);
            return next;
        });
    }, [showToast]);

    const setSleepTimer = useCallback((minutes) => {
        if (sleepTimerRef.current) {
            clearTimeout(sleepTimerRef.current);
            sleepTimerRef.current = null;
        }
        if (!minutes) {
            setSleepMinutes(null);
            showToast('⏱️ Sleep timer turned off');
            return;
        }
        setSleepMinutes(minutes);
        showToast(`🌙 Sleep timer set for ${minutes} min`);
        sleepTimerRef.current = setTimeout(() => {
            const audio = audioRef.current;
            if (audio && !audio.paused) audio.pause();
            if (engineInitRef.current) dolbyEngine.setPlaybackActive(false);
            setSleepMinutes(null);
            showToast('🌙 Sleep timer paused music');
        }, minutes * 60 * 1000);
    }, [showToast]);

    const playNext = useCallback(() => {
        const currentQueue = queueRef.current;
        if (shuffleRef.current && currentQueue.length > 1) {
            const candidates = currentQueue
                .map((_, idx) => idx)
                .filter(idx => idx !== queueIndexRef.current);
            const randIdx = candidates[Math.floor(Math.random() * candidates.length)];
            setQueueIndex(randIdx);
            playSongRef.current?.(currentQueue[randIdx], currentQueue, randIdx);
            return;
        }

        const next = queueIndexRef.current + 1;
        if (next < currentQueue.length) {
            setQueueIndex(next);
            playSongRef.current?.(currentQueue[next], currentQueue, next);
            return;
        }

        if (repeatModeRef.current === 'all' && currentQueue.length > 0) {
            setQueueIndex(0);
            playSongRef.current?.(currentQueue[0], currentQueue, 0);
            return;
        }

        // End of queue reached: auto-load & play continuous songs in the user's listening language
        appendAutoplayTracks({ autoAdvance: true, notify: true });
    }, [appendAutoplayTracks]);

    useEffect(() => {
        playNextRef.current = playNext;
    }, [playNext]);

    const playPrev = useCallback(() => {
        const audio = audioRef.current;
        if (!audio) return;
        if (audio.currentTime > 3) { audio.currentTime = 0; return; }
        const prev = queueIndexRef.current - 1;
        if (prev >= 0) {
            setQueueIndex(prev);
            playSongRef.current?.(queueRef.current[prev], queueRef.current, prev);
        }
    }, []);

    const seek = useCallback((time) => {
        const audio = audioRef.current;
        if (audio) {
            audio.currentTime = time;
            lastProgressRef.current = time;
        }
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
        dolbyEngine.resume();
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
        dolbyEngine.resume();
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
        if (engineInitRef.current) dolbyEngine.resume();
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

    const downloadSong = useCallback(async (song) => {
        if (!song) return;
        const songKey = song.id || song.name;
        if (downloadingRef.current.has(songKey)) {
            showToast(`Already downloading: ${song.name}`);
            return;
        }
        downloadingRef.current.add(songKey);
        setDownloadingIds(prev => (prev.includes(songKey) ? prev : [...prev, songKey]));
        showToast(`Downloading "${song.name}"...`);
        try {
            const { quality } = await downloadSongFile(song);
            showToast(`Saved "${song.name}" (${quality})`);
        } catch (err) {
            console.warn('Download failed:', err);
            showToast(err?.message || 'Download failed for this track');
        } finally {
            downloadingRef.current.delete(songKey);
            setDownloadingIds(prev => prev.filter(id => id !== songKey));
        }
    }, [showToast]);

    // Sync React state with native <audio> events & keep AudioContext awake across app switches
    useEffect(() => {
        const audio = audioRef.current;
        if (!audio) return;

        audio.volume = volume;
        setPlaybackAudioSession();

        const wakeAudioEngine = () => {
            setPlaybackAudioSession();
            if (engineInitRef.current && dolbyEngine.ctx && dolbyEngine.ctx.state !== 'running') {
                dolbyEngine.resume();
            }
        };

        const onPlay = () => {
            setIsPlaying(true);
            wakeAudioEngine();
        };

        const onPlaying = () => {
            setIsPlaying(true);
            wakeAudioEngine();
        };

        const onPause = () => {
            setIsPlaying(false);
            if (engineInitRef.current) dolbyEngine.setPlaybackActive(false);
        };

        let lastUiTick = 0;
        const onTimeUpdate = () => {
            const now = audio.currentTime;
            lastProgressRef.current = now;
            // Self-heal if <audio> advances silently while AudioContext was suspended by OS
            if (!audio.paused && engineInitRef.current && dolbyEngine.ctx && dolbyEngine.ctx.state !== 'running') {
                dolbyEngine.resume();
            }
            // Save battery: pause React progress ticks in background and cap UI updates to ~1Hz
            if (document.visibilityState === 'hidden') return;
            if (Math.abs(now - lastUiTick) >= 0.9 || now === 0) {
                lastUiTick = now;
                setProgress(now);
            }
        };

        const onDurationChange = () => setDuration(audio.duration);

        const onEnded = () => {
            if (repeatModeRef.current === 'one') {
                audio.currentTime = 0;
                audio.play().catch(() => {});
                return;
            }
            setIsPlaying(false);
            if (playNextRef.current) playNextRef.current();
        };

        const onError = () => {
            const fb = streamFallbackRef.current;
            if (fb && fb.songId === currentSongRef.current?.id && fb.idx + 1 < fb.urls.length) {
                fb.idx += 1;
                audio.src = fb.urls[fb.idx];
                audio.load();
                audio.play().catch(() => {});
                return;
            }
            if (currentSongRef.current && queueRef.current.length > 0) {
                showToast('Stream failed — skipping to next song');
                playNextRef.current?.();
            }
        };

        const handleAppResume = () => {
            if (document.visibilityState === 'hidden') return;
            setPlaybackAudioSession();
            setProgress(audio.currentTime || 0);
            if (engineInitRef.current && (!audio.paused || isPlayingRef.current)) {
                dolbyEngine.setPlaybackActive(true);
                dolbyEngine.resume();
            }
        };

        audio.addEventListener('play', onPlay);
        audio.addEventListener('playing', onPlaying);
        audio.addEventListener('pause', onPause);
        audio.addEventListener('timeupdate', onTimeUpdate);
        audio.addEventListener('durationchange', onDurationChange);
        audio.addEventListener('ended', onEnded);
        audio.addEventListener('error', onError);
        document.addEventListener('visibilitychange', handleAppResume);
        window.addEventListener('focus', handleAppResume);
        window.addEventListener('pageshow', handleAppResume);
        document.addEventListener('pointerdown', wakeAudioEngine, { passive: true });

        return () => {
            audio.removeEventListener('play', onPlay);
            audio.removeEventListener('playing', onPlaying);
            audio.removeEventListener('pause', onPause);
            audio.removeEventListener('timeupdate', onTimeUpdate);
            audio.removeEventListener('durationchange', onDurationChange);
            audio.removeEventListener('ended', onEnded);
            audio.removeEventListener('error', onError);
            document.removeEventListener('visibilitychange', handleAppResume);
            window.removeEventListener('focus', handleAppResume);
            window.removeEventListener('pageshow', handleAppResume);
            document.removeEventListener('pointerdown', wakeAudioEngine);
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

    const playerContextValue = useMemo(() => ({
        currentSong, isPlaying, volume, queue, queueIndex,
        playSong, togglePlayPause, playNext, playPrev, seek, changeVolume,
        addToQueue, playNextQueue, removeFromQueue, clearQueue, toastMessage,
        currentPreset, eqBands, applyPreset, setEqBand, dolbyEnabled, toggleDolby,
        shuffle, toggleShuffle, repeatMode, cycleRepeat, sleepMinutes, setSleepTimer,
        isIos, recentlyPlayed, listeningProfile, downloadSong, downloadingIds,
    }), [
        currentSong, isPlaying, volume, queue, queueIndex,
        playSong, togglePlayPause, playNext, playPrev, seek, changeVolume,
        addToQueue, playNextQueue, removeFromQueue, clearQueue, toastMessage,
        currentPreset, eqBands, applyPreset, setEqBand, dolbyEnabled, toggleDolby,
        shuffle, toggleShuffle, repeatMode, cycleRepeat, sleepMinutes, setSleepTimer,
        isIos, recentlyPlayed, listeningProfile, downloadSong, downloadingIds,
    ]);

    const progressContextValue = useMemo(() => ({
        progress, duration,
    }), [progress, duration]);

    return (
        <PlayerContext.Provider value={playerContextValue}>
            <PlayerProgressContext.Provider value={progressContextValue}>
                {/* Mounted DOM audio element with CORS enabled up-front so Web Audio EQ never taints mid-song */}
                <audio ref={audioRef} crossOrigin="anonymous" playsInline preload="auto" style={{ display: 'none' }} />
                {children}
            </PlayerProgressContext.Provider>
        </PlayerContext.Provider>
    );
}

// eslint-disable-next-line react-refresh/only-export-components
export function usePlayer() { return useContext(PlayerContext); }

// eslint-disable-next-line react-refresh/only-export-components
export function usePlayerProgress() { return useContext(PlayerProgressContext); }
