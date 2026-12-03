import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getSongsByCategory, getPersonalizedSuggestions, getSongImage, LANGUAGE_TALENT } from '../services/saavnApi';
import SongCard from '../components/SongCard';
import { usePlayer } from '../context/PlayerContext';
import './Home.css';

const LANGUAGES = [
    { id: 'telugu', label: 'Telugu - Latest', chip: 'Telugu', icon: '🎵' },
    { id: 'hindi', label: 'Hindi - Latest', chip: 'Hindi', icon: '🔥' },
    { id: 'tamil', label: 'Tamil - Latest', chip: 'Tamil', icon: '🎶' },
    { id: 'kannada', label: 'Kannada - Latest', chip: 'Kannada', icon: '🌸' },
    { id: 'malayalam', label: 'Malayalam - Latest', chip: 'Malayalam', icon: '🌴' },
    { id: 'punjabi', label: 'Punjabi - Latest', chip: 'Punjabi', icon: '🌟' },
    { id: 'english', label: 'English - Latest', chip: 'English', icon: '🎸' },
    { id: 'bengali', label: 'Bengali - Latest', chip: 'Bengali', icon: '🎺' },
    { id: 'marathi', label: 'Marathi - Latest', chip: 'Marathi', icon: '🪘' },
    { id: 'bhojpuri', label: 'Bhojpuri - Latest', chip: 'Bhojpuri', icon: '🎷' },
];

export default function Home() {
    const [rows, setRows] = useState({});
    const [selectedLang, setSelectedLang] = useState('all');
    const [talentRole, setTalentRole] = useState('heroes');
    const [suggestions, setSuggestions] = useState([]);
    const [suggestionReason, setSuggestionReason] = useState('');
    const [loading, setLoading] = useState(true);
    const { playSong, recentlyPlayed, listeningProfile } = usePlayer();
    const navigate = useNavigate();

    useEffect(() => {
        async function load() {
            try {
                const langResults = await Promise.all(
                    LANGUAGES.map(l => getSongsByCategory(l.id, 'latest', 0, 12))
                );
                const rowMap = {};
                LANGUAGES.forEach((l, i) => {
                    rowMap[l.id] = langResults[i] || [];
                });
                setRows(rowMap);
            } catch (e) {
                console.error(e);
            } finally {
                setLoading(false);
            }
        }
        load();
    }, []);

    // Refresh personalized suggestions whenever listening history / taste profile updates
    useEffect(() => {
        let cancelled = false;
        getPersonalizedSuggestions({ recentlyPlayed, profile: listeningProfile, limit: 14 })
            .then(({ songs, reason }) => {
                if (!cancelled) {
                    setSuggestions(songs || []);
                    setSuggestionReason(reason || '');
                }
            })
            .catch(console.error);
        return () => { cancelled = true; };
    }, [recentlyPlayed, listeningProfile]);

    const activeLangs = selectedLang === 'all'
        ? LANGUAGES
        : LANGUAGES.filter(l => l.id === selectedLang);

    const featuredList = selectedLang === 'all'
        ? (rows.telugu?.length ? rows.telugu : Object.values(rows).find(list => list?.length) || [])
        : (rows[selectedLang] || []);
    const featured = featuredList[0];
    const featuredBg = featured ? getSongImage(featured, 'high') : null;
    const featuredLang = activeLangs.find(l => (rows[l.id] || [])[0]?.id === featured?.id) || activeLangs[0];

    if (loading) return <div className="loading-screen"><div className="loader" /><p>Loading latest songs...</p></div>;

    return (
        <div className="home-page">
            {/* Hero Banner */}
            {featured && (
                <div
                    className="hero-banner"
                    style={{ '--hero-bg': `url(${featuredBg})` }}
                >
                    <div className="hero-overlay" />
                    <div className="hero-content">
                        <div className="hero-tag">🆕 {featuredLang?.label || 'Latest Release'}</div>
                        <h1 className="hero-title">{featured.name}</h1>
                        <p className="hero-artist">
                            {featured.artists?.primary?.map(a => a.name).join(', ')}
                        </p>
                        <button className="hero-play-btn" onClick={() => playSong(featured, featuredList, 0)}>
                            ▶ Play Now
                        </button>
                    </div>
                </div>
            )}

            <div className="home-sections">
                {/* Language Filter Pills */}
                <div className="lang-filter-bar" role="tablist" aria-label="Filter by language">
                    <button
                        className={`lang-filter-chip ${selectedLang === 'all' ? 'active' : ''}`}
                        onClick={() => setSelectedLang('all')}
                    >
                        All Languages
                    </button>
                    {LANGUAGES.map(l => (
                        <button
                            key={l.id}
                            className={`lang-filter-chip ${selectedLang === l.id ? 'active' : ''}`}
                            onClick={() => setSelectedLang(l.id)}
                        >
                            {l.icon} {l.chip}
                        </button>
                    ))}
                </div>

                {/* Heroes / Heroines / Music Directors Quick Section */}
                {(() => {
                    const targetLang = selectedLang === 'all' ? 'telugu' : selectedLang;
                    const targetMeta = LANGUAGES.find(l => l.id === targetLang) || LANGUAGES[0];
                    const talent = LANGUAGE_TALENT[targetLang] || { heroes: [], heroines: [], directors: [] };
                    const list = talent[talentRole] || [];
                    return (
                        <section className="music-section talent-home-section">
                            <div className="section-header">
                                <h2 className="section-title">🎭 {targetMeta.chip} Stars &amp; Composers</h2>
                                <button
                                    className="section-more-btn"
                                    onClick={() => navigate(`/language/${targetLang}?tab=${talentRole}`)}
                                >
                                    View All →
                                </button>
                            </div>
                            <div className="talent-role-tabs">
                                <button
                                    className={`talent-role-tab ${talentRole === 'heroes' ? 'active' : ''}`}
                                    onClick={() => setTalentRole('heroes')}
                                >
                                    🕺 Heroes
                                </button>
                                <button
                                    className={`talent-role-tab ${talentRole === 'heroines' ? 'active' : ''}`}
                                    onClick={() => setTalentRole('heroines')}
                                >
                                    💃 Heroines
                                </button>
                                <button
                                    className={`talent-role-tab ${talentRole === 'directors' ? 'active' : ''}`}
                                    onClick={() => setTalentRole('directors')}
                                >
                                    🎼 Music Directors
                                </button>
                            </div>
                            <div className="talent-pills-scroll">
                                {list.map(name => (
                                    <button
                                        key={`${targetLang}-${talentRole}-${name}`}
                                        className="talent-pill-btn"
                                        onClick={() => navigate(`/language/${targetLang}?tab=${talentRole}&star=${encodeURIComponent(name)}`)}
                                    >
                                        <span className="talent-pill-avatar">{name[0]}</span>
                                        <span>{name}</span>
                                    </button>
                                ))}
                            </div>
                        </section>
                    );
                })()}

                {/* Recently Played Section */}
                {recentlyPlayed.length > 0 && (
                    <section className="music-section">
                        <div className="section-header">
                            <h2 className="section-title">🕒 Recently Played</h2>
                        </div>
                        <div className="songs-scroll">
                            {recentlyPlayed.map((s, i) => (
                                <SongCard key={`recent-${s.id}-${i}`} song={s} queue={recentlyPlayed} index={i} />
                            ))}
                        </div>
                    </section>
                )}

                {/* Suggestions For You Section */}
                {suggestions.length > 0 && (
                    <section className="music-section">
                        <div className="section-header">
                            <div>
                                <h2 className="section-title">✨ Suggestions For You</h2>
                                {suggestionReason && <p className="section-subtitle">{suggestionReason}</p>}
                            </div>
                        </div>
                        <div className="songs-scroll">
                            {suggestions.map((s, i) => (
                                <SongCard key={`suggest-${s.id}-${i}`} song={s} queue={suggestions} index={i} />
                            ))}
                        </div>
                    </section>
                )}

                {/* Language - Latest Song Rows (Date-wise newest first) */}
                {activeLangs.map(lang => {
                    const songs = rows[lang.id] || [];
                    if (songs.length === 0) return null;
                    return (
                        <section key={lang.id} className="music-section">
                            <div className="section-header">
                                <h2 className="section-title">{lang.icon} {lang.label}</h2>
                                <button
                                    className="section-more-btn"
                                    onClick={() => navigate(`/language/${lang.id}`)}
                                >
                                    Explore →
                                </button>
                            </div>
                            <div className={selectedLang === 'all' ? 'songs-scroll' : 'songs-grid'}>
                                {songs.map((s, i) => (
                                    <SongCard key={`${lang.id}-${s.id}-${i}`} song={s} queue={songs} index={i} />
                                ))}
                            </div>
                        </section>
                    );
                })}
            </div>
        </div>
    );
}
