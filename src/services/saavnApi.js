import CryptoJS from 'crypto-js';

/**
 * JioSaavn API — directly backed by JioSaavn's web api.php via Vite/Netlify proxy (/api/saavn)
 * with client-side DES-ECB media URL decryption to 320kbps AAC streams.
 */

const API_BASE = import.meta.env.VITE_SAAVN_API_URL || '/api/saavn';
const DES_KEY = CryptoJS.enc.Utf8.parse('38346591');

async function callSaavn(params) {
    const qs = new URLSearchParams({
        _format: 'json',
        _marker: '0',
        cc: 'in',
        ...params,
    });
    const res = await fetch(`${API_BASE}?${qs.toString()}`);
    if (!res.ok) throw new Error(`API error: ${res.status}`);
    const text = await res.text();
    try {
        return JSON.parse(text);
    } catch {
        throw new Error('Invalid JSON response from JioSaavn API');
    }
}

function decodeHtml(str) {
    if (!str || typeof str !== 'string') return '';
    return str
        .replace(/&quot;/g, '"')
        .replace(/&amp;/g, '&')
        .replace(/&#039;|&apos;/g, "'")
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)));
}

function decryptMediaUrl(encryptedUrl, has320 = true, previewUrl = null) {
    const urls = [];
    if (encryptedUrl) {
        try {
            const decrypted = CryptoJS.DES.decrypt(
                { ciphertext: CryptoJS.enc.Base64.parse(encryptedUrl) },
                DES_KEY,
                { mode: CryptoJS.mode.ECB, padding: CryptoJS.pad.Pkcs7 }
            ).toString(CryptoJS.enc.Utf8);

            if (decrypted && decrypted.startsWith('http')) {
                const secure = decrypted.replace(/^http:\/\//i, 'https://');
                const qualities = has320 ? ['320', '160', '96'] : ['160', '96'];
                for (const q of qualities) {
                    const url = secure.replace(/_(96|160|320)(\.[a-z0-9]+)$/i, `_${q}$2`);
                    urls.push({ quality: `${q}kbps`, url });
                }
            }
        } catch (err) {
            console.warn('Media URL decryption failed:', err);
        }
    }
    if (!urls.length && previewUrl) {
        urls.push({ quality: '96kbps', url: previewUrl.replace(/^http:\/\//i, 'https://') });
    }
    return urls;
}

function buildImageArray(imageField) {
    if (Array.isArray(imageField)) {
        return imageField.map(img => ({
            quality: img.quality,
            url: img.link || img.url,
        }));
    }
    if (!imageField || typeof imageField !== 'string') return [];
    const secure = imageField.replace(/^http:\/\//i, 'https://');
    return ['50x50', '150x150', '500x500'].map(size => ({
        quality: size,
        url: secure.replace(/([_-])(50x50|150x150|500x500)(\.[a-z]+)$/i, `$1${size}$3`),
    }));
}

function parseArtists(rawNames, rawIds, fallbackName) {
    const namesStr = rawNames || fallbackName || '';
    const primaryNames = namesStr ? namesStr.split(',').map(s => decodeHtml(s.trim())).filter(Boolean) : [];
    const primaryIds = rawIds ? String(rawIds).split(',').map(s => s.trim()) : [];
    return {
        primary: primaryNames.map((name, i) => ({
            id: primaryIds[i] || '',
            name,
        })),
    };
}

// ─── Normalisers ─────────────────────────────────────────────────────────────

function extractSortDate(s) {
    const mi = s.more_info || {};
    const rawYear = parseInt(s.year, 10) || 0;
    const relDate = s.release_date || s.releaseDate || mi.release_date || '';
    if (/^\d{4}-\d{2}-\d{2}/.test(relDate)) {
        const digits = relDate.slice(0, 10).replace(/-/g, '');
        return Number(`${digits}000000`);
    }

    const imgUrl = typeof s.image === 'string'
        ? s.image
        : (s.image?.[0]?.url || s.image?.[0]?.link || '');
    const match = imgUrl.match(/-(19\d{2}|20\d{2})(\d{4})(\d{6})?-(?:50x50|150x150|500x500)\./);
    if (match) {
        const imgYear = parseInt(match[1], 10);
        // Only trust image upload timestamp when it matches the song's release year
        if (!rawYear || Math.abs(imgYear - rawYear) <= 1 && imgYear === rawYear) {
            return Number(`${match[1]}${match[2]}${match[3] || '000000'}`);
        }
    }

    return rawYear ? rawYear * 10000000000 : 0;
}

function normaliseSong(s) {
    if (!s) return s;
    const mi = s.more_info || {};
    const has320 =
        s['320kbps'] === true || s['320kbps'] === 'true' ||
        mi['320kbps'] === true || mi['320kbps'] === 'true';
    const downloadUrl = Array.isArray(s.downloadUrl)
        ? s.downloadUrl.map(d => ({ quality: d.quality, url: d.link || d.url }))
        : decryptMediaUrl(s.encrypted_media_url || mi.encrypted_media_url, has320, s.media_preview_url || mi.media_preview_url);

    const albumName = typeof s.album === 'string'
        ? decodeHtml(s.album)
        : decodeHtml(s.album?.name || mi.album || '');

    let artists = s.artists?.primary ? s.artists : null;
    if (!artists && Array.isArray(mi.artistMap?.primary_artists) && mi.artistMap.primary_artists.length) {
        artists = {
            primary: mi.artistMap.primary_artists.map(a => ({
                id: a.id || '',
                name: decodeHtml(a.name || ''),
            })),
        };
    }
    if (!artists) {
        artists = parseArtists(
            s.primary_artists || s.primaryArtists || mi.primary_artists,
            s.primary_artists_id || s.primaryArtistsId || mi.primary_artists_id,
            s.singers || mi.singers || s.music || mi.music || s.subtitle
        );
    }

    return {
        ...s,
        name: decodeHtml(s.song || s.title || s.name || ''),
        album: {
            id: s.albumid || s.album?.id || mi.album_id || '',
            name: albumName,
        },
        year: s.year || s.release_date || s.releaseDate || mi.release_date || '',
        language: (s.language || mi.language || '').toLowerCase(),
        music: decodeHtml(s.music || mi.music || ''),
        starring: decodeHtml(s.starring || mi.starring || ''),
        sortDate: extractSortDate(s),
        duration: Number(s.duration || mi.duration) || 0,
        artists,
        image: buildImageArray(s.image),
        downloadUrl,
    };
}

function normaliseAlbum(al) {
    if (!al) return al;
    return {
        ...al,
        id: al.albumid || al.id,
        name: decodeHtml(al.title || al.name || ''),
        year: al.year || al.release_date || al.releaseDate || '',
        artists: al.artists?.primary
            ? al.artists
            : parseArtists(
                al.primary_artists || al.primaryArtists,
                al.primary_artists_id || al.primaryArtistsId,
                al.music
            ),
        image: buildImageArray(al.image),
    };
}

function normaliseArtist(ar) {
    if (!ar) return ar;
    return {
        ...ar,
        id: ar.artistId || ar.id,
        name: decodeHtml(ar.name || ar.title || ''),
        followerCount: ar.follower_count || ar.followerCount || null,
        image: buildImageArray(ar.image),
    };
}

// ─── API calls ────────────────────────────────────────────────────────────────

const GENRE_LANGUAGE_SET = new Set([
    'telugu', 'hindi', 'tamil', 'kannada', 'malayalam',
    'punjabi', 'english', 'bengali', 'marathi', 'bhojpuri',
]);

const GENRE_FILLER_WORDS = new Set([
    'song', 'songs', 'hits', 'hit', 'music', 'track', 'tracks',
    'playlist', 'playlists', 'best', 'top', 'all', 'new', 'old',
    'super', 'superhit', 'special', 'collection', 'jukebox', 'gaane', 'patalu',
]);

const LANG_LOVE_PLAYLISTS = {
    telugu: '158225216',
    hindi: '1139074020',
    tamil: '1139646951',
    kannada: '1139761568',
    malayalam: '1139764479',
    punjabi: '1139373783',
    english: '87510850',
    bengali: '1139680923',
    marathi: '1139764114',
    bhojpuri: '1139868403',
};

const GENRE_KEYWORDS = {
    melody: {
        aliases: ['melody', 'melodies', 'melodious', 'soothing', 'soft', 'pleasant'],
        queries: (lang) => lang
            ? [`${lang} romantic`, `${lang} melodies`, `${lang} love`, `${lang} hits`]
            : ['telugu romantic', 'melody hits', 'hindi romantic', 'tamil melody'],
        curatedIds: (lang) => lang && LANG_LOVE_PLAYLISTS[lang]
            ? [LANG_LOVE_PLAYLISTS[lang]]
            : [LANG_LOVE_PLAYLISTS.telugu, LANG_LOVE_PLAYLISTS.hindi, LANG_LOVE_PLAYLISTS.tamil],
        songFallback: (lang) => lang ? `${lang} melody hits` : 'melody hits',
    },
    mass: {
        aliases: ['mass', 'mas', 'item', 'dappu', 'beat', 'beats', 'high', 'energetic'],
        queries: (lang) => lang
            ? [`${lang} mass`, `${lang} party`, `${lang} dance`]
            : ['mass hits', 'telugu mass', 'tamil mass', 'party hits'],
        songFallback: (lang) => lang ? `${lang} mass hits` : 'mass hits',
    },
    love: {
        aliases: ['love', 'romantic', 'romance', 'prema', 'pyaar', 'ishq', 'kadhal', 'couple', 'valentine'],
        queries: (lang) => lang
            ? [`${lang} romantic`, `${lang} love songs`, `${lang} love`]
            : ['telugu romantic', 'romantic hits', 'tamil love', 'most streamed love songs'],
        curatedIds: (lang) => lang && LANG_LOVE_PLAYLISTS[lang]
            ? [LANG_LOVE_PLAYLISTS[lang]]
            : [LANG_LOVE_PLAYLISTS.telugu, LANG_LOVE_PLAYLISTS.hindi, LANG_LOVE_PLAYLISTS.tamil, LANG_LOVE_PLAYLISTS.english],
        songFallback: (lang) => lang ? `${lang} romantic hits` : 'romantic love songs',
    },
    party: {
        aliases: ['party', 'dance', 'club', 'dj', 'edm', 'remix', 'mashup', 'peppy'],
        queries: (lang) => lang
            ? [`${lang} party`, `${lang} dance`, `${lang} dj`]
            : ['telugu party', 'party hits', 'dance hits', 'bollywood party'],
        songFallback: (lang) => lang ? `${lang} party hits` : 'party hits',
    },
    sad: {
        aliases: ['sad', 'breakup', 'heartbreak', 'emotional', 'pain', 'alone', 'cry'],
        queries: (lang) => lang
            ? [`${lang} sad`, `${lang} heartbreak`, `${lang} breakup`]
            : ['telugu sad', 'sad songs', 'hindi sad', 'breakup songs'],
        songFallback: (lang) => lang ? `${lang} sad songs` : 'sad hits',
    },
    devotional: {
        aliases: ['devotional', 'bhakti', 'bhajan', 'god', 'temple', 'stotra', 'mantra', 'suprabhatam'],
        queries: (lang) => lang
            ? [`${lang} devotional`, `${lang} bhakti`]
            : ['telugu devotional', 'devotional songs', 'hindi bhakti'],
        songFallback: (lang) => lang ? `${lang} devotional songs` : 'devotional bhakti',
    },
    folk: {
        aliases: ['folk', 'janapadam', 'village', 'classical', 'carnatic'],
        queries: (lang) => lang
            ? [`${lang} folk`, `${lang} janapadam`]
            : ['telugu folk', 'folk hits', 'punjabi folk'],
        songFallback: (lang) => lang ? `${lang} folk songs` : 'folk songs',
    },
    chill: {
        aliases: ['chill', 'lofi', 'lo-fi', 'relax', 'sleep', 'night', 'unplugged', 'acoustic', 'drive'],
        queries: (lang) => lang
            ? [`${lang} lofi`, `${lang} unplugged`, `${lang} chill`, `${lang} romantic`]
            : ['lofi hits', 'chill hits', 'unplugged songs'],
        songFallback: (lang) => lang ? `${lang} unplugged` : 'lofi chill',
    },
    workout: {
        aliases: ['workout', 'gym', 'fitness', 'running', 'motivation'],
        queries: (lang) => lang
            ? [`${lang} workout`, `${lang} gym`, `${lang} party`]
            : ['workout hits', 'gym motivation', 'bollywood workout'],
        songFallback: (lang) => lang ? `${lang} gym hits` : 'workout hits',
    },
    retro: {
        aliases: ['retro', '90s', '80s', '70s', 'evergreen', 'classic', 'classics', 'golden'],
        queries: (lang) => lang
            ? [`${lang} 90s`, `${lang} 80s`, `${lang} retro`, `${lang} evergreen`]
            : ['telugu 1990s', '90s hits', 'retro hits', 'evergreen classics'],
        songFallback: (lang) => lang ? `${lang} 90s hits` : '90s evergreen hits',
    },
};

function interleaveLists(lists) {
    const out = [];
    const maxLen = Math.max(0, ...lists.map(l => l.length));
    for (let i = 0; i < maxLen; i++) {
        for (const list of lists) {
            if (list[i]) out.push(list[i]);
        }
    }
    return out;
}

function detectGenreQuery(rawQuery) {
    const tokens = rawQuery
        .toLowerCase()
        .replace(/[^a-z0-9-\s]/g, ' ')
        .split(/\s+/)
        .filter(Boolean);
    if (!tokens.length) return null;

    let lang = null;
    let genreKey = null;
    let hasFiller = false;
    const extraTokens = [];

    for (const tok of tokens) {
        if (!lang && GENRE_LANGUAGE_SET.has(tok)) {
            lang = tok;
            continue;
        }
        let matchedGenre = null;
        for (const [key, def] of Object.entries(GENRE_KEYWORDS)) {
            if (def.aliases.includes(tok)) {
                matchedGenre = key;
                break;
            }
        }
        if (matchedGenre) {
            if (!genreKey) genreKey = matchedGenre;
            continue;
        }
        if (GENRE_FILLER_WORDS.has(tok)) {
            hasFiller = true;
            continue;
        }
        extraTokens.push(tok);
    }

    if (!genreKey) return null;
    // Allow hero/director + genre combos like "prabhas mass songs" or "allu arjun party songs"
    if (extraTokens.length > 0) {
        if (!hasFiller || extraTokens.length > 3) return null;
        return { lang, genreKey, subject: extraTokens.join(' ') };
    }
    return { lang, genreKey, subject: null };
}

async function searchGenreSongs({ lang, genreKey, subject }, page = 0, limit = 20) {
    const def = GENRE_KEYWORDS[genreKey];
    if (!def) return [];

    // Subject+genre query (e.g. "allu arjun mass songs", "prabhas love songs")
    if (subject) {
        const subjLower = subject.toLowerCase();
        const [plRes, directRes] = await Promise.all([
            callSaavn({ __call: 'search.getPlaylistResults', q: `${subject} ${genreKey}`, p: 1, n: 5 }).catch(() => null),
            callSaavn({ __call: 'search.getResults', q: `${subject} ${genreKey} ${lang || ''}`.trim(), p: page + 1, n: limit }).catch(() => null),
        ]);
        const matchingPlaylists = (plRes?.results || [])
            .filter(pl => decodeHtml(pl.listname || '').toLowerCase().includes(subjLower))
            .slice(0, 2);
        const plDetails = await Promise.all(
            matchingPlaylists.map(pl => callSaavn({ __call: 'playlist.getDetails', listid: pl.listid }).catch(() => null))
        );
        const plSongs = interleaveLists(plDetails.map(d => (d?.songs || []).map(normaliseSong)));
        const directSongs = (directRes?.results || directRes?.songs?.results || []).map(normaliseSong);
        return dedupeSongs([...plSongs, ...directSongs]).slice(0, limit);
    }

    const plQueries = def.queries(lang);
    const curatedIds = page === 0 && def.curatedIds ? def.curatedIds(lang) : [];

    const playlistGroups = await Promise.all(
        plQueries.slice(0, 3).map(q =>
            callSaavn({ __call: 'search.getPlaylistResults', q, p: 1, n: 6 }).catch(() => null)
        )
    );

    const allPlaylists = [];
    const seenPl = new Set(curatedIds);
    for (const grp of playlistGroups) {
        for (const pl of grp?.results || []) {
            if (!pl?.listid || seenPl.has(pl.listid)) continue;
            seenPl.add(pl.listid);
            allPlaylists.push(pl);
        }
    }

    let orderedPlaylists = allPlaylists;
    if (lang) {
        orderedPlaylists = [
            ...allPlaylists.filter(p => (p.language || '').toLowerCase() === lang),
            ...allPlaylists.filter(p => (p.language || '').toLowerCase() !== lang),
        ];
    } else if (allPlaylists.length > 1) {
        // Interleave across distinct languages so one language does not dominate
        const byLang = {};
        for (const pl of allPlaylists) {
            const k = (pl.language || 'other').toLowerCase();
            if (!byLang[k]) byLang[k] = [];
            byLang[k].push(pl);
        }
        orderedPlaylists = interleaveLists(Object.values(byLang));
    }

    const startIdx = page * 2;
    const chosenIds = [
        ...curatedIds,
        ...orderedPlaylists.slice(startIdx, startIdx + Math.max(2, 4 - curatedIds.length)).map(p => p.listid),
    ].slice(0, 4);

    const detailsList = await Promise.all(
        chosenIds.map(listid =>
            callSaavn({ __call: 'playlist.getDetails', listid }).catch(() => null)
        )
    );

    const trackLists = detailsList
        .map(d => (Array.isArray(d?.songs) ? d.songs.map(normaliseSong) : []))
        .filter(list => list.length > 0);

    let songs = interleaveLists(trackLists);

    if (lang) {
        const langFiltered = songs.filter(s => (s.language || '').toLowerCase() === lang);
        if (langFiltered.length >= 6) {
            songs = langFiltered;
        }
    }

    // Supplement with curated fallback track search if playlist results are sparse
    if (songs.length < limit) {
        const fallbackData = await callSaavn({
            __call: 'search.getResults',
            q: def.songFallback(lang),
            p: page + 1,
            n: limit,
        }).catch(() => null);
        const fallbackSongs = (fallbackData?.results || fallbackData?.songs?.results || []).map(normaliseSong);
        const filteredFallback = lang
            ? fallbackSongs.filter(s => (s.language || '').toLowerCase() === lang)
            : fallbackSongs;
        songs = [...songs, ...(filteredFallback.length ? filteredFallback : fallbackSongs)];
    }

    return dedupeSongs(songs).slice(0, limit);
}

export async function searchSongs(query, page = 0, limit = 20) {
    try {
        const cleanQ = (query || '').trim();
        if (!cleanQ) return [];

        const genreIntent = detectGenreQuery(cleanQ);
        if (genreIntent) {
            const genreResults = await searchGenreSongs(genreIntent, page, limit);
            if (genreResults.length > 0) return genreResults;
        }

        const [data, albumSearchData] = await Promise.all([
            callSaavn({
                __call: 'search.getResults',
                q: cleanQ,
                p: page + 1,
                n: limit,
            }),
            page === 0
                ? callSaavn({ __call: 'search.getAlbumResults', q: cleanQ, p: 1, n: 4 }).catch(() => null)
                : Promise.resolve(null),
        ]);
        const results = (data?.results || data?.songs?.results || []).map(normaliseSong);

        // Fetch full album tracklists when query matches a movie/album title (e.g. RRR, Peddi, Devara)
        const needle = cleanQ.toLowerCase();
        const queryTokens = needle.split(/\s+/).filter(w => w.length >= 2);
        const matchingAlbums = (albumSearchData?.results || [])
            .filter(al => {
                const title = decodeHtml(al.title || al.name || '').toLowerCase();
                if (!title) return false;
                if (title.includes(needle)) return true;
                return queryTokens.length > 0 && queryTokens.every(t => title.includes(t));
            })
            .slice(0, 2);

        let albumTracks = [];
        if (matchingAlbums.length > 0) {
            const albumDetails = await Promise.all(
                matchingAlbums.map(al =>
                    callSaavn({ __call: 'content.getAlbumDetails', albumid: al.albumid || al.id }).catch(() => null)
                )
            );
            albumTracks = albumDetails.flatMap(d => (d?.songs || []).map(normaliseSong));
        }

        let extra = [];
        // If searching a hero/heroine/director name on page 0 yields few hits, supplement with "<name> songs"
        if (page === 0 && results.length < 10 && albumTracks.length === 0 && !/\bsongs?\b/i.test(cleanQ)) {
            const extraData = await callSaavn({
                __call: 'search.getResults',
                q: `${cleanQ} songs`,
                p: 1,
                n: limit,
            }).catch(() => null);
            extra = (extraData?.results || extraData?.songs?.results || []).map(normaliseSong);
        }

        const merged = dedupeSongs([...results, ...albumTracks, ...extra]);

        // Boost songs matching title, album, starring actor, music director, or primary artists
        return merged.sort((a, b) => {
            const score = (s) => {
                let pts = 0;
                const nameLower = (s.name || '').toLowerCase();
                const albumLower = (s.album?.name || '').toLowerCase();
                if (nameLower === needle) pts += 6;
                else if (nameLower.includes(needle)) pts += 2;
                if (albumLower.includes(needle)) pts += 3;
                if ((s.starring || '').toLowerCase().includes(needle)) pts += 3;
                if ((s.music || '').toLowerCase().includes(needle)) pts += 3;
                if ((s.artists?.primary || []).some(ar => ar.name.toLowerCase().includes(needle))) pts += 2;
                return pts;
            };
            return score(b) - score(a);
        }).slice(0, limit);
    } catch (e) { console.error('searchSongs error:', e); return []; }
}

export async function searchAlbums(query, page = 0, limit = 20) {
    try {
        const data = await callSaavn({
            __call: 'search.getAlbumResults',
            q: query,
            p: page + 1,
            n: limit,
        });
        const results = data?.results || data?.albums?.results || [];
        return results.map(normaliseAlbum);
    } catch (e) { console.error('searchAlbums error:', e); return []; }
}

export async function searchArtists(query, page = 0, limit = 20) {
    try {
        const data = await callSaavn({
            __call: 'search.getArtistResults',
            q: query,
            p: page + 1,
            n: limit,
        });
        const results = data?.results || data?.artists?.results || [];
        return results.map(normaliseArtist);
    } catch (e) { console.error('searchArtists error:', e); return []; }
}

export async function getSongById(id) {
    if (!id) return null;
    try {
        const data = await callSaavn({
            __call: 'song.getDetails',
            pids: id,
        });
        const raw = Array.isArray(data?.songs)
            ? data.songs[0]
            : (data?.[id] || (data && typeof data === 'object' ? Object.values(data).find(v => v?.id || v?.song) : null));
        return raw ? normaliseSong(raw) : null;
    } catch (e) { console.error('getSongById error:', e); return null; }
}

export async function getAlbum(id) {
    try {
        const data = await callSaavn({
            __call: 'content.getAlbumDetails',
            albumid: id,
        });
        const album = data?.albumDetails || data;
        const songs = (data?.songs?.results || data?.songs || []).map(normaliseSong);
        return { ...normaliseAlbum(album), songs };
    } catch (e) { console.error('getAlbum error:', e); return {}; }
}

export async function getArtist(id) {
    try {
        const data = await callSaavn({
            __call: 'artist.getArtistPageDetails',
            artistId: id,
            n_song: 30,
        });
        return normaliseArtist(data);
    } catch (e) { console.error('getArtist error:', e); return {}; }
}

export async function getArtistSongs(id) {
    try {
        const data = await callSaavn({
            __call: 'artist.getArtistPageDetails',
            artistId: id,
            n_song: 30,
        });
        const results = data?.topSongs?.songs || data?.topSongs || data?.results || [];
        return results.map(normaliseSong);
    } catch (e) { console.error('getArtistSongs error:', e); return []; }
}

const LANG_QUERIES = {
    hindi: 'hindi',
    telugu: 'telugu',
    tamil: 'tamil',
    kannada: 'kannada',
    malayalam: 'malayalam',
    punjabi: 'punjabi',
    english: 'english',
    bengali: 'bengali',
    marathi: 'marathi',
    bhojpuri: 'bhojpuri',
};

// Category keywords appended to language name for targeted search
const currentYear = new Date().getFullYear();
export const CATEGORIES = [
    { id: 'latest', label: 'Latest', icon: '🆕', keyword: `${currentYear}` },
    { id: 'love', label: 'Love', icon: '❤️', keyword: 'love' },
    { id: 'mass', label: 'Mass', icon: '🔥', keyword: 'mass' },
    { id: 'party', label: 'Party', icon: '🎉', keyword: 'party' },
    { id: 'sad', label: 'Sad', icon: '😢', keyword: 'sad' },
    { id: 'devotional', label: 'Devotional', icon: '🙏', keyword: 'devotional' },
    { id: 'top', label: 'Top Hits', icon: '⭐', keyword: `top hits ${currentYear}` },
    { id: 'folk', label: 'Folk', icon: '🪘', keyword: 'folk' },
    { id: 'melody', label: 'Melody', icon: '🎶', keyword: 'melody' },
    { id: 'peppy', label: 'Peppy', icon: '😄', keyword: 'dance' },
];

export async function getSongsByLanguage(lang, page = 0, limit = 30) {
    const base = LANG_QUERIES[lang] || lang;
    return searchSongs(`${base} top songs ${currentYear - 1} ${currentYear}`, page, limit);
}

function dedupeSongs(list) {
    const seen = new Set();
    return list.filter(s => {
        if (!s?.id || seen.has(s.id)) return false;
        seen.add(s.id);
        return true;
    });
}

async function getLaunchLatestSongs(lang, maxAlbums = 3) {
    try {
        const launch = await callSaavn({
            __call: 'webapi.getLaunchData',
            api_version: '4',
            _lang: lang,
        });
        const trending = launch?.new_trending || [];
        const newAlbums = launch?.new_albums || [];
        const topCharts = (launch?.charts || []).slice(0, 1);

        const directSongs = trending
            .filter(item => item?.type === 'song')
            .map(normaliseSong);

        const albumIds = [];
        const seenAlbum = new Set();
        for (const item of [...trending, ...newAlbums]) {
            if (item?.type === 'album' || item?.albumid || (!item?.type && item?.id)) {
                const aid = item.id || item.albumid;
                if (aid && !seenAlbum.has(aid)) {
                    seenAlbum.add(aid);
                    albumIds.push(aid);
                }
            }
            if (albumIds.length >= maxAlbums) break;
        }

        const chartIds = topCharts
            .map(c => c.id || c.listid)
            .filter(Boolean);

        const [albumDetails, chartDetails] = await Promise.all([
            Promise.all(albumIds.map(albumid =>
                callSaavn({ __call: 'content.getAlbumDetails', albumid }).catch(() => null)
            )),
            Promise.all(chartIds.map(listid =>
                callSaavn({ __call: 'playlist.getDetails', listid }).catch(() => null)
            )),
        ]);

        const albumSongs = albumDetails.flatMap(d => (d?.songs || []).map(normaliseSong));
        const chartSongs = chartDetails.flatMap(d => (d?.songs || []).map(normaliseSong));
        return dedupeSongs([...directSongs, ...albumSongs, ...chartSongs]);
    } catch {
        return [];
    }
}

export async function getSongsByCategory(lang, categoryId, page = 0, limit = 30) {
    const base = LANG_QUERIES[lang] || lang;
    const cat = CATEGORIES.find(c => c.id === categoryId);
    const keyword = cat ? cat.keyword : categoryId;

    if (categoryId === 'latest') {
        const fetchLimit = Math.max(limit, 40);
        const [launchSongs, searchRaw] = await Promise.all([
            page === 0 && lang && LANG_QUERIES[lang]
                ? getLaunchLatestSongs(lang, limit <= 15 ? 2 : 3)
                : Promise.resolve([]),
            searchSongs(`${base} ${currentYear}`.trim(), page, fetchLimit),
        ]);
        const deduped = dedupeSongs([...launchSongs, ...searchRaw]);

        // Strictly keep recent releases (>= currentYear - 1) when available so old tracks don't pollute Latest
        const minRecentYear = currentYear - 1;
        const recentOnly = deduped.filter(s => (parseInt(s.year, 10) || 0) >= minRecentYear);
        let pool = recentOnly.length >= Math.min(4, limit) ? recentOnly : deduped;

        // If a specific language was requested, prefer tracks tagged with that language
        if (lang && LANG_QUERIES[lang]) {
            const langMatches = pool.filter(s => s.language === lang.toLowerCase());
            if (langMatches.length >= Math.min(4, limit)) {
                pool = langMatches;
            }
        }

        // Date-wise descending sort (newest release timestamp first)
        pool.sort((a, b) => (b.sortDate || 0) - (a.sortDate || 0));
        return pool.slice(0, limit);
    }

    const results = await searchSongs(`${base} ${keyword}`.trim(), page, limit);
    return dedupeSongs(results).slice(0, limit);
}

export const LANGUAGE_TALENT = {
    telugu: {
        heroes: ['Prabhas', 'Mahesh Babu', 'Allu Arjun', 'Jr. NTR', 'Ram Charan', 'Pawan Kalyan', 'Nani', 'Vijay Deverakonda', 'Chiranjeevi', 'Nagarjuna'],
        heroines: ['Samantha', 'Rashmika Mandanna', 'Sai Pallavi', 'Pooja Hegde', 'Kajal Aggarwal', 'Anushka Shetty', 'Trisha', 'Sreeleela', 'Tamannaah', 'Keerthy Suresh'],
        directors: ['Devi Sri Prasad', 'Thaman S', 'Anirudh Ravichander', 'M.M. Keeravaani', 'Mani Sharma', 'Mickey J Meyer', 'Gopi Sundar', 'Harris Jayaraj', 'Sai Abhyankkar', 'Hesham Abdul Wahab'],
    },
    hindi: {
        heroes: ['Shah Rukh Khan', 'Salman Khan', 'Ranbir Kapoor', 'Hrithik Roshan', 'Aamir Khan', 'Ranveer Singh', 'Akshay Kumar', 'Vicky Kaushal', 'Varun Dhawan', 'Kartik Aaryan'],
        heroines: ['Deepika Padukone', 'Alia Bhatt', 'Katrina Kaif', 'Priyanka Chopra', 'Kareena Kapoor', 'Shraddha Kapoor', 'Kiara Advani', 'Anushka Sharma', 'Kriti Sanon', 'Triptii Dimri'],
        directors: ['Pritam', 'A.R. Rahman', 'Vishal-Shekhar', 'Amit Trivedi', 'Shankar-Ehsaan-Loy', 'Mithoon', 'Sachin-Jigar', 'Tanishk Bagchi', 'Amaal Mallik', 'Anirudh Ravichander'],
    },
    tamil: {
        heroes: ['Vijay', 'Ajith Kumar', 'Rajinikanth', 'Kamal Haasan', 'Suriya', 'Dhanush', 'Vikram', 'Sivakarthikeyan', 'Silambarasan', 'Karthi'],
        heroines: ['Nayanthara', 'Trisha', 'Samantha', 'Sai Pallavi', 'Keerthy Suresh', 'Tamannaah', 'Pooja Hegde', 'Shruti Haasan', 'Priyanka Mohan', 'Aishwarya Rajesh'],
        directors: ['Anirudh Ravichander', 'A.R. Rahman', 'Ilaiyaraaja', 'Yuvan Shankar Raja', 'Harris Jayaraj', 'Santhosh Narayanan', 'G.V. Prakash Kumar', 'D. Imman', 'Devi Sri Prasad', 'Sai Abhyankkar'],
    },
    kannada: {
        heroes: ['Yash', 'Puneeth Rajkumar', 'Sudeep', 'Darshan', 'Rishab Shetty', 'Rakshit Shetty', 'Shiva Rajkumar', 'Ganesh'],
        heroines: ['Rashmika Mandanna', 'Srinidhi Shetty', 'Rachita Ram', 'Ashika Ranganath', 'Radhika Pandit', 'Sapthami Gowda'],
        directors: ['Ravi Basrur', 'B. Ajaneesh Loknath', 'Arjun Janya', 'V. Harikrishna', 'Charan Raj', 'Mano Murthy'],
    },
    malayalam: {
        heroes: ['Mohanlal', 'Mammootty', 'Dulquer Salmaan', 'Fahadh Faasil', 'Prithviraj Sukumaran', 'Tovino Thomas', 'Nivin Pauly', 'Naslen'],
        heroines: ['Nazriya Nazim', 'Sai Pallavi', 'Manju Warrier', 'Parvathy Thiruvothu', 'Aishwarya Lekshmi', 'Mamitha Baiju', 'Kalyani Priyadarshan'],
        directors: ['Sushin Shyam', 'Hesham Abdul Wahab', 'Gopi Sundar', 'Shaan Rahman', 'Deepak Dev', 'Jakes Bejoy', 'Justin Varghese'],
    },
    punjabi: {
        heroes: ['Diljit Dosanjh', 'Ammy Virk', 'Gippy Grewal', 'Parmish Verma', 'Tarsem Jassar', 'Ranjit Bawa'],
        heroines: ['Sonam Bajwa', 'Neeru Bajwa', 'Shehnaaz Gill', 'Sargun Mehta', 'Nimrat Khaira', 'Tania'],
        directors: ['B Praak', 'Jaani', 'Intense', 'Ikky', 'Desi Crew', 'Avvy Sra', 'Karan Aujla'],
    },
    english: {
        heroes: ['The Weeknd', 'Ed Sheeran', 'Justin Bieber', 'Drake', 'Bruno Mars', 'Shawn Mendes', 'Post Malone', 'Harry Styles'],
        heroines: ['Taylor Swift', 'Ariana Grande', 'Billie Eilish', 'Dua Lipa', 'Sabrina Carpenter', 'Rihanna', 'Lady Gaga', 'Olivia Rodrigo'],
        directors: ['Alan Walker', 'Calvin Harris', 'Marshmello', 'David Guetta', 'Metro Boomin', 'Martin Garrix', 'DJ Snake', 'Hans Zimmer'],
    },
    bengali: {
        heroes: ['Dev', 'Prosenjit Chatterjee', 'Jeet', 'Abir Chatterjee', 'Ankush Hazra', 'Jisshu Sengupta'],
        heroines: ['Mimi Chakraborty', 'Nusrat Jahan', 'Subhashree Ganguly', 'Rukmini Maitra', 'Koel Mallick', 'Swastika Mukherjee'],
        directors: ['Anupam Roy', 'Jeet Gannguli', 'Indraadip Dasgupta', 'Savvy', 'Arindom', 'Debojyoti Mishra'],
    },
    marathi: {
        heroes: ['Riteish Deshmukh', 'Swapnil Joshi', 'Ankush Chaudhari', 'Subodh Bhave', 'Lalit Prabhakar', 'Siddharth Jadhav'],
        heroines: ['Sai Tamhankar', 'Amruta Khanvilkar', 'Prajakta Mali', 'Sonalee Kulkarni', 'Pooja Sawant', 'Mrunmayee Deshpande'],
        directors: ['Ajay-Atul', 'Avadhoot Gupte', 'Amitraj', 'Pankaj Padghan', 'Chinar-Mahesh', 'Nilesh Moharir'],
    },
    bhojpuri: {
        heroes: ['Pawan Singh', 'Khesari Lal Yadav', 'Nirahua', 'Ritesh Pandey', 'Arvind Akela Kallu', 'Pradeep Pandey'],
        heroines: ['Akshara Singh', 'Amrapali Dubey', 'Kajal Raghwani', 'Rani Chatterjee', 'Monalisa', 'Shweta Sharma'],
        directors: ['Chhote Baba', 'Arya Sharma', 'Priyanshu Singh', 'Om Jha', 'Madhukar Anand', 'Rajnish Mishra'],
    },
};

export async function getSongsByPerson(personName, role = 'heroes', lang = '', page = 0, limit = 30) {
    const cleanName = (personName || '').trim();
    if (!cleanName) return [];
    const baseLang = LANG_QUERIES[lang] || lang || '';
    const fetchLimit = Math.max(limit, 35);
    const needle = cleanName.toLowerCase();
    const targetLang = lang ? lang.toLowerCase() : '';

    const primaryQuery = baseLang ? `${cleanName} ${baseLang}` : cleanName;

    const [langSearch, broadSearch, playlistSearch, artistSearch] = await Promise.all([
        searchSongs(primaryQuery, page, fetchLimit),
        page === 0 && baseLang ? searchSongs(cleanName, 0, fetchLimit) : Promise.resolve([]),
        page === 0
            ? callSaavn({ __call: 'search.getPlaylistResults', q: cleanName, p: 1, n: 5 }).catch(() => null)
            : Promise.resolve(null),
        page === 0 && role === 'directors'
            ? searchArtists(cleanName, 0, 3).catch(() => [])
            : Promise.resolve([]),
    ]);

    // Fetch curated "Let's Play - <Star>" playlists when the playlist name actually matches the star
    const verifiedPlaylists = (playlistSearch?.results || [])
        .filter(pl => decodeHtml(pl.listname || '').toLowerCase().includes(needle))
        .sort((a, b) => {
            const am = targetLang && (a.language || '').toLowerCase() === targetLang ? 1 : 0;
            const bm = targetLang && (b.language || '').toLowerCase() === targetLang ? 1 : 0;
            return bm - am;
        })
        .slice(0, 2);

    const matchingArtist = (artistSearch || []).find(ar =>
        (ar.name || '').toLowerCase().includes(needle)
    );

    const [plDetails, artistTopSongs] = await Promise.all([
        Promise.all(verifiedPlaylists.map(pl =>
            callSaavn({ __call: 'playlist.getDetails', listid: pl.listid }).catch(() => null)
        )),
        matchingArtist?.id ? getArtistSongs(matchingArtist.id).catch(() => []) : Promise.resolve([]),
    ]);

    const playlistSongs = plDetails.flatMap(d => (d?.songs || []).map(normaliseSong));
    const results = dedupeSongs([...playlistSongs, ...artistTopSongs, ...langSearch, ...broadSearch]);

    const scored = results.map(s => {
        let pts = 0;
        if (targetLang && s.language === targetLang) pts += 5;
        if (role === 'directors') {
            if ((s.music || '').toLowerCase().includes(needle)) pts += 6;
            if ((s.artists?.primary || []).some(a => a.name.toLowerCase().includes(needle))) pts += 5;
        } else {
            if ((s.starring || '').toLowerCase().includes(needle)) pts += 6;
            if ((s.artists?.primary || []).some(a => a.name.toLowerCase().includes(needle))) pts += 4;
        }
        return { s, pts };
    });

    scored.sort((a, b) => b.pts - a.pts || ((b.s.sortDate || 0) - (a.s.sortDate || 0)));
    return scored.map(x => x.s).slice(0, limit);
}

export async function getPersonalizedSuggestions({ recentlyPlayed = [], profile = {}, limit = 14 } = {}) {
    const topEntry = (map = {}) =>
        Object.entries(map).sort((a, b) => b[1] - a[1]);

    const langEntries = topEntry(profile.languages);
    const artistEntries = topEntry(profile.artists);
    const moodEntries = topEntry(profile.moods);

    const topLang = langEntries[0]?.[0] || recentlyPlayed[0]?.language || '';
    const secondLang = langEntries[1]?.[0] || '';
    const topArtist = artistEntries[0]?.[0] || recentlyPlayed[0]?.artists?.primary?.[0]?.name || '';
    const topMood = moodEntries[0]?.[0] || '';

    const playedIds = new Set(recentlyPlayed.map(s => s.id));

    if (!topLang && !topArtist) {
        const starter = await Promise.all([
            searchSongs(`telugu ${currentYear}`, 0, 8),
            searchSongs(`hindi ${currentYear}`, 0, 8),
        ]);
        const merged = dedupeSongs([...starter[0], ...starter[1]])
            .sort((a, b) => (b.sortDate || 0) - (a.sortDate || 0));
        return {
            songs: merged.slice(0, limit),
            reason: 'Trending picks across languages — play songs to personalize',
        };
    }

    const queries = [];
    if (topArtist) {
        queries.push(searchSongs(`${topArtist} ${topLang}`.trim(), 0, 14));
    }
    if (topLang) {
        const moodQ = topMood ? `${topLang} ${topMood} songs` : `${topLang} hit songs ${currentYear}`;
        queries.push(searchSongs(moodQ, 0, 14));
    }
    if (secondLang && secondLang !== topLang) {
        queries.push(searchSongs(`${secondLang} hit songs ${currentYear}`, 0, 10));
    }

    const batches = await Promise.all(queries);
    const allCandidates = dedupeSongs(batches.flat());

    // Exclude songs the user just played so suggestions feel fresh (fallback if too few)
    const fresh = allCandidates.filter(s => !playedIds.has(s.id));
    let finalPool = fresh.length >= Math.min(6, limit) ? fresh : allCandidates;

    // Prioritize top language first while keeping variety
    if (topLang) {
        finalPool.sort((a, b) => {
            const aMatch = a.language === topLang ? 1 : 0;
            const bMatch = b.language === topLang ? 1 : 0;
            if (aMatch !== bMatch) return bMatch - aMatch;
            return (b.sortDate || 0) - (a.sortDate || 0);
        });
    }

    const reasonParts = [];
    if (topLang) reasonParts.push(topLang.charAt(0).toUpperCase() + topLang.slice(1));
    if (topMood) reasonParts.push(topMood.charAt(0).toUpperCase() + topMood.slice(1));
    if (topArtist) reasonParts.push(topArtist);

    return {
        songs: finalPool.slice(0, limit),
        reason: reasonParts.length ? `Based on your ${reasonParts.join(' • ')} listening` : 'Picked for your taste',
    };
}

export async function getNewReleases() {
    return searchSongs(`new hindi songs ${currentYear}`, 0, 20);
}

export async function getTrendingSongs() {
    return searchSongs(`trending bollywood ${currentYear - 1} ${currentYear}`, 0, 15);
}

export async function getAutoplaySongs({
    currentSong = null,
    profile = {},
    recentlyPlayed = [],
    excludeIds = [],
    limit = 15,
} = {}) {
    const langEntries = Object.entries(profile?.languages || {}).sort((a, b) => b[1] - a[1]);
    const moodEntries = Object.entries(profile?.moods || {}).sort((a, b) => b[1] - a[1]);
    const artistEntries = Object.entries(profile?.artists || {}).sort((a, b) => b[1] - a[1]);

    const targetLang = (
        currentSong?.language ||
        langEntries[0]?.[0] ||
        recentlyPlayed[0]?.language ||
        'telugu'
    ).toLowerCase().trim();

    const topMood = moodEntries[0]?.[0] || '';
    const topArtist = artistEntries[0]?.[0] || '';

    const recoPromise = currentSong?.id
        ? callSaavn({ __call: 'reco.getreco', pid: currentSong.id })
            .then(data => {
                const raw = Array.isArray(data) ? data : (data?.[currentSong.id] || Object.values(data || {})[0] || []);
                return Array.isArray(raw) ? raw.map(normaliseSong) : [];
            })
            .catch(() => [])
        : Promise.resolve([]);

    const catId = topMood && CATEGORIES.some(c => c.id === topMood) ? topMood : 'top';
    const langPoolPromise = getSongsByCategory(targetLang, catId, 0, 25).catch(() => []);
    const latestPoolPromise = getSongsByCategory(targetLang, 'latest', 0, 20).catch(() => []);
    const artistPoolPromise = topArtist
        ? searchSongs(`${targetLang} ${topArtist}`.trim(), 0, 12).catch(() => [])
        : Promise.resolve([]);

    const [recoSongs, langPool, latestPool, artistPool] = await Promise.all([
        recoPromise,
        langPoolPromise,
        latestPoolPromise,
        artistPoolPromise,
    ]);

    const merged = dedupeSongs([...recoSongs, ...langPool, ...latestPool, ...artistPool])
        .filter(s => getSongStreamUrls(s).length > 0);

    const langMatched = merged.filter(s => !s.language || s.language === targetLang);
    const rawPool = langMatched.length >= 6 ? langMatched : merged;

    // Deduplicate same track uploaded across multiple albums/compilations
    const seenTitle = new Set();
    const pool = rawPool.filter(s => {
        const norm = (s.name || '').toLowerCase().replace(/\(from .*?\)/i, '').replace(/[^a-z0-9]/g, '');
        if (!norm || seenTitle.has(norm)) return false;
        seenTitle.add(norm);
        return true;
    });

    const excludeSet = new Set(excludeIds);
    const recentSet = new Set(recentlyPlayed.map(s => s.id));

    let fresh = pool.filter(s => !excludeSet.has(s.id) && !recentSet.has(s.id));
    if (fresh.length < Math.min(5, limit)) {
        fresh = pool.filter(s => !excludeSet.has(s.id));
    }
    if (fresh.length === 0) {
        fresh = pool.filter(s => s.id !== currentSong?.id);
    }

    // Shuffle across the pool so radio blends recommendations + hits + latest releases seamlessly
    for (let i = fresh.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [fresh[i], fresh[j]] = [fresh[j], fresh[i]];
    }

    return {
        songs: fresh.slice(0, limit),
        language: targetLang,
    };
}

// ─── Stream URL helpers ───────────────────────────────────────────────────────

export function getSongStreamUrls(song) {
    if (!song?.downloadUrl?.length) return [];
    const urls = song.downloadUrl;
    const ordered = [];
    for (const q of ['320kbps', '160kbps', '96kbps']) {
        const match = urls.find(u => u.quality === q)?.url;
        if (match && !ordered.includes(match)) ordered.push(match);
    }
    for (const u of urls) {
        if (u?.url && !ordered.includes(u.url)) ordered.push(u.url);
    }
    return ordered;
}

export function getSongStreamUrl(song) {
    return getSongStreamUrls(song)[0] || null;
}

export function getSongImage(song, quality = 'medium') {
    if (!song?.image?.length) return null;
    const qMap = { high: '500x500', medium: '150x150', low: '50x50', small: '50x50' };
    const target = qMap[quality] || '150x150';
    return (
        song.image.find(i => i.quality === target)?.url ||
        song.image[song.image.length - 1]?.url ||
        null
    );
}
