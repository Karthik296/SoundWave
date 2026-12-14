import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search as SearchIcon, X, Sparkles, User, Disc3, Music2 } from 'lucide-react';
import { searchSongs, searchAlbums, searchArtists } from '../services/saavnApi';
import SongCard from '../components/SongCard';
import './Search.css';

const TABS = ['Songs', 'Albums', 'Artists'];

const LANG_COLORS = [
    ['Hindi', '#e11d48'],
    ['Telugu', '#d97706'],
    ['Tamil', '#dc2626'],
    ['Kannada', '#0d9488'],
    ['Malayalam', '#059669'],
    ['Punjabi', '#ca8a04'],
    ['English', '#7c3aed'],
    ['Bengali', '#ea580c'],
    ['Marathi', '#0891b2'],
    ['Bhojpuri', '#db2777'],
];

export default function Search() {
    const [query, setQuery] = useState('');
    const [tab, setTab] = useState('Songs');
    const [songs, setSongs] = useState([]);
    const [albums, setAlbums] = useState([]);
    const [artists, setArtists] = useState([]);
    const [loading, setLoading] = useState(false);
    const navigate = useNavigate();

    const doSearch = useCallback(async (q) => {
        if (!q.trim()) { setSongs([]); setAlbums([]); setArtists([]); return; }
        setLoading(true);
        try {
            const [s, al, ar] = await Promise.all([
                searchSongs(q, 0, 30),
                searchAlbums(q, 0, 20),
                searchArtists(q, 0, 20),
            ]);
            setSongs(s);
            setAlbums(al);
            setArtists(ar);
        } catch (e) { console.error(e); }
        finally { setLoading(false); }
    }, []);

    useEffect(() => {
        const t = setTimeout(() => doSearch(query), 400);
        return () => clearTimeout(t);
    }, [query, doSearch]);

    const hasResults = songs.length || albums.length || artists.length;

    return (
        <div className="search-page">
            <div className="search-header">
                <h1 className="search-heading">Search</h1>
                <div className="search-box">
                    <SearchIcon size={18} className="search-icon" />
                    <input
                        className="search-input"
                        type="text"
                        placeholder="Songs, genres (melody, mass, love), heroes, movies..."
                        value={query}
                        autoFocus
                        onChange={e => setQuery(e.target.value)}
                    />
                    {query && (
                        <button className="search-clear" onClick={() => setQuery('')} aria-label="Clear search">
                            <X size={16} />
                        </button>
                    )}
                </div>
            </div>

            {!query && !hasResults && (
                <div className="search-browse">
                    <h2><Sparkles size={17} className="search-sec-icon" /> Genres &amp; Moods</h2>
                    <div className="star-chips-row">
                        {['Telugu Mass Songs', 'Telugu Melody', 'Love Songs', 'Melody', 'Mass', 'Party', 'Sad', 'Devotional', 'Folk', 'Lo-Fi', '90s Retro'].map(genre => (
                            <button key={genre} className="star-chip" onClick={() => setQuery(genre)}>
                                {genre}
                            </button>
                        ))}
                    </div>

                    <h2><User size={17} className="search-sec-icon" /> Popular Heroes</h2>
                    <div className="star-chips-row">
                        {['Prabhas', 'Mahesh Babu', 'Allu Arjun', 'Jr. NTR', 'Ram Charan', 'Nani', 'Vijay', 'Shah Rukh Khan', 'Ranbir Kapoor', 'Yash', 'Dulquer Salmaan', 'Diljit Dosanjh'].map(name => (
                            <button key={name} className="star-chip" onClick={() => setQuery(name)}>
                                {name}
                            </button>
                        ))}
                    </div>

                    <h2><User size={17} className="search-sec-icon" /> Popular Heroines</h2>
                    <div className="star-chips-row">
                        {['Samantha', 'Rashmika Mandanna', 'Sai Pallavi', 'Pooja Hegde', 'Sreeleela', 'Deepika Padukone', 'Alia Bhatt', 'Nayanthara', 'Trisha'].map(name => (
                            <button key={name} className="star-chip" onClick={() => setQuery(name)}>
                                {name}
                            </button>
                        ))}
                    </div>

                    <h2><Disc3 size={17} className="search-sec-icon" /> Top Music Directors</h2>
                    <div className="star-chips-row">
                        {['Devi Sri Prasad', 'Thaman S', 'Anirudh Ravichander', 'A.R. Rahman', 'M.M. Keeravaani', 'Pritam', 'Sushin Shyam', 'Ajay-Atul'].map(name => (
                            <button key={name} className="star-chip" onClick={() => setQuery(name)}>
                                {name}
                            </button>
                        ))}
                    </div>

                    <h2>Browse Languages</h2>
                    <div className="browse-grid">
                        {LANG_COLORS.map(([lang, bg]) => (
                            <div key={lang} className="browse-card" style={{ '--card-bg': bg }}
                                onClick={() => navigate(`/language/${lang.toLowerCase()}`)}>
                                <Music2 size={54} className="browse-watermark" />
                                <span className="browse-label">{lang}</span>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {query && (
                <div className="search-results">
                    <div className="tabs">
                        {TABS.map(t => (
                            <button key={t} className={`tab-btn ${tab === t ? 'active' : ''}`} onClick={() => setTab(t)}>{t}</button>
                        ))}
                    </div>

                    {loading && <div className="loading-screen"><div className="loader" /></div>}

                    {!loading && tab === 'Songs' && (
                        <div className="songs-grid-result">
                            {songs.map((s, i) => <SongCard key={s.id} song={s} queue={songs} index={i} />)}
                            {!songs.length && <p className="no-results">No songs found for &quot;{query}&quot;</p>}
                        </div>
                    )}

                    {!loading && tab === 'Albums' && (
                        <div className="album-grid">
                            {albums.map(al => (
                                <div key={al.id} className="album-card" onClick={() => navigate(`/album/${al.id}`)}>
                                    <div className="album-card-img">
                                        {al.image?.[al.image.length - 1]?.url
                                            ? <img src={al.image[al.image.length - 1].url} alt={al.name} loading="lazy" />
                                            : <div className="song-img-placeholder"><Disc3 size={36} /></div>}
                                    </div>
                                    <div className="album-card-name">{al.name}</div>
                                    <div className="album-card-year">{al.year}</div>
                                </div>
                            ))}
                            {!albums.length && <p className="no-results">No albums found</p>}
                        </div>
                    )}

                    {!loading && tab === 'Artists' && (
                        <div className="artist-grid">
                            {artists.map(ar => (
                                <div key={ar.id} className="artist-card" onClick={() => navigate(`/artist/${ar.id}`)}>
                                    <div className="artist-img">
                                        {ar.image?.[ar.image.length - 1]?.url
                                            ? <img src={ar.image[ar.image.length - 1].url} alt={ar.name} loading="lazy" />
                                            : <div className="song-img-placeholder"><User size={36} /></div>}
                                    </div>
                                    <div className="artist-card-name">{ar.name}</div>
                                    <div className="artist-card-type">Artist</div>
                                </div>
                            ))}
                            {!artists.length && <p className="no-results">No artists found</p>}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
