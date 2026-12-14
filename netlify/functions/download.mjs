const ALLOWED_HOST_SUFFIXES = ['.saavncdn.com', '.jiosaavn.com', '.saavn.com'];

function isAllowedAudioUrl(rawUrl) {
    try {
        const parsed = new URL(rawUrl);
        if (parsed.protocol !== 'https:') return false;
        const host = parsed.hostname.toLowerCase();
        return ALLOWED_HOST_SUFFIXES.some(suffix => host.endsWith(suffix));
    } catch {
        return false;
    }
}

export async function handler(event) {
    const params = new URLSearchParams(event.rawQuery || '');
    const targetUrl = params.get('url') || '';
    const rawName = (params.get('filename') || 'SoundWave-Track.m4a').replace(/[^\w\s.\-()]/g, '_');
    const safeFilename = rawName.slice(0, 120) || 'SoundWave-Track.m4a';

    if (!isAllowedAudioUrl(targetUrl)) {
        return {
            statusCode: 400,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ error: 'Invalid or disallowed audio URL' }),
        };
    }

    try {
        const upstream = await fetch(targetUrl, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
            },
        });
        if (!upstream.ok) {
            return {
                statusCode: upstream.status,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ error: `Upstream returned ${upstream.status}` }),
            };
        }

        const buf = Buffer.from(await upstream.arrayBuffer());
        return {
            statusCode: 200,
            isBase64Encoded: true,
            headers: {
                'Content-Type': upstream.headers.get('content-type') || 'audio/mp4',
                'Content-Disposition': `attachment; filename="${safeFilename}"`,
                'Cache-Control': 'private, max-age=3600',
            },
            body: buf.toString('base64'),
        };
    } catch (err) {
        return {
            statusCode: 502,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ error: err.message || 'Download proxy failed' }),
        };
    }
}
