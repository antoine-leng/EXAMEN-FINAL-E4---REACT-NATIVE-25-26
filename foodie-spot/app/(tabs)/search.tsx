import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator, FlatList, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { useRouter } from "expo-router";
import { RestaurantCard } from "@/components/restaurant-card";
import { restaurantAPI } from "@/services/api";
import { useTheme } from "@/contexts/theme-context";
import { useI18n } from "@/contexts/i18n-context";
import { Restaurant, SearchFilters } from "@/types";
import { Filter, Search } from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const DEBOUNCE_MS = 400;

export default function SearchScreen() {
    const router = useRouter();
    const { theme } = useTheme();
    const { t } = useI18n();
    const [query, setQuery] = useState('');
    const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
    const [categories, setCategories] = useState<string[]>([]);
    const [filters, setFilters] = useState<SearchFilters>({});
    const [showFilters, setShowFilters] = useState(false);
    const [loading, setLoading] = useState(false);
    const debounceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

    useEffect(() => {
        loadCategories();
    }, []);

    useEffect(() => {
        if (debounceTimer.current) clearTimeout(debounceTimer.current);
        debounceTimer.current = setTimeout(() => {
            loadRestaurants();
        }, DEBOUNCE_MS);
        return () => {
            if (debounceTimer.current) clearTimeout(debounceTimer.current);
        };
    }, [query, filters]);

    const loadCategories = async () => {
        try {
            const data = await restaurantAPI.getRestaurants({});
            const unique = [...new Set(data.map((r: Restaurant) => r.cuisine).filter(Boolean))];
            setCategories(unique);
        } catch {
            // keep empty — chips won't render
        }
    };

    const loadRestaurants = async () => {
        setLoading(true);
        try {
            const data = query
                ? await restaurantAPI.searchRestaurants(query)
                : await restaurantAPI.getRestaurants(filters);
            setRestaurants(data);
        } catch {
            setRestaurants([]);
        } finally {
            setLoading(false);
        }
    };

    const toggleCuisine = (cuisine: string) => {
        setFilters((prev) => ({
            ...prev,
            cuisine: prev.cuisine === cuisine ? undefined : cuisine,
        }));
    };

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]} edges={['top']}>
            <View style={[styles.header, { borderBottomColor: theme.border }]}>
                <View style={[styles.searchContainer, { backgroundColor: theme.input }]}>
                    <Search size={24} color={theme.subtext} />
                    <TextInput
                        style={[styles.searchInput, { color: theme.text }]}
                        placeholder={t('search.placeholder')}
                        placeholderTextColor={theme.muted}
                        value={query}
                        onChangeText={setQuery}
                    />
                </View>
                <TouchableOpacity style={styles.filterButton} onPress={() => setShowFilters(!showFilters)}>
                    <Filter size={24} color={filters.cuisine ? '#FF6B35' : theme.subtext} />
                </TouchableOpacity>
            </View>

            {showFilters && categories.length > 0 && (
                <View style={styles.filters}>
                    <FlatList
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        data={categories}
                        keyExtractor={(item) => item}
                        renderItem={({ item }) => {
                            const active = filters.cuisine === item;
                            return (
                                <TouchableOpacity
                                    style={[styles.filterChip, active && styles.filterChipActive]}
                                    onPress={() => toggleCuisine(item)}>
                                    <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
                                        {item}
                                    </Text>
                                </TouchableOpacity>
                            );
                        }}
                    />
                </View>
            )}

            <View style={styles.content}>
                {loading ? (
                    <ActivityIndicator size="large" color="#FF6B35" style={styles.loader} />
                ) : (
                    <FlatList
                        data={restaurants}
                        keyExtractor={(item) => item.id}
                        ListHeaderComponent={
                            <Text style={styles.resultsText}>
                                {restaurants.length} {restaurants.length > 1 ? t('search.results_other') : t('search.results_one')}
                            </Text>
                        }
                        renderItem={({ item }) => (
                            <RestaurantCard
                                restaurant={item}
                                onPress={() => router.push(`/restaurant/${item.id}`)}
                            />
                        )}
                        showsVerticalScrollIndicator={false}
                    />
                )}
            </View>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#fff',
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        padding: 16,
        borderBottomWidth: 1,
        borderBottomColor: '#f0f0f0',
    },
    searchContainer: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        backgroundColor: '#f5f5f5',
        paddingHorizontal: 16,
        paddingVertical: 16,
        borderRadius: 24,
    },
    searchInput: {
        flex: 1,
        fontSize: 16,
    },
    filterButton: {
        padding: 8,
    },
    filters: {
        paddingHorizontal: 16,
        paddingVertical: 12,
        borderBottomWidth: 1,
        borderBottomColor: '#f0f0f0',
    },
    filterChip: {
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderRadius: 20,
        backgroundColor: '#f5f5f5',
        marginRight: 8,
    },
    filterChipActive: {
        backgroundColor: '#FF6B35',
    },
    filterChipText: {
        fontSize: 14,
        color: '#666',
    },
    filterChipTextActive: {
        color: '#fff',
        fontWeight: '600',
    },
    content: {
        flex: 1,
        padding: 16,
    },
    loader: {
        marginTop: 40,
    },
    resultsText: {
        fontSize: 14,
        color: '#666',
        marginBottom: 16,
    },
});
