import 'dotenv/config';
import { createApp } from './app.js';
import { config } from './config.js';
import { pool } from './db/pool.js';

// Fail fast if reports could not be encrypted at rest.
try {
  void config.encryptionKey;
} catch (error) {
  console.error(error.message);
  process.exit(1);
}

const app = createApp();

const server = app.listen(config.port, () => {
  console.log(`Alegnta API listening on http://localhost:${config.port}`);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    server.close(() => {
      pool.end().finally(() => process.exit(0));
    });
  });
}
