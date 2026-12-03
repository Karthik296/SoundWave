import { useEffect } from 'react';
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
  // Update metadata & action handlers whenever song changes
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
      onSeek(Math.max(0, progress - (details.seekOffset || 10)));
    } : null);
    safeSetHandler('seekforward', onSeek ? (details) => {
      onSeek(Math.min(duration || progress + 10, progress + (details.seekOffset || 10)));
    } : null);
  }, [currentSong, onPlay, onPause, playNext, playPrev, onSeek, duration, progress]);

  // Keep playbackState in sync
  useEffect(() => {
    if (!('mediaSession' in navigator) || !currentSong) return;
    navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused';
  }, [currentSong, isPlaying]);

  // Keep lockscreen scrub bar position in sync
  useEffect(() => {
    if (!('mediaSession' in navigator) || !currentSong || !duration || isNaN(duration)) return;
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
