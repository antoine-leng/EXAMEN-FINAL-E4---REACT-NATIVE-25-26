import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { ArrowLeft, Camera, Star } from 'lucide-react-native';

import { orderAPI, reviewAPI, uploadAPI } from '@/services/api';
import { useToast } from '@/components/toast-provider';
import { Order } from '@/types';

export default function ReviewScreen() {
    const { orderId } = useLocalSearchParams<{ orderId: string }>();
    const toast = useToast();

    const [order, setOrder] = useState<Order | null>(null);
    const [loading, setLoading] = useState(true);
    const [rating, setRating] = useState(0);
    const [comment, setComment] = useState('');
    const [photoUri, setPhotoUri] = useState<string | null>(null);
    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
        loadOrder();
    }, [orderId]);

    const loadOrder = async () => {
        const data = await orderAPI.getOrderById(orderId);
        setOrder(data);
        setLoading(false);
    };

    const handlePickPhoto = async () => {
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (status !== 'granted') {
            Alert.alert('Permission requise', "Nous avons besoin d'accéder à vos photos");
            return;
        }
        const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'],
            allowsEditing: true,
            aspect: [4, 3],
            quality: 0.8,
        });
        if (!result.canceled) {
            setPhotoUri(result.assets[0].uri);
        }
    };

    const handleSubmit = async () => {
        if (rating === 0) {
            toast.error('Veuillez donner une note');
            return;
        }
        if (!order) return;

        setSubmitting(true);
        try {
            let photoUrl: string | undefined;
            if (photoUri) {
                photoUrl = await uploadAPI.uploadImage(photoUri, 'review');
            }
            await reviewAPI.submitReview({
                orderId: order.id,
                restaurantId: order.restaurantId,
                rating,
                comment: comment.trim(),
                photoUrl,
            });
            toast.success('Avis publié, merci !');
            router.back();
        } catch {
            toast.error('Impossible d\'envoyer l\'avis. Réessayez.');
        } finally {
            setSubmitting(false);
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
                <Text style={styles.errorText}>Commande introuvable.</Text>
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView style={styles.container} edges={['top']}>
            <View style={styles.header}>
                <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
                    <ArrowLeft size={24} color="#000" />
                </TouchableOpacity>
                <Text style={styles.title}>Laisser un avis</Text>
            </View>

            <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
                <Text style={styles.restaurantName}>{order.restaurantName}</Text>
                <Text style={styles.orderRef}>Commande #{order.id.slice(0, 8)}</Text>

                {/* Star rating */}
                <Text style={styles.sectionLabel}>Note globale</Text>
                <View style={styles.stars}>
                    {[1, 2, 3, 4, 5].map((n) => (
                        <TouchableOpacity key={n} onPress={() => setRating(n)}>
                            <Star
                                size={36}
                                color="#FF6B35"
                                fill={n <= rating ? '#FF6B35' : 'transparent'}
                            />
                        </TouchableOpacity>
                    ))}
                </View>
                {rating > 0 && (
                    <Text style={styles.ratingLabel}>
                        {['', 'Mauvais', 'Passable', 'Bien', 'Très bien', 'Excellent'][rating]}
                    </Text>
                )}

                {/* Comment */}
                <Text style={styles.sectionLabel}>Commentaire</Text>
                <TextInput
                    style={styles.commentInput}
                    placeholder="Partagez votre expérience..."
                    value={comment}
                    onChangeText={setComment}
                    multiline
                    numberOfLines={4}
                    textAlignVertical="top"
                />

                {/* Photo upload */}
                <Text style={styles.sectionLabel}>Photo (optionnel)</Text>
                <TouchableOpacity style={styles.photoButton} onPress={handlePickPhoto}>
                    {photoUri ? (
                        <Image source={{ uri: photoUri }} style={styles.photoPreview} />
                    ) : (
                        <View style={styles.photoPlaceholder}>
                            <Camera size={28} color="#999" />
                            <Text style={styles.photoPlaceholderText}>Ajouter une photo</Text>
                        </View>
                    )}
                </TouchableOpacity>

                <TouchableOpacity
                    style={[styles.submitButton, (submitting || rating === 0) && styles.submitButtonDisabled]}
                    onPress={handleSubmit}
                    disabled={submitting || rating === 0}>
                    {submitting
                        ? <ActivityIndicator color="#fff" />
                        : <Text style={styles.submitButtonText}>Publier l&apos;avis</Text>
                    }
                </TouchableOpacity>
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
        padding: 16,
        borderBottomWidth: 1,
        borderBottomColor: '#f0f0f0',
    },
    backButton: { marginRight: 12 },
    title: { fontSize: 20, fontWeight: 'bold' },
    scroll: { padding: 20, gap: 8 },
    restaurantName: { fontSize: 18, fontWeight: '700' },
    orderRef: { fontSize: 13, color: '#999', marginBottom: 8 },
    sectionLabel: { fontSize: 15, fontWeight: '600', marginTop: 16, marginBottom: 8 },
    stars: { flexDirection: 'row', gap: 8 },
    ratingLabel: { fontSize: 14, color: '#FF6B35', fontWeight: '600', marginTop: 6 },
    commentInput: {
        borderWidth: 1,
        borderColor: '#e0e0e0',
        borderRadius: 12,
        padding: 14,
        fontSize: 14,
        minHeight: 100,
    },
    photoButton: {
        borderRadius: 12,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: '#e0e0e0',
    },
    photoPreview: { width: '100%', height: 180 },
    photoPlaceholder: {
        height: 120,
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        backgroundColor: '#f9f9f9',
    },
    photoPlaceholderText: { fontSize: 14, color: '#999' },
    submitButton: {
        backgroundColor: '#FF6B35',
        borderRadius: 12,
        padding: 16,
        alignItems: 'center',
        marginTop: 24,
    },
    submitButtonDisabled: { opacity: 0.5 },
    submitButtonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
