
import { useState, useEffect, useCallback, useRef } from 'react';
import * as Notifications from 'expo-notifications';
import { notifications, NotificationPreferences, PushToken } from "@/services/notification";
import * as Application from 'expo-application';

// expo-notifications push features are not available in Expo Go SDK 53+
const isExpoGo = Application.applicationId === 'host.exp.Exponent';

export const useNotifications = (
    onReceived?: (notification: Notifications.Notification) => void,
    onTapped?: (datam: any) => void
) => {
    const [pushToken, setPushToken] = useState<PushToken | null>(null);
    const [isLoading, setIsLoading] = useState(!isExpoGo);
    const [hasPermission, setHasPermission] = useState(false);
    const [preferences, setPreferences] = useState<NotificationPreferences | null>(null);
    const [scheduled, setScheduled] = useState<Notifications.NotificationRequest[]>([]);
    const [badgeCount, setBadgeCount] = useState(0);

    const cleanupRef = useRef<(() => void) | null>(null);

    useEffect(() => {
        if (isExpoGo) return;
        loadData();
        setupListeners();
        return () => cleanupRef.current?.();
    }, []);

    const loadData = async () => {
        try {

            const [token, prefs, badge, scheduledList] = await Promise.all([
                notifications.getToken(),
                notifications.getPreferences(),
                notifications.getBadge(),
                notifications.getScheduled(),
            ]);

            setPushToken(token);
            setPreferences(prefs);
            setBadgeCount(badge);
            setScheduled(scheduledList);
            setHasPermission(!!token);
        } finally {
            setIsLoading(false);
        }
    };

    const setupListeners = () => {
        cleanupRef.current = notifications.setupListeners(
            (n) => onReceived?.(n),
            (r) => onTapped?.(r.notification.request.content.data)
        );
    };

    const initialize = useCallback(async () => {
        if (isExpoGo) return null;
        setIsLoading(true);
        try {
            const token = await notifications.initialize();
            if (token) {
                setPushToken(token);
                setHasPermission(true);
            }
            return token;

        } finally {
            setIsLoading(false);
        }
    }, []);

    const send = useCallback((title: string, body: string, data?: any) => {
        if (isExpoGo) return Promise.resolve('');
        return notifications.send(title, body, data);
    }, []);

    const schedule = useCallback(async (title: string, body: string, date: Date, data?: any) => {
        if (isExpoGo) return '';
        const id = await notifications.schedule(title, body, date, data);
        await refreshScheduled();
        return id;
    }, []);

    const scheduleTripReminder = useCallback(async (id: string, title: string, date: Date) => {
        if (isExpoGo) return '';
        const id_ = await notifications.scheduleTripReminder(id, title, date);
        await refreshScheduled();
        return id_;
    }, []);

    const cancel = useCallback(async (id: string) => {
        if (isExpoGo) return;
        await notifications.cancel(id);
        await refreshScheduled();
    }, []);

    const cancelAll = useCallback(async () => {
        if (isExpoGo) return;
        await notifications.cancelAll();
        await setScheduled([]);
    }, []);

    const updatePreferences = useCallback(async (updates: Partial<NotificationPreferences>) => {
        if (isExpoGo) return;
        const current = preferences || await notifications.getPreferences();
        const updated = { ...current, ...updates };
        await notifications.savePreferences(updated);
        setPreferences(updated);
    }, [preferences]);

    const updateBadge = useCallback(async (count: number) => {
        if (isExpoGo) return;
        await notifications.setBadge(count);
        setBadgeCount(count)
    }, []);

    const clearBadge = useCallback(async () => {
        if (isExpoGo) return;
        await notifications.clearBadge();
        setBadgeCount(0)
    }, []);

    const refreshScheduled = useCallback(async () => {
        if (isExpoGo) return;
        const list = await notifications.getScheduled();
        setScheduled(list);
    }, []);

    return {
        pushToken,
        isLoading,
        hasPermission,
        preferences,
        scheduled,
        badgeCount,
        initialize,
        send,
        schedule,
        scheduleTripReminder,
        cancel,
        cancelAll,
        updatePreferences,
        setBadgeCount: updateBadge,
        clearBadge,
        refreshScheduled,
    };
}

export const useLastNotificationResponse = () => {
    const [response, setResponse] = useState<Notifications.NotificationResponse | null>(null);
    useEffect(() => {
        if (isExpoGo) return;
        Notifications.getLastNotificationResponseAsync().then((r) => {
            if (r) setResponse(r);
        });
    }, []);

    return response;
}
