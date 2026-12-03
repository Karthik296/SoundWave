import { createContext, useContext, useRef, useState, useCallback, useEffect } from 'react';
import { getSongStreamUrl } from '../services/saavnApi';
import { dolbyEngine, PRESETS } from '../services/audioEngine';
import { useMediaSession } from '../hooks/useMediaSession';

const PlayerContext = createContext(null);

export function PlayerProvider({ children }) {
    const audioRef = useRef(null);
    const getAudio = useCallback(() => {
        if (!audioRef.current) {
            const el = new Audio();
            el.crossOrigin = 'anonymous';
            el.volume = 0.8;
            el.setAttribute('playsinline', '');
            el.controls = true;
            audioRef.current = el;
        }
        return audioRef.current;
    }, []);

    const [currentSong, setCurrentSong] = useState(null);
    const [queue, setQueue] = useState([]);
    const [queueIndex, setQueueIndex] = useState(0);
    const [isPlaying, setIsPlaying] = useState(false);
    const [progress, setProgress] = useState(0);
    const [duration, setDuration] = useState(0);
    const [volume, setVolume] = useState(0.8);
    const [currentPreset, setCurrentPreset] = useState('dolby');
    const [eqBands, setEqBands] = useState([...PRESETS.dolby.bands]);
    const [dolbyEnabled, setDolbyEnabled] = useState(true);

    const engineInitRef = useRef(false);
    const isPlayingRef = useRef(false);
    const playNextRef = useRef(null);

    useEffect(() => {
        isPlayingRef.current = isPlaying;
    }, [isPlaying]);

    // Init Dolby engine on first user interaction, syncing active preset/EQ/toggle
    const initEngine = useCallback(() => {
        if (engineInitRef.current) return;
        const audio = getAudio();
        dolbyEngine.init(audio, {
            enabled: dolbyEnabled,
            presetKey: currentPreset,
            bands: eqBands,
            volume,
        });
        audio.volume = 1; // Master volume handled by dolbyEngine gainNode to prevent double attenuation
        engineInitRef.current = true;
    }, [getAudio, dolbyEnabled, currentPreset, eqBands, volume]);

    const playSong = useCallback((song, songQueue = [], index = 0) => {
        if (!song) return;
        const audio = getAudio();

        if (currentSong?.id === song.id) {
            dolbyEngine.resume();
            if (isPlaying) {
                audio.pause();
                setIsPlaying(false);
            } else {
                audio.play().then(() => setIsPlaying(true)).catch(console.error);
            }
            return;
        }

        const url = getSongStreamUrl(song);
        if (!url) { console.warn('No stream URL for:', song.name); return; }

        // Init engine & call play() synchronously inside tap gesture for iOS Safari
        initEngine();
        dolbyEngine.resume();

        audio.src = url;
        audio.play().then(() => setIsPlaying(true)).catch(console.error);
        setCurrentSong(song);
        if (songQueue.length) { setQueue(songQueue); setQueueIndex(index); }
    }, [getAudio, initEngine, currentSong, isPlaying]);

    const togglePlayPause = useCallback(() => {
        const audio = getAudio();
        dolbyEngine.resume();
        if (isPlaying) {
            audio.pause();
            setIsPlaying(false);
        } else {
            audio.play().then(() => setIsPlaying(true)).catch(console.error);
        }
    }, [getAudio, isPlaying]);

    const playNext = useCallback(() => {
        const next = queueIndex + 1;
        if (next < queue.length) { setQueueIndex(next); playSong(queue[next], queue, next); }
    }, [queue, queueIndex, playSong]);

    useEffect(() => {
        playNextRef.current = playNext;
    }, [playNext]);

    const playPrev = useCallback(() => {
        const audio = getAudio();
        if (audio.currentTime > 3) { audio.currentTime = 0; return; }
        const prev = queueIndex - 1;
        if (prev >= 0) { setQueueIndex(prev); playSong(queue[prev], queue, prev); }
    }, [getAudio, queue, queueIndex, playSong]);

    const seek = useCallback((time) => { getAudio().currentTime = time; }, [getAudio]);

    const changeVolume = useCallback((v) => {
        setVolume(v);
        if (engineInitRef.current) {
            dolbyEngine.setVolume(v);
        } else {
            getAudio().volume = v;
        }
    }, [getAudio]);

    const applyPreset = useCallback((presetKey) => {
        if (!PRESETS[presetKey]) return;
        setDolbyEnabled(true);
        dolbyEngine.setEnabled(true);
        dolbyEngine.applyPreset(presetKey);
        setCurrentPreset(presetKey);
        setEqBands([...PRESETS[presetKey].bands]);
    }, []);

    const setEqBand = useCallback((index, gain) => {
        setDolbyEnabled(true);
        dolbyEngine.setEnabled(true);
        dolbyEngine.setBand(index, gain);
        setEqBands(prev => {
            const next = [...prev];
            next[index] = gain;
            return next;
        });
        setCurrentPreset('custom');
    }, []);

    const toggleDolby = useCallback(() => {
        const next = !dolbyEnabled;
        setDolbyEnabled(next);
        dolbyEngine.setEnabled(next);
    }, [dolbyEnabled]);

    const addToQueue = useCallback((song) => {
        if (!song) return;
        setQueue(prev => [...prev, song]);
    }, []);

    const playNextQueue = useCallback((song) => {
        if (!song) return;
        setQueue(prev => {
            const next = [...prev];
            next.splice(queueIndex + 1, 0, song);
            return next;
        });
    }, [queueIndex]);

    // Audio element event listeners & background playback support
    useEffect(() => {
        const audio = getAudio();
        const onTimeUpdate = () => setProgress(audio.currentTime);
        const onDurationChange = () => setDuration(audio.duration);
        const onEnded = () => {
            setIsPlaying(false);
            if (playNextRef.current) playNextRef.current();
        };

        const handleVisibilityChange = () => {
            if (document.visibilityState === 'visible' && isPlayingRef.current) {
                dolbyEngine.resume();
            }
        };

        const handleBeforeUnload = () => {
            audio.pause();
        };

        audio.addEventListener('timeupdate', onTimeUpdate);
        audio.addEventListener('durationchange', onDurationChange);
        audio.addEventListener('ended', onEnded);
        document.addEventListener('visibilitychange', handleVisibilityChange);
        window.addEventListener('beforeunload', handleBeforeUnload);

        return () => {
            audio.removeEventListener('timeupdate', onTimeUpdate);
            audio.removeEventListener('durationchange', onDurationChange);
            audio.removeEventListener('ended', onEnded);
            document.removeEventListener('visibilitychange', handleVisibilityChange);
            window.removeEventListener('beforeunload', handleBeforeUnload);
        };
    }, [getAudio]);

    // MediaSession integration
    useMediaSession({ currentSong, isPlaying, togglePlayPause, playNext, playPrev });

    return (
        <PlayerContext.Provider value={{
            currentSong, isPlaying, progress, duration, volume, queue, queueIndex,
            playSong, togglePlayPause, playNext, playPrev, seek, changeVolume,
            addToQueue, playNextQueue,
            currentPreset, eqBands, applyPreset, setEqBand, dolbyEnabled, toggleDolby,
        }}>
            {children}
        </PlayerContext.Provider>
    );
}

// eslint-disable-next-line react-refresh/only-export-components
export function usePlayer() { return useContext(PlayerContext); }
