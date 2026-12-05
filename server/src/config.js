import 'dotenv/config';

let cachedEncryptionKey;

function readEncryptionKey() {
  if (cachedEncryptionKey) return cachedEncryptionKey;

  const raw = process.env.INCIDENT_ENCRYPTION_KEY;
  if (!raw) {
    throw new Error(
      'INCIDENT_ENCRYPTION_KEY is not set. Generate a 32-byte base64 key with:\n' +
        '  node -e "console.log(require(\'node:crypto\').randomBytes(32).toString(\'base64\'))"',
    );
  }

  const key = Buffer.from(raw, 'base64');
  if (key.length !== 32) {
    throw new Error('INCIDENT_ENCRYPTION_KEY must decode to exactly 32 bytes (base64 encoded).');
  }

  cachedEncryptionKey = key;
  return key;
}

const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

export const config = {
  port: Number(process.env.PORT) || 5000,
  allowedOrigins,
  jsonBodyLimit: process.env.JSON_BODY_LIMIT || '16kb',
  databaseUrl: process.env.DATABASE_URL || 'postgresql://postgres:postgres@127.0.0.1:5432/alegnta',
  databaseSsl: process.env.DATABASE_SSL === 'true',
  get encryptionKey() {
    return readEncryptionKey();
  },
};
