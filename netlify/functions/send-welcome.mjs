import fs from 'node:fs';
import path from 'node:path';
import nodemailer from 'nodemailer';

function esc(s = '') {
    return String(s)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function buildWelcomeText({ name, email }) {
    return [
        `Hi ${name},`,
        '',
        `Welcome to SoundWave! Thank you for signing in with your account (${email}).`,
        '',
        'Here is what is ready for you in SoundWave:',
        '- Dolby Atmos, DTS:X & 3D Spatial Audio: Studio Web Audio DSP with a 10-band Graphic Equalizer and interactive 360-degree 3D controller.',
        '- Date-Wise Latest Songs (10 Languages): Fresh releases sorted by release date across Telugu, Hindi, Tamil, Kannada, Malayalam, Punjabi, English, Bengali, Marathi & Bhojpuri.',
        '- Heroes, Heroines, Music Directors & Genre Search: Dedicated star collections plus instant genre mixes like Telugu Mass, Melody, Love Songs, Party, Sad & Lo-Fi.',
        '- Background Play & Smart Queue: Lock-screen playback controls on Android & iOS PWA with Play Next, Add to Queue, Recently Played & Suggestions.',
        '',
        'Enjoy the music experience!',
        '',
        'Best regards,',
        'SoundWave Team',
    ].join('\n');
}

function buildWelcomeHtml({ name, email, useCid = true, siteUrl = '' }) {
    const safeName = esc(name || 'Music Lover');
    const safeEmail = esc(email || '');
    const base = siteUrl.replace(/\/+$/, '');
    const imgDolby = useCid ? 'cid:dolby-atmos-badge' : `${base}/dolby-atmos-badge.png`;
    const imgDts = useCid ? 'cid:dts-x-logo' : `${base}/dts-x-logo.png`;
    const img3d = useCid ? 'cid:spatial-3d-logo' : `${base}/spatial-3d-logo.png`;

    return `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="margin:0;padding:0;font-family:Arial,Helvetica,sans-serif;color:#1f2937;background-color:#ffffff;">
  <div style="max-width:580px;margin:0 auto;padding:20px 16px;line-height:1.6;font-size:14px;">
    <p style="margin:0 0 14px;">Hi <strong>${safeName}</strong>,</p>
    <p style="margin:0 0 14px;">
      Welcome to <strong>SoundWave</strong>! Thank you for signing in with your account (<strong>${safeEmail}</strong>).
    </p>
    <p style="margin:0 0 10px;">Here is what is ready for you in SoundWave:</p>
    <ul style="margin:0 0 16px;padding-left:20px;color:#374151;">
      <li style="margin-bottom:6px;"><strong>Dolby Atmos, DTS:X &amp; 3D Spatial Audio</strong> &mdash; Built-in Web Audio engine with a 10-band Graphic Equalizer and interactive 360&deg; 3D sound controller.</li>
      <li style="margin-bottom:6px;"><strong>Date-Wise Latest Songs (10 Languages)</strong> &mdash; Fresh releases sorted by release date across Telugu, Hindi, Tamil, Kannada, Malayalam, Punjabi, English, Bengali, Marathi &amp; Bhojpuri.</li>
      <li style="margin-bottom:6px;"><strong>Heroes, Heroines, Music Directors &amp; Genre Search</strong> &mdash; Dedicated star collections plus instant genre mixes like Telugu Mass, Melody, Love Songs, Party, Sad &amp; Lo-Fi.</li>
      <li style="margin-bottom:6px;"><strong>Background Play &amp; Smart Queue</strong> &mdash; Lock-screen playback controls on Android &amp; iOS PWA with Play Next, Add to Queue, Recently Played &amp; Suggestions.</li>
    </ul>
    <table width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:12px 0 16px;">
      <tr>
        <td width="33%" align="center" style="padding:4px;"><img src="${imgDolby}" alt="Dolby Atmos" width="150" style="width:100%;max-width:150px;height:auto;border-radius:6px;display:block;" /></td>
        <td width="33%" align="center" style="padding:4px;"><img src="${imgDts}" alt="DTS:X Surround Audio" width="150" style="width:100%;max-width:150px;height:auto;border-radius:6px;display:block;" /></td>
        <td width="33%" align="center" style="padding:4px;"><img src="${img3d}" alt="3D Spatial Audio" width="150" style="width:100%;max-width:150px;height:auto;border-radius:6px;display:block;" /></td>
      </tr>
    </table>
    <p style="margin:0 0 16px;font-weight:bold;color:#111827;">Enjoy the music experience!</p>
    <p style="margin:0;color:#4b5563;">Best regards,<br>SoundWave Team</p>
  </div>
</body>
</html>`;
}

function loadInlineAttachments() {
    const specs = [
        ['dolby-atmos-badge.png', 'dolby-atmos-badge'],
        ['dts-x-logo.png', 'dts-x-logo'],
        ['spatial-3d-logo.png', 'spatial-3d-logo'],
    ];
    const attachments = [];
    for (const [filename, cid] of specs) {
        const candidates = [
            path.resolve(process.cwd(), 'public', filename),
            path.resolve(process.cwd(), 'dist', filename),
        ];
        const found = candidates.find(p => fs.existsSync(p));
        if (found) {
            attachments.push({ filename, path: found, cid });
        }
    }
    return attachments;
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
    const siteUrl = payload.siteUrl || process.env.URL || '';

    if (!email || !email.includes('@')) {
        return { statusCode: 400, body: JSON.stringify({ error: 'Valid email is required' }) };
    }

    const subject = `Welcome to SoundWave, ${name}`;
    const text = buildWelcomeText({ name, email });

    const gmailUser = process.env.GMAIL_USER;
    const gmailPass = process.env.GMAIL_APP_PASSWORD;
    const resendKey = process.env.RESEND_API_KEY;

    try {
        if (gmailUser && gmailPass) {
            const attachments = loadInlineAttachments();
            const html = buildWelcomeHtml({ name, email, useCid: attachments.length === 3, siteUrl });
            const transporter = nodemailer.createTransport({
                service: 'gmail',
                auth: { user: gmailUser, pass: gmailPass },
            });
            await transporter.sendMail({
                from: `"SoundWave" <${gmailUser}>`,
                to: email,
                subject,
                text,
                html,
                attachments,
            });
            return {
                statusCode: 200,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ sent: true, provider: 'gmail' }),
            };
        }

        if (resendKey) {
            const html = buildWelcomeHtml({ name, email, useCid: false, siteUrl });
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
                    text,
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
