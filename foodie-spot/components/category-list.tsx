import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

interface Props {
    categories: string[];
    selectedCategory: string | null;
    onSelect: (category: string | null) => void;
}

export const CategoryList: React.FC<Props> = ({ categories, selectedCategory, onSelect }) => {
    if (categories.length === 0) return null;

    return (
        <View style={styles.container}>
            <Text style={styles.title}>Catégories</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                {categories.map((category) => {
                    const isActive = selectedCategory === category;
                    return (
                        <TouchableOpacity
                            key={category}
                            style={[styles.chip, isActive && styles.chipActive]}
                            onPress={() => onSelect(isActive ? null : category)}
                        >
                            <Text style={[styles.chipText, isActive && styles.chipTextActive]}>
                                {category}
                            </Text>
                        </TouchableOpacity>
                    );
                })}
            </ScrollView>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        paddingHorizontal: 16,
        paddingVertical: 12,
    },
    title: {
        fontSize: 16,
        fontWeight: '700',
        marginBottom: 12,
    },
    chip: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        backgroundColor: '#FFF4EF',
        paddingHorizontal: 14,
        paddingVertical: 10,
        borderRadius: 18,
        marginRight: 12,
    },
    chipActive: {
        backgroundColor: '#FF6B35',
    },
    chipText: {
        color: '#FF6B35',
        fontWeight: '600',
    },
    chipTextActive: {
        color: '#fff',
    },
});
