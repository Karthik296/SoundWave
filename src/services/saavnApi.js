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
    const rawYear = parseInt(s.year, 10) || 0;
    const relDate = s.release_date || s.releaseDate || '';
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
    const has320 = s['320kbps'] === true || s['320kbps'] === 'true';
    const downloadUrl = Array.isArray(s.downloadUrl)
        ? s.downloadUrl.map(d => ({ quality: d.quality, url: d.link || d.url }))
        : decryptMediaUrl(s.encrypted_media_url, has320, s.media_preview_url);

    const albumName = typeof s.album === 'string'
        ? decodeHtml(s.album)
        : decodeHtml(s.album?.name || '');

    return {
        ...s,
        name: decodeHtml(s.song || s.title || s.name || ''),
        album: {
            id: s.albumid || s.album?.id || '',
            name: albumName,
        },
        year: s.year || s.release_date || s.releaseDate || '',
        language: (s.language || '').toLowerCase(),
        music: decodeHtml(s.music || ''),
        sortDate: extractSortDate(s),
        duration: Number(s.duration) || 0,
        artists: s.artists?.primary
            ? s.artists
            : parseArtists(
                s.primary_artists || s.primaryArtists,
                s.primary_artists_id || s.primaryArtistsId,
                s.singers || s.music
            ),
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

export async function searchSongs(query, page = 0, limit = 20) {
    try {
        const data = await callSaavn({
            __call: 'search.getResults',
            q: query,
            p: page + 1,
            n: limit,
        });
        const results = data?.results || data?.songs?.results || [];
        return results.map(normaliseSong);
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

export async function getSongsByCategory(lang, categoryId, page = 0, limit = 30) {
    const base = LANG_QUERIES[lang] || lang;
    const cat = CATEGORIES.find(c => c.id === categoryId);
    const keyword = cat ? cat.keyword : categoryId;

    if (categoryId === 'latest') {
        const fetchLimit = Math.max(limit, 40);
        const raw = await searchSongs(`${base} ${currentYear}`.trim(), page, fetchLimit);
        const deduped = dedupeSongs(raw);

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

// ─── Stream URL helpers ───────────────────────────────────────────────────────

export function getSongStreamUrl(song) {
    if (!song?.downloadUrl?.length) return null;
    const urls = song.downloadUrl;
    const best =
        urls.find(u => u.quality === '320kbps') ||
        urls.find(u => u.quality === '160kbps') ||
        urls.find(u => u.quality === '96kbps') ||
        urls[urls.length - 1];
    return best?.url || null;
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
