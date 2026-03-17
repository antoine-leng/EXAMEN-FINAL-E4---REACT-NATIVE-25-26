# FoodieSpot

Application mobile de livraison de repas développée avec React Native / Expo (projet ESTIAM E4).

---

## Stack technique

| Couche | Technologie |
|---|---|
| Framework | React Native + Expo SDK 52 |
| Navigation | Expo Router v4 (file-based routing) |
| Langage | TypeScript |
| État global | React Context (Auth, Thème, i18n) |
| Persistance | AsyncStorage via service `storage` |
| HTTP | Axios avec intercepteurs JWT |
| Icônes | lucide-react-native |
| Images | expo-image |

---

## Fonctionnalités

- **Onboarding** — 3 slides affichés au premier lancement, passable, mémorisé
- **Authentification** — login/register JWT avec refresh token et stockage sécurisé
- **Accueil** — restaurants triés par distance GPS réelle (Haversine), filtrage par catégorie (chip sélectionnable), pull-to-refresh, bannière promo
- **Recherche** — recherche API debouncée (400 ms), filtres par cuisine, historique (max 10), suggestions client-side
- **Détail restaurant** — skeleton loader, menu par catégorie, boutons appel/itinéraire/partage
- **Détail plat** — fetch via param `restaurantId`, sélecteur de quantité, ajout panier AsyncStorage
- **Panier** — CRUD complet (quantité ±, suppression, vider), total dynamique + frais de livraison
- **Commande** — sélection d'adresse, codes promo (`WELCOME10`, `FOODIE5`), récapitulatif, appel `createOrder`
- **Suivi commande** — timeline 5 étapes, polling toutes les 10 s, ETA, info livreur, CTA avis à la livraison
- **Avis** — note par étoiles (1–5), commentaire, photo optionnelle
- **Commandes** — historique avec pull-to-refresh, tap sur commande active → suivi
- **Profil** — stats dynamiques depuis l'API, upload avatar, toggle dark mode, toggle langue
- **Mode sombre** — `ThemeContext` avec bascule manuelle persistée dans AsyncStorage
- **Multilingue** — FR/EN avec `I18nContext` et helper `t()`, locale persistée dans AsyncStorage

---

## Structure du projet

```
app/
  (auth)/           login, register
  (tabs)/           index, search, orders, profile, notifications
  cart/             écran panier
  checkout/         écran commande
  dish/[id]         détail plat (modal)
  restaurant/[id]   détail restaurant
  tracking/[orderId]
  review/[orderId]
  onboarding.tsx
  _layout.tsx       layout racine, garde de navigation, providers

components/         composants UI partagés (RestaurantCard, OrderCard, CategoryList, Toast…)
constants/          theme.ts (tokens AppColors), translations.ts, config.ts
contexts/           AuthContext, ThemeContext, I18nContext
hooks/              use-color-scheme, use-offline, use-notifications
services/           api.ts, auth.ts, storage.ts, cache.ts, location.ts, logger.ts
types/              index.ts — toutes les interfaces partagées
```

---

## Démarrage

```bash
# Installer les dépendances
cd foodie-spot
npm install

# Lancer le serveur de développement
npx expo start
```

Ouvrir dans **Expo Go** (scan QR) ou un simulateur iOS/Android.

### Configuration

Dans `constants/config.ts`, renseigner l'URL du backend :

```ts
export default {
  API_URL: 'http://localhost:3000/api',
};
```

---

## Décisions techniques

### File-based routing (Expo Router)
Les routes correspondent directement aux fichiers — pas de configuration manuelle de navigateur. Les routes protégées sont gardées dans `_layout.tsx` via un `useEffect` qui vérifie `isAuthenticated` et `onboardingSeen`.

### Context plutôt que Redux
Trois contextes légers couvrent tous les besoins d'état global :
- `AuthContext` — tokens, utilisateur, login/logout
- `ThemeContext` — dark/light avec persistance AsyncStorage
- `I18nContext` — locale avec persistance AsyncStorage

### Stratégie AsyncStorage
Un service `storage` encapsule AsyncStorage avec `getItem<T>` / `setItem` typés. Toutes les clés sont centralisées dans `STORAGE_KEYS` pour éviter les chaînes magiques.

### Tri par distance
Les restaurants sont triés par distance GPS réelle sur l'écran d'accueil grâce à la formule de Haversine dans `locationService.calculateDistance()`. Fallback sur le champ `distance` de l'API si la permission de localisation est refusée.

### Polling du suivi commande
`TrackingScreen` utilise `setInterval` (10 s) pour rafraîchir le statut de la commande. L'intervalle est effacé automatiquement quand la commande passe à `delivered` ou `cancelled`, et au démontage du composant.
