import nodemailer from 'nodemailer';

function buildWelcomeHtml({ name, email, siteUrl }) {
    const esc = (s = '') => String(s)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');

    const safeName = esc(name || 'Music Lover');
    const safeEmail = esc(email || '');
    const base = (siteUrl || process.env.URL || 'https://soundwave-music.netlify.app').replace(/\/+$/, '');

    const features = [
        ['🎧', 'Dolby Atmos, DTS:X & 3D Spatial Audio', 'Real-time studio DSP with 10-band Graphic Equalizer & 360° interactive HRTF head-tracking sound orb.'],
        ['📅', 'Date-Wise Latest Hits Across 10 Languages', 'Fresh releases sorted newest-first across Telugu, Hindi, Tamil, Kannada, Malayalam, Punjabi, English & more.'],
        ['🕺', 'Heroes, Heroines, Directors & Genre Search', 'Browse star catalogs and search "melody", "mass", "telugu mass songs", or "love songs" for curated mixes.'],
        ['📱', 'Background Play, Queue & Offline PWA', 'Lock-screen MediaSession controls on iOS & Android with Play Next, Add to Queue & personalized suggestions.'],
    ];

    const featureRows = features.map(([icon, title, desc]) => `
      <tr>
        <td style="padding:10px 12px;background:#16161b;border-radius:10px;border:1px solid #262630;">
          <table width="100%" cellpadding="0" cellspacing="0" border="0">
            <tr>
              <td width="34" valign="top" style="font-size:20px;line-height:24px;">${icon}</td>
              <td valign="top">
                <div style="font-size:14px;font-weight:700;color:#ffffff;margin-bottom:3px;">${esc(title)}</div>
                <div style="font-size:12px;line-height:18px;color:#a1a1aa;">${esc(desc)}</div>
              </td>
            </tr>
          </table>
        </td>
      </tr>
      <tr><td height="8"></td></tr>
    `).join('');

    return `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"></head>
<body style="margin:0;padding:0;background:#050507;font-family:Arial,Helvetica,sans-serif;color:#ffffff;">
  <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#050507;padding:24px 12px;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;width:100%;background:#0e0e13;border:1px solid #24242f;border-radius:18px;overflow:hidden;">
          <tr>
            <td style="padding:28px 28px 18px;background:linear-gradient(135deg,#0f291a 0%,#0e0e13 65%);border-bottom:1px solid #1f2937;">
              <div style="font-size:12px;font-weight:700;letter-spacing:1.5px;color:#1db954;text-transform:uppercase;margin-bottom:8px;">SoundWave Spatial Music</div>
              <h1 style="margin:0 0 8px;font-size:26px;line-height:32px;color:#ffffff;">Welcome, ${safeName}!</h1>
              <p style="margin:0;font-size:14px;line-height:21px;color:#d4d4d8;">
                Thanks for signing in${safeEmail ? ` with <strong style="color:#ffffff;">${safeEmail}</strong>` : ''}. Your SoundWave studio experience is ready &mdash; <strong style="color:#1ed760;">Enjoy the music experience!</strong>
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:20px 28px 10px;">
              <div style="font-size:11px;font-weight:700;letter-spacing:1.6px;color:#9ca3af;text-transform:uppercase;margin-bottom:12px;text-align:center;">
                Powered By Studio Audio Technologies
              </div>
              <table width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td width="33%" align="center" style="padding:6px;">
                    <img src="${base}/dolby-atmos-badge.png" alt="Dolby Atmos" width="160" style="width:100%;max-width:165px;height:auto;border-radius:8px;border:1px solid #262630;display:block;" />
                  </td>
                  <td width="33%" align="center" style="padding:6px;">
                    <img src="${base}/dts-x-logo.png" alt="DTS:X Surround Audio" width="160" style="width:100%;max-width:165px;height:auto;border-radius:8px;border:1px solid #262630;display:block;" />
                  </td>
                  <td width="33%" align="center" style="padding:6px;">
                    <img src="${base}/spatial-3d-logo.png" alt="3D Spatial Audio" width="160" style="width:100%;max-width:165px;height:auto;border-radius:8px;border:1px solid #262630;display:block;" />
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:14px 28px 18px;">
              <div style="font-size:13px;font-weight:700;color:#ffffff;margin-bottom:10px;">What you can enjoy inside SoundWave:</div>
              <table width="100%" cellpadding="0" cellspacing="0" border="0">
                ${featureRows}
              </table>
            </td>
          </tr>
          <tr>
            <td align="center" style="padding:8px 28px 28px;">
              <a href="${base}" style="display:inline-block;padding:13px 28px;background:#1db954;color:#000000;font-size:14px;font-weight:800;text-decoration:none;border-radius:999px;">
                Enjoy the Music Experience &rarr;
              </a>
              <p style="margin:14px 0 0;font-size:11px;color:#71717a;">
                Sent with love from SoundWave for ${safeName}
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export async function handler(event) {
    if (event.httpMethod !== 'POST') {
        return { statusCode: 405, body: JSON.stringify({ error: 'Method not allowed' }) };
    }

    let payload = {};
    try {
        payload = JSON.parse(event.body || '{}');
    } catch {
        return { statusCode: 400, body: JSON.stringify({ error: 'Invalid JSON body' }) };
    }

    const email = (payload.email || '').trim();
    const name = (payload.name || 'Music Lover').trim();
    const siteUrl = payload.siteUrl || process.env.URL;

    if (!email || !email.includes('@')) {
        return { statusCode: 400, body: JSON.stringify({ error: 'Valid email is required' }) };
    }

    const subject = `Welcome to SoundWave, ${name}! Enjoy the Music Experience 🎧`;
    const html = buildWelcomeHtml({ name, email, siteUrl });

    const gmailUser = process.env.GMAIL_USER;
    const gmailPass = process.env.GMAIL_APP_PASSWORD;
    const resendKey = process.env.RESEND_API_KEY;

    try {
        if (gmailUser && gmailPass) {
            const transporter = nodemailer.createTransport({
                service: 'gmail',
                auth: { user: gmailUser, pass: gmailPass },
            });
            await transporter.sendMail({
                from: `"SoundWave Music" <${gmailUser}>`,
                to: email,
                subject,
                html,
            });
            return {
                statusCode: 200,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ sent: true, provider: 'gmail' }),
            };
        }

        if (resendKey) {
            const res = await fetch('https://api.resend.com/emails', {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${resendKey}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    from: process.env.RESEND_FROM || 'SoundWave <onboarding@resend.dev>',
                    to: [email],
                    subject,
                    html,
                }),
            });
            if (!res.ok) {
                const errText = await res.text();
                return { statusCode: 502, body: JSON.stringify({ sent: false, error: errText }) };
            }
            return {
                statusCode: 200,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ sent: true, provider: 'resend' }),
            };
        }

        return {
            statusCode: 200,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                sent: false,
                reason: 'Email credentials not configured (set GMAIL_USER + GMAIL_APP_PASSWORD or RESEND_API_KEY in Netlify)',
            }),
        };
    } catch (err) {
        return {
            statusCode: 500,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ sent: false, error: err.message || 'Email delivery failed' }),
        };
    }
}
