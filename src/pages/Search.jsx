import { useState, useEffect, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Search as SearchIcon, X, Sparkles, User, Disc3, Music2, Clock } from 'lucide-react';
import { searchSongs, searchAlbums, searchArtists } from '../services/saavnApi';
import SongCard from '../components/SongCard';
import './Search.css';

const TABS = ['All', 'Songs', 'Albums', 'Artists'];
const RECENT_SEARCHES_KEY = 'soundwave_recent_searches';

function readRecentSearches() {
    try {
        const raw = localStorage.getItem(RECENT_SEARCHES_KEY);
        const parsed = raw ? JSON.parse(raw) : [];
        return Array.isArray(parsed) ? parsed.slice(0, 6) : [];
    } catch {
        return [];
    }
}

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
    const [searchParams, setSearchParams] = useSearchParams();
    const query = searchParams.get('q') || '';
    const [tab, setTab] = useState('All');
    const [songs, setSongs] = useState([]);
    const [albums, setAlbums] = useState([]);
    const [artists, setArtists] = useState([]);
    const [loading, setLoading] = useState(false);
    const [recentSearches, setRecentSearches] = useState(readRecentSearches);
    const navigate = useNavigate();

    const setQuery = useCallback((nextVal) => {
        const val = typeof nextVal === 'string' ? nextVal : '';
        setSearchParams(val ? { q: val } : {}, { replace: true });
    }, [setSearchParams]);

    const saveRecentSearch = useCallback((term) => {
        const cleaned = term.trim();
        if (cleaned.length < 2) return;
        setRecentSearches(prev => {
            const next = [cleaned, ...prev.filter(x => x.toLowerCase() !== cleaned.toLowerCase())].slice(0, 6);
            try { localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(next)); } catch { /* ignore */ }
            return next;
        });
    }, []);

    const removeRecentSearch = (term) => {
        setRecentSearches(prev => {
            const next = prev.filter(x => x !== term);
            try { localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(next)); } catch { /* ignore */ }
            return next;
        });
    };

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
            if (s.length || al.length || ar.length) saveRecentSearch(q);
        } catch (e) { console.error(e); }
        finally { setLoading(false); }
    }, [saveRecentSearch]);

    useEffect(() => {
        const t = setTimeout(() => doSearch(query), 350);
        return () => clearTimeout(t);
    }, [query, doSearch]);

    const activeSongs = query.trim() ? songs : [];
    const activeAlbums = query.trim() ? albums : [];
    const activeArtists = query.trim() ? artists : [];
    const hasResults = activeSongs.length || activeAlbums.length || activeArtists.length;

    const getTabCount = (t) => {
        if (t === 'Songs') return activeSongs.length;
        if (t === 'Albums') return activeAlbums.length;
        if (t === 'Artists') return activeArtists.length;
        return activeSongs.length + activeAlbums.length + activeArtists.length;
    };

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
                    {recentSearches.length > 0 && (
                        <>
                            <h2><Clock size={17} className="search-sec-icon" /> Recent Searches</h2>
                            <div className="star-chips-row">
                                {recentSearches.map(term => (
                                    <div key={term} className="recent-chip-wrap">
                                        <button className="star-chip" onClick={() => setQuery(term)}>
                                            {term}
                                        </button>
                                        <button
                                            className="recent-chip-remove"
                                            onClick={() => removeRecentSearch(term)}
                                            aria-label={`Remove ${term}`}
                                        >
                                            <X size={12} />
                                        </button>
                                    </div>
                                ))}
                            </div>
                        </>
                    )}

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
                    <div className="tabs" role="tablist" aria-label="Search categories">
                        {TABS.map(t => (
                            <button
                                key={t}
                                role="tab"
                                aria-selected={tab === t}
                                className={`tab-btn ${tab === t ? 'active' : ''}`}
                                onClick={() => setTab(t)}
                            >
                                <span>{t}</span>
                                {!loading && <span className="tab-count">{getTabCount(t)}</span>}
                            </button>
                        ))}
                    </div>

                    {loading && <div className="loading-screen"><div className="loader" /></div>}

                    {!loading && tab === 'All' && (
                        <div className="search-all-sections">
                            {activeSongs.length > 0 && (
                                <section className="search-all-group">
                                    <div className="search-group-head">
                                        <h3>Songs</h3>
                                        {activeSongs.length > 8 && (
                                            <button className="search-see-all" onClick={() => setTab('Songs')}>
                                                See all ({activeSongs.length})
                                            </button>
                                        )}
                                    </div>
                                    <div className="songs-grid-result">
                                        {activeSongs.slice(0, 8).map((s, i) => (
                                            <SongCard key={s.id} song={s} queue={activeSongs} index={i} />
                                        ))}
                                    </div>
                                </section>
                            )}

                            {activeAlbums.length > 0 && (
                                <section className="search-all-group">
                                    <div className="search-group-head">
                                        <h3>Albums &amp; Movies</h3>
                                        {activeAlbums.length > 6 && (
                                            <button className="search-see-all" onClick={() => setTab('Albums')}>
                                                See all ({activeAlbums.length})
                                            </button>
                                        )}
                                    </div>
                                    <div className="album-grid">
                                        {activeAlbums.slice(0, 6).map(al => (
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
                                    </div>
                                </section>
                            )}

                            {activeArtists.length > 0 && (
                                <section className="search-all-group">
                                    <div className="search-group-head">
                                        <h3>Artists</h3>
                                        {activeArtists.length > 6 && (
                                            <button className="search-see-all" onClick={() => setTab('Artists')}>
                                                See all ({activeArtists.length})
                                            </button>
                                        )}
                                    </div>
                                    <div className="artist-grid">
                                        {activeArtists.slice(0, 6).map(ar => (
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
                                    </div>
                                </section>
                            )}

                            {!hasResults && <p className="no-results">No matches found for &quot;{query}&quot;</p>}
                        </div>
                    )}

                    {!loading && tab === 'Songs' && (
                        <div className="songs-grid-result">
                            {activeSongs.map((s, i) => <SongCard key={s.id} song={s} queue={activeSongs} index={i} />)}
                            {!activeSongs.length && <p className="no-results">No songs found for &quot;{query}&quot;</p>}
                        </div>
                    )}

                    {!loading && tab === 'Albums' && (
                        <div className="album-grid">
                            {activeAlbums.map(al => (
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
                            {!activeAlbums.length && <p className="no-results">No albums found</p>}
                        </div>
                    )}

                    {!loading && tab === 'Artists' && (
                        <div className="artist-grid">
                            {activeArtists.map(ar => (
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
                            {!activeArtists.length && <p className="no-results">No artists found</p>}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
