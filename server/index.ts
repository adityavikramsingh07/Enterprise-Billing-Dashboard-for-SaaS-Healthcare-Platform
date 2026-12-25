import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';

import express from 'express';

import { createApp } from './app.ts';
import { openDb } from './db.ts';

const root = resolve(import.meta.dirname, '..');
const port = Number(process.env.PORT ?? 3001);
// The app has no login, so by default only this computer can open it.
const host = process.env.HOST ?? '127.0.0.1';

const app = createApp(openDb(process.env.DATABASE_FILE ?? join(root, 'data', 'clinic.db')));

const dist = join(root, 'dist');
const isBuilt = existsSync(join(dist, 'index.html'));
if (isBuilt) {
  app.use(express.static(dist));
  app.get('/{*path}', (_req, res) => {
    res.sendFile(join(dist, 'index.html'));
  });
}

app.listen(port, host, (error) => {
  if (error) {
    console.error(`Could not start on port ${port}: ${error.message}`);
    process.exit(1);
  }
  console.log(`API ready on http://${host}:${port}${isBuilt ? ' (this address also opens the app)' : ''}`);
});
