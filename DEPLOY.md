# AdGame Pro — Guide de déploiement

## Prérequis
- Node.js 20+
- PostgreSQL 15+ (ou Neon serverless)
- Variables d'environnement configurées

## Variables d'environnement

### Backend (`/` racine)
```env
DATABASE_URL=postgresql://user:password@host:5432/adgame
NODE_ENV=production
PORT=3001
```

### Frontend (`/client`)
```env
VITE_API_URL=https://api.votre-domaine.com
```

## Déploiement étape par étape

### 1. Installation des dépendances
```bash
npm install               # racine (backend)
cd client && npm install  # frontend
```

### 2. Migration base de données ⚠️ OBLIGATOIRE
```bash
npx prisma generate
npx prisma db push
# OU en production avec migrations :
# npx prisma migrate deploy
```

> **Tables créées par cette migration :**
> - `users` (+ champs adCoins, streak, totalEarned)
> - `participations` (+ pointsEarned, watchedAd)
> - `games` (+ pointsOnParticipation, pointsOnWin)
> - `partners` (+ acceptsAdCoins, coinDiscountPct)
> - `advertiser_profiles` (+ acceptsAdCoins)
> - `rewards` — **NOUVEAU**
> - `reward_redemptions` — **NOUVEAU**
> - `ad_watch_logs` — **NOUVEAU**

### 3. Build frontend
```bash
cd client && npm run build
```

### 4. Démarrer le serveur
```bash
NODE_ENV=production node server/index.js
# OU avec tsx :
npx tsx server/index.ts
```

### 5. Seed (développement uniquement)
```bash
# ⚠️ Ne JAMAIS exécuter en production — le script s'arrête automatiquement
NODE_ENV=development npx tsx server/seed.ts
```

## Checklist avant mise en production
- [ ] `DATABASE_URL` configuré et accessible
- [ ] `npx prisma db push` exécuté → toutes les tables créées
- [ ] `NODE_ENV=production` défini
- [ ] Build frontend généré (`npm run build`)
- [ ] Seed jamais exécuté en prod (guard automatique)
- [ ] HTTPS configuré (cookie de session sécurisé)

## Routes publiques (sans authentification)
- `/` → Redirection selon rôle
- `/home` → Landing page joueurs
- `/pour-annonceurs` ou `/pitch` → Page commerciale annonceurs
- `/login`, `/register` → Authentification
- `/payment/success`, `/payment/failed` → Callbacks Flouci
