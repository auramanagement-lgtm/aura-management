# Aura Management

Site vitrine et espace de gestion hébergés sur Netlify. Le formulaire de contact enregistre les demandes dans Netlify Blobs, les affiche dans l’espace admin et tente aussi de conserver la notification e-mail existante.

## Déploiement Netlify

1. Connecter le dépôt GitHub `auramanagement-lgtm/aura-management` à Netlify et choisir `main` comme branche de production. `netlify.toml` configure le dossier publié et les Functions.
2. Dans les variables d’environnement du site Netlify, ajouter :
   - `AURA_ADMIN_PASSWORD` : mot de passe admin aléatoire d’au moins 32 caractères.
   - `AURA_SESSION_SECRET` : secret aléatoire d’au moins 32 octets.
3. Redéployer après avoir enregistré ces variables. Les demandes et le workspace sont stockés côté serveur dans Netlify Blobs ; les sessions admin expirent après 8 heures.

Ne pas ajouter ces secrets au dépôt. L’espace admin est accessible à `/admin.html`. Le bouton d’export JSON reste disponible pour les sauvegardes.

## Tester en local

```sh
npm install
npm run dev
```

Au premier lancement, copie `.env.example` vers `.env`, remplace `AURA_ADMIN_PASSWORD` et `AURA_SESSION_SECRET` par deux valeurs aléatoires (génère chacune avec `node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"`), puis relance `npm run dev`.

Ouvre `http://localhost:8888` pour tester le site et `http://localhost:8888/admin.html` pour te connecter avec la valeur locale de `AURA_ADMIN_PASSWORD`. Le mode local désactive par défaut les e-mails et conserve ses demandes dans le stockage local Netlify, séparé du site en production. Ne définis pas `AURA_DISABLE_EMAIL_NOTIFICATIONS` sur Netlify si tu souhaites recevoir les notifications.

Pour vérifier la suite de tests :

```sh
npm test
```

Le serveur local Netlify émule les Functions et Netlify Blobs ; aucun déploiement ni compte Netlify n’est nécessaire pour ces essais.
