# Portfolio de Joshua Budgen

Site statique en [Astro](https://astro.build), français et anglais, hébergé sur Netlify. Administration avec Decap CMS sur `/admin/`.

## Lancer en local

```bash
npm install
npm run dev
```

En local, des étiquettes jaunes « À fournir » signalent les éléments manquants. Elles ne sont jamais publiées.

Pour tester l'administration en local, lancer `npx decap-server` à côté, puis ouvrir `http://localhost:4321/admin/index.html`.

## Où modifier quoi

| Élément | Emplacement |
|---|---|
| Autres projets, compétences, parcours, photo, CV, mail | `/admin/` (ou `src/content/` et `src/data/`) |
| Textes de l'accueil, SPARK et A LA CASA | `src/i18n/ui.ts` |
| Formes dessinées par les grains | `src/scripts/grains.ts` |
| Règles de la démo pare-feu | `src/scripts/firewall.ts` |
| Couleurs et mise en page | `src/styles/global.css` |

## Brancher l'administration

1. Mettre le vrai nom du dépôt dans `public/admin/config.yml`.
2. Créer une OAuth App sur GitHub, avec `https://api.netlify.com/auth/done` comme URL de retour.
3. Dans Netlify, ajouter GitHub comme fournisseur OAuth avec l'identifiant et le secret obtenus.

Seuls les comptes ayant le droit d'écrire sur le dépôt peuvent se connecter.

## Dossiers PDF et CV

Les PDF de SPARK, d'A LA CASA et le CV sont générés par les scripts du dossier `documents-src`, à côté du site :
`node spark.mjs`, `node alc.mjs`, `node cv.mjs`. Ils utilisent Chrome et écrivent dans `public/uploads`.
