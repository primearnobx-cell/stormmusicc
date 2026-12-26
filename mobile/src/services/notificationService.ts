import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

export async function initNotifications(): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    const perm: any = await Notifications.getPermissionsAsync();
    if (perm?.status !== 'granted' && !perm?.granted) {
      await Notifications.requestPermissionsAsync();
    }

    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('storm-playback', {
        name: 'Music Playback',
        importance: Notifications.AndroidImportance.LOW,
        lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
      });

      await Notifications.setNotificationChannelAsync('storm-announcements', {
        name: 'Admin Announcements',
        importance: Notifications.AndroidImportance.HIGH,
        lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
      });
    }
  } catch (e) {
    console.warn('Notification init warning:', e);
  }
}

export async function showNowPlayingNotification(
  title: string,
  artist: string,
  isPlaying: boolean
): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    await Notifications.scheduleNotificationAsync({
      identifier: 'storm-now-playing',
      content: {
        title: `${isPlaying ? '▶ Playing' : '⏸ Paused'}: ${title}`,
        body: `${artist} • STORM MUSIC`,
        sticky: isPlaying,
        sound: false,
        ...(Platform.OS === 'android' ? { channelId: 'storm-playback' } : {}),
      } as any,
      trigger: null,
    });
  } catch {
    // ignore
  }
}

export async function showAnnouncementNotification(
  title: string,
  message: string
): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: title || 'STORM MUSIC Announcement',
        body: message,
        sound: true,
        ...(Platform.OS === 'android' ? { channelId: 'storm-announcements' } : {}),
      } as any,
      trigger: null,
    });
  } catch {
    // ignore
  }
}
