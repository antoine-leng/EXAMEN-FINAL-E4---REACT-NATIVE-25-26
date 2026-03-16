import { useRef, useState } from 'react';
import {
    Dimensions,
    FlatList,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { storage, STORAGE_KEYS } from '@/services/storage';

const { width } = Dimensions.get('window');

const SLIDES = [
    {
        id: '1',
        emoji: '🍔',
        title: 'Des restaurants près de vous',
        subtitle: 'Découvrez les meilleurs restaurants autour de vous, triés par distance et popularité.',
    },
    {
        id: '2',
        emoji: '⚡',
        title: 'Livraison rapide',
        subtitle: 'Recevez vos plats préférés en moins de 30 minutes, livrés directement chez vous.',
    },
    {
        id: '3',
        emoji: '❤️',
        title: 'Vos favoris, toujours là',
        subtitle: 'Sauvegardez vos restaurants et plats favoris pour commander encore plus vite.',
    },
];

export default function OnboardingScreen() {
    const [activeIndex, setActiveIndex] = useState(0);
    const flatListRef = useRef<FlatList>(null);

    const handleNext = () => {
        if (activeIndex < SLIDES.length - 1) {
            flatListRef.current?.scrollToIndex({ index: activeIndex + 1, animated: true });
        } else {
            finish();
        }
    };

    const finish = async () => {
        await storage.setItem(STORAGE_KEYS.ONBOARDING_SEEN, true);
        router.replace('/login');
    };

    const isLast = activeIndex === SLIDES.length - 1;

    return (
        <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
            <TouchableOpacity style={styles.skip} onPress={finish}>
                <Text style={styles.skipText}>Passer</Text>
            </TouchableOpacity>

            <FlatList
                ref={flatListRef}
                data={SLIDES}
                keyExtractor={(item) => item.id}
                horizontal
                pagingEnabled
                showsHorizontalScrollIndicator={false}
                scrollEnabled={false}
                onMomentumScrollEnd={(e) => {
                    const index = Math.round(e.nativeEvent.contentOffset.x / width);
                    setActiveIndex(index);
                }}
                renderItem={({ item }) => (
                    <View style={styles.slide}>
                        <Text style={styles.emoji}>{item.emoji}</Text>
                        <Text style={styles.title}>{item.title}</Text>
                        <Text style={styles.subtitle}>{item.subtitle}</Text>
                    </View>
                )}
            />

            {/* Dots */}
            <View style={styles.dots}>
                {SLIDES.map((_, i) => (
                    <View
                        key={i}
                        style={[styles.dot, i === activeIndex && styles.dotActive]}
                    />
                ))}
            </View>

            <TouchableOpacity style={styles.button} onPress={handleNext}>
                <Text style={styles.buttonText}>
                    {isLast ? 'Commencer' : 'Suivant'}
                </Text>
            </TouchableOpacity>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#fff',
        alignItems: 'center',
    },
    skip: {
        alignSelf: 'flex-end',
        paddingHorizontal: 20,
        paddingVertical: 12,
    },
    skipText: {
        fontSize: 15,
        color: '#999',
    },
    slide: {
        width,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 40,
        gap: 20,
    },
    emoji: {
        fontSize: 96,
        marginBottom: 8,
    },
    title: {
        fontSize: 26,
        fontWeight: '800',
        textAlign: 'center',
        color: '#111',
    },
    subtitle: {
        fontSize: 16,
        color: '#666',
        textAlign: 'center',
        lineHeight: 24,
    },
    dots: {
        flexDirection: 'row',
        gap: 8,
        marginBottom: 32,
    },
    dot: {
        width: 8,
        height: 8,
        borderRadius: 4,
        backgroundColor: '#e0e0e0',
    },
    dotActive: {
        backgroundColor: '#FF6B35',
        width: 24,
    },
    button: {
        backgroundColor: '#FF6B35',
        borderRadius: 14,
        paddingVertical: 16,
        paddingHorizontal: 48,
        marginBottom: 24,
        minWidth: 200,
        alignItems: 'center',
    },
    buttonText: {
        color: '#fff',
        fontSize: 17,
        fontWeight: '700',
    },
});
