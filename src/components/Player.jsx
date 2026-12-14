import { usePlayer } from '../context/PlayerContext';
import { useAuth } from '../context/AuthContext';
import { db } from '../services/firebase';
import { doc, updateDoc, arrayUnion, setDoc, getDoc } from 'firebase/firestore';
import { getSongImage } from '../services/saavnApi';
import { PRESETS } from '../services/audioEngine';
import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import Equalizer from './Equalizer';
import SpatialAudioController from './SpatialAudioController';
import './Player.css';

function formatTime(s) {
    if (!s || isNaN(s)) return '0:00';
    const m = Math.floor(s / 60);
    const sec = Math.floor(s % 60).toString().padStart(2, '0');
    return `${m}:${sec}`;
}

export default function Player() {
    const {
        currentSong, isPlaying, progress, duration, volume, queue, queueIndex,
        togglePlayPause, playNext, playPrev, seek, changeVolume, playSong,
        dolbyEnabled, removeFromQueue, clearQueue, toastMessage,
        currentPreset, shuffle, toggleShuffle, repeatMode, cycleRepeat,
        sleepMinutes, setSleepTimer,
    } = usePlayer();
    const { user } = useAuth();
    const navigate = useNavigate();
    const [liked, setLiked] = useState(false);
    const [showEq, setShowEq] = useState(false);
    const [showQueue, setShowQueue] = useState(false);
    const [showSpatial, setShowSpatial] = useState(false);
    const [isExpanded, setIsExpanded] = useState(false);

    useEffect(() => {
        if (!user || !currentSong) return;
        getDoc(doc(db, 'users', user.uid))
            .then(snap => {
                const songs = snap.data()?.likedSongs || [];
                setLiked(songs.some(s => s.id === currentSong.id));
            })
            .catch(err => console.warn('Failed to load liked status:', err));
    }, [currentSong, user]);

    const effectiveLiked = Boolean(user && currentSong && liked);

    const toggleLike = async () => {
        if (!user || !currentSong) {
            if (!user) navigate('/login');
            return;
        }
        try {
            const ref = doc(db, 'users', user.uid);
            const songData = {
                id: currentSong.id,
                name: currentSong.name,
                image: getSongImage(currentSong, 'medium'),
                artist: currentSong.artists?.primary?.[0]?.name || '',
            };
            if (effectiveLiked) {
                const snap = await getDoc(ref);
                const existing = snap.data()?.likedSongs || [];
                const updated = existing.filter(s => s.id !== currentSong.id);
                await setDoc(ref, { likedSongs: updated }, { merge: true });
                setLiked(false);
            } else {
                await setDoc(ref, { likedSongs: [] }, { merge: true }).catch(() => {});
                await updateDoc(ref, { likedSongs: arrayUnion(songData) });
                setLiked(true);
            }
        } catch (err) {
            console.warn('Failed to update liked songs:', err);
        }
    };

    const cycleSleepTimer = () => {
        const steps = [null, 15, 30, 60];
        const idx = steps.indexOf(sleepMinutes);
        const next = steps[(idx + 1) % steps.length];
        setSleepTimer(next);
    };

    const handleShare = async () => {
        if (!currentSong) return;
        const shareText = `🎧 Listening to "${currentSong.name}" on SoundWave`;
        if (navigator.share) {
            try {
                await navigator.share({ title: currentSong.name, text: shareText, url: window.location.href });
                return;
            } catch {
                // ignore cancel
            }
        }
        try {
            await navigator.clipboard?.writeText(shareText);
        } catch {
            // ignore clipboard error
        }
    };

    if (!currentSong) return (
        <div className="player player--empty">
            <span>🎵 Select a song to start playing in Dolby Atmos &amp; DTS:X</span>
        </div>
    );

    const image = getSongImage(currentSong, 'medium');
    const artistName = currentSong.artists?.primary?.map(a => a.name).join(', ') || 'Unknown Artist';
    const primaryArtistId = currentSong.artists?.primary?.[0]?.id;
    const albumId = currentSong.album?.id;
    const pct = duration ? Math.min(100, (progress / duration) * 100) : 0;
    const activePresetLabel = dolbyEnabled
        ? (PRESETS[currentPreset]?.label || '🎧 Dolby Atmos')
        : 'Audio Bypass';

    return (
        <>
            {showEq && createPortal(<Equalizer onClose={() => setShowEq(false)} />, document.body)}
            {showSpatial && createPortal(<SpatialAudioController onClose={() => setShowSpatial(false)} />, document.body)}

            {toastMessage && createPortal(
                <div className="queue-toast">{toastMessage}</div>,
                document.body
            )}

            {showQueue && createPortal(
                <div className="queue-panel">
                    <div className="queue-header">
                        <h3>Up Next ({queue.length})</h3>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            {queue.length > 1 && (
                                <button className="queue-clear-btn" onClick={clearQueue}>Clear</button>
                            )}
                            <button className="queue-close-btn" onClick={() => setShowQueue(false)}>×</button>
                        </div>
                    </div>
                    <div className="queue-list">
                        {queue.map((s, idx) => (
                            <div
                                key={`q-${s.id}-${idx}`}
                                className={`queue-item ${idx === queueIndex ? 'playing' : ''}`}
                                onClick={() => playSong(s, queue, idx)}
                            >
                                <img src={getSongImage(s, 'small')} alt="" />
                                <div className="queue-item-info">
                                    <div className="queue-item-name">{s.name}</div>
                                    <div className="queue-item-artist">{s.artists?.primary?.map(a => a.name).join(', ')}</div>
                                </div>
                                {idx === queueIndex ? (
                                    <div className="queue-playing-icon">🎵</div>
                                ) : (
                                    <button
                                        className="queue-remove-btn"
                                        onClick={(e) => { e.stopPropagation(); removeFromQueue(idx); }}
                                        title="Remove from queue"
                                    >
                                        ×
                                    </button>
                                )}
                            </div>
                        ))}
                        {queue.length === 0 && <div className="queue-empty">Queue is empty</div>}
                    </div>
                </div>,
                document.body
            )}

            <div
                className={`player ${isExpanded ? 'player--expanded' : ''} ${isPlaying ? 'playing' : ''}`}
                style={isExpanded && image ? {
                    backgroundImage: `url(${getSongImage(currentSong, 'high')})`,
                    backgroundSize: 'cover',
                    backgroundPosition: 'center',
                    backgroundRepeat: 'no-repeat'
                } : {}}
            >
                {/* ── EXPANDED (FULL-SCREEN LUXURY VIEW) ── */}
                {isExpanded && (
                    <>
                        <div className="player-bg-overlay" />

                        <div className="player-expanded-layout">
                            <div className="expanded-topbar">
                                <button
                                    className="minimize-btn"
                                    onClick={() => setIsExpanded(false)}
                                    title="Minimize"
                                >▼</button>
                                <div className="expanded-topbar-center">
                                    <span className="expanded-topbar-label">Now Playing</span>
                                    {currentSong.album?.name && (
                                        <span className="expanded-topbar-sub">{currentSong.album.name}</span>
                                    )}
                                </div>
                                <button
                                    className={`expanded-quality-pill ${dolbyEnabled ? 'active' : ''}`}
                                    onClick={() => setShowEq(true)}
                                    title="Open Equalizer & Audio Engine"
                                >
                                    {activePresetLabel}
                                </button>
                            </div>

                            <div className="expanded-cover-wrap">
                                {image
                                    ? <img
                                        src={getSongImage(currentSong, 'high')}
                                        alt={currentSong.name}
                                        className={`expanded-cover-img ${isPlaying ? 'playing' : ''}`}
                                      />
                                    : <div className="expanded-cover-placeholder">🎵</div>
                                }
                            </div>

                            <div className="expanded-song-info">
                                <div className="expanded-song-text">
                                    <div
                                        className="expanded-song-name"
                                        onClick={() => {
                                            if (albumId) {
                                                setIsExpanded(false);
                                                navigate(`/album/${albumId}`);
                                            }
                                        }}
                                        style={{ cursor: albumId ? 'pointer' : 'default' }}
                                    >
                                        {currentSong.name}
                                    </div>
                                    <div
                                        className="expanded-song-artist"
                                        onClick={() => {
                                            if (primaryArtistId) {
                                                setIsExpanded(false);
                                                navigate(`/artist/${primaryArtistId}`);
                                            }
                                        }}
                                        style={{ cursor: primaryArtistId ? 'pointer' : 'default' }}
                                    >
                                        {artistName}
                                    </div>
                                </div>
                                <button
                                    className={`like-btn exp-like ${effectiveLiked ? 'liked' : ''}`}
                                    onClick={toggleLike}
                                    title={effectiveLiked ? 'Unlike' : 'Like'}
                                >{effectiveLiked ? '♥' : '♡'}</button>
                            </div>

                            <div className="expanded-progress">
                                <span className="time-label">{formatTime(progress)}</span>
                                <div
                                    className="progress-track"
                                    onClick={e => {
                                        const rect = e.currentTarget.getBoundingClientRect();
                                        seek((e.clientX - rect.left) / rect.width * duration);
                                    }}
                                >
                                    <div className="progress-fill" style={{ width: `${pct}%` }} />
                                    <div className="progress-thumb" style={{ left: `${pct}%` }} />
                                </div>
                                <span className="time-label">{formatTime(duration)}</span>
                            </div>

                            <div className="expanded-controls">
                                <button
                                    className={`ctrl-btn ctrl-btn--mode ${shuffle ? 'active' : ''}`}
                                    onClick={toggleShuffle}
                                    title="Shuffle"
                                >🔀</button>
                                <button className="ctrl-btn" onClick={playPrev} title="Previous">⏮</button>
                                <button className="ctrl-btn play-btn" onClick={togglePlayPause}>
                                    {isPlaying ? '⏸' : '▶'}
                                </button>
                                <button className="ctrl-btn" onClick={playNext} title="Next">⏭</button>
                                <button
                                    className={`ctrl-btn ctrl-btn--mode ${repeatMode !== 'off' ? 'active' : ''}`}
                                    onClick={cycleRepeat}
                                    title="Repeat"
                                >{repeatMode === 'one' ? '🔂' : '🔁'}</button>
                            </div>

                            <div className="expanded-accessories">
                                <button
                                    className={`queue-toggle-btn ${showQueue ? 'active' : ''}`}
                                    onClick={() => setShowQueue(!showQueue)}
                                    title="Queue"
                                >☰</button>

                                <button
                                    className={`dolby-btn ${dolbyEnabled ? 'active' : ''}`}
                                    onClick={() => setShowEq(true)}
                                    title="SoundWave HD Audio Enhancer"
                                    style={{ background: 'none', border: 'none', color: dolbyEnabled ? '#1db954' : '#b3b3b3', fontSize: '1.15rem', cursor: 'pointer', padding: '0 6px' }}
                                >🎛️</button>

                                <button
                                    className="spatial-toggle-btn"
                                    onClick={() => setShowSpatial(true)}
                                    title="3D Spatial Audio"
                                    style={{ background: 'none', border: 'none', color: '#00bfff', fontSize: '1.05rem', fontWeight: 700, cursor: 'pointer', padding: '0 6px', textShadow: '0 0 6px rgba(0,191,255,0.5)' }}
                                >🎧 3D</button>

                                <button
                                    className={`sleep-timer-btn ${sleepMinutes ? 'active' : ''}`}
                                    onClick={cycleSleepTimer}
                                    title="Sleep Timer"
                                >
                                    ⏱️{sleepMinutes ? `${sleepMinutes}m` : ''}
                                </button>

                                <button
                                    className="share-song-btn"
                                    onClick={handleShare}
                                    title="Share Song"
                                >📤</button>

                                <div className="expanded-volume">
                                    <span className="vol-icon">{volume === 0 ? '🔇' : volume < 0.5 ? '🔉' : '🔊'}</span>
                                    <input
                                        type="range" min="0" max="1" step="0.01"
                                        value={volume}
                                        className="vol-slider"
                                        onChange={e => changeVolume(parseFloat(e.target.value))}
                                    />
                                </div>
                            </div>
                        </div>
                    </>
                )}

                {/* ── MINI BAR ── */}
                {!isExpanded && (
                    <div
                        className="player-main-bar"
                        onClick={(e) => {
                            if (e.target.closest('.player-center') || e.target.closest('.player-right') || e.target.closest('.like-btn')) return;
                            setIsExpanded(true);
                        }}
                        style={{ cursor: 'pointer' }}
                    >
                        <div className="player-info">
                            <div className="player-img">
                                {image ? <img src={image} alt={currentSong.name} /> : <div className="player-img-placeholder">🎵</div>}
                            </div>
                            <div className="player-meta">
                                <div className="player-song-name">{currentSong.name}</div>
                                <div className="player-artist">{artistName}</div>
                            </div>
                            <button
                                className={`like-btn ${effectiveLiked ? 'liked' : ''}`}
                                onClick={(e) => { e.stopPropagation(); toggleLike(); }}
                                title={effectiveLiked ? 'Unlike' : 'Like'}
                            >{effectiveLiked ? '♥' : '♡'}</button>
                        </div>

                        <div className="player-center">
                            <div className="player-controls">
                                <button
                                    className={`ctrl-btn ctrl-btn--extra ${shuffle ? 'active' : ''}`}
                                    onClick={(e) => { e.stopPropagation(); toggleShuffle(); }}
                                    title="Shuffle"
                                >🔀</button>
                                <button className="ctrl-btn" onClick={playPrev} title="Previous">⏮</button>
                                <button className="ctrl-btn play-btn" onClick={(e) => { e.stopPropagation(); togglePlayPause(); }}>
                                    {isPlaying ? '⏸' : '▶'}
                                </button>
                                <button className="ctrl-btn" onClick={playNext} title="Next">⏭</button>
                                <button
                                    className={`ctrl-btn ctrl-btn--extra ${repeatMode !== 'off' ? 'active' : ''}`}
                                    onClick={(e) => { e.stopPropagation(); cycleRepeat(); }}
                                    title="Repeat"
                                >{repeatMode === 'one' ? '🔂' : '🔁'}</button>
                            </div>
                            <div className="player-progress">
                                <span className="time-label">{formatTime(progress)}</span>
                                <div
                                    className="progress-track"
                                    onClick={e => {
                                        e.stopPropagation();
                                        const rect = e.currentTarget.getBoundingClientRect();
                                        seek((e.clientX - rect.left) / rect.width * duration);
                                    }}
                                >
                                    <div className="progress-fill" style={{ width: `${pct}%` }} />
                                    <div className="progress-thumb" style={{ left: `${pct}%` }} />
                                </div>
                                <span className="time-label">{formatTime(duration)}</span>
                            </div>
                        </div>

                        <div className="player-right">
                            <button
                                className={`mini-preset-pill ${dolbyEnabled ? 'active' : ''}`}
                                onClick={(e) => { e.stopPropagation(); setShowEq(true); }}
                                title="Audio Engine & Equalizer"
                            >
                                {activePresetLabel}
                            </button>

                            <button
                                className={`queue-toggle-btn ${showQueue ? 'active' : ''}`}
                                onClick={(e) => { e.stopPropagation(); setShowQueue(!showQueue); }}
                                title="Queue"
                            >☰</button>

                            <button
                                className="spatial-toggle-btn"
                                onClick={(e) => { e.stopPropagation(); setShowSpatial(true); }}
                                title="Interactive 3D Spatial Audio Controller"
                                style={{ background: 'none', border: 'none', color: '#00bfff', fontSize: '0.95rem', fontWeight: 700, cursor: 'pointer', padding: '0 6px', textShadow: '0 0 6px rgba(0,191,255,0.45)' }}
                            >🎧 3D</button>

                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <span className="vol-icon">{volume === 0 ? '🔇' : volume < 0.5 ? '🔉' : '🔊'}</span>
                                <input
                                    type="range" min="0" max="1" step="0.01"
                                    value={volume}
                                    className="vol-slider"
                                    onChange={e => changeVolume(parseFloat(e.target.value))}
                                    onClick={e => e.stopPropagation()}
                                />
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </>
    );
}
