import { MapPin, Search, ShoppingCart } from 'lucide-react-native';
import { ActivityIndicator, Alert, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import { CategoryList } from '@/components/category-list';
import { RestaurantCard } from '@/components/restaurant-card';
import { restaurantAPI } from '@/services/api';
import { locationService } from '@/services/location';
import { storage, STORAGE_KEYS } from '@/services/storage';
import { useTheme } from '@/contexts/theme-context';
import { useI18n } from '@/contexts/i18n-context';
import { CartItem, Restaurant } from '@/types';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function HomeScreen() {
  const { theme } = useTheme();
  const { t } = useI18n();
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [location, setLocation] = useState<string>('Locating...');
  const [cartCount, setCartCount] = useState(0);

  useFocusEffect(useCallback(() => {
    storage.getItem<CartItem[]>(STORAGE_KEYS.CART).then((cart) => {
      const count = (cart ?? []).reduce((sum, item) => sum + item.quantity, 0);
      setCartCount(count);
    });
  }, []));

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [data, coords] = await Promise.all([
        restaurantAPI.getRestaurants(),
        locationService.getCurrentLocation(),
      ]);

      const unique = [...new Set(data.map((r: Restaurant) => r.cuisine).filter(Boolean))] as string[];
      setCategories(unique);

      if (coords) {
        const address = await locationService.reverseGeoCode(coords);
        if (address) setLocation(address);

        const withDistance = data.map((r: Restaurant) => ({
          ...r,
          distance: r.coordinates
            ? parseFloat(locationService.calculateDistance(coords, r.coordinates).toFixed(1))
            : r.distance,
        }));
        withDistance.sort((a: Restaurant, b: Restaurant) => a.distance - b.distance);
        setRestaurants(withDistance);
      } else {
        setRestaurants(data);
        setLocation('Position indisponible');
      }
    } catch {
      Alert.alert('Error', 'Failed to load restaurants');
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
      <View style={styles.header}>
        <View style={styles.locationContainer}>
          <MapPin size={20} color="#fff" />
          <View style={{ flex: 1 }}>
            <Text style={styles.locationLabel}>{t('home.deliveryTo')} </Text>
            <Text style={styles.locationText} numberOfLines={1}>{location}</Text>
          </View>
          <TouchableOpacity style={styles.cartButton} onPress={() => router.push('/cart')}>
            <ShoppingCart size={22} color="#fff" />
            {cartCount > 0 && (
              <View style={styles.cartBadge}>
                <Text style={styles.cartBadgeText}>{cartCount}</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>

        <TouchableOpacity style={[styles.searchBar, { backgroundColor: theme.card }]} onPress={() => router.push('/(tabs)/search')}>
          <Search size={20} color={theme.subtext} />
          <Text style={[styles.searchPlaceholder, { color: theme.muted }]}>{t('home.searchPlaceholder')}</Text>
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} style={styles.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}>
        <View style={styles.promoBanner}>
          <Text style={styles.promoLabel}>{t('home.promoLabel')}</Text>
          <Text style={styles.promoTitle}>{t('home.promoTitle')}</Text>
          <Text style={styles.promoCode}>{t('home.promoCode')}</Text>
        </View>

        <CategoryList
          categories={categories}
          selectedCategory={selectedCategory}
          onSelect={setSelectedCategory}
        />

        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>{t('home.nearby')}</Text>
          {restaurants
            .filter((r) => !selectedCategory || r.cuisine === selectedCategory)
            .map((restaurant) => (
              <RestaurantCard key={restaurant.id} restaurant={restaurant} onPress={() => router.push(`/restaurant/${restaurant.id}`)} />
            ))}
          {loading && <ActivityIndicator size="large" color="#FF6B35" style={styles.loader} />}
          {!loading && restaurants.length === 0 && <Text style={[styles.emptyText, { color: theme.muted }]}>{t('home.noRestaurants')}</Text>}
        </View>
      </ScrollView>
    </SafeAreaView>
  );

};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  header: {
    backgroundColor: '#FF6B35',
    padding: 16,
    paddingBottom: 20,
  },
  locationContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 16,
  },
  locationLabel: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.8)',
  },
  locationText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
  cartButton: {
    position: 'relative',
    padding: 4,
  },
  cartBadge: {
    position: 'absolute',
    top: 0,
    right: 0,
    backgroundColor: '#fff',
    borderRadius: 8,
    minWidth: 16,
    height: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cartBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#FF6B35',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#fff',
    borderRadius: 24,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  searchPlaceholder: {
    flex: 1,
    fontSize: 14,
    color: 'rgba(0, 0, 0, 0.5)',
  },
  content : {
    flex: 1,
  },
  promoBanner: {
    margin: 16,
    padding: 16,
    backgroundColor: '#8B5CF6',
    borderRadius: 16,
  },
  promoLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#fff',
    letterSpacing: 1,
    marginBottom: 4,
    textTransform: 'uppercase',
  },

  promoTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 4,
  },
  promoCode: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.9)',
  },
  section: {
    padding: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 16,
  },
  emptyText: {
    color: '#666',
    textAlign: 'center',
  },
  loader: {
    marginTop: 32,
  },
});
