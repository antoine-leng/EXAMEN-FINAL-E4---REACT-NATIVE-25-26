import React, { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, FlatList, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { useRouter } from "expo-router";
import { RestaurantCard } from "@/components/restaurant-card";
import { restaurantAPI } from "@/services/api";
import { useTheme } from "@/contexts/theme-context";
import { useI18n } from "@/contexts/i18n-context";
import { storage, STORAGE_KEYS } from "@/services/storage";
import { Restaurant, SearchFilters } from "@/types";
import { Clock, Filter, Search, X } from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const DEBOUNCE_MS = 400;
const MAX_HISTORY = 10;

export default function SearchScreen() {
    const router = useRouter();
    const { theme } = useTheme();
    const { t } = useI18n();
    const [query, setQuery] = useState('');
    const [focused, setFocused] = useState(false);
    const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
    const [allRestaurants, setAllRestaurants] = useState<Restaurant[]>([]);
    const [categories, setCategories] = useState<string[]>([]);
    const [recentSearches, setRecentSearches] = useState<string[]>([]);
    const [filters, setFilters] = useState<SearchFilters>({});
    const [showFilters, setShowFilters] = useState(false);
    const [loading, setLoading] = useState(false);
    const debounceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

    useEffect(() => {
        loadInitialData();
        loadHistory();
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

    const loadInitialData = async () => {
        try {
            const data = await restaurantAPI.getRestaurants({});
            setAllRestaurants(data);
            const unique = [...new Set(data.map((r: Restaurant) => r.cuisine).filter(Boolean))];
            setCategories(unique);
        } catch {
            // keep empty
        }
    };

    const loadHistory = async () => {
        const saved = await storage.getItem<string[]>(STORAGE_KEYS.RECENT_SEARCHES) ?? [];
        setRecentSearches(saved);
    };

    const saveToHistory = useCallback(async (term: string) => {
        if (!term.trim()) return;
        const saved = await storage.getItem<string[]>(STORAGE_KEYS.RECENT_SEARCHES) ?? [];
        const updated = [term, ...saved.filter((s) => s !== term)].slice(0, MAX_HISTORY);
        await storage.setItem(STORAGE_KEYS.RECENT_SEARCHES, updated);
        setRecentSearches(updated);
    }, []);

    const removeFromHistory = async (term: string) => {
        const updated = recentSearches.filter((s) => s !== term);
        await storage.setItem(STORAGE_KEYS.RECENT_SEARCHES, updated);
        setRecentSearches(updated);
    };

    const clearHistory = async () => {
        await storage.setItem(STORAGE_KEYS.RECENT_SEARCHES, []);
        setRecentSearches([]);
    };

    const applyQuery = (term: string) => {
        setQuery(term);
        setFocused(false);
        saveToHistory(term);
    };

    const handleSubmit = () => {
        if (query.trim()) {
            saveToHistory(query.trim());
            setFocused(false);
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

    // Client-side suggestions from allRestaurants while typing
    const suggestions = query.length >= 1
        ? allRestaurants
            .filter((r) => r.name.toLowerCase().includes(query.toLowerCase()))
            .slice(0, 5)
            .map((r) => r.name)
        : [];

    const showPanel = focused && (query === '' ? recentSearches.length > 0 : suggestions.length > 0);

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]} edges={['top']}>
            <View style={[styles.header, { borderBottomColor: theme.border }]}>
                <View style={[styles.searchContainer, { backgroundColor: theme.input }]}>
                    <Search size={20} color={theme.subtext} />
                    <TextInput
                        style={[styles.searchInput, { color: theme.text }]}
                        placeholder={t('search.placeholder')}
                        placeholderTextColor={theme.muted}
                        value={query}
                        onChangeText={setQuery}
                        onFocus={() => setFocused(true)}
                        onBlur={() => setTimeout(() => setFocused(false), 150)}
                        onSubmitEditing={handleSubmit}
                        returnKeyType="search"
                    />
                    {query.length > 0 && (
                        <TouchableOpacity onPress={() => setQuery('')}>
                            <X size={18} color={theme.muted} />
                        </TouchableOpacity>
                    )}
                </View>
                <TouchableOpacity style={styles.filterButton} onPress={() => setShowFilters(!showFilters)}>
                    <Filter size={24} color={filters.cuisine ? '#FF6B35' : theme.subtext} />
                </TouchableOpacity>
            </View>

            {/* Recent searches / suggestions panel */}
            {showPanel && (
                <View style={[styles.panel, { backgroundColor: theme.background, borderColor: theme.border }]}>
                    {query === '' ? (
                        <>
                            <View style={styles.panelHeader}>
                                <Text style={[styles.panelTitle, { color: theme.subtext }]}>Recherches récentes</Text>
                                <TouchableOpacity onPress={clearHistory}>
                                    <Text style={styles.clearAll}>Effacer</Text>
                                </TouchableOpacity>
                            </View>
                            {recentSearches.map((item) => (
                                <View key={item} style={styles.panelRow}>
                                    <TouchableOpacity style={styles.panelRowLeft} onPress={() => applyQuery(item)}>
                                        <Clock size={16} color={theme.muted} />
                                        <Text style={[styles.panelRowText, { color: theme.text }]}>{item}</Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity onPress={() => removeFromHistory(item)}>
                                        <X size={16} color={theme.muted} />
                                    </TouchableOpacity>
                                </View>
                            ))}
                        </>
                    ) : (
                        <>
                            <View style={styles.panelHeader}>
                                <Text style={[styles.panelTitle, { color: theme.subtext }]}>Suggestions</Text>
                            </View>
                            {suggestions.map((name) => (
                                <TouchableOpacity key={name} style={styles.panelRow} onPress={() => applyQuery(name)}>
                                    <Search size={16} color={theme.muted} />
                                    <Text style={[styles.panelRowText, { color: theme.text }]}>{name}</Text>
                                </TouchableOpacity>
                            ))}
                        </>
                    )}
                </View>
            )}

            {showFilters && categories.length > 0 && (
                <View style={[styles.filters, { borderBottomColor: theme.border }]}>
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
                            <Text style={[styles.resultsText, { color: theme.subtext }]}>
                                {restaurants.length} {restaurants.length > 1 ? t('search.results_other') : t('search.results_one')}
                            </Text>
                        }
                        renderItem={({ item }) => (
                            <RestaurantCard
                                restaurant={item}
                                onPress={() => {
                                    saveToHistory(item.name);
                                    router.push(`/restaurant/${item.id}`);
                                }}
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
    container: { flex: 1 },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        padding: 16,
        borderBottomWidth: 1,
    },
    searchContainer: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        paddingHorizontal: 14,
        paddingVertical: 12,
        borderRadius: 24,
    },
    searchInput: { flex: 1, fontSize: 16 },
    filterButton: { padding: 8 },
    panel: {
        position: 'absolute',
        top: 80,
        left: 16,
        right: 16,
        zIndex: 10,
        borderRadius: 12,
        borderWidth: 1,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.08,
        shadowRadius: 12,
        elevation: 6,
        overflow: 'hidden',
    },
    panelHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: 16,
        paddingVertical: 10,
    },
    panelTitle: { fontSize: 12, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5 },
    clearAll: { fontSize: 12, color: '#FF6B35', fontWeight: '600' },
    panelRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 16,
        paddingVertical: 12,
        gap: 12,
    },
    panelRowLeft: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
    panelRowText: { fontSize: 15 },
    filters: {
        paddingHorizontal: 16,
        paddingVertical: 12,
        borderBottomWidth: 1,
    },
    filterChip: {
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderRadius: 20,
        backgroundColor: '#f5f5f5',
        marginRight: 8,
    },
    filterChipActive: { backgroundColor: '#FF6B35' },
    filterChipText: { fontSize: 14, color: '#666' },
    filterChipTextActive: { color: '#fff', fontWeight: '600' },
    content: { flex: 1, padding: 16 },
    loader: { marginTop: 40 },
    resultsText: { fontSize: 14, marginBottom: 16 },
});
