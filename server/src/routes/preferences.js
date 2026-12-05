import { Router } from 'express';

const router = Router();

const DEFAULT_LANGUAGE = 'am';
const SUPPORTED_LANGUAGES = ['am', 'en'];
const COOKIE_NAME = 'alegnta_lang';
const THIRTY_DAYS_SECONDS = 60 * 60 * 24 * 30;

function parseCookies(cookieHeader = '') {
  const cookies = {};
  for (const part of cookieHeader.split(';')) {
    const [rawKey, ...rawValue] = part.trim().split('=');
    if (!rawKey) continue;
    cookies[rawKey] = decodeURIComponent(rawValue.join('='));
  }
  return cookies;
}

function resolveLanguage(candidate) {
  return SUPPORTED_LANGUAGES.includes(candidate) ? candidate : DEFAULT_LANGUAGE;
}

router.get('/', (req, res) => {
  const cookies = parseCookies(req.headers.cookie);
  const language = resolveLanguage(cookies[COOKIE_NAME]);

  res.json({
    language,
    defaultLanguage: DEFAULT_LANGUAGE,
    supportedLanguages: SUPPORTED_LANGUAGES,
  });
});

router.put('/', (req, res) => {
  const requested = typeof req.body?.language === 'string' ? req.body.language.trim() : '';

  if (!SUPPORTED_LANGUAGES.includes(requested)) {
    return res.status(400).json({
      error: 'Unsupported language. Supported values: am, en',
    });
  }

  res.setHeader(
    'Set-Cookie',
    `${COOKIE_NAME}=${encodeURIComponent(requested)}; Path=/; Max-Age=${THIRTY_DAYS_SECONDS}; SameSite=Lax; HttpOnly`
  );

  return res.json({
    language: requested,
    defaultLanguage: DEFAULT_LANGUAGE,
    supportedLanguages: SUPPORTED_LANGUAGES,
  });
});

export default router;
