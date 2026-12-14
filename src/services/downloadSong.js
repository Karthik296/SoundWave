import { getSongById, getSongStreamUrls } from './saavnApi';

function sanitizePart(str) {
    return (str || '')
        .replace(/[\\/:*?"<>|]/g, '')
        .replace(/\s+/g, ' ')
        .trim();
}

function triggerAnchorDownload(href, filename) {
    const a = document.createElement('a');
    a.href = href;
    a.download = filename;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
}

function buildFilename(song, url) {
    const title = sanitizePart(song?.name) || 'SoundWave-Song';
    const artist = sanitizePart(song?.artists?.primary?.[0]?.name || song?.artist);
    const extMatch = (url || '').match(/\.([a-z0-9]{2,5})(?:[?#]|$)/i);
    const rawExt = extMatch?.[1]?.toLowerCase() || 'm4a';
    const ext = rawExt === 'mp4' ? 'm4a' : rawExt;
    const base = artist ? `${title} - ${artist}` : title;
    return `${base.slice(0, 100)}.${ext}`;
}

export async function downloadSongFile(song) {
    if (!song) throw new Error('No song selected');

    let targetSong = song;
    let candidates = getSongStreamUrls(targetSong);

    if (!candidates.length && song.id) {
        const fetched = await getSongById(song.id);
        if (fetched) {
            targetSong = fetched;
            candidates = getSongStreamUrls(fetched);
        }
    }

    if (!candidates.length) {
        throw new Error('Download URL not available for this track');
    }

    const bestUrl = candidates[0];
    const filename = buildFilename(targetSong, bestUrl);
    const qualityMatch = bestUrl.match(/_(320|160|96)\./);
    const quality = qualityMatch ? `${qualityMatch[1]}kbps` : 'HD';

    // 1. Direct CORS Blob download (zero server bandwidth & instant OS save dialog)
    for (const url of candidates) {
        try {
            const res = await fetch(url, { mode: 'cors' });
            if (!res.ok) continue;
            const blob = await res.blob();
            if (!blob || blob.size < 1024) continue;
            const blobUrl = URL.createObjectURL(blob);
            triggerAnchorDownload(blobUrl, buildFilename(targetSong, url));
            setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
            return { filename, quality };
        } catch {
            // Try next bitrate or fall back to serverless proxy below
        }
    }

    // 2. Fallback via Netlify attachment proxy (forces Content-Disposition: attachment)
    const proxyHref = `/api/download?url=${encodeURIComponent(bestUrl)}&filename=${encodeURIComponent(filename)}`;
    triggerAnchorDownload(proxyHref, filename);
    return { filename, quality };
}
