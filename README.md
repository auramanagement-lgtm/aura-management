# Aura Management

Site vitrine et espace de gestion hébergés sur Netlify. Le formulaire de contact enregistre les demandes dans Netlify Blobs, les affiche dans l’espace admin et tente aussi de conserver la notification e-mail existante.

## Déploiement Netlify

1. Connecter le dépôt GitHub `auramanagement-lgtm/aura-management` à Netlify et choisir `main` comme branche de production. `netlify.toml` configure le dossier publié et les Functions.
2. Dans les variables d’environnement du site Netlify, ajouter :
   - `AURA_ADMIN_PASSWORD` : mot de passe admin aléatoire d’au moins 32 caractères.
   - `AURA_SESSION_SECRET` : secret aléatoire d’au moins 32 octets.
3. Redéployer après avoir enregistré ces variables. Les demandes et le workspace sont stockés côté serveur dans Netlify Blobs ; les sessions admin expirent après 8 heures.

Ne pas ajouter ces secrets au dépôt. L’espace admin est accessible à `/admin.html`. Le bouton d’export JSON reste disponible pour les sauvegardes.

## Vérification locale

```sh
npm install
npm test
```

Les Netlify Functions et Netlify Blobs nécessitent un déploiement Netlify pour leur fonctionnement complet.
