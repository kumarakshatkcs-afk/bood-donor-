import express from 'express';
import path from 'node:path';
import { createApiApp } from './api.mjs';

const port = Number(process.env.PORT || 3000);
const app = express();
const apiApp = createApiApp();
app.use(apiApp);

const distDir = path.resolve(process.cwd(), 'dist');
app.use(express.static(distDir));
app.get('/{*splat}', (_req, res) => {
  res.sendFile(path.join(distDir, 'index.html'));
});

app.listen(port, '0.0.0.0', () => {
  console.log(`LifeStream server running at http://localhost:${port}`);
});
