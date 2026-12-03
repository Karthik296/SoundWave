import { useEffect, useState, useCallback } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import {
    getSongsByLanguage,
    getSongsByCategory,
    getSongsByPerson,
    CATEGORIES,
    LANGUAGE_TALENT,
} from '../services/saavnApi';
import SongCard from '../components/SongCard';
import './LanguagePage.css';

const LANG_META = {
    hindi: { label: 'Hindi', flag: '🇮🇳', color: '#ff6b35', desc: 'Bollywood hits, folk & more' },
    telugu: { label: 'Telugu', flag: '🎵', color: '#f7931e', desc: 'Tollywood beats & classics' },
    tamil: { label: 'Tamil', flag: '🎶', color: '#e84855', desc: 'Kollywood & Carnatic melodies' },
    kannada: { label: 'Kannada', flag: '🌸', color: '#3bceac', desc: 'Sandalwood & folk rhythms' },
    malayalam: { label: 'Malayalam', flag: '🌴', color: '#0ead69', desc: 'Mollywood & devotional songs' },
    punjabi: { label: 'Punjabi', flag: '🌟', color: '#ffbe0b', desc: 'Bhangra, pop & folk' },
    english: { label: 'English', flag: '🎸', color: '#8338ec', desc: 'International pop & rock' },
    bengali: { label: 'Bengali', flag: '🎺', color: '#fb5607', desc: 'Rabindra sangit & modern' },
    marathi: { label: 'Marathi', flag: '🪘', color: '#06d6a0', desc: 'Lavani, natyasangeet & pop' },
    bhojpuri: { label: 'Bhojpuri', flag: '🎷', color: '#ef476f', desc: 'Folk, dance & celebration' },
};
// Map realistic hero images to the categories (Global Fallbacks)
const defaultHeroImages = {
    'latest': 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=500&auto=format&fit=crop&q=60',
    'top': 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=500&auto=format&fit=crop&q=60',
    'party': 'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?w=500&auto=format&fit=crop&q=60',
    'love': 'https://images.unsplash.com/photo-1518621736915-f3b1c41bfd00?w=500&auto=format&fit=crop&q=60',
    'devotional': 'https://images.unsplash.com/photo-1507676184212-d0330a156f97?w=500&auto=format&fit=crop&q=60',
    'mass': 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=500&auto=format&fit=crop&q=60',
    'sad': 'https://images.unsplash.com/photo-1459749411175-04bf5292ceea?w=500&auto=format&fit=crop&q=60',
    'folk': 'https://images.unsplash.com/photo-1600880292203-757bb62b4baf?w=500&auto=format&fit=crop&q=60',
    'melody': 'https://images.unsplash.com/photo-1445985543470-41fbf5c50402?w=500&auto=format&fit=crop&q=60',
    'peppy': 'https://images.unsplash.com/photo-1525362081669-2b476bb628c3?w=500&auto=format&fit=crop&q=60',
};

// Language specific imagery overrides
const langHeroImages = {
    'hindi': {
        'party': 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=500&auto=format&fit=crop&q=60',
        'love': 'https://images.unsplash.com/photo-1516589178581-6cd7833ae3b2?w=500&auto=format&fit=crop&q=60',
        'devotional': 'https://images.unsplash.com/photo-1582555172866-f73bb12a2ab3?w=500&auto=format&fit=crop&q=60',
        'folk': 'https://images.unsplash.com/photo-1528645602411-ed0059b02fcb?w=500&auto=format&fit=crop&q=60',
        'mass': 'https://images.unsplash.com/photo-1533174000223-b6d3e8e12b7f?w=500&auto=format&fit=crop&q=60',
    },
    'telugu': {
        'party': 'https://images.unsplash.com/photo-1533174000223-b6d3e8e12b7f?w=500&auto=format&fit=crop&q=60',
        'love': 'https://images.unsplash.com/photo-1474552226712-ac0f0961a954?w=500&auto=format&fit=crop&q=60',
        'devotional': 'https://images.unsplash.com/photo-1600080352277-2e118ba8b6ef?w=500&auto=format&fit=crop&q=60',
        'mass': 'https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?w=500&auto=format&fit=crop&q=60',
        'melody': 'https://images.unsplash.com/photo-1445985543470-41fbf5c50402?w=500&auto=format&fit=crop&q=60',
    },
    'tamil': {
        'devotional': 'https://images.unsplash.com/photo-1590050720468-21d15d6c8e54?w=500&auto=format&fit=crop&q=60',
        'party': 'https://images.unsplash.com/photo-1429962714451-bb934ecdc4ec?w=500&auto=format&fit=crop&q=60',
        'mass': 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=500&auto=format&fit=crop&q=60',
    },
    'kannada': {
        'devotional': 'https://images.unsplash.com/photo-1588666309990-d68f08e3d4a6?w=500&auto=format&fit=crop&q=60',
        'party': 'https://images.unsplash.com/photo-1517457373958-b7bdd4587205?w=500&auto=format&fit=crop&q=60',
    },
    'malayalam': {
        'sad': 'https://images.unsplash.com/photo-1602216056096-3b40cc0c9944?w=500&auto=format&fit=crop&q=60',
        'devotional': 'https://images.unsplash.com/photo-1544971587-b842c27f8e14?w=500&auto=format&fit=crop&q=60',
        'love': 'https://images.unsplash.com/photo-1550983377-ce62e73fbf5e?w=500&auto=format&fit=crop&q=60',
    },
    'punjabi': {
        'party': 'https://images.unsplash.com/photo-1533215160875-1a84f509e4de?w=500&auto=format&fit=crop&q=60',
        'folk': 'https://images.unsplash.com/photo-1514320291840-2e0a9bf2a9ae?w=500&auto=format&fit=crop&q=60',
        'peppy': 'https://images.unsplash.com/photo-1525362081669-2b476bb628c3?w=500&auto=format&fit=crop&q=60',
    },
    'english': {
        'party': 'https://images.unsplash.com/photo-1470229722913-7c090bf8c0d1?w=500&auto=format&fit=crop&q=60',
        'sad': 'https://images.unsplash.com/photo-1493225457124-a1a2a5f5f9e4?w=500&auto=format&fit=crop&q=60'
    },
    'bengali': {
        'folk': 'https://images.unsplash.com/photo-1460723237483-7a6dc9d0b212?w=500&auto=format&fit=crop&q=60',
        'devotional': 'https://images.unsplash.com/photo-1557053910-d021f1d16ff6?w=500&auto=format&fit=crop&q=60'
    },
    'marathi': {
        'party': 'https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?w=500&auto=format&fit=crop&q=60',
        'devotional': 'https://images.unsplash.com/photo-1582555172866-f73bb12a2ab3?w=500&auto=format&fit=crop&q=60'
    },
    'bhojpuri': {
        'party': 'https://images.unsplash.com/photo-1543791998-3507df0a7164?w=500&auto=format&fit=crop&q=60',
        'mass': 'https://images.unsplash.com/photo-1533174000223-b6d3e8e12b7f?w=500&auto=format&fit=crop&q=60',
    }
};

export default function LanguagePage() {
    const { lang } = useParams();
    const [searchParams, setSearchParams] = useSearchParams();
    const meta = LANG_META[lang] || { label: lang, flag: '🎵', color: '#1db954', desc: 'Music' };
    const talent = LANGUAGE_TALENT[lang] || { heroes: [], heroines: [], directors: [] };

    const [activeTab, setActiveTab] = useState(() => searchParams.get('tab') || 'categories');
    const [activeCategory, setActiveCategory] = useState(null);
    const [activePerson, setActivePerson] = useState(null); // { name, role }
    const [songs, setSongs] = useState([]);
    const [loading, setLoading] = useState(false);
    const [page, setPage] = useState(0);
    const [hasMore, setHasMore] = useState(true);

    const loadSongs = useCallback(async (cat, p, reset = false) => {
        setLoading(true);
        try {
            const results = cat === 'all'
                ? await getSongsByLanguage(lang, p, 30)
                : await getSongsByCategory(lang, cat, p, 30);
            setSongs(prev => reset ? results : [...prev, ...results]);
            setHasMore(results.length === 30);
        } catch (e) {
            console.error(e);
        } finally {
            setLoading(false);
        }
    }, [lang]);

    const loadPersonSongs = useCallback(async (personName, role, p, reset = false) => {
        setLoading(true);
        try {
            const results = await getSongsByPerson(personName, role, lang, p, 30);
            setSongs(prev => reset ? results : [...prev, ...results]);
            setHasMore(results.length === 30);
        } catch (e) {
            console.error(e);
        } finally {
            setLoading(false);
        }
    }, [lang]);

    // Sync when language or URL query params change (e.g. /language/telugu?tab=heroes&star=Prabhas)
    useEffect(() => {
        const paramTab = searchParams.get('tab') || 'categories';
        const paramStar = searchParams.get('star');

        setActiveTab(paramTab);
        setActiveCategory(null);
        setSongs([]);
        setPage(0);
        setHasMore(true);

        if (paramStar && (paramTab === 'heroes' || paramTab === 'heroines' || paramTab === 'directors')) {
            setActivePerson({ name: paramStar, role: paramTab });
            loadPersonSongs(paramStar, paramTab, 0, true);
        } else {
            setActivePerson(null);
        }
    }, [lang, searchParams, loadPersonSongs]);

    const handleCategoryClick = (catId) => {
        setActivePerson(null);
        setActiveCategory(catId);
        setSongs([]);
        setPage(0);
        setHasMore(true);
        loadSongs(catId, 0, true);
    };

    const handlePersonClick = (name, role) => {
        setActiveCategory(null);
        setActivePerson({ name, role });
        setSongs([]);
        setPage(0);
        setHasMore(true);
        setSearchParams({ tab: role, star: name });
    };

    const handleTabChange = (tabId) => {
        setActiveTab(tabId);
        setActiveCategory(null);
        setActivePerson(null);
        setSongs([]);
        setSearchParams(tabId === 'categories' ? {} : { tab: tabId });
    };

    const loadMore = () => {
        const next = page + 1;
        setPage(next);
        if (activePerson) {
            loadPersonSongs(activePerson.name, activePerson.role, next, false);
        } else {
            loadSongs(activeCategory, next, false);
        }
    };

    const activeCat = CATEGORIES.find(c => c.id === activeCategory);
    const roleMeta = {
        heroes: { label: 'Heroes', icon: '🕺' },
        heroines: { label: 'Heroines', icon: '💃' },
        directors: { label: 'Music Directors', icon: '🎼' },
    };

    const renderTalentGrid = (list, role) => (
        <div className="talent-grid">
            {list.map((name, idx) => (
                <div
                    key={name}
                    className="talent-card"
                    style={{ '--talent-hue': `${(idx * 37) % 360}deg` }}
                    onClick={() => handlePersonClick(name, role)}
                >
                    <div className="talent-avatar">{name[0]}</div>
                    <div className="talent-info">
                        <div className="talent-name">{name}</div>
                        <div className="talent-role">{roleMeta[role].icon} {meta.label}</div>
                    </div>
                </div>
            ))}
        </div>
    );

    const showingSongs = activeCategory !== null || activePerson !== null;

    return (
        <div className="lang-page">
            {/* Language Header */}
            <div className="lang-header" style={{ '--lang-color': meta.color }}>
                <div className="lang-header-bg" />
                <div className="lang-flag">{meta.flag}</div>
                <div className="lang-header-info">
                    <div className="lang-type">Language</div>
                    <h1 className="lang-title">{meta.label}</h1>
                    <p className="lang-desc">{meta.desc}</p>
                </div>
            </div>

            {/* Section Tabs: Categories | Heroes | Heroines | Music Directors */}
            <div className="lang-tabs-bar">
                <button
                    className={`lang-tab-btn ${activeTab === 'categories' ? 'active' : ''}`}
                    onClick={() => handleTabChange('categories')}
                >
                    📂 Categories
                </button>
                <button
                    className={`lang-tab-btn ${activeTab === 'heroes' ? 'active' : ''}`}
                    onClick={() => handleTabChange('heroes')}
                >
                    🕺 Heroes ({talent.heroes.length})
                </button>
                <button
                    className={`lang-tab-btn ${activeTab === 'heroines' ? 'active' : ''}`}
                    onClick={() => handleTabChange('heroines')}
                >
                    💃 Heroines ({talent.heroines.length})
                </button>
                <button
                    className={`lang-tab-btn ${activeTab === 'directors' ? 'active' : ''}`}
                    onClick={() => handleTabChange('directors')}
                >
                    🎼 Music Directors ({talent.directors.length})
                </button>
            </div>

            {/* Main Content Area */}
            {!showingSongs ? (
                <div className="language-categories-section">
                    {activeTab === 'categories' && (
                        <>
                            <h2 className="section-title">Explore Categories</h2>
                            <div className="category-cards-grid">
                                {CATEGORIES.map((cat, index) => {
                                    const colors = ['#00d2ff', '#ff4b2b', '#f85032', '#8e2de2', '#4ca1af', '#f12711', '#f6d365', '#56ab2f', '#a8c0ff', '#ff9966'];
                                    const color = colors[index % colors.length];
                                    const defaultImage = 'https://images.unsplash.com/photo-1459749411175-04bf5292ceea?w=500&auto=format&fit=crop&q=60';
                                    const langOverrides = langHeroImages[lang] || {};
                                    const imageUrl = langOverrides[cat.id] || defaultHeroImages[cat.id] || defaultImage;

                                    return (
                                        <div
                                            key={cat.id}
                                            className="category-feature-card"
                                            style={{ '--card-color': color }}
                                            onClick={() => handleCategoryClick(cat.id)}
                                        >
                                            <img src={imageUrl} alt={cat.label} className="cat-hero-img" />
                                            <div className="cat-feature-bg" />
                                            <span className="cat-feature-icon">{cat.icon}</span>
                                            <span className="cat-feature-label">{cat.label}</span>
                                        </div>
                                    );
                                })}
                            </div>
                        </>
                    )}

                    {activeTab === 'heroes' && (
                        <>
                            <h2 className="section-title">🕺 {meta.label} Heroes</h2>
                            {renderTalentGrid(talent.heroes, 'heroes')}
                        </>
                    )}

                    {activeTab === 'heroines' && (
                        <>
                            <h2 className="section-title">💃 {meta.label} Heroines</h2>
                            {renderTalentGrid(talent.heroines, 'heroines')}
                        </>
                    )}

                    {activeTab === 'directors' && (
                        <>
                            <h2 className="section-title">🎼 {meta.label} Music Directors</h2>
                            {renderTalentGrid(talent.directors, 'directors')}
                        </>
                    )}
                </div>
            ) : (
                /* Show Songs for Selected Category or Hero/Heroine/Music Director */
                <div className="lang-content">
                    <div className="cat-section-header">
                        <button
                            className="back-to-categories-btn"
                            onClick={() => {
                                setActiveCategory(null);
                                setActivePerson(null);
                                setSearchParams(activeTab === 'categories' ? {} : { tab: activeTab });
                            }}
                        >
                            🔙 Back to {activePerson ? roleMeta[activePerson.role]?.label : 'Categories'}
                        </button>
                        <div className="cat-section-title">
                            <span className="cat-section-icon">
                                {activePerson ? roleMeta[activePerson.role]?.icon : activeCat?.icon}
                            </span>
                            <h2>
                                {meta.label} — {activePerson ? activePerson.name : activeCat?.label}
                            </h2>
                        </div>
                    </div>

                    {loading && songs.length === 0 ? (
                        <div className="loading-screen">
                            <div className="loader" />
                            <p>Loading {activePerson ? activePerson.name : activeCat?.label} songs...</p>
                        </div>
                    ) : (
                        <>
                            {songs.length === 0 && !loading ? (
                                <div className="loading-screen">
                                    <span style={{ fontSize: 40 }}>
                                        {activePerson ? roleMeta[activePerson.role]?.icon : activeCat?.icon}
                                    </span>
                                    <p>No songs found</p>
                                </div>
                            ) : (
                                <div className="songs-grid">
                                    {songs.map((s, i) => (
                                        <SongCard key={`${s.id}-${i}`} song={s} queue={songs} index={i} />
                                    ))}
                                </div>
                            )}

                            {hasMore && !loading && songs.length > 0 && (
                                <button className="load-more-btn" onClick={loadMore}>Load More</button>
                            )}
                            {loading && songs.length > 0 && (
                                <div className="loading-screen"><div className="loader" /></div>
                            )}
                        </>
                    )}
                </div>
            )}
        </div>
    );
}
