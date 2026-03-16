import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Linking, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { ArrowLeft, Check, Clock, MapPin, Phone, Star } from 'lucide-react-native';

import { orderAPI } from '@/services/api';
import { Order } from '@/types';

const POLL_INTERVAL_MS = 10_000;

type Status = Order['status'];

const STEPS: { status: Status; label: string }[] = [
    { status: 'pending',    label: 'Commande reçue' },
    { status: 'confirmed',  label: 'Confirmée par le restaurant' },
    { status: 'preparing',  label: 'En préparation' },
    { status: 'on-the-way', label: 'En chemin' },
    { status: 'delivered',  label: 'Livrée' },
];

const STATUS_INDEX: Record<Status, number> = {
    pending:    0,
    confirmed:  1,
    preparing:  2,
    'on-the-way': 3,
    delivered:  4,
    cancelled: -1,
};

function formatTime(date: Date | string | undefined): string {
    if (!date) return '—';
    return new Date(date).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}

export default function TrackingScreen() {
    const { orderId } = useLocalSearchParams<{ orderId: string }>();
    const [order, setOrder] = useState<Order | null>(null);
    const [loading, setLoading] = useState(true);
    const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

    useEffect(() => {
        loadOrder();
        return () => stopPolling();
    }, [orderId]);

    const loadOrder = async () => {
        const data = await orderAPI.getOrderById(orderId);
        setOrder(data);
        setLoading(false);
        if (data && data.status !== 'delivered' && data.status !== 'cancelled') {
            startPolling();
        }
    };

    const startPolling = () => {
        if (pollRef.current) return;
        pollRef.current = setInterval(async () => {
            const data = await orderAPI.getOrderById(orderId);
            if (!data) return;
            setOrder(data);
            if (data.status === 'delivered' || data.status === 'cancelled') {
                stopPolling();
            }
        }, POLL_INTERVAL_MS);
    };

    const stopPolling = () => {
        if (pollRef.current) {
            clearInterval(pollRef.current);
            pollRef.current = null;
        }
    };

    if (loading) {
        return (
            <SafeAreaView style={styles.container} edges={['top']}>
                <ActivityIndicator size="large" color="#FF6B35" style={styles.loader} />
            </SafeAreaView>
        );
    }

    if (!order) {
        return (
            <SafeAreaView style={styles.container} edges={['top']}>
                <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
                    <ArrowLeft size={24} color="#000" />
                </TouchableOpacity>
                <Text style={styles.errorText}>Commande introuvable.</Text>
            </SafeAreaView>
        );
    }

    const currentStep = STATUS_INDEX[order.status];
    const isCancelled = order.status === 'cancelled';
    const isDelivered = order.status === 'delivered';

    return (
        <SafeAreaView style={styles.container} edges={['top']}>
            <View style={styles.header}>
                <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
                    <ArrowLeft size={24} color="#000" />
                </TouchableOpacity>
                <View>
                    <Text style={styles.title}>Suivi commande</Text>
                    <Text style={styles.subtitle}>#{order.id.slice(0, 8)}</Text>
                </View>
            </View>

            <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>

                {/* ETA */}
                {!isCancelled && !isDelivered && (
                    <View style={styles.etaCard}>
                        <Clock size={18} color="#FF6B35" />
                        <Text style={styles.etaText}>
                            Livraison estimée :{' '}
                            <Text style={styles.etaBold}>{formatTime(order.estimatedDeliveryTime)}</Text>
                        </Text>
                    </View>
                )}

                {isCancelled && (
                    <View style={[styles.etaCard, styles.cancelledCard]}>
                        <Text style={styles.cancelledText}>Commande annulée</Text>
                    </View>
                )}

                {/* Timeline */}
                {!isCancelled && (
                    <View style={styles.timeline}>
                        {STEPS.map((step, index) => {
                            const done = index <= currentStep;
                            const active = index === currentStep;
                            const isLast = index === STEPS.length - 1;
                            return (
                                <View key={step.status} style={styles.timelineRow}>
                                    <View style={styles.timelineLeft}>
                                        <View style={[styles.dot, done && styles.dotDone, active && styles.dotActive]}>
                                            {done && <Check size={12} color="#fff" />}
                                        </View>
                                        {!isLast && <View style={[styles.line, done && index < currentStep && styles.lineDone]} />}
                                    </View>
                                    <Text style={[styles.stepLabel, done && styles.stepLabelDone, active && styles.stepLabelActive]}>
                                        {step.label}
                                    </Text>
                                </View>
                            );
                        })}
                    </View>
                )}

                {/* Restaurant & address */}
                <View style={styles.infoCard}>
                    <View style={styles.infoRow}>
                        <MapPin size={16} color="#FF6B35" />
                        <View style={styles.infoText}>
                            <Text style={styles.infoLabel}>Restaurant</Text>
                            <Text style={styles.infoValue}>{order.restaurantName}</Text>
                        </View>
                    </View>
                    <View style={[styles.infoRow, { marginTop: 12 }]}>
                        <MapPin size={16} color="#666" />
                        <View style={styles.infoText}>
                            <Text style={styles.infoLabel}>Adresse de livraison</Text>
                            <Text style={styles.infoValue}>{order.deliveryAddress}</Text>
                        </View>
                    </View>
                </View>

                {/* Driver info */}
                {order.driverInfo && (
                    <View style={styles.driverCard}>
                        <Text style={styles.driverTitle}>Votre livreur</Text>
                        <View style={styles.driverRow}>
                            <View style={styles.driverAvatar}>
                                <Text style={styles.driverAvatarText}>
                                    {order.driverInfo.name.charAt(0).toUpperCase()}
                                </Text>
                            </View>
                            <Text style={styles.driverName}>{order.driverInfo.name}</Text>
                            <TouchableOpacity
                                style={styles.callButton}
                                onPress={() => {
                                    const phone = order.driverInfo?.phone;
                                    if (phone) {
                                        Linking.openURL(`tel:${phone}`).catch(() =>
                                            Alert.alert('Erreur', 'Impossible de lancer l\'appel')
                                        );
                                    } else {
                                        Alert.alert('Indisponible', 'Numéro du livreur non disponible');
                                    }
                                }}>
                                <Phone size={18} color="#fff" />
                            </TouchableOpacity>
                        </View>
                    </View>
                )}

                {/* CTA review */}
                {isDelivered && (
                    <TouchableOpacity
                        style={styles.reviewButton}
                        onPress={() => router.push(`/review/${order.id}`)}>
                        <Star size={18} color="#fff" />
                        <Text style={styles.reviewButtonText}>Laisser un avis</Text>
                    </TouchableOpacity>
                )}
            </ScrollView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#fff' },
    loader: { marginTop: 80 },
    errorText: { textAlign: 'center', marginTop: 80, fontSize: 16, color: '#666' },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        padding: 16,
        borderBottomWidth: 1,
        borderBottomColor: '#f0f0f0',
    },
    backButton: { padding: 4 },
    title: { fontSize: 18, fontWeight: '700' },
    subtitle: { fontSize: 13, color: '#999' },
    scroll: { padding: 16, gap: 16 },
    etaCard: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        backgroundColor: '#FFF5F0',
        borderRadius: 12,
        padding: 14,
    },
    etaText: { fontSize: 14, color: '#333' },
    etaBold: { fontWeight: '700', color: '#FF6B35' },
    cancelledCard: { backgroundColor: '#FEF2F2' },
    cancelledText: { fontSize: 14, color: '#EF4444', fontWeight: '600' },
    timeline: {
        backgroundColor: '#fafafa',
        borderRadius: 12,
        padding: 16,
    },
    timelineRow: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 14,
    },
    timelineLeft: {
        alignItems: 'center',
        width: 24,
    },
    dot: {
        width: 24,
        height: 24,
        borderRadius: 12,
        borderWidth: 2,
        borderColor: '#e0e0e0',
        backgroundColor: '#fff',
        alignItems: 'center',
        justifyContent: 'center',
    },
    dotDone: { borderColor: '#FF6B35', backgroundColor: '#FF6B35' },
    dotActive: { borderColor: '#FF6B35', backgroundColor: '#FF6B35' },
    line: {
        width: 2,
        height: 28,
        backgroundColor: '#e0e0e0',
        marginVertical: 2,
    },
    lineDone: { backgroundColor: '#FF6B35' },
    stepLabel: { fontSize: 14, color: '#aaa', paddingTop: 4, flex: 1 },
    stepLabelDone: { color: '#666' },
    stepLabelActive: { color: '#FF6B35', fontWeight: '700' },
    infoCard: {
        borderRadius: 12,
        borderWidth: 1,
        borderColor: '#f0f0f0',
        padding: 16,
    },
    infoRow: { flexDirection: 'row', gap: 10 },
    infoText: { flex: 1 },
    infoLabel: { fontSize: 12, color: '#999', marginBottom: 2 },
    infoValue: { fontSize: 14, fontWeight: '600' },
    driverCard: {
        borderRadius: 12,
        borderWidth: 1,
        borderColor: '#f0f0f0',
        padding: 16,
    },
    driverTitle: { fontSize: 13, color: '#999', marginBottom: 10 },
    driverRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    driverAvatar: {
        width: 40, height: 40, borderRadius: 20,
        backgroundColor: '#FF6B35',
        alignItems: 'center', justifyContent: 'center',
    },
    driverAvatarText: { color: '#fff', fontWeight: '700', fontSize: 16 },
    driverName: { flex: 1, fontSize: 15, fontWeight: '600' },
    callButton: {
        width: 36, height: 36, borderRadius: 18,
        backgroundColor: '#22C55E',
        alignItems: 'center', justifyContent: 'center',
    },
    reviewButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        backgroundColor: '#FF6B35',
        borderRadius: 12,
        padding: 16,
        marginTop: 4,
    },
    reviewButtonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
