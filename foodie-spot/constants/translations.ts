export const translations = {
  fr: {
    // Home
    'home.deliveryTo': 'Livraison à',
    'home.searchPlaceholder': 'Rechercher un restaurant...',
    'home.promoLabel': 'Offre spéciale',
    'home.promoTitle': '-30% sur votre première commande',
    'home.promoCode': 'Code: BIENVENUE30',
    'home.nearby': 'À proximité',
    'home.noRestaurants': 'Aucun restaurant trouvé',
    // Search
    'search.placeholder': 'Rechercher un restaurant',
    'search.results_one': 'restaurant trouvé',
    'search.results_other': 'restaurants trouvés',
    // Orders
    'orders.title': 'Mes Commandes',
    'orders.empty': 'Aucune commande trouvée.',
    // Profile
    'profile.addresses': 'Mes adresses',
    'profile.favorites': 'Mes favoris',
    'profile.history': 'Historique',
    'profile.support': 'Support',
    'profile.share': "Partager l'app",
    'profile.darkMode': 'Mode sombre',
    'profile.language': 'Langue',
    'profile.logout': 'Déconnexion',
    'profile.logout.confirm.title': 'Déconnexion',
    'profile.logout.confirm.message': 'Êtes-vous sûr de vouloir vous déconnecter ?',
    'profile.logout.confirm.cancel': 'Annuler',
    'profile.stats.orders': 'Commandes',
    'profile.stats.favorites': 'Favoris',
    'profile.stats.addresses': 'Adresses',
    'profile.error': 'Impossible de charger le profil.',
    // Cart
    'cart.title': 'Mon panier',
    'cart.clear': 'Vider',
    'cart.empty.title': 'Panier vide',
    'cart.empty.subtitle': 'Ajoutez des plats pour commencer',
    'cart.empty.cta': 'Parcourir les restaurants',
    'cart.subtotal': 'Sous-total',
    'cart.delivery': 'Livraison',
    'cart.total': 'Total',
    'cart.checkout': 'Commander',
    // Common
    'common.loading': 'Chargement...',
    'common.error': 'Une erreur est survenue',
    'common.back': 'Retour',
  },
  en: {
    // Home
    'home.deliveryTo': 'Deliver to',
    'home.searchPlaceholder': 'Search for a restaurant...',
    'home.promoLabel': 'Special offer',
    'home.promoTitle': '-30% on your first order',
    'home.promoCode': 'Code: BIENVENUE30',
    'home.nearby': 'Nearby',
    'home.noRestaurants': 'No restaurants found',
    // Search
    'search.placeholder': 'Search for a restaurant',
    'search.results_one': 'restaurant found',
    'search.results_other': 'restaurants found',
    // Orders
    'orders.title': 'My Orders',
    'orders.empty': 'No orders found.',
    // Profile
    'profile.addresses': 'My addresses',
    'profile.favorites': 'My favorites',
    'profile.history': 'History',
    'profile.support': 'Support',
    'profile.share': 'Share the app',
    'profile.darkMode': 'Dark mode',
    'profile.language': 'Language',
    'profile.logout': 'Log out',
    'profile.logout.confirm.title': 'Log out',
    'profile.logout.confirm.message': 'Are you sure you want to log out?',
    'profile.logout.confirm.cancel': 'Cancel',
    'profile.stats.orders': 'Orders',
    'profile.stats.favorites': 'Favorites',
    'profile.stats.addresses': 'Addresses',
    'profile.error': 'Unable to load profile.',
    // Cart
    'cart.title': 'My cart',
    'cart.clear': 'Clear',
    'cart.empty.title': 'Empty cart',
    'cart.empty.subtitle': 'Add dishes to get started',
    'cart.empty.cta': 'Browse restaurants',
    'cart.subtotal': 'Subtotal',
    'cart.delivery': 'Delivery',
    'cart.total': 'Total',
    'cart.checkout': 'Order',
    // Common
    'common.loading': 'Loading...',
    'common.error': 'An error occurred',
    'common.back': 'Back',
  },
} as const;

export type Locale = keyof typeof translations;
export type TranslationKey = keyof typeof translations.fr;
