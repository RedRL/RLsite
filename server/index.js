const path = require('path');
const cors = require('cors');
const dotenv = require('dotenv');
const express = require('express');
const rateLimit = require('express-rate-limit');
const { Resend } = require('resend');

dotenv.config({ path: path.join(__dirname, '.env') });

const app = express();
const isProd = process.env.NODE_ENV === 'production';
const contactEmail = (process.env.CONTACT_EMAIL || 'harel.red@gmail.com').trim();

app.disable('x-powered-by');
app.use(express.json({ limit: '32kb' }));

const allowedOrigins = (process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

app.use(
  cors({
    origin(origin, cb) {
      if (!origin) return cb(null, true);
      if (allowedOrigins.includes(origin)) return cb(null, true);
      if (!isProd && allowedOrigins.length === 0) return cb(null, true);
      return cb(new Error('Not allowed by CORS'));
    },
  })
);

const contactRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => !isProd,
  message: { error: 'Too many messages. Please try again in a few minutes.' },
});

app.get('/', (_req, res) => {
  res.type('text/plain').send('RLSite contact API — POST JSON to /api/contact');
});

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

function isValidEmail(s) {
  return typeof s === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function isEmailConfigured() {
  return Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
}

app.post('/api/contact', contactRateLimiter, async (req, res) => {
  const { name, email, message, company } = req.body || {};

  // Honeypot: bots often fill hidden fields. Pretend success and drop the message.
  if (typeof company === 'string' && company.trim()) {
    return res.status(200).json({ ok: true });
  }

  if (typeof name !== 'string' || !name.trim() || name.trim().length > 120) {
    return res.status(400).json({ error: 'Name is required' });
  }
  if (!isValidEmail(email) || email.trim().length > 200) {
    return res.status(400).json({ error: 'Valid email is required' });
  }
  if (typeof message !== 'string' || !message.trim() || message.trim().length > 5000) {
    return res.status(400).json({ error: 'Message is required' });
  }

  const safeName = name.trim();
  const safeEmail = email.trim();
  const safeMessage = message.trim();
  const subject = `Portfolio contact from ${safeName}`;
  const text = `From: ${safeName} <${safeEmail}>\n\n${safeMessage}`;
  const html = `
    <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #111;">
      <h2>New portfolio contact message</h2>
      <p><strong>Name:</strong> ${escapeHtml(safeName)}</p>
      <p><strong>Email:</strong> ${escapeHtml(safeEmail)}</p>
      <p><strong>Message:</strong></p>
      <p style="white-space: pre-wrap;">${escapeHtml(safeMessage)}</p>
    </div>
  `.trim();

  if (!isEmailConfigured()) {
    if (isProd) {
      console.error('Missing RESEND_API_KEY or EMAIL_FROM');
      return res.status(500).json({ error: 'Server is not configured for email' });
    }

    console.warn('Email is not configured. Logging contact message instead of sending.');
    console.info({ to: contactEmail, subject, text });
    return res.status(200).json({ ok: true, delivered: false });
  }

  try {
    const resend = new Resend(process.env.RESEND_API_KEY);
    const result = await resend.emails.send({
      from: process.env.EMAIL_FROM,
      to: contactEmail,
      replyTo: safeEmail,
      subject,
      text,
      html,
    });
    if (result.error) {
      console.error(result.error);
      return res.status(502).json({ error: 'Failed to send email' });
    }
    return res.status(200).json({ ok: true, delivered: true });
  } catch (err) {
    console.error(err);
    return res.status(502).json({ error: 'Failed to send email' });
  }
});

app.use((err, _req, res, _next) => {
  if (err && err.message === 'Not allowed by CORS') {
    return res.status(403).json({ error: 'Origin not allowed' });
  }
  console.error(err);
  return res.status(500).json({ error: 'Unexpected server error' });
});

const port = Number(process.env.PORT || 3001);
app.listen(port, () => {
  console.log(`Listening on ${port}`);
});
