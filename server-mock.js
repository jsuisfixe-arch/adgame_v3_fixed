const express = require('express');
const path = require('path');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

// Servir les fichiers statiques du client
const clientDist = path.join(__dirname, 'client/dist');
app.use(express.static(clientDist));

// Health check
app.get('/api/health', (_, res) => {
  res.json({ status: 'ok', message: 'AdGame server running (mock mode)' });
});

// Mock tRPC endpoint
app.post('/api/trpc/*', (req, res) => {
  res.json({ result: { data: {} } });
});

// SPA fallback
app.get('*', (_, res) => {
  res.sendFile(path.join(clientDist, 'index.html'));
});

app.listen(PORT, () => {
  console.log(`\n╔════════════════════════════════════════════╗`);
  console.log(`║         🎮 AdGame — Serveur Mock           ║`);
  console.log(`╚════════════════════════════════════════════╝`);
  console.log(`\n  🌐 http://localhost:${PORT}`);
  console.log(`  📡 Mode: MOCK (pas de BD)\n`);
});
