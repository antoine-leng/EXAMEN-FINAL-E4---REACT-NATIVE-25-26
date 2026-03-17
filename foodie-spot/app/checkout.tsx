import { useCallback, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import { ArrowLeft, Check, MapPin, Tag } from 'lucide-react-native';

import { cartAPI, orderAPI, promoAPI, userAPI } from '@/services/api';
import { storage, STORAGE_KEYS } from '@/services/storage';
import { useToast } from '@/components/toast-provider';
import { Address, CartItem } from '@/types';
import log from '@/services/logger';

interface AppliedPromo {
    label: string;
    discountAmount: number;
    freeDelivery: boolean;
}

export default function CheckoutScreen() {
    const toast = useToast();
    const [items, setItems] = useState<CartItem[]>([]);
    const [addresses, setAddresses] = useState<Address[]>([]);
    const [selectedAddress, setSelectedAddress] = useState<Address | null>(null);
    const [promoInput, setPromoInput] = useState('');
    const [appliedPromo, setAppliedPromo] = useState<AppliedPromo | null>(null);
    const [promoError, setPromoError] = useState('');
    const [promoLoading, setPromoLoading] = useState(false);
    const [placing, setPlacing] = useState(false);
    const [loading, setLoading] = useState(true);
    const [deliveryFee, setDeliveryFee] = useState(0);
    const [serviceFee, setServiceFee] = useState(0);

    useFocusEffect(
        useCallback(() => {
            loadData();
        }, [])
    );

    const loadData = async () => {
        setLoading(true);
        const [cart, user] = await Promise.all([
            storage.getItem<CartItem[]>(STORAGE_KEYS.CART),
            userAPI.getCurrentUser(),
        ]);
        const cartItems = cart ?? [];
        setItems(cartItems);
        const addrs = user?.addresses ?? [];
        setAddresses(addrs);
        if (addrs.length > 0) setSelectedAddress(addrs[0]);

        if (cartItems.length > 0) {
            try {
                const restaurantId = cartItems[0].dish.restaurantId;
                const backendItems = cartItems.map(i => ({ menuItemId: i.dish.id, quantity: i.quantity }));
                const fees = await cartAPI.validate(restaurantId, backendItems);
                setDeliveryFee(fees.deliveryFee);
                setServiceFee(fees.serviceFee);
            } catch {
                setDeliveryFee(2.99);
                setServiceFee(0.99);
            }
        }
        setLoading(false);
    };

    const subtotal = items.reduce((sum, item) => sum + item.dish.price * item.quantity, 0);
    const discount = appliedPromo?.discountAmount ?? 0;
    const effectiveDeliveryFee = appliedPromo?.freeDelivery ? 0 : deliveryFee;
    const total = Math.max(0, subtotal - discount) + effectiveDeliveryFee + serviceFee;

    const applyPromo = async () => {
        const code = promoInput.trim().toUpperCase();
        if (!code) return;
        setPromoLoading(true);
        setPromoError('');
        try {
            const result = await promoAPI.validate(code, subtotal);
            const discountAmount = result.discount === 'free_delivery' ? 0 : result.discount;
            const freeDelivery = result.type === 'delivery';
            setAppliedPromo({ label: result.description, discountAmount, freeDelivery });
            toast.success(`Code appliqué : ${result.description}`);
        } catch (err: any) {
            setAppliedPromo(null);
            setPromoError(err?.response?.data?.message ?? 'Code invalide');
        } finally {
            setPromoLoading(false);
        }
    };

    const handlePlaceOrder = async () => {
        if (!selectedAddress) {
            toast.error('Veuillez sélectionner une adresse de livraison');
            return;
        }
        if (items.length === 0) {
            toast.error('Votre panier est vide');
            return;
        }
        setPlacing(true);
        try {
            const restaurantId = items[0].dish.restaurantId;
            const backendItems = items.map(item => ({
                menuItemId: item.dish.id,
                quantity: item.quantity,
            }));
            const order = await orderAPI.createOrder({
                restaurantId,
                restaurantName: '',
                items: backendItems as any,
                total,
                deliveryFee: deliveryFee,
                deliveryAddress: `${selectedAddress.street}, ${selectedAddress.city}`,
                promoCode: appliedPromo ? promoInput.trim().toUpperCase() : undefined,
            } as any);
            await storage.setItem(STORAGE_KEYS.CART, []);
            router.replace(`/tracking/${order.id}`);
        } catch (err: any) {
            log.error('createOrder failed:', err?.response?.status, err?.response?.data, err?.message);
            toast.error('Impossible de passer la commande. Réessayez.');
        } finally {
            setPlacing(false);
        }
    };

    if (loading) {
        return (
            <SafeAreaView style={styles.container} edges={['top']}>
                <ActivityIndicator size="large" color="#FF6B35" style={styles.loader} />
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView style={styles.container} edges={['top']}>
            <View style={styles.header}>
                <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
                    <ArrowLeft size={24} color="#000" />
                </TouchableOpacity>
                <Text style={styles.title}>Checkout</Text>
            </View>

            <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>

                {/* Delivery address */}
                <Text style={styles.sectionTitle}>
                    <MapPin size={16} color="#FF6B35" /> Adresse de livraison
                </Text>
                {addresses.length === 0 ? (
                    <Text style={styles.emptyHint}>Aucune adresse enregistrée</Text>
                ) : (
                    addresses.map((addr) => (
                        <TouchableOpacity
                            key={addr.id}
                            style={[styles.addressCard, selectedAddress?.id === addr.id && styles.addressCardActive]}
                            onPress={() => setSelectedAddress(addr)}>
                            <View style={styles.addressInfo}>
                                <Text style={styles.addressLabel}>{addr.label}</Text>
                                <Text style={styles.addressStreet}>{addr.street}, {addr.city}</Text>
                            </View>
                            {selectedAddress?.id === addr.id && (
                                <View style={styles.checkCircle}>
                                    <Check size={14} color="#fff" />
                                </View>
                            )}
                        </TouchableOpacity>
                    ))
                )}

                {/* Promo code */}
                <Text style={[styles.sectionTitle, { marginTop: 24 }]}>
                    <Tag size={16} color="#FF6B35" /> Code promo
                </Text>
                <View style={styles.promoRow}>
                    <TextInput
                        style={styles.promoInput}
                        placeholder="Ex: BIENVENUE30"
                        value={promoInput}
                        onChangeText={(t) => { setPromoInput(t); setPromoError(''); setAppliedPromo(null); }}
                        autoCapitalize="characters"
                        editable={!promoLoading}
                    />
                    <TouchableOpacity style={[styles.promoButton, promoLoading && { opacity: 0.6 }]} onPress={applyPromo} disabled={promoLoading}>
                        {promoLoading ? <ActivityIndicator size="small" color="#fff" /> : <Text style={styles.promoButtonText}>Appliquer</Text>}
                    </TouchableOpacity>
                </View>
                {promoError ? <Text style={styles.promoError}>{promoError}</Text> : null}
                {appliedPromo ? <Text style={styles.promoSuccess}>{appliedPromo.label} appliqué ✓</Text> : null}

                {/* Order summary */}
                <Text style={[styles.sectionTitle, { marginTop: 24 }]}>Récapitulatif</Text>
                {items.map((item) => (
                    <View key={item.dish.id} style={styles.summaryItem}>
                        <Text style={styles.summaryItemName} numberOfLines={1}>
                            {item.quantity}× {item.dish.name}
                        </Text>
                        <Text style={styles.summaryItemPrice}>
                            {(item.dish.price * item.quantity).toFixed(2)} €
                        </Text>
                    </View>
                ))}
                <View style={styles.divider} />
                <View style={styles.summaryRow}>
                    <Text style={styles.summaryLabel}>Sous-total</Text>
                    <Text style={styles.summaryValue}>{subtotal.toFixed(2)} €</Text>
                </View>
                {discount > 0 && (
                    <View style={styles.summaryRow}>
                        <Text style={[styles.summaryLabel, { color: '#22C55E' }]}>Réduction</Text>
                        <Text style={[styles.summaryValue, { color: '#22C55E' }]}>−{discount.toFixed(2)} €</Text>
                    </View>
                )}
                <View style={styles.summaryRow}>
                    <Text style={styles.summaryLabel}>Livraison</Text>
                    <Text style={styles.summaryValue}>{effectiveDeliveryFee.toFixed(2)} €</Text>
                </View>
                {serviceFee > 0 && (
                    <View style={styles.summaryRow}>
                        <Text style={styles.summaryLabel}>Frais de service</Text>
                        <Text style={styles.summaryValue}>{serviceFee.toFixed(2)} €</Text>
                    </View>
                )}
                <View style={[styles.summaryRow, styles.totalRow]}>
                    <Text style={styles.totalLabel}>Total</Text>
                    <Text style={styles.totalValue}>{total.toFixed(2)} €</Text>
                </View>
            </ScrollView>

            <View style={styles.footer}>
                <TouchableOpacity
                    style={[styles.orderButton, placing && styles.orderButtonDisabled]}
                    onPress={handlePlaceOrder}
                    disabled={placing}>
                    {placing
                        ? <ActivityIndicator color="#fff" />
                        : <Text style={styles.orderButtonText}>Confirmer — {total.toFixed(2)} €</Text>
                    }
                </TouchableOpacity>
            </View>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#fff' },
    loader: { marginTop: 80 },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 16,
        borderBottomWidth: 1,
        borderBottomColor: '#f0f0f0',
    },
    backButton: { marginRight: 12 },
    title: { fontSize: 20, fontWeight: 'bold' },
    scroll: { padding: 16, paddingBottom: 32 },
    sectionTitle: { fontSize: 16, fontWeight: '700', marginBottom: 12, color: '#111' },
    emptyHint: { fontSize: 14, color: '#999', marginBottom: 12 },
    addressCard: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 14,
        borderRadius: 12,
        borderWidth: 1.5,
        borderColor: '#e0e0e0',
        marginBottom: 10,
    },
    addressCardActive: { borderColor: '#FF6B35', backgroundColor: '#FFF5F0' },
    addressInfo: { flex: 1 },
    addressLabel: { fontWeight: '600', fontSize: 14, marginBottom: 2 },
    addressStreet: { fontSize: 13, color: '#666' },
    checkCircle: {
        width: 24, height: 24, borderRadius: 12,
        backgroundColor: '#FF6B35',
        alignItems: 'center', justifyContent: 'center',
    },
    promoRow: { flexDirection: 'row', gap: 10 },
    promoInput: {
        flex: 1,
        borderWidth: 1,
        borderColor: '#e0e0e0',
        borderRadius: 10,
        paddingHorizontal: 14,
        paddingVertical: 10,
        fontSize: 14,
    },
    promoButton: {
        backgroundColor: '#111',
        borderRadius: 10,
        paddingHorizontal: 16,
        justifyContent: 'center',
    },
    promoButtonText: { color: '#fff', fontWeight: '700', fontSize: 14 },
    promoError: { color: '#EF4444', fontSize: 13, marginTop: 6 },
    promoSuccess: { color: '#22C55E', fontSize: 13, marginTop: 6 },
    summaryItem: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: 6,
    },
    summaryItemName: { flex: 1, fontSize: 14, color: '#444' },
    summaryItemPrice: { fontSize: 14, color: '#444' },
    divider: { height: 1, backgroundColor: '#f0f0f0', marginVertical: 10 },
    summaryRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
    summaryLabel: { fontSize: 14, color: '#666' },
    summaryValue: { fontSize: 14, color: '#333' },
    totalRow: { paddingTop: 10, borderTopWidth: 1, borderTopColor: '#f0f0f0', marginTop: 4 },
    totalLabel: { fontSize: 16, fontWeight: 'bold' },
    totalValue: { fontSize: 16, fontWeight: 'bold', color: '#FF6B35' },
    footer: {
        padding: 16,
        borderTopWidth: 1,
        borderTopColor: '#f0f0f0',
    },
    orderButton: {
        backgroundColor: '#FF6B35',
        borderRadius: 12,
        padding: 16,
        alignItems: 'center',
    },
    orderButtonDisabled: { opacity: 0.6 },
    orderButtonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
