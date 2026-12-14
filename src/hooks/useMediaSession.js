import { useEffect, useRef } from 'react';
import { getSongImage } from '../services/saavnApi';

export function useMediaSession({
  currentSong,
  isPlaying,
  duration = 0,
  progress = 0,
  onPlay,
  onPause,
  playNext,
  playPrev,
  onSeek,
} = {}) {
  const progressRef = useRef(progress);
  const durationRef = useRef(duration);
  const lastPosSyncRef = useRef(0);

  useEffect(() => {
    progressRef.current = progress;
    durationRef.current = duration;
  }, [progress, duration]);

  // Update metadata & action handlers ONLY when song or handler callbacks change (never on every progress tick)
  useEffect(() => {
    if (!('mediaSession' in navigator) || !currentSong) return;

    const artwork = [
      { src: getSongImage(currentSong, 'small'), sizes: '50x50' },
      { src: getSongImage(currentSong, 'medium'), sizes: '150x150' },
      { src: getSongImage(currentSong, 'high'), sizes: '500x500' },
    ]
      .filter(a => Boolean(a.src))
      .map(a => ({
        ...a,
        type: a.src.endsWith('.png') ? 'image/png' : 'image/jpeg',
      }));

    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: currentSong.name || 'SoundWave',
        artist: currentSong.artists?.primary?.map(a => a.name).join(', ') || 'Unknown Artist',
        album: currentSong.album?.name || 'SoundWave',
        artwork,
      });
    } catch (err) {
      console.warn('MediaMetadata error:', err);
    }

    const safeSetHandler = (action, handler) => {
      try {
        navigator.mediaSession.setActionHandler(action, handler || null);
      } catch {
        // unsupported MediaSession action on this browser
      }
    };

    safeSetHandler('play', onPlay);
    safeSetHandler('pause', onPause);
    safeSetHandler('nexttrack', playNext);
    safeSetHandler('previoustrack', playPrev);
    safeSetHandler('seekto', onSeek ? (details) => {
      if (typeof details.seekTime === 'number') onSeek(details.seekTime);
    } : null);
    safeSetHandler('seekbackward', onSeek ? (details) => {
      onSeek(Math.max(0, (progressRef.current || 0) - (details.seekOffset || 10)));
    } : null);
    safeSetHandler('seekforward', onSeek ? (details) => {
      const cur = progressRef.current || 0;
      const dur = durationRef.current || cur + 10;
      onSeek(Math.min(dur, cur + (details.seekOffset || 10)));
    } : null);
  }, [currentSong, onPlay, onPause, playNext, playPrev, onSeek]);

  // Keep playbackState in sync
  useEffect(() => {
    if (!('mediaSession' in navigator) || !currentSong) return;
    navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused';
  }, [currentSong, isPlaying]);

  // Keep lockscreen scrub bar position in sync (throttled to avoid OS MediaSession thrashing)
  useEffect(() => {
    if (!('mediaSession' in navigator) || !currentSong || !duration || isNaN(duration)) return;
    const now = Date.now();
    if (now - lastPosSyncRef.current < 1500 && Math.abs(progress - duration) > 1) return;
    lastPosSyncRef.current = now;

    if (typeof navigator.mediaSession.setPositionState === 'function') {
      try {
        navigator.mediaSession.setPositionState({
          duration,
          playbackRate: 1,
          position: Math.min(Math.max(0, progress || 0), duration),
        });
      } catch {
        // ignore invalid position state
      }
    }
  }, [currentSong, duration, progress]);
}
