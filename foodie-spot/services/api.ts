import { cache } from '@/services/cache';
import NetInfo from '@react-native-community/netinfo';
import axios from 'axios';

import { storage, STORAGE_KEYS } from '@/services/storage';
import * as SecureStore from 'expo-secure-store';
import { Dish, Order, Restaurant, SearchFilters, User } from '@/types';
import log from './logger';
import config from '@/constants/config';


// Normalize an order from the backend to match frontend types
function normalizeOrder(o: any): Order {
    const STATUS_MAP: Record<string, Order['status']> = {
        ready: 'preparing',
        picked_up: 'on-the-way',
        delivering: 'on-the-way',
    };
    return {
        ...o,
        status: STATUS_MAP[o.status] ?? o.status,
        estimatedDeliveryTime: o.estimatedDeliveryTime ?? o.estimatedDelivery,
        driverInfo: o.driverInfo ?? o.driver ?? undefined,
        deliveryAddress: typeof o.deliveryAddress === 'object'
            ? `${o.deliveryAddress.street}, ${o.deliveryAddress.city}`
            : o.deliveryAddress,
        items: (o.items ?? []).map((item: any) => ({
            ...item,
            dish: item.dish ?? item.menuItem ?? { id: item.menuItemId, name: '—', price: 0 },
        })),
    };
}

const api = axios.create({
    baseURL: config.API_URL,
    timeout: 10000,
    headers: {
        'Content-Type': 'application/json',
    }
});

api.interceptors.request.use(
    async requestConfig => {
        // try getting the access token from SecureStore via auth service
        let token: string | null = null;
        try {
            token = await SecureStore.getItemAsync(STORAGE_KEYS.ACCESS_TOKEN);
        } catch (e) {
            // in case SecureStore fails, fallback to AsyncStorage (older key)
            token = await storage.getItem<string>(STORAGE_KEYS.AUTH_TOKEN);
        }
        if (token) {
            requestConfig.headers.Authorization = `Bearer ${token}`;
        }

        return requestConfig;
    },
    error => Promise.reject(error)
);

api.interceptors.response.use(
    response => response,
    async error => {
        const originalRequest = error.config;
        const status = error.response?.status;

        // On 401 or 403, attempt token refresh once
        if ((status === 401 || status === 403) && !originalRequest._retry) {
            originalRequest._retry = true;
            try {
                const refreshToken = await SecureStore.getItemAsync(STORAGE_KEYS.REFRESH_TOKEN);
                if (refreshToken) {
                    const refreshResponse = await axios.post(
                        `${config.API_URL}/auth/refresh`,
                        { refreshToken }
                    );
                    const newToken = refreshResponse.data?.data?.accessToken ?? refreshResponse.data?.accessToken;
                    if (newToken) {
                        await SecureStore.setItemAsync(STORAGE_KEYS.ACCESS_TOKEN, newToken);
                        originalRequest.headers.Authorization = `Bearer ${newToken}`;
                        return api(originalRequest);
                    }
                }
            } catch {} // refresh failed — fall through to clear
            // Clear tokens if refresh didn't work
            await storage.removeItem(STORAGE_KEYS.AUTH_TOKEN);
            try {
                await SecureStore.deleteItemAsync(STORAGE_KEYS.ACCESS_TOKEN);
                await SecureStore.deleteItemAsync(STORAGE_KEYS.REFRESH_TOKEN);
            } catch {}
        }
        return Promise.reject(error);
    }
);

const checkConnection = async () => {
    const state = await NetInfo.fetch();
    return state.isConnected ?? false;
}

// const mockOrders: Order[] = [
//     {
//         id: 'o1',
//         restaurantId: 'r1',
//         restaurantName: 'Bistro Parisien',
//         items: [
//             {
//                 dish: mockMenus['r1'][0],
//                 quantity: 2,
//             },
//             { dish: mockMenus['r1'][3], quantity: 1 },
//         ],
//         total: 35.00,
//         deliveryFee: 3.50,
//         status: 'delivered',
//         createdAt: new Date(Date.now() - 86400 * 1000),
//         estimatedDeliveryTime: new Date(Date.now() - 3600 * 1000),
//         deliveryAddress: '15 avenue des Champs-Élysées, Paris, France',
//         driverInfo: {
//             name: 'Jean Dupont',
//             phone: '+33 6 12 34 56 78',
//             photo: 'https://randomuser.me/api/portraits/men/32.jpg',
//         },
//     },
//     {
//         id: 'o2',
//         restaurantId: 'r2',
//         restaurantName: 'Tokyo Roll',
//         items: [
//             {
//                 dish: mockMenus['r2'][0],
//                 quantity: 1,
//             },
//             { dish: mockMenus['r2'][4], quantity: 1 },
//         ],
//         total: 26.00,
//         deliveryFee: 3.50,
//         status: 'on-the-way',
//         createdAt: new Date(Date.now() - 7200 * 1000),
//         estimatedDeliveryTime: new Date(Date.now() + 1800 * 1000),
//         deliveryAddress: '15 avenue des Champs-Élysées, Paris, France',
//         driverInfo: {
//             name: 'Sophie Martin',
//             phone: '+33 6 87 65 43 21',
//             photo: 'https://randomuser.me/api/portraits/women/44.jpg',
//         },
//     }
// ];

// APIs
export const restaurantAPI = {

    async getRestaurants(filters?: SearchFilters): Promise<Restaurant[]> {
        const isConnected = await checkConnection();

        if (!isConnected) {
            log.warn('Offline: Loading cached restaurants');
            const cached = await cache.get<Restaurant[]>('restaurants');
            return cached && cached.length > 0 ? cached : [];
        }

        try {
            const response = await api.get('/restaurants', { params: filters});
            // API returns { success, data: [...], pagination: {...} }
            // Normalize: map top-level lat/lng to coordinates object, cuisine array to string
            const raw = response.data?.data || [];
            const restaurants = raw.map((r: any) => ({
                ...r,
                coordinates: r.coordinates ?? (r.latitude && r.longitude
                    ? { latitude: r.latitude, longitude: r.longitude }
                    : undefined),
                cuisine: Array.isArray(r.cuisine) ? r.cuisine[0] : r.cuisine,
            }));
            await cache.set('restaurants', restaurants);
            return restaurants;
        } catch (error) {
            log.error('Failed to fetch restaurants', error);
            const cached = await cache.get<Restaurant[]>('restaurants');
            return cached && cached.length > 0 ? cached : [];
        }
    },
    async searchRestaurants(query: string): Promise<Restaurant[]> {
        try {
            const response = await api.get('/restaurants/search', { params: { q: query } });
            const raw = response.data?.data || [];
            return raw.map((r: any) => ({
                ...r,
                coordinates: r.coordinates ?? (r.latitude && r.longitude
                    ? { latitude: r.latitude, longitude: r.longitude }
                    : undefined),
                cuisine: Array.isArray(r.cuisine) ? r.cuisine[0] : r.cuisine,
            }));
        } catch (error) {
            log.error('Failed to search restaurants', error);
            return [];
        }
    },
    async getRestaurantById(id: string): Promise<Restaurant | null> {
        const isConnected = await checkConnection();

        if (!isConnected) {
            const cached = await cache.get<Restaurant>(`restaurant_${id}`);
            return cached || null;
        }

        try {
            const response = await api.get(`/restaurants/${id}`);
            const raw = response.data?.data || null;
            const restaurant = raw ? {
                ...raw,
                coordinates: raw.coordinates ?? (raw.latitude && raw.longitude
                    ? { latitude: raw.latitude, longitude: raw.longitude }
                    : undefined),
                cuisine: Array.isArray(raw.cuisine) ? raw.cuisine[0] : raw.cuisine,
            } : null;
            if (restaurant) {
                await cache.set(`restaurant_${id}`, restaurant);
            }
            return restaurant;
        } catch (error) {
            log.error(`Failed to fetch restaurant ${id}`, error);
            const cached = await cache.get<Restaurant>(`restaurant_${id}`);
            return cached || null;
        }
    },
    async getMenu(restaurantId: string): Promise<Dish[]> {
        const isConnected = await checkConnection();

        if (!isConnected) {
            const cached = await cache.get<Dish[]>(`menu_${restaurantId}`);
            return cached || [];
        }

        try {
            const response = await api.get(`/restaurants/${restaurantId}/menu`);
            const menuData = response.data?.data.length ? response.data?.data : [];
            const dishes = menuData.reduce((acc: Dish[], category: any) => {
                if (category.items && Array.isArray(category.items)) {
                    acc.push(...category.items.map((item: any) => ({ ...item, restaurantId })));
                }
                return acc;
            }, []);
            await cache.set(`menu_${restaurantId}`, dishes);
            return dishes;
        } catch (error) {
            log.error(`Failed to fetch menu for restaurant ${restaurantId}`, error);
            const cached = await cache.get<Dish[]>(`menu_${restaurantId}`);
            return cached || [];
        }
    }
}

export const userAPI = {

    async login(email: string, password: string): Promise<{ user: User; token: string }> {
        try {
            const response = await api.post('/auth/login', { email, password });
            const { user, token } = response.data;
            await storage.setItem(STORAGE_KEYS.USER, user);
            await storage.setItem(STORAGE_KEYS.AUTH_TOKEN, token);
            log.info('User logged in successfully');
            return { user, token };
     } catch (error) {
            log.error('Login failed', error);
            throw error;
        }
    },

    async getCurrentUser(): Promise<User | null> {
        const userJson = await SecureStore.getItemAsync(STORAGE_KEYS.USER);
        return userJson ? JSON.parse(userJson) as User : null;
    },
    async getFavorites(): Promise<import('@/types').Restaurant[]> {
        try {
            const response = await api.get('/user/favorites');
            return response.data?.data || [];
        } catch {
            return [];
        }
    },
    async toggleFavorite(restaurantId: string) {
        try {
            const response = await api.post(`/user/favorites/${restaurantId}`);
            return response.data;
        } catch (error) {
            log.error('Failed to toggle favorite', error);
            throw error;
        }
    },
    async updateProfile(updates: Partial<User>): Promise<User> {
        try {
            const response = await api.patch('/user/profile', updates);
            const user = response.data.data || response.data;
            await storage.setItem(STORAGE_KEYS.USER, user);
            return user;
        } catch (error) {
            log.error('Failed to update profile', error);
            throw error;
        }
    },
    async logout(): Promise<void> {
        await storage.removeItem(STORAGE_KEYS.USER);
        await storage.removeItem(STORAGE_KEYS.AUTH_TOKEN);
        await cache.clearAll();
        log.info('User logged out, cache cleared');
    }

}


export const orderAPI = {
    async getOrders(): Promise<Order[]> {
        const isConnected = await checkConnection();

        if (!isConnected) {
            const cached = await cache.get<Order[]>('orders');
            return cached && cached.length > 0 ? cached : [];
        }

        try {
            const response = await api.get('/orders');
            const orders = (response.data?.data || response.data || []).map(normalizeOrder);
            await cache.set('orders', orders);
            return orders;
        } catch (error) {
            // log.error('Failed to fetch orders', error);
            const cached = await cache.get<Order[]>('orders');
            return cached && cached.length > 0 ? cached : [];
        }
    },
    async getOrderById(id: string): Promise<Order | null> {
        const isConnected = await checkConnection();

        if (!isConnected) {
            const cached = await cache.get<Order>(`order_${id}`);
            return cached || null;
        }

        try {
            const response = await api.get(`/orders/${id}`);
            const raw = response.data?.data || response.data || null;
            const order = raw ? normalizeOrder(raw) : null;
            if (order) {
                await cache.set(`order_${id}`, order);
            }
            return order;
        } catch (error) {
            // log.error(`Failed to fetch order ${id}`, error);
            return (await cache.get<Order>(`order_${id}`)) || null;
        }
    },
    async createOrder(payload: Omit<Order, 'id' | 'status' | 'createdAt' | 'estimatedDeliveryTime' | 'driverInfo'>): Promise<Order> {
        const response = await api.post('/orders', payload);
        return normalizeOrder(response.data?.data || response.data);
    },
    async syncOfflineOrders(): Promise<void> {
        const offline = await storage.getItem<Order[]>(STORAGE_KEYS.OFFLINE_ORDERS) ?? [];
        for (const order of offline) {
            try {
                await api.post('/orders', order);
            } catch {
                // keep failed orders for next sync
            }
        }
        await storage.removeItem(STORAGE_KEYS.OFFLINE_ORDERS);
    },
}

export const cartAPI = {
    async validate(restaurantId: string, items: { menuItemId: string; quantity: number }[]): Promise<{
        subtotal: number;
        deliveryFee: number;
        serviceFee: number;
        total: number;
    }> {
        const response = await api.post('/cart/validate', { restaurantId, items });
        return response.data.data;
    },
};

export const promoAPI = {
    async validate(code: string, subtotal: number): Promise<{
        code: string;
        discount: number | 'free_delivery';
        type: 'percent' | 'fixed' | 'delivery';
        description: string;
        message: string;
    }> {
        const response = await api.post('/promos/validate', { code, subtotal });
        return response.data.data;
    },
};

export const reviewAPI = {
    async submitReview(payload: {
        orderId: string;
        restaurantId: string;
        rating: number;
        comment: string;
        photoUrl?: string;
    }): Promise<void> {
        await api.post('/reviews', payload);
    },
};

export const uploadAPI = {
    async uploadImage(uri: string, type: 'profile' | 'review'): Promise<string> {
        try {
            const formData = new FormData();
            formData.append('image', {
                uri,
                name: `${type}_${Date.now()}.jpg`,
                type: 'image/jpeg',
            } as any);

            const response = await api.post('/upload', formData, {
                headers: {
                    'Content-Type': 'multipart/form-data',
                },
            });

            return response.data?.url || response.data?.data?.url;

        } catch (error) {
            log.error('Failed to upload image', error);
            throw error;
        }
    }
}

export default api ;