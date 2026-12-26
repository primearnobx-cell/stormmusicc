import React, { useState } from 'react';
import {
  Image,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import {
  ChevronDown,
  Clock,
  Gauge,
  Music2,
  Pause,
  Play,
  Repeat,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
} from 'lucide-react-native';
import { COLORS } from '../config/constants';
import { usePlayer } from '../context/PlayerContext';

interface PlayerModalProps {
  visible: boolean;
  onClose: () => void;
}

function formatMs(ms: number) {
  const totalSec = Math.floor(ms / 1000);
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return `${min}:${String(sec).padStart(2, '0')}`;
}

const SPEED_OPTIONS = [
  { label: '0.75x Slow', value: 0.75 },
  { label: '0.85x Chill', value: 0.85 },
  { label: '1.0x Normal', value: 1.0 },
  { label: '1.25x Fast', value: 1.25 },
];

export const PlayerModal: React.FC<PlayerModalProps> = ({ visible, onClose }) => {
  const {
    currentTrack,
    isPlaying,
    isShuffle,
    isRepeat,
    playbackRate,
    soundBoost,
    positionMillis,
    durationMillis,
    sleepMinutesLeft,
    togglePlayPause,
    toggleShuffle,
    toggleRepeat,
    setPlaybackRate,
    setSoundBoost,
    playNext,
    playPrev,
    seekTo,
    setSleepTimer,
  } = usePlayer();
  const [showSleepPicker, setShowSleepPicker] = useState(false);
  const [barWidth, setBarWidth] = useState(300);

  if (!currentTrack) return null;

  const progress = durationMillis > 0 ? Math.min(1, positionMillis / durationMillis) : 0;

  const cycleSpeed = () => {
    const idx = SPEED_OPTIONS.findIndex((o) => o.value === playbackRate);
    const next = SPEED_OPTIONS[(idx + 1) % SPEED_OPTIONS.length];
    setPlaybackRate(next.value);
  };

  const cycleBoost = () => {
    setSoundBoost((soundBoost + 1) % 3);
  };

  const boostLabel =
    soundBoost === 0 ? 'Normal' : soundBoost === 1 ? 'Boost +' : 'Max Boost';

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="fullScreen">
      <LinearGradient colors={['#180A2E', '#05050A', '#05050A']} style={styles.container}>
        <View style={styles.topBar}>
          <TouchableOpacity onPress={onClose} style={styles.iconBtn}>
            <ChevronDown size={26} color="#fff" />
          </TouchableOpacity>
          <Text style={styles.topLabel}>NOW PLAYING • BACKGROUND ON</Text>
          <TouchableOpacity
            onPress={() => setShowSleepPicker(!showSleepPicker)}
            style={styles.iconBtn}
          >
            <Clock size={22} color={sleepMinutesLeft ? COLORS.cyan : '#fff'} />
          </TouchableOpacity>
        </View>

        {sleepMinutesLeft !== null && (
          <View style={styles.sleepBadge}>
            <Text style={styles.sleepBadgeText}>
              Sleep Timer: {sleepMinutesLeft} min remaining
            </Text>
          </View>
        )}

        <View style={styles.artWrap}>
          <View style={styles.artGlow}>
            {currentTrack.thumbnail ? (
              <Image source={{ uri: currentTrack.thumbnail }} style={styles.art} />
            ) : (
              <View style={[styles.art, styles.artFallback]}>
                <Music2 size={72} color={COLORS.primary} />
              </View>
            )}
          </View>
        </View>

        <View style={styles.meta}>
          <Text style={styles.title} numberOfLines={1}>
            {currentTrack.title}
          </Text>
          <Text style={styles.artist} numberOfLines={1}>
            {currentTrack.artist}
          </Text>
        </View>

        <View style={styles.progressSection}>
          <TouchableOpacity
            activeOpacity={0.9}
            style={styles.progressTrack}
            onLayout={(e) => setBarWidth(e.nativeEvent.layout.width)}
            onPress={(e) => {
              if (durationMillis <= 0 || barWidth <= 0) return;
              const ratio = Math.max(0, Math.min(1, e.nativeEvent.locationX / barWidth));
              seekTo(ratio * durationMillis);
            }}
          >
            <LinearGradient
              colors={[COLORS.cyan, COLORS.primary]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={[styles.progressFill, { width: `${progress * 100}%` }]}
            />
          </TouchableOpacity>
          <View style={styles.timeRow}>
            <Text style={styles.timeText}>{formatMs(positionMillis)}</Text>
            <Text style={styles.timeText}>{formatMs(durationMillis)}</Text>
          </View>
        </View>

        <View style={styles.controls}>
          <TouchableOpacity onPress={toggleShuffle} style={styles.ctrlBtn}>
            <Shuffle size={20} color={isShuffle ? COLORS.cyan : COLORS.textMuted} />
          </TouchableOpacity>

          <TouchableOpacity onPress={playPrev} style={styles.ctrlBtn}>
            <SkipBack size={28} color="#fff" />
          </TouchableOpacity>

          <TouchableOpacity onPress={togglePlayPause}>
            <LinearGradient
              colors={[COLORS.primary, COLORS.primaryDark]}
              style={styles.playBtn}
            >
              {isPlaying ? (
                <Pause size={30} color="#fff" />
              ) : (
                <Play size={30} color="#fff" />
              )}
            </LinearGradient>
          </TouchableOpacity>

          <TouchableOpacity onPress={playNext} style={styles.ctrlBtn}>
            <SkipForward size={28} color="#fff" />
          </TouchableOpacity>

          <TouchableOpacity onPress={toggleRepeat} style={styles.ctrlBtn}>
            <Repeat size={20} color={isRepeat ? COLORS.cyan : COLORS.textMuted} />
          </TouchableOpacity>
        </View>

        {/* Audio FX: Slow/Speed + Sound Boost + Sleep Timer */}
        <View style={styles.fxRow}>
          <TouchableOpacity style={styles.fxChip} onPress={cycleSpeed}>
            <Gauge size={15} color={playbackRate !== 1.0 ? COLORS.cyan : COLORS.accent} />
            <Text style={styles.fxText}>{playbackRate}x Speed</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.fxChip} onPress={cycleBoost}>
            <Volume2 size={15} color={soundBoost > 0 ? COLORS.cyan : COLORS.accent} />
            <Text style={styles.fxText}>{boostLabel}</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.fxChip}
            onPress={() => setShowSleepPicker(!showSleepPicker)}
          >
            <Clock size={15} color={sleepMinutesLeft ? COLORS.cyan : COLORS.accent} />
            <Text style={styles.fxText}>
              {sleepMinutesLeft ? `${sleepMinutesLeft}m` : 'Sleep'}
            </Text>
          </TouchableOpacity>
        </View>

        {showSleepPicker && (
          <View style={styles.sleepSheet}>
            <Text style={styles.sleepTitle}>Sleep Timer</Text>
            <View style={styles.sleepGrid}>
              {[5, 15, 30, 45, 60].map((m) => (
                <TouchableOpacity
                  key={m}
                  style={styles.sleepChip}
                  onPress={() => {
                    setSleepTimer(m);
                    setShowSleepPicker(false);
                  }}
                >
                  <Text style={styles.sleepChipText}>{m} min</Text>
                </TouchableOpacity>
              ))}
              <TouchableOpacity
                style={[styles.sleepChip, { borderColor: COLORS.danger }]}
                onPress={() => {
                  setSleepTimer(null);
                  setShowSleepPicker(false);
                }}
              >
                <Text style={[styles.sleepChipText, { color: COLORS.danger }]}>Off</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </LinearGradient>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 24, paddingTop: 48, paddingBottom: 28 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  iconBtn: { padding: 8 },
  topLabel: { color: COLORS.accent, fontSize: 11, fontWeight: '800', letterSpacing: 1.5 },
  sleepBadge: {
    alignSelf: 'center',
    backgroundColor: 'rgba(34, 211, 238, 0.14)',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    marginTop: 8,
  },
  sleepBadgeText: { color: COLORS.cyan, fontSize: 12, fontWeight: '700' },
  artWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 24,
  },
  artGlow: {
    borderRadius: 30,
    shadowColor: COLORS.primary,
    shadowOpacity: 0.55,
    shadowRadius: 26,
    elevation: 18,
  },
  art: {
    width: 255,
    height: 255,
    borderRadius: 28,
    borderWidth: 1.5,
    borderColor: COLORS.border,
  },
  artFallback: {
    backgroundColor: COLORS.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  meta: { alignItems: 'center', marginBottom: 20 },
  title: { color: '#fff', fontSize: 21, fontWeight: '900', textAlign: 'center' },
  artist: { color: COLORS.textMuted, fontSize: 14, marginTop: 6 },
  progressSection: { marginBottom: 22 },
  progressTrack: {
    height: 7,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressFill: { height: '100%' },
  timeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  timeText: { color: COLORS.textMuted, fontSize: 12 },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    marginBottom: 22,
  },
  ctrlBtn: { padding: 10 },
  playBtn: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: COLORS.primary,
    shadowOpacity: 0.6,
    shadowRadius: 16,
    elevation: 10,
  },
  fxRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  fxChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.surfaceElevated,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
  },
  fxText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  sleepSheet: {
    marginTop: 16,
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  sleepTitle: { color: '#fff', fontWeight: '800', fontSize: 14, marginBottom: 10 },
  sleepGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  sleepChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  sleepChipText: { color: '#fff', fontWeight: '700', fontSize: 13 },
});
