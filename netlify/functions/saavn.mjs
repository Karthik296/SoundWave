export async function handler(event) {
    const query = event.rawQuery ? `?${event.rawQuery}` : '';
    try {
        const res = await fetch(`https://www.jiosaavn.com/api.php${query}`, {
            headers: {
                'Accept': 'application/json',
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
            },
        });
        const body = await res.text();
        return {
            statusCode: res.status,
            headers: {
                'Content-Type': 'application/json; charset=utf-8',
                'Access-Control-Allow-Origin': '*',
                'Cache-Control': 'public, max-age=300',
            },
            body,
        };
    } catch (err) {
        return {
            statusCode: 502,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ error: err.message || 'Upstream fetch failed' }),
        };
    }
}
