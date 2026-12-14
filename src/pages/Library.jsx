import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { db } from '../services/firebase';
import { doc, onSnapshot } from 'firebase/firestore';
import { usePlayer } from '../context/PlayerContext';
import { useNavigate } from 'react-router-dom';
import './Library.css';

export default function Library() {
    const { user } = useAuth();
    const { playSong, currentSong, isPlaying, toggleShuffle } = usePlayer();
    const [likedSongs, setLikedSongs] = useState([]);
    const navigate = useNavigate();

    useEffect(() => {
        if (!user) return;
        const ref = doc(db, 'users', user.uid);
        const unsub = onSnapshot(
            ref,
            snap => {
                const data = snap.data();
                setLikedSongs(data?.likedSongs || []);
            },
            err => console.warn('Library Firestore snapshot failed:', err)
        );
        return unsub;
    }, [user]);

    if (!user) return (
        <div className="library-page">
            <div className="library-empty">
                <div className="library-empty-icon">📚</div>
                <h2>Your Library</h2>
                <p>Log in to see your liked songs and personal collection</p>
                <button className="login-cta" onClick={() => navigate('/login')}>Log In</button>
            </div>
        </div>
    );

    const handleShufflePlay = () => {
        if (!likedSongs.length) return;
        const randIdx = Math.floor(Math.random() * likedSongs.length);
        toggleShuffle();
        playSong(likedSongs[randIdx], likedSongs, randIdx);
    };

    return (
        <div className="library-page">
            <div className="library-hero">
                <div className="library-hero-cover">♥</div>
                <div className="library-hero-meta">
                    <span className="library-hero-type">PLAYLIST</span>
                    <h1>Liked Songs</h1>
                    <p>
                        <strong>{user.displayName || user.email}</strong> • {likedSongs.length} {likedSongs.length === 1 ? 'song' : 'songs'}
                    </p>
                </div>
            </div>

            {likedSongs.length > 0 && (
                <div className="library-actions-bar">
                    <button
                        className="lib-play-all-btn"
                        onClick={() => playSong(likedSongs[0], likedSongs, 0)}
                        title="Play Liked Songs"
                    >
                        ▶
                    </button>
                    <button
                        className="lib-shuffle-btn"
                        onClick={handleShufflePlay}
                        title="Shuffle Play"
                    >
                        🔀 Shuffle
                    </button>
                </div>
            )}

            {likedSongs.length === 0 ? (
                <div className="library-empty">
                    <div className="library-empty-icon">♡</div>
                    <h2>Songs you like will appear here</h2>
                    <p>Save songs by pressing the heart icon while playing</p>
                </div>
            ) : (
                <div className="liked-list">
                    {likedSongs.map((song, i) => {
                        const isActive = currentSong?.id === song.id;
                        return (
                            <div
                                key={song.id}
                                className={`liked-row ${isActive ? 'active' : ''}`}
                                onClick={() => playSong(song, likedSongs, i)}
                            >
                                <div className="liked-num">
                                    {isActive && isPlaying ? '🎵' : i + 1}
                                </div>
                                <div className="liked-img">
                                    {song.image ? <img src={song.image} alt={song.name} /> : <span>🎵</span>}
                                </div>
                                <div className="liked-info">
                                    <div className="liked-name">{song.name}</div>
                                    <div className="liked-artist">{song.artist}</div>
                                </div>
                                <div className="liked-heart">♥</div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
