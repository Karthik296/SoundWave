import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { Play, Pause, MoreVertical, Music2, ListStart, ListPlus, Disc3, User, Download } from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { getSongImage } from '../services/saavnApi';
import './SongCard.css';

export default function SongCard({ song, queue = [], index = 0 }) {
    const { playSong, currentSong, isPlaying, addToQueue, playNextQueue, downloadSong, downloadingIds } = usePlayer();
    const isDownloading = downloadingIds.includes(song?.id || song?.name);
    const [showMenu, setShowMenu] = useState(false);
    const [menuPos, setMenuPos] = useState({ top: 0, left: 0 });
    const btnRef = useRef(null);
    const navigate = useNavigate();

    const isActive = currentSong?.id === song?.id;
    const image = getSongImage(song, 'medium');
    const artistName = song?.artists?.primary?.map(a => a.name).join(', ') || 'Unknown Artist';
    const primaryArtistId = song?.artists?.primary?.[0]?.id;
    const albumId = song?.album?.id;

    const handlePlay = () => playSong(song, queue, index);

    const openMenu = (e) => {
        e.stopPropagation();
        if (showMenu) {
            setShowMenu(false);
            return;
        }
        if (btnRef.current) {
            const rect = btnRef.current.getBoundingClientRect();
            const menuWidth = 196;
            const left = Math.min(
                Math.max(12, rect.right - menuWidth),
                window.innerWidth - menuWidth - 12
            );
            const top = Math.min(rect.bottom + 6, window.innerHeight - 270);
            setMenuPos({ top, left });
        }
        setShowMenu(true);
    };

    useEffect(() => {
        if (!showMenu) return;
        const close = () => setShowMenu(false);
        window.addEventListener('scroll', close, true);
        return () => window.removeEventListener('scroll', close, true);
    }, [showMenu]);

    return (
        <>
            <div className={`song-card ${isActive ? 'active' : ''}`} onClick={handlePlay}>
                <div className="song-card-img">
                    {image
                        ? <img src={image} alt={song.name} loading="lazy" />
                        : <div className="song-img-placeholder"><Music2 size={32} /></div>
                    }
                    <div className="song-overlay">
                        <button className="song-play-btn" aria-label={isActive && isPlaying ? 'Pause' : 'Play'}>
                            {isActive && isPlaying
                                ? <Pause size={18} fill="currentColor" strokeWidth={2} />
                                : <Play size={18} fill="currentColor" strokeWidth={2} style={{ marginLeft: 2 }} />
                            }
                        </button>
                    </div>
                    <button
                        ref={btnRef}
                        type="button"
                        className="song-options-btn song-options-btn--card"
                        onClick={openMenu}
                        title="More Options"
                        aria-label="More Options"
                    >
                        <MoreVertical size={15} />
                    </button>
                </div>
                <div className="song-card-info">
                    <div className="song-card-name" title={song.name}>{song.name}</div>
                    <div className="song-card-artist" title={artistName}>
                        <span className="song-artist-text">{artistName}</span>
                        {song.year && <span className="song-year-badge">{song.year}</span>}
                    </div>
                </div>
                <button
                    type="button"
                    className="song-options-btn song-options-btn--row"
                    onClick={openMenu}
                    title="More Options"
                    aria-label="More Options"
                >
                    <MoreVertical size={17} />
                </button>
            </div>

            {showMenu && createPortal(
                <div className="song-menu-backdrop" onClick={(e) => { e.stopPropagation(); setShowMenu(false); }}>
                    <div
                        className="song-options-menu"
                        style={{ '--menu-top': `${menuPos.top}px`, '--menu-left': `${menuPos.left}px` }}
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="song-menu-header">
                            {image && <img src={image} alt="" />}
                            <div className="song-menu-meta">
                                <div className="song-menu-title">{song.name}</div>
                                <div className="song-menu-sub">{artistName}</div>
                            </div>
                        </div>
                        <button onClick={() => { handlePlay(); setShowMenu(false); }}>
                            <Play size={15} /> Play Now
                        </button>
                        <button onClick={() => { playNextQueue(song); setShowMenu(false); }}>
                            <ListStart size={15} /> Play Next
                        </button>
                        <button onClick={() => { addToQueue(song); setShowMenu(false); }}>
                            <ListPlus size={15} /> Add to Queue
                        </button>
                        <button
                            onClick={() => { downloadSong(song); setShowMenu(false); }}
                            disabled={isDownloading}
                        >
                            <Download size={15} /> {isDownloading ? 'Downloading...' : 'Download (320kbps)'}
                        </button>
                        {albumId && (
                            <button onClick={() => { navigate(`/album/${albumId}`); setShowMenu(false); }}>
                                <Disc3 size={15} /> Go to Album
                            </button>
                        )}
                        {primaryArtistId && (
                            <button onClick={() => { navigate(`/artist/${primaryArtistId}`); setShowMenu(false); }}>
                                <User size={15} /> Go to Artist
                            </button>
                        )}
                    </div>
                </div>,
                document.body
            )}
        </>
    );
}
