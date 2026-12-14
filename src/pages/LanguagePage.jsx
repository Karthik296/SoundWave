import { useEffect, useState, useCallback, useMemo } from 'react';
import { useParams, useSearchParams, useNavigate } from 'react-router-dom';
import {
    Play, Shuffle, ChevronRight, Download, Disc3, ArrowLeft, Music2, Sparkles, User,
} from 'lucide-react';
import {
    getSongsByLanguage,
    getSongsByCategory,
    getSongsByPerson,
    searchAlbums,
    getSongImage,
    CATEGORIES,
    LANGUAGE_TALENT,
} from '../services/saavnApi';
import { usePlayer } from '../context/PlayerContext';
import SongCard from '../components/SongCard';
import './LanguagePage.css';

const LANG_META = {
    hindi: { label: 'Hindi', color: '#e11d48', desc: 'Bollywood hits, Indie pop & spatial mixes' },
    telugu: { label: 'Telugu', color: '#f59e0b', desc: 'Tollywood chartbusters, latest soundtracks & mass beats' },
    tamil: { label: 'Tamil', color: '#ef4444', desc: 'Kollywood hits, Anirudh anthems & melodies' },
    kannada: { label: 'Kannada', color: '#14b8a6', desc: 'Sandalwood hits, folk & acoustic gems' },
    malayalam: { label: 'Malayalam', color: '#10b981', desc: 'Mollywood indie, soulful melodies & film scores' },
    punjabi: { label: 'Punjabi', color: '#eab308', desc: 'Bhangra bangers, global pop & hip-hop' },
    english: { label: 'English', color: '#8b5cf6', desc: 'Global Top 50, Spatial Pop & R&B' },
    bengali: { label: 'Bengali', color: '#f97316', desc: 'Modern Bengali hits, indie & classics' },
    marathi: { label: 'Marathi', color: '#06b6d4', desc: 'Marathi film hits, DJ beats & classics' },
    bhojpuri: { label: 'Bhojpuri', color: '#ec4899', desc: 'Trending dance, folk & festive hits' },
};

const CURATED_MOODS = [
    { id: 'latest', title: 'Latest Releases', subtitle: 'Freshly dropped soundtracks', accent: '#1db954' },
    { id: 'top', title: 'Top Charts', subtitle: 'Most played tracks right now', accent: '#3b82f6' },
    { id: 'love', title: 'Love & Romance', subtitle: 'Heartfelt acoustic & film ballads', accent: '#ec4899' },
    { id: 'mass', title: 'Mass & Dance', subtitle: 'High-energy beats & theatre anthems', accent: '#f97316' },
    { id: 'melody', title: 'Pure Melodies', subtitle: 'Soothing late-night listening', accent: '#8b5cf6' },
    { id: 'party', title: 'Party Anthems', subtitle: 'Club & weekend bangers', accent: '#eab308' },
    { id: 'devotional', title: 'Devotional', subtitle: 'Peaceful spiritual & classical', accent: '#14b8a6' },
    { id: 'sad', title: 'Heartbreak & Soul', subtitle: 'Deep emotional tracks', accent: '#64748b' },
];

export default function LanguagePage() {
    const { lang } = useParams();
    const [searchParams, setSearchParams] = useSearchParams();
    const navigate = useNavigate();
    const { playSong, currentSong, downloadSong, downloadingIds, toggleShuffle } = usePlayer();

    const meta = LANG_META[lang] || { label: lang, color: '#1db954', desc: 'Regional Music Hub' };
    const talent = useMemo(
        () => LANGUAGE_TALENT[lang] || { heroes: [], heroines: [], directors: [] },
        [lang]
    );

    const rawTab = searchParams.get('tab') || 'explore';
    const activeTab = rawTab === 'categories' ? 'explore' : rawTab;
    const paramStar = searchParams.get('star');
    const activePerson = useMemo(() => (
        paramStar && (activeTab === 'heroes' || activeTab === 'heroines' || activeTab === 'directors')
            ? { name: paramStar, role: activeTab }
            : null
    ), [paramStar, activeTab]);

    const isCategoryView = CATEGORIES.some(c => c.id === activeTab);
    const isTalentListView = (activeTab === 'heroes' || activeTab === 'heroines' || activeTab === 'directors') && !activePerson;
    const isSongsView = isCategoryView || Boolean(activePerson);
    const activeCat = CATEGORIES.find(c => c.id === activeTab);
    const viewKey = `${lang}:${activeTab}:${paramStar || ''}`;

    const [hubState, setHubState] = useState({
        lang: '',
        topCharts: [],
        latestSongs: [],
        newAlbums: [],
        moodCovers: {},
    });

    const [songsState, setSongsState] = useState({
        key: '',
        songs: [],
        page: 0,
        hasMore: true,
        loadingMore: false,
    });

    const hubLoading = hubState.lang !== lang;
    const topCharts = useMemo(() => (hubState.lang === lang ? hubState.topCharts : []), [hubState, lang]);
    const latestSongs = useMemo(() => (hubState.lang === lang ? hubState.latestSongs : []), [hubState, lang]);
    const newAlbums = useMemo(() => (hubState.lang === lang ? hubState.newAlbums : []), [hubState, lang]);
    const moodCovers = hubState.lang === lang ? hubState.moodCovers : {};

    const initialSongsLoading = isSongsView && songsState.key !== viewKey;
    const songs = songsState.key === viewKey ? songsState.songs : [];
    const hasMore = songsState.key === viewKey ? songsState.hasMore : false;
    const loadingMore = songsState.key === viewKey && songsState.loadingMore;

    // Fetch Apple Music-style Explore Hub for selected language
    useEffect(() => {
        let cancelled = false;
        const year = new Date().getFullYear();

        Promise.all([
            getSongsByCategory(lang, 'top', 0, 16).catch(() => []),
            getSongsByCategory(lang, 'latest', 0, 18).catch(() => []),
            searchAlbums(`${meta.label} ${year}`, 0, 14).catch(() => []),
            getSongsByCategory(lang, 'love', 0, 4).catch(() => []),
            getSongsByCategory(lang, 'mass', 0, 4).catch(() => []),
        ]).then(([topList, latestList, albumsList, loveList, massList]) => {
            if (cancelled) return;
            setHubState({
                lang,
                topCharts: topList,
                latestSongs: latestList,
                newAlbums: albumsList.filter(a => a?.id && a?.image?.length),
                moodCovers: {
                    latest: getSongImage(latestList[0], 'high'),
                    top: getSongImage(topList[0], 'high'),
                    love: getSongImage(loveList[0] || topList[2], 'high'),
                    mass: getSongImage(massList[0] || topList[3], 'high'),
                    melody: getSongImage(loveList[1] || latestList[2], 'high'),
                    party: getSongImage(massList[1] || topList[4], 'high'),
                    devotional: getSongImage(topList[5] || latestList[4], 'high'),
                    sad: getSongImage(loveList[2] || topList[6], 'high'),
                },
            });
        });

        return () => { cancelled = true; };
    }, [lang, meta.label]);

    // Fetch filtered Category or Artist tracklist when selected
    useEffect(() => {
        window.scrollTo(0, 0);
        document.querySelector('.page-content')?.scrollTo({ top: 0, left: 0 });

        if (!isSongsView) return;
        let cancelled = false;

        const fetcher = activePerson
            ? getSongsByPerson(activePerson.name, activePerson.role, lang, 0, 30)
            : (activeTab === 'all' ? getSongsByLanguage(lang, 0, 30) : getSongsByCategory(lang, activeTab, 0, 30));

        fetcher
            .then((results) => {
                if (cancelled) return;
                setSongsState({
                    key: viewKey,
                    songs: results,
                    page: 0,
                    hasMore: results.length === 30,
                    loadingMore: false,
                });
            })
            .catch((e) => {
                console.error(e);
                if (!cancelled) {
                    setSongsState({
                        key: viewKey,
                        songs: [],
                        page: 0,
                        hasMore: false,
                        loadingMore: false,
                    });
                }
            });

        return () => { cancelled = true; };
    }, [lang, activeTab, activePerson, isSongsView, viewKey]);

    const handleTabSelect = useCallback((tabId) => {
        if (tabId === 'explore') {
            setSearchParams({});
        } else {
            setSearchParams({ tab: tabId });
        }
    }, [setSearchParams]);

    const handlePersonClick = useCallback((name, role) => {
        setSearchParams({ tab: role, star: name });
    }, [setSearchParams]);

    const loadMore = async () => {
        const next = songsState.page + 1;
        setSongsState(prev => ({ ...prev, loadingMore: true }));
        try {
            const results = activePerson
                ? await getSongsByPerson(activePerson.name, activePerson.role, lang, next, 30)
                : (activeTab === 'all' ? await getSongsByLanguage(lang, next, 30) : await getSongsByCategory(lang, activeTab, next, 30));
            setSongsState(prev => (
                prev.key === viewKey
                    ? {
                        key: viewKey,
                        songs: [...prev.songs, ...results],
                        page: next,
                        hasMore: results.length === 30,
                        loadingMore: false,
                    }
                    : prev
            ));
        } catch (e) {
            console.error(e);
            setSongsState(prev => ({ ...prev, loadingMore: false }));
        }
    };

    const roleMeta = {
        heroes: 'Heroes',
        heroines: 'Heroines',
        directors: 'Music Directors',
    };

    const spotlightItems = useMemo(() => {
        const items = [];
        if (latestSongs[0]) {
            items.push({
                id: `spot-latest-${latestSongs[0].id}`,
                eyebrow: `LATEST IN ${meta.label.toUpperCase()}`,
                title: latestSongs[0].album?.name || latestSongs[0].name,
                subtitle: latestSongs[0].artists?.primary?.map(a => a.name).join(', ') || `${meta.label} Fresh Release`,
                image: getSongImage(latestSongs[0], 'high'),
                onClick: () => playSong(latestSongs[0], latestSongs, 0),
            });
        }
        if (topCharts[0]) {
            items.push({
                id: `spot-top-${topCharts[0].id}`,
                eyebrow: `${meta.label.toUpperCase()} ESSENTIALS`,
                title: `${meta.label} Top Hits`,
                subtitle: `Featuring ${topCharts.slice(0, 3).map(s => s.name).join(', ')}`,
                image: getSongImage(topCharts[0], 'high'),
                onClick: () => playSong(topCharts[0], topCharts, 0),
            });
        }
        if (newAlbums[0]) {
            items.push({
                id: `spot-album-${newAlbums[0].id}`,
                eyebrow: 'FEATURED SOUNDTRACK',
                title: newAlbums[0].name,
                subtitle: newAlbums[0].artists?.primary?.map(a => a.name).join(', ') || `${meta.label} Album`,
                image: newAlbums[0].image?.[newAlbums[0].image.length - 1]?.url,
                onClick: () => navigate(`/album/${newAlbums[0].id}`),
            });
        }
        return items;
    }, [latestSongs, topCharts, newAlbums, meta.label, playSong, navigate]);

    return (
        <div className="lang-page">
            {/* Editorial Language Header */}
            <header className="lang-header" style={{ '--lang-color': meta.color }}>
                <div className="lang-header-bg" />
                <div className="lang-header-inner">
                    <div className="lang-header-info">
                        <div className="lang-type">BROWSE BY LANGUAGE</div>
                        <h1 className="lang-title">{meta.label}</h1>
                        <p className="lang-desc">{meta.desc}</p>
                    </div>
                    <div className="lang-header-actions">
                        <button
                            className="lang-play-btn"
                            disabled={!topCharts.length}
                            onClick={() => topCharts[0] && playSong(topCharts[0], topCharts, 0)}
                        >
                            <Play size={16} fill="currentColor" /> Play Hits
                        </button>
                        <button
                            className="lang-shuffle-btn"
                            disabled={!topCharts.length}
                            onClick={() => {
                                if (!topCharts.length) return;
                                const rand = Math.floor(Math.random() * topCharts.length);
                                toggleShuffle();
                                playSong(topCharts[rand], topCharts, rand);
                            }}
                        >
                            <Shuffle size={15} /> Shuffle
                        </button>
                    </div>
                </div>
            </header>

            {/* Horizontal Editorial Section Tabs */}
            <div className="lang-tabs-bar" role="tablist" aria-label={`${meta.label} sections`}>
                <button
                    className={`lang-tab-btn ${activeTab === 'explore' && !activePerson ? 'active' : ''}`}
                    onClick={() => handleTabSelect('explore')}
                >
                    Explore
                </button>
                {CATEGORIES.slice(0, 7).map(cat => (
                    <button
                        key={cat.id}
                        className={`lang-tab-btn ${activeTab === cat.id ? 'active' : ''}`}
                        onClick={() => handleTabSelect(cat.id)}
                    >
                        {cat.label}
                    </button>
                ))}
                <button
                    className={`lang-tab-btn ${activeTab === 'heroes' ? 'active' : ''}`}
                    onClick={() => handleTabSelect('heroes')}
                >
                    Heroes
                </button>
                <button
                    className={`lang-tab-btn ${activeTab === 'heroines' ? 'active' : ''}`}
                    onClick={() => handleTabSelect('heroines')}
                >
                    Heroines
                </button>
                <button
                    className={`lang-tab-btn ${activeTab === 'directors' ? 'active' : ''}`}
                    onClick={() => handleTabSelect('directors')}
                >
                    Music Directors
                </button>
            </div>

            {/* ── APPLE MUSIC REGIONAL HUB (EXPLORE) ── */}
            {activeTab === 'explore' && !activePerson && (
                <div className="lang-hub">
                    {hubLoading ? (
                        <div className="loading-screen">
                            <div className="loader" />
                            <p>Loading {meta.label} Music Hub...</p>
                        </div>
                    ) : (
                        <>
                            {/* 1. Featured Editorial Spotlight Cards */}
                            {spotlightItems.length > 0 && (
                                <section className="hub-section">
                                    <div className="hub-editorial-scroll">
                                        {spotlightItems.map(item => (
                                            <div key={item.id} className="hub-editorial-card" onClick={item.onClick}>
                                                <div className="hub-editorial-copy">
                                                    <span className="hub-editorial-eyebrow">{item.eyebrow}</span>
                                                    <h3 className="hub-editorial-title">{item.title}</h3>
                                                    <p className="hub-editorial-sub">{item.subtitle}</p>
                                                </div>
                                                <div className="hub-editorial-art">
                                                    {item.image
                                                        ? <img src={item.image} alt={item.title} loading="lazy" />
                                                        : <div className="hub-art-fallback"><Disc3 size={34} /></div>}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </section>
                            )}

                            {/* 2. Top Songs: 4 on Left + 4 on Right Side-by-Side Columns */}
                            {topCharts.length > 0 && (
                                <section className="hub-section">
                                    <div className="hub-section-head">
                                        <h2>Top Songs</h2>
                                        <button className="hub-see-all" onClick={() => handleTabSelect('top')}>
                                            See All <ChevronRight size={16} />
                                        </button>
                                    </div>
                                    <div className="hub-charts-cols">
                                        {[topCharts.slice(0, 4), topCharts.slice(4, 8)]
                                            .filter(col => col.length > 0)
                                            .map((colSongs, colIdx) => (
                                                <div key={`chart-col-${colIdx}`} className="hub-chart-col">
                                                    {colSongs.map((song, rowIdx) => {
                                                        const globalIdx = colIdx * 4 + rowIdx;
                                                        const active = currentSong?.id === song.id;
                                                        const isDl = downloadingIds.includes(song.id || song.name);
                                                        const thumb = getSongImage(song, 'medium');
                                                        return (
                                                            <div
                                                                key={`chart-${song.id}-${globalIdx}`}
                                                                className={`hub-chart-row ${active ? 'active' : ''}`}
                                                                onClick={() => playSong(song, topCharts, globalIdx)}
                                                            >
                                                                <span className="hub-chart-rank">{globalIdx + 1}</span>
                                                                <div className="hub-chart-thumb">
                                                                    {thumb ? <img src={thumb} alt={song.name} loading="lazy" /> : <Music2 size={18} />}
                                                                </div>
                                                                <div className="hub-chart-meta">
                                                                    <div className="hub-chart-title">{song.name}</div>
                                                                    <div className="hub-chart-artist">
                                                                        {song.artists?.primary?.map(a => a.name).join(', ') || meta.label}
                                                                    </div>
                                                                </div>
                                                                <button
                                                                    type="button"
                                                                    className={`hub-chart-dl ${isDl ? 'downloading' : ''}`}
                                                                    onClick={(e) => { e.stopPropagation(); downloadSong(song); }}
                                                                    aria-label={`Download ${song.name}`}
                                                                    title="Download (320kbps)"
                                                                >
                                                                    <Download size={15} />
                                                                </button>
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            ))}
                                    </div>
                                </section>
                            )}

                            {/* 3. New & Trending Albums / Soundtracks */}
                            {newAlbums.length > 0 && (
                                <section className="hub-section">
                                    <div className="hub-section-head">
                                        <h2>New Releases &amp; Soundtracks</h2>
                                        <button className="hub-see-all" onClick={() => handleTabSelect('latest')}>
                                            Latest <ChevronRight size={16} />
                                        </button>
                                    </div>
                                    <div className="hub-albums-scroll">
                                        {newAlbums.map(al => (
                                            <div key={al.id} className="hub-album-card" onClick={() => navigate(`/album/${al.id}`)}>
                                                <div className="hub-album-art">
                                                    <img src={al.image[al.image.length - 1].url} alt={al.name} loading="lazy" />
                                                </div>
                                                <div className="hub-album-name">{al.name}</div>
                                                <div className="hub-album-sub">
                                                    {al.artists?.primary?.[0]?.name || al.year || meta.label}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </section>
                            )}

                            {/* 4. Latest Songs Carousel */}
                            {latestSongs.length > 0 && (
                                <section className="hub-section">
                                    <div className="hub-section-head">
                                        <h2>Latest {meta.label} Songs</h2>
                                        <button className="hub-see-all" onClick={() => handleTabSelect('latest')}>
                                            See All <ChevronRight size={16} />
                                        </button>
                                    </div>
                                    <div className="songs-scroll hub-songs-scroll">
                                        {latestSongs.slice(0, 12).map((s, idx) => (
                                            <SongCard key={`lat-${s.id}-${idx}`} song={s} queue={latestSongs} index={idx} />
                                        ))}
                                    </div>
                                </section>
                            )}

                            {/* 5. Curated Stations & Moods (Real Artwork Tiles) */}
                            <section className="hub-section">
                                <div className="hub-section-head">
                                    <h2>Stations &amp; Moods</h2>
                                </div>
                                <div className="hub-moods-scroll">
                                    {CURATED_MOODS.map(mood => {
                                        const cover = moodCovers[mood.id];
                                        return (
                                            <div
                                                key={mood.id}
                                                className="hub-mood-card"
                                                style={{ '--mood-accent': mood.accent }}
                                                onClick={() => handleTabSelect(mood.id)}
                                            >
                                                <div className="hub-mood-art">
                                                    {cover
                                                        ? <img src={cover} alt={mood.title} loading="lazy" />
                                                        : <div className="hub-mood-fallback"><Sparkles size={28} /></div>}
                                                    <div className="hub-mood-badge">{meta.label}</div>
                                                </div>
                                                <div className="hub-mood-title">{mood.title}</div>
                                                <div className="hub-mood-sub">{mood.subtitle}</div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </section>

                            {/* 6. Featured Music Directors & Stars */}
                            {(talent.directors.length > 0 || talent.heroes.length > 0) && (
                                <section className="hub-section">
                                    <div className="hub-section-head">
                                        <h2>Stars &amp; Composers</h2>
                                        <button className="hub-see-all" onClick={() => handleTabSelect('directors')}>
                                            All Artists <ChevronRight size={16} />
                                        </button>
                                    </div>
                                    <div className="hub-stars-scroll">
                                        {talent.directors.slice(0, 6).map(name => (
                                            <button
                                                key={`dir-${name}`}
                                                className="hub-star-card"
                                                onClick={() => handlePersonClick(name, 'directors')}
                                            >
                                                <div className="hub-star-avatar">{name[0]}</div>
                                                <div className="hub-star-name">{name}</div>
                                                <div className="hub-star-role">Music Director</div>
                                            </button>
                                        ))}
                                        {talent.heroes.slice(0, 6).map(name => (
                                            <button
                                                key={`hero-${name}`}
                                                className="hub-star-card"
                                                onClick={() => handlePersonClick(name, 'heroes')}
                                            >
                                                <div className="hub-star-avatar hub-star-avatar--hero">{name[0]}</div>
                                                <div className="hub-star-name">{name}</div>
                                                <div className="hub-star-role">{meta.label} Star</div>
                                            </button>
                                        ))}
                                    </div>
                                </section>
                            )}
                        </>
                    )}
                </div>
            )}

            {/* ── HEROES / HEROINES / MUSIC DIRECTORS DIRECTORY ── */}
            {isTalentListView && (
                <div className="language-categories-section">
                    <h2 className="section-title">{meta.label} {roleMeta[activeTab]}</h2>
                    <div className="talent-grid">
                        {(talent[activeTab] || []).map((name, idx) => (
                            <div
                                key={name}
                                className="talent-card"
                                style={{ '--talent-hue': `${(idx * 37) % 360}deg` }}
                                onClick={() => handlePersonClick(name, activeTab)}
                            >
                                <div className="talent-avatar">{name[0]}</div>
                                <div className="talent-info">
                                    <div className="talent-name">{name}</div>
                                    <div className="talent-role"><User size={12} /> {meta.label} {roleMeta[activeTab]}</div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* ── CATEGORY OR ARTIST TRACKLIST VIEW ── */}
            {isSongsView && (
                <div className="lang-content">
                    <div className="cat-section-header">
                        <button
                            className="back-to-categories-btn"
                            onClick={() => handleTabSelect(activePerson ? activePerson.role : 'explore')}
                        >
                            <ArrowLeft size={15} /> Back to {activePerson ? roleMeta[activePerson.role] : meta.label}
                        </button>
                        <div className="cat-section-title">
                            <h2>{meta.label} — {activePerson ? activePerson.name : activeCat?.label}</h2>
                        </div>
                    </div>

                    {initialSongsLoading ? (
                        <div className="loading-screen">
                            <div className="loader" />
                            <p>Loading {activePerson ? activePerson.name : activeCat?.label} songs...</p>
                        </div>
                    ) : (
                        <>
                            {songs.length === 0 ? (
                                <div className="loading-screen">
                                    <Music2 size={36} />
                                    <p>No songs found</p>
                                </div>
                            ) : (
                                <div className="songs-grid">
                                    {songs.map((s, i) => (
                                        <SongCard key={`${s.id}-${i}`} song={s} queue={songs} index={i} />
                                    ))}
                                </div>
                            )}

                            {hasMore && !loadingMore && songs.length > 0 && (
                                <button className="load-more-btn" onClick={loadMore}>Load More</button>
                            )}
                            {loadingMore && (
                                <div className="loading-screen"><div className="loader" /></div>
                            )}
                        </>
                    )}
                </div>
            )}
        </div>
    );
}
