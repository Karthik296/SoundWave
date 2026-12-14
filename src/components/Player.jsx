import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import {
    Play, Pause, SkipBack, SkipForward, Shuffle, Repeat, Repeat1,
    Heart, ListMusic, SlidersHorizontal, Headphones, Timer, Share2,
    Volume2, Volume1, VolumeX, ChevronDown, Music2, X, Infinity as InfinityIcon,
} from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { useAuth } from '../context/AuthContext';
import { db } from '../services/firebase';
import { doc, updateDoc, arrayUnion, setDoc, getDoc } from 'firebase/firestore';
import { getSongImage } from '../services/saavnApi';
import { PRESETS } from '../services/audioEngine';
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
    const [expandedView, setExpandedView] = useState('cover'); // 'cover' | 'credits' | 'queue'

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
        const shareText = `Listening to "${currentSong.name}" on SoundWave`;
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

    const renderVolumeIcon = () => {
        if (volume === 0) return <VolumeX size={17} />;
        if (volume < 0.5) return <Volume1 size={17} />;
        return <Volume2 size={17} />;
    };

    if (!currentSong) return (
        <div className="player player--empty">
            <Headphones size={16} style={{ marginRight: 8, color: '#ff375f' }} />
            <span>Select any track to stream in Dolby Atmos &amp; DTS:X</span>
        </div>
    );

    const image = getSongImage(currentSong, 'medium');
    const artistName = currentSong.artists?.primary?.map(a => a.name).join(', ') || 'Unknown Artist';
    const primaryArtistId = currentSong.artists?.primary?.[0]?.id;
    const albumId = currentSong.album?.id;
    const pct = duration ? Math.min(100, (progress / duration) * 100) : 0;
    const rawPreset = PRESETS[currentPreset]?.label || 'Dolby Atmos';
    const activePresetText = dolbyEnabled ? rawPreset.replace(/^[^\w\s]+/, '').trim() : 'Bypass';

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
                            <button className="queue-close-btn" onClick={() => setShowQueue(false)} aria-label="Close queue">
                                <X size={16} />
                            </button>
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
                                    <div className="queue-playing-icon"><Music2 size={16} /></div>
                                ) : (
                                    <button
                                        className="queue-remove-btn"
                                        onClick={(e) => { e.stopPropagation(); removeFromQueue(idx); }}
                                        title="Remove from queue"
                                    >
                                        <X size={14} />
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
                            <div className="apple-grabber" aria-hidden="true" />
                            <div className="expanded-topbar">
                                <button
                                    className="minimize-btn"
                                    onClick={() => setIsExpanded(false)}
                                    title="Minimize"
                                    aria-label="Minimize player"
                                >
                                    <ChevronDown size={20} />
                                </button>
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
                                    <SlidersHorizontal size={11} />
                                    <span>{activePresetText}</span>
                                </button>
                            </div>

                            <div className="expanded-view-switch">
                                <button
                                    className={`exp-tab-btn ${expandedView === 'cover' ? 'active' : ''}`}
                                    onClick={() => setExpandedView('cover')}
                                >
                                    Now Playing
                                </button>
                                <button
                                    className={`exp-tab-btn ${expandedView === 'credits' ? 'active' : ''}`}
                                    onClick={() => setExpandedView('credits')}
                                >
                                    Credits
                                </button>
                                <button
                                    className={`exp-tab-btn ${expandedView === 'queue' ? 'active' : ''}`}
                                    onClick={() => setExpandedView('queue')}
                                >
                                    Playing Next ({queue.length})
                                </button>
                            </div>

                            {expandedView === 'cover' ? (
                                <div className="expanded-cover-wrap">
                                    {image
                                        ? <img
                                            src={getSongImage(currentSong, 'high')}
                                            alt={currentSong.name}
                                            className={`expanded-cover-img ${isPlaying ? 'playing' : ''}`}
                                          />
                                        : <div className="expanded-cover-placeholder"><Music2 size={64} /></div>
                                    }
                                </div>
                            ) : expandedView === 'credits' ? (
                                <div className="expanded-credits-card">
                                    <div className="credits-card-head">
                                        <span className="credits-card-badge">Track Info &amp; Credits</span>
                                        <span className="credits-card-audio">
                                            {dolbyEnabled ? activePresetText : 'Lossless Stereo'}
                                        </span>
                                    </div>
                                    <div className="credits-row">
                                        <span className="credits-label">Album / Film</span>
                                        <span className="credits-value">{currentSong.album?.name || 'Single Release'}</span>
                                    </div>
                                    <div className="credits-row">
                                        <span className="credits-label">Artists</span>
                                        <span className="credits-value">
                                            {currentSong.artists?.primary?.map(a => a.name).join(', ') || 'SoundWave Artist'}
                                        </span>
                                    </div>
                                    {currentSong.music && (
                                        <div className="credits-row">
                                            <span className="credits-label">Composer</span>
                                            <span className="credits-value">{currentSong.music}</span>
                                        </div>
                                    )}
                                    {currentSong.starring && (
                                        <div className="credits-row">
                                            <span className="credits-label">Starring</span>
                                            <span className="credits-value">{currentSong.starring}</span>
                                        </div>
                                    )}
                                    <div className="credits-row">
                                        <span className="credits-label">Release</span>
                                        <span className="credits-value">
                                            {[currentSong.language, currentSong.year].filter(Boolean).join(' · ') || 'Hi-Res Catalog'}
                                        </span>
                                    </div>
                                </div>
                            ) : (
                                <div className="expanded-queue-card">
                                    <div className="autoplay-banner">
                                        <span className="autoplay-pill">
                                            <InfinityIcon size={14} /> Autoplay On
                                        </span>
                                        <span className="autoplay-sub">
                                            Similar tracks in {currentSong.language || 'your language'}
                                        </span>
                                    </div>
                                    {queue.map((s, idx) => (
                                        <div
                                            key={`exp-q-${s.id}-${idx}`}
                                            className={`queue-item ${idx === queueIndex ? 'playing' : ''}`}
                                            onClick={() => playSong(s, queue, idx)}
                                        >
                                            <img src={getSongImage(s, 'small')} alt="" />
                                            <div className="queue-item-info">
                                                <div className="queue-item-name">{s.name}</div>
                                                <div className="queue-item-artist">{s.artists?.primary?.map(a => a.name).join(', ')}</div>
                                            </div>
                                            {idx === queueIndex ? (
                                                <div className="queue-playing-icon"><Music2 size={15} /></div>
                                            ) : (
                                                <button
                                                    className="queue-remove-btn"
                                                    onClick={(e) => { e.stopPropagation(); removeFromQueue(idx); }}
                                                >
                                                    <X size={14} />
                                                </button>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            )}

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
                                >
                                    <Heart size={24} fill={effectiveLiked ? 'currentColor' : 'none'} />
                                </button>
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
                                <span className="time-label">
                                    {duration ? `-${formatTime(Math.max(0, duration - progress))}` : '-0:00'}
                                </span>
                            </div>

                            <div className="expanded-controls">
                                <button
                                    className={`ctrl-btn ctrl-btn--mode ${shuffle ? 'active' : ''}`}
                                    onClick={toggleShuffle}
                                    title="Shuffle"
                                >
                                    <Shuffle size={20} />
                                </button>
                                <button className="ctrl-btn" onClick={playPrev} title="Previous">
                                    <SkipBack size={24} fill="currentColor" />
                                </button>
                                <button className="ctrl-btn play-btn" onClick={togglePlayPause}>
                                    {isPlaying
                                        ? <Pause size={26} fill="currentColor" />
                                        : <Play size={26} fill="currentColor" style={{ marginLeft: 3 }} />
                                    }
                                </button>
                                <button className="ctrl-btn" onClick={playNext} title="Next">
                                    <SkipForward size={24} fill="currentColor" />
                                </button>
                                <button
                                    className={`ctrl-btn ctrl-btn--mode ${repeatMode !== 'off' ? 'active' : ''}`}
                                    onClick={cycleRepeat}
                                    title="Repeat"
                                >
                                    {repeatMode === 'one' ? <Repeat1 size={20} /> : <Repeat size={20} />}
                                </button>
                            </div>

                            <div className="expanded-accessories">
                                <button
                                    className={`queue-toggle-btn ${showQueue ? 'active' : ''}`}
                                    onClick={() => setExpandedView(v => (v === 'queue' ? 'cover' : 'queue'))}
                                    title="Toggle Queue"
                                >
                                    <ListMusic size={19} />
                                </button>

                                <button
                                    className={`dolby-btn ${dolbyEnabled ? 'active' : ''}`}
                                    onClick={() => setShowEq(true)}
                                    title="SoundWave HD Audio Equalizer"
                                    style={{ color: dolbyEnabled ? '#ff375f' : '#a1a1aa' }}
                                >
                                    <SlidersHorizontal size={18} />
                                </button>

                                <button
                                    className="spatial-toggle-btn"
                                    onClick={() => setShowSpatial(true)}
                                    title="3D Spatial Audio"
                                >
                                    <Headphones size={18} />
                                    <span>3D</span>
                                </button>

                                <button
                                    className={`sleep-timer-btn ${sleepMinutes ? 'active' : ''}`}
                                    onClick={cycleSleepTimer}
                                    title="Sleep Timer"
                                >
                                    <Timer size={18} />
                                    {sleepMinutes ? <span>{sleepMinutes}m</span> : null}
                                </button>

                                <button
                                    className="share-song-btn"
                                    onClick={handleShare}
                                    title="Share Song"
                                >
                                    <Share2 size={17} />
                                </button>

                                <div className="expanded-volume">
                                    <span className="vol-icon">{renderVolumeIcon()}</span>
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
                                {image ? <img src={image} alt={currentSong.name} /> : <div className="player-img-placeholder"><Music2 size={20} /></div>}
                            </div>
                            <div className="player-meta">
                                <div className="player-song-name">{currentSong.name}</div>
                                <div className="player-artist">{artistName}</div>
                            </div>
                            <button
                                className={`like-btn ${effectiveLiked ? 'liked' : ''}`}
                                onClick={(e) => { e.stopPropagation(); toggleLike(); }}
                                title={effectiveLiked ? 'Unlike' : 'Like'}
                            >
                                <Heart size={18} fill={effectiveLiked ? 'currentColor' : 'none'} />
                            </button>
                        </div>

                        <div className="player-center">
                            <div className="player-controls">
                                <button
                                    className={`ctrl-btn ctrl-btn--extra ${shuffle ? 'active' : ''}`}
                                    onClick={(e) => { e.stopPropagation(); toggleShuffle(); }}
                                    title="Shuffle"
                                >
                                    <Shuffle size={16} />
                                </button>
                                <button className="ctrl-btn" onClick={playPrev} title="Previous">
                                    <SkipBack size={18} fill="currentColor" />
                                </button>
                                <button className="ctrl-btn play-btn" onClick={(e) => { e.stopPropagation(); togglePlayPause(); }}>
                                    {isPlaying
                                        ? <Pause size={17} fill="currentColor" />
                                        : <Play size={17} fill="currentColor" style={{ marginLeft: 2 }} />
                                    }
                                </button>
                                <button className="ctrl-btn" onClick={playNext} title="Next">
                                    <SkipForward size={18} fill="currentColor" />
                                </button>
                                <button
                                    className={`ctrl-btn ctrl-btn--extra ${repeatMode !== 'off' ? 'active' : ''}`}
                                    onClick={(e) => { e.stopPropagation(); cycleRepeat(); }}
                                    title="Repeat"
                                >
                                    {repeatMode === 'one' ? <Repeat1 size={16} /> : <Repeat size={16} />}
                                </button>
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
                                <SlidersHorizontal size={12} />
                                <span>{activePresetText}</span>
                            </button>

                            <button
                                className={`queue-toggle-btn ${showQueue ? 'active' : ''}`}
                                onClick={(e) => { e.stopPropagation(); setShowQueue(!showQueue); }}
                                title="Queue"
                            >
                                <ListMusic size={18} />
                            </button>

                            <button
                                className="spatial-toggle-btn"
                                onClick={(e) => { e.stopPropagation(); setShowSpatial(true); }}
                                title="Interactive 3D Spatial Audio Controller"
                            >
                                <Headphones size={17} />
                                <span>3D</span>
                            </button>

                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <span className="vol-icon">{renderVolumeIcon()}</span>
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
