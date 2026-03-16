import * as Location from 'expo-location';

export interface Coordinates {
    latitude: number;
    longitude: number;
}

export const locationService = {

    async requestPermissions(): Promise<boolean> {
        try {
            const { status } = await Location.requestForegroundPermissionsAsync();
            return status === 'granted';
        } catch (error) {
            // log.warn('Failed to request location permissions', error);
            return false;
        }
    },

    async getCurrentLocation(): Promise<Coordinates | null> {
        try {
            const hasPermission = await this.requestPermissions();
            if (!hasPermission) {
                return null;
            }

            const { coords } = await Location.getCurrentPositionAsync();
            return {
                latitude: coords.latitude,
                longitude: coords.longitude,
            };
        } catch (error) {
            // log.warn('Failed to get current location', error);
            return null;
        }
    },

    calculateDistance(from: Coordinates, to: Coordinates): number {
        const R = 6371; // Earth radius in km
        const dLat = ((to.latitude - from.latitude) * Math.PI) / 180;
        const dLon = ((to.longitude - from.longitude) * Math.PI) / 180;
        const a =
            Math.sin(dLat / 2) ** 2 +
            Math.cos((from.latitude * Math.PI) / 180) *
            Math.cos((to.latitude * Math.PI) / 180) *
            Math.sin(dLon / 2) ** 2;
        return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    },

    async reverseGeoCode(coordinates: Coordinates): Promise<string | null> {
        try {
            const addresses = await Location.reverseGeocodeAsync(coordinates);
            if (addresses.length >0) {
                const address = addresses[0];
                return `${address.street}, ${address.city}, ${address.country}`;
            }
            return null;
        } catch (error) {
            // log.warn('Failed to reverse geocode', error);
            return null;
        }
    }
}
    