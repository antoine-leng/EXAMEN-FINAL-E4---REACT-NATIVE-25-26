import { useCallback, useState } from 'react';
import { FlatList, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import { ArrowLeft, Minus, Plus, Trash2 } from 'lucide-react-native';

import { storage, STORAGE_KEYS } from '@/services/storage';
import { useToast } from '@/components/toast-provider';
import { CartItem } from '@/types';

const DELIVERY_FEE = 2.99;

export default function CartScreen() {
    const [items, setItems] = useState<CartItem[]>([]);
    const toast = useToast();

    useFocusEffect(
        useCallback(() => {
            loadCart();
        }, [])
    );

    const loadCart = async () => {
        const cart = await storage.getItem<CartItem[]>(STORAGE_KEYS.CART) ?? [];
        setItems(cart);
    };

    const saveCart = async (updated: CartItem[]) => {
        setItems(updated);
        await storage.setItem(STORAGE_KEYS.CART, updated);
    };

    const updateQuantity = async (dishId: string, delta: number) => {
        const updated = items
            .map((item) =>
                item.dish.id === dishId
                    ? { ...item, quantity: item.quantity + delta }
                    : item
            )
            .filter((item) => item.quantity > 0);
        await saveCart(updated);
    };

    const removeItem = async (dishId: string) => {
        const updated = items.filter((item) => item.dish.id !== dishId);
        await saveCart(updated);
        toast.success('Article retiré du panier');
    };

    const clearCart = async () => {
        await saveCart([]);
        toast.success('Panier vidé');
    };

    const subtotal = items.reduce((sum, item) => sum + item.dish.price * item.quantity, 0);
    const total = items.length > 0 ? subtotal + DELIVERY_FEE : 0;

    return (
        <SafeAreaView style={styles.container} edges={['top']}>
            <View style={styles.header}>
                <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
                    <ArrowLeft size={24} color="#000" />
                </TouchableOpacity>
                <Text style={styles.title}>Mon panier</Text>
                {items.length > 0 && (
                    <TouchableOpacity onPress={clearCart}>
                        <Text style={styles.clearText}>Vider</Text>
                    </TouchableOpacity>
                )}
            </View>

            {items.length === 0 ? (
                <View style={styles.empty}>
                    <Text style={styles.emptyIcon}>🛒</Text>
                    <Text style={styles.emptyTitle}>Panier vide</Text>
                    <Text style={styles.emptySubtitle}>Ajoutez des plats pour commencer</Text>
                    <TouchableOpacity style={styles.browseButton} onPress={() => router.replace('/(tabs)')}>
                        <Text style={styles.browseButtonText}>Parcourir les restaurants</Text>
                    </TouchableOpacity>
                </View>
            ) : (
                <>
                    <FlatList
                        data={items}
                        keyExtractor={(item) => item.dish.id}
                        contentContainerStyle={styles.list}
                        renderItem={({ item }) => (
                            <View style={styles.card}>
                                <Image source={{ uri: item.dish.image }} style={styles.image} />
                                <View style={styles.info}>
                                    <Text style={styles.dishName} numberOfLines={1}>{item.dish.name}</Text>
                                    <Text style={styles.dishPrice}>{(item.dish.price * item.quantity).toFixed(2)} €</Text>
                                    <View style={styles.controls}>
                                        <TouchableOpacity
                                            style={[styles.qtyButton, item.quantity === 1 && styles.qtyButtonDisabled]}
                                            onPress={() => updateQuantity(item.dish.id, -1)}
                                            disabled={item.quantity === 1}>
                                            <Minus size={14} color={item.quantity === 1 ? '#999' : '#fff'} />
                                        </TouchableOpacity>
                                        <Text style={styles.qty}>{item.quantity}</Text>
                                        <TouchableOpacity
                                            style={styles.qtyButton}
                                            onPress={() => updateQuantity(item.dish.id, 1)}>
                                            <Plus size={14} color="#fff" />
                                        </TouchableOpacity>
                                    </View>
                                </View>
                                <TouchableOpacity style={styles.removeButton} onPress={() => removeItem(item.dish.id)}>
                                    <Trash2 size={18} color="#EF4444" />
                                </TouchableOpacity>
                            </View>
                        )}
                    />

                    <View style={styles.summary}>
                        <View style={styles.summaryRow}>
                            <Text style={styles.summaryLabel}>Sous-total</Text>
                            <Text style={styles.summaryValue}>{subtotal.toFixed(2)} €</Text>
                        </View>
                        <View style={styles.summaryRow}>
                            <Text style={styles.summaryLabel}>Livraison</Text>
                            <Text style={styles.summaryValue}>{DELIVERY_FEE.toFixed(2)} €</Text>
                        </View>
                        <View style={[styles.summaryRow, styles.totalRow]}>
                            <Text style={styles.totalLabel}>Total</Text>
                            <Text style={styles.totalValue}>{total.toFixed(2)} €</Text>
                        </View>
                        <TouchableOpacity
                            style={styles.checkoutButton}
                            onPress={() => router.push('/checkout')}>
                            <Text style={styles.checkoutButtonText}>Commander — {total.toFixed(2)} €</Text>
                        </TouchableOpacity>
                    </View>
                </>
            )}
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
        padding: 16,
        borderBottomWidth: 1,
        borderBottomColor: '#f0f0f0',
    },
    backButton: {
        marginRight: 12,
    },
    title: {
        flex: 1,
        fontSize: 20,
        fontWeight: 'bold',
    },
    clearText: {
        fontSize: 14,
        color: '#EF4444',
        fontWeight: '600',
    },
    empty: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        paddingHorizontal: 32,
    },
    emptyIcon: {
        fontSize: 64,
        marginBottom: 8,
    },
    emptyTitle: {
        fontSize: 20,
        fontWeight: 'bold',
    },
    emptySubtitle: {
        fontSize: 14,
        color: '#666',
        textAlign: 'center',
    },
    browseButton: {
        marginTop: 16,
        backgroundColor: '#FF6B35',
        paddingHorizontal: 24,
        paddingVertical: 12,
        borderRadius: 12,
    },
    browseButtonText: {
        color: '#fff',
        fontWeight: '700',
        fontSize: 15,
    },
    list: {
        padding: 16,
        gap: 12,
    },
    card: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#fafafa',
        borderRadius: 12,
        padding: 12,
        gap: 12,
    },
    image: {
        width: 72,
        height: 72,
        borderRadius: 8,
    },
    info: {
        flex: 1,
        gap: 6,
    },
    dishName: {
        fontSize: 15,
        fontWeight: '600',
    },
    dishPrice: {
        fontSize: 14,
        color: '#FF6B35',
        fontWeight: '700',
    },
    controls: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    qtyButton: {
        width: 28,
        height: 28,
        borderRadius: 14,
        backgroundColor: '#FF6B35',
        alignItems: 'center',
        justifyContent: 'center',
    },
    qtyButtonDisabled: {
        backgroundColor: '#e0e0e0',
    },
    qty: {
        fontSize: 15,
        fontWeight: '700',
        minWidth: 20,
        textAlign: 'center',
    },
    removeButton: {
        padding: 8,
    },
    summary: {
        padding: 20,
        borderTopWidth: 1,
        borderTopColor: '#f0f0f0',
        gap: 10,
    },
    summaryRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
    },
    summaryLabel: {
        fontSize: 14,
        color: '#666',
    },
    summaryValue: {
        fontSize: 14,
        color: '#333',
    },
    totalRow: {
        paddingTop: 10,
        borderTopWidth: 1,
        borderTopColor: '#f0f0f0',
    },
    totalLabel: {
        fontSize: 16,
        fontWeight: 'bold',
    },
    totalValue: {
        fontSize: 16,
        fontWeight: 'bold',
        color: '#FF6B35',
    },
    checkoutButton: {
        backgroundColor: '#FF6B35',
        borderRadius: 12,
        padding: 16,
        alignItems: 'center',
        marginTop: 4,
    },
    checkoutButtonText: {
        color: '#fff',
        fontSize: 16,
        fontWeight: '700',
    },
});
