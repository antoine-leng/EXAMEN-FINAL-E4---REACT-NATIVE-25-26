import { useEffect, useState } from "react";

import { restaurantAPI } from "@/services/api";
import { storage, STORAGE_KEYS } from "@/services/storage";
import { useToast } from "@/components/toast-provider";
import { CartItem, Dish } from "@/types";
import { router, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Image } from "expo-image";
import { ArrowLeft, Minus, Plus } from "lucide-react-native";
import { ScrollView } from "react-native";

export default function DishScreen() {
    const { id, restaurantId } = useLocalSearchParams<{ id: string; restaurantId: string }>();
    const [dish, setDish] = useState<Dish | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [quantity, setQuantity] = useState<number>(1);
    const toast = useToast();

    useEffect(() => {
        loadDish();
    }, [id, restaurantId]);

    const loadDish = async () => {
        setLoading(true);
        setError(null);
        try {
            const menu = await restaurantAPI.getMenu(restaurantId);
            const found = menu.find((d: Dish) => d.id === id) ?? null;
            if (!found) setError('Plat introuvable.');
            setDish(found);
        } catch {
            setError('Impossible de charger le plat.');
        } finally {
            setLoading(false);
        }
    };

    const handleAddToCart = async () => {
        if (!dish) return;
        try {
            const current = await storage.getItem<CartItem[]>(STORAGE_KEYS.CART) ?? [];
            const existing = current.find((item) => item.dish.id === dish.id);
            let updated: CartItem[];
            if (existing) {
                updated = current.map((item) =>
                    item.dish.id === dish.id
                        ? { ...item, quantity: item.quantity + quantity }
                        : item
                );
            } else {
                updated = [...current, { dish, quantity }];
            }
            await storage.setItem(STORAGE_KEYS.CART, updated);
            router.back();
            toast.success(`${dish.name} ajouté au panier !`);
        } catch {
            toast.error('Impossible d\'ajouter au panier.');
        }
    };

    if (loading) {
        return (
            <SafeAreaView style={styles.container} edges={[]}>
                <ActivityIndicator size="large" color="#FF6B35" style={styles.loader} />
            </SafeAreaView>
        );
    }

    if (error || !dish) {
        return (
            <SafeAreaView style={styles.container} edges={[]}>
                <TouchableOpacity style={styles.backButtonOverlay} onPress={() => router.back()}>
                    <ArrowLeft size={24} color="#000" />
                </TouchableOpacity>
                <Text style={styles.errorText}>{error ?? 'Plat introuvable.'}</Text>
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView style={styles.container} edges={[]}>
            <ScrollView showsVerticalScrollIndicator={false}>
                <View style={styles.imageWrapper}>
                    <Image source={{ uri: dish.image }} style={styles.image} />
                    <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
                        <ArrowLeft size={24} color="rgba(0,0,0)" />
                    </TouchableOpacity>
                </View>

                <View style={styles.content}>
                    <Text style={styles.name}>{dish.name}</Text>
                    <Text style={styles.description}>{dish.description}</Text>

                    <View style={styles.quantity}>
                        <Text style={styles.price}>{dish.price} €</Text>
                        <View style={styles.qtyControls}>
                            <TouchableOpacity
                                style={[styles.qtyButton, quantity === 1 && styles.qtyButtonDisabled]}
                                onPress={() => setQuantity(Math.max(1, quantity - 1))}
                                disabled={quantity === 1}>
                                <Minus size={18} color={quantity === 1 ? '#000' : '#fff'} />
                            </TouchableOpacity>
                            <Text style={styles.qtyValue}>{quantity}</Text>
                            <TouchableOpacity style={styles.qtyButton} onPress={() => setQuantity(quantity + 1)}>
                                <Plus size={18} color="#fff" />
                            </TouchableOpacity>
                        </View>
                    </View>
                    <TouchableOpacity style={styles.addButton} onPress={handleAddToCart}>
                        <Text style={styles.addButtonText}>Ajouter au panier — {(dish.price * quantity).toFixed(2)} €</Text>
                    </TouchableOpacity>
                </View>

            </ScrollView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#fff',
    },
    loader: {
        marginTop: 80,
    },
    errorText: {
        textAlign: 'center',
        marginTop: 80,
        fontSize: 16,
        color: '#666',
    },
    backButtonOverlay: {
        position: 'absolute',
        top: 48,
        left: 16,
        width: 36,
        height: 36,
        borderRadius: 18,
        backgroundColor: 'rgba(255,255,255,0.9)',
        padding: 8,
        alignItems: 'center',
        justifyContent: 'center',
    },
    imageWrapper: {
        position: 'relative',
    },
    image: {
        width: '100%',
        height: 280,
    },
    backButton: {
        position: 'absolute',
        top: 48,
        left: 16,
        width: 36,
        height: 36,
        borderRadius: 18,
        backgroundColor: 'rgba(255,255,255,0.9)',
        padding: 8,
        alignItems: 'center',
        justifyContent: 'center',
    },
    content: {
        padding: 16,
        gap: 12,
    },
    name: {
        fontSize: 22,
        fontWeight: 'bold',
    },
    description: {
        color: '#666',
        lineHeight: 20,
    },
    price: {
        fontSize: 18,
        fontWeight: '700',
        color: '#FF6B35',
    },
    quantity: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    qtyControls: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    qtyButton: {
        width: 36,
        height: 36,
        borderRadius: 18,
        borderWidth: 1,
        borderColor: '#e0e0e0',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#FF6B35',
    },
    qtyButtonDisabled: {
        borderColor: '#f0f0f0',
        backgroundColor: '#ccc',
    },
    qtyValue: {
        fontSize: 16,
        fontWeight: '700',
    },
    addButton: {
        backgroundColor: '#FF6B35',
        borderRadius: 12,
        padding: 16,
        alignItems: 'center',
        marginTop: 8,
    },
    addButtonText: {
        color: '#fff',
        fontSize: 16,
        fontWeight: '700',
    },
});
