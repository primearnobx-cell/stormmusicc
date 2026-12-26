import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import TrackPlayer, {
  AppKilledPlaybackBehavior,
  Capability,
  Event,
  RepeatMode,
  State,
  usePlaybackState,
  useProgress,
  useTrackPlayerEvents,
} from 'react-native-track-player';
import * as FileSystem from 'expo-file-system';
import * as MediaLibrary from 'expo-media-library';
import * as DocumentPicker from 'expo-document-picker';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { Track } from '../types';
import { useAuth } from './AuthContext';
import { getAudioStreamUrl } from '../services/ytService';

interface PlayerContextValue {
  library: Track[];
  currentTrack: Track | null;
  isPlaying: boolean;
  isShuffle: boolean;
  isRepeat: boolean;
  playbackRate: number;
  soundBoost: number; // 0 = Normal, 1 = Boost+, 2 = Max Boost
  positionMillis: number;
  durationMillis: number;
  sleepMinutesLeft: number | null;
  playTrack: (track: Track, queueList?: Track[]) => Promise<void>;
  togglePlayPause: () => Promise<void>;
  toggleShuffle: () => void;
  toggleRepeat: () => void;
  setPlaybackRate: (rate: number) => Promise<void>;
  setSoundBoost: (level: number) => Promise<void>;
  seekTo: (millis: number) => Promise<void>;
  playNext: () => Promise<void>;
  playPrev: () => Promise<void>;
  setSleepTimer: (minutes: number | null) => void;
  downloadToOffline: (track: Omit<Track, 'uri' | 'isLocal' | 'addedAt'>) => Promise<Track>;
  importLocalFiles: () => Promise<number>;
  removeTrack: (id: string) => Promise<void>;
}

const PlayerContext = createContext<PlayerContextValue | null>(null);

const LIBRARY_STORAGE_KEY = '@storm_music_offline_library';
const MUSIC_DIR = `${FileSystem.documentDirectory || ''}storm_music/`;

let playerSetupDone = false;

async function ensureTrackPlayerReady() {
  if (playerSetupDone) return;
  try {
    await TrackPlayer.setupPlayer({
      autoHandleInterruptions: true,
    });
  } catch {
    // Already initialized
  }
  await TrackPlayer.updateOptions({
    android: {
      appKilledPlaybackBehavior: AppKilledPlaybackBehavior.ContinuePlayback,
    },
    capabilities: [
      Capability.Play,
      Capability.Pause,
      Capability.SkipToNext,
      Capability.SkipToPrevious,
      Capability.SeekTo,
      Capability.Stop,
    ],
    compactCapabilities: [
      Capability.Play,
      Capability.Pause,
      Capability.SkipToNext,
      Capability.SkipToPrevious,
    ],
    progressUpdateEventInterval: 1,
  });
  playerSetupDone = true;
}

export const PlayerProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { backendUrl } = useAuth();
  const [library, setLibrary] = useState<Track[]>([]);
  const [queue, setQueue] = useState<Track[]>([]);
  const [currentTrack, setCurrentTrack] = useState<Track | null>(null);
  const [isShuffle, setIsShuffle] = useState(false);
  const [isRepeat, setIsRepeat] = useState(false);
  const [playbackRate, setPlaybackRateState] = useState(1.0);
  const [soundBoost, setSoundBoostState] = useState(1);
  const [sleepSecondsLeft, setSleepSecondsLeft] = useState<number | null>(null);

  const playbackState = usePlaybackState();
  const progress = useProgress(500);
  const isPlaying = playbackState.state === State.Playing;

  const queueRef = useRef<Track[]>([]);
  queueRef.current = queue;

  useEffect(() => {
    ensureTrackPlayerReady().catch((e) => console.warn('TrackPlayer init:', e));
    loadLibrary();
  }, []);

  useTrackPlayerEvents([Event.PlaybackActiveTrackChanged], async (event) => {
    if (event.track?.id) {
      const matched =
        queueRef.current.find((t) => t.id === event.track?.id) ||
        library.find((t) => t.id === event.track?.id);
      if (matched) setCurrentTrack(matched);
    }
  });

  useEffect(() => {
    if (sleepSecondsLeft === null) return;
    if (sleepSecondsLeft <= 0) {
      TrackPlayer.pause().catch(() => {});
      setSleepSecondsLeft(null);
      return;
    }

    const timer = setTimeout(() => {
      setSleepSecondsLeft((prev) => (prev !== null ? prev - 1 : null));
    }, 1000);

    return () => clearTimeout(timer);
  }, [sleepSecondsLeft]);

  const loadLibrary = async () => {
    try {
      const raw = await AsyncStorage.getItem(LIBRARY_STORAGE_KEY);
      if (raw) setLibrary(JSON.parse(raw));
    } catch (e) {
      console.warn('Failed to load offline library:', e);
    }
  };

  const saveLibrary = async (updated: Track[]) => {
    setLibrary(updated);
    await AsyncStorage.setItem(LIBRARY_STORAGE_KEY, JSON.stringify(updated));
  };

  const toTPTrack = (t: Track) => ({
    id: t.id,
    url: t.uri,
    title: t.title,
    artist: t.artist,
    album: t.album || 'STORM MUSIC',
    artwork: t.thumbnail || undefined,
    duration: t.durationSeconds || undefined,
  });

  const playTrack = async (track: Track, queueList?: Track[]) => {
    await ensureTrackPlayerReady();
    const activeList = (queueList && queueList.length > 0 ? queueList : library).filter(
      (t) => Boolean(t.uri)
    );
    const finalQueue = activeList.some((t) => t.id === track.id)
      ? activeList
      : [track, ...activeList];

    setQueue(finalQueue);
    setCurrentTrack(track);

    await TrackPlayer.reset();
    await TrackPlayer.add(finalQueue.map(toTPTrack));
    const idx = finalQueue.findIndex((t) => t.id === track.id);
    if (idx > 0) {
      await TrackPlayer.skip(idx);
    }
    await TrackPlayer.setRate(playbackRate);
    await TrackPlayer.setVolume(soundBoost === 0 ? 0.78 : 1.0);
    await TrackPlayer.play();
  };

  const togglePlayPause = async () => {
    await ensureTrackPlayerReady();
    if (isPlaying) {
      await TrackPlayer.pause();
    } else {
      await TrackPlayer.play();
    }
  };

  const setPlaybackRate = async (rate: number) => {
    setPlaybackRateState(rate);
    await TrackPlayer.setRate(rate).catch(() => {});
  };

  const setSoundBoost = async (level: number) => {
    setSoundBoostState(level);
    await TrackPlayer.setVolume(level === 0 ? 0.78 : 1.0).catch(() => {});
  };

  const toggleShuffle = () => setIsShuffle((prev) => !prev);

  const toggleRepeat = () => {
    setIsRepeat((prev) => {
      const next = !prev;
      TrackPlayer.setRepeatMode(next ? RepeatMode.Track : RepeatMode.Queue).catch(
        () => {}
      );
      return next;
    });
  };

  const seekTo = async (millis: number) => {
    await TrackPlayer.seekTo(millis / 1000);
  };

  const playNext = async () => {
    if (isShuffle && queue.length > 1) {
      const randIdx = Math.floor(Math.random() * queue.length);
      await TrackPlayer.skip(randIdx);
      await TrackPlayer.play();
      return;
    }
    await TrackPlayer.skipToNext().catch(() => {});
    await TrackPlayer.play().catch(() => {});
  };

  const playPrev = async () => {
    await TrackPlayer.skipToPrevious().catch(() => {});
    await TrackPlayer.play().catch(() => {});
  };

  const setSleepTimer = (minutes: number | null) => {
    if (minutes === null || minutes <= 0) setSleepSecondsLeft(null);
    else setSleepSecondsLeft(Math.round(minutes * 60));
  };

  const ensureDirExists = async () => {
    if (Platform.OS === 'web') return;
    const info = await FileSystem.getInfoAsync(MUSIC_DIR);
    if (!info.exists) {
      await FileSystem.makeDirectoryAsync(MUSIC_DIR, { intermediates: true });
    }
  };

  const downloadToOffline = async (
    meta: Omit<Track, 'uri' | 'isLocal' | 'addedAt'>
  ): Promise<Track> => {
    await ensureDirExists();
    const ext = meta.id.startsWith('aud_') ? 'mp3' : 'mp4';
    const safeName = `${meta.id}_${meta.title.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 40)}.${ext}`;
    const streamUrl =
      meta.directStreamUrl || (await getAudioStreamUrl(meta.id, backendUrl));
    const destUri = `${MUSIC_DIR}${safeName}`;

    if (Platform.OS === 'web') {
      const webTrack: Track = {
        ...meta,
        uri: streamUrl,
        isLocal: true,
        addedAt: Date.now(),
      };
      const updated = [webTrack, ...library.filter((t) => t.id !== meta.id)];
      await saveLibrary(updated);
      return webTrack;
    }

    const res = await FileSystem.downloadAsync(streamUrl, destUri);
    if (res.status !== 200) {
      throw new Error(`Download failed with status ${res.status}`);
    }

    try {
      const perm = await MediaLibrary.requestPermissionsAsync();
      if (perm.granted) {
        await MediaLibrary.saveToLibraryAsync(res.uri);
      }
    } catch (e) {
      console.warn('MediaLibrary save skipped:', e);
    }

    const savedTrack: Track = {
      ...meta,
      uri: res.uri,
      isLocal: true,
      addedAt: Date.now(),
    };

    const updated = [savedTrack, ...library.filter((t) => t.id !== meta.id)];
    await saveLibrary(updated);
    return savedTrack;
  };

  const importLocalFiles = async (): Promise<number> => {
    const result = await DocumentPicker.getDocumentAsync({
      type: 'audio/*',
      multiple: true,
      copyToCacheDirectory: true,
    });

    if (result.canceled || !result.assets) return 0;

    await ensureDirExists();
    const imported: Track[] = [];

    for (const asset of result.assets) {
      const id = `local_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      let finalUri = asset.uri;

      if (Platform.OS !== 'web') {
        const cleanFile = asset.name.replace(/[^a-zA-Z0-9._-]/g, '_');
        const dest = `${MUSIC_DIR}${id}_${cleanFile}`;
        await FileSystem.copyAsync({ from: asset.uri, to: dest });
        finalUri = dest;
      }

      imported.push({
        id,
        title: asset.name.replace(/\.[^/.]+$/, ''),
        artist: 'Local Device File',
        album: 'Imported',
        uri: finalUri,
        isLocal: true,
        source: 'local',
        addedAt: Date.now(),
      });
    }

    if (imported.length > 0) {
      await saveLibrary([...imported, ...library]);
    }
    return imported.length;
  };

  const removeTrack = async (id: string) => {
    const target = library.find((t) => t.id === id);
    if (target && Platform.OS !== 'web' && target.uri.startsWith(MUSIC_DIR)) {
      await FileSystem.deleteAsync(target.uri, { idempotent: true }).catch(() => {});
    }
    await saveLibrary(library.filter((t) => t.id !== id));
  };

  const sleepMinutesLeft =
    sleepSecondsLeft !== null ? Math.ceil(sleepSecondsLeft / 60) : null;

  return (
    <PlayerContext.Provider
      value={{
        library,
        currentTrack,
        isPlaying,
        isShuffle,
        isRepeat,
        playbackRate,
        soundBoost,
        positionMillis: Math.floor((progress.position || 0) * 1000),
        durationMillis: Math.floor((progress.duration || 0) * 1000),
        sleepMinutesLeft,
        playTrack,
        togglePlayPause,
        toggleShuffle,
        toggleRepeat,
        setPlaybackRate,
        setSoundBoost,
        seekTo,
        playNext,
        playPrev,
        setSleepTimer,
        downloadToOffline,
        importLocalFiles,
        removeTrack,
      }}
    >
      {children}
    </PlayerContext.Provider>
  );
};

export const usePlayer = () => {
  const ctx = useContext(PlayerContext);
  if (!ctx) throw new Error('usePlayer must be used within PlayerProvider');
  return ctx;
};
