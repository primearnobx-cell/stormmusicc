import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { CheckCircle2, Layers, Search, Sparkles, XCircle } from 'lucide-react-native';
import { COLORS } from '../config/constants';
import { useAuth } from '../context/AuthContext';
import { usePlayer } from '../context/PlayerContext';
import { resolveTopMatch } from '../services/ytService';
import { BatchDownloadItem } from '../types';

export const AdvanceBatchScreen: React.FC = () => {
  const { backendUrl } = useAuth();
  const { downloadToOffline } = usePlayer();
  const [rawInput, setRawInput] = useState('');
  const [items, setItems] = useState<BatchDownloadItem[]>([]);
  const [running, setRunning] = useState(false);

  const doneCount = items.filter((i) => i.status === 'done').length;

  const handleBatchDownload = async () => {
    const lines = rawInput
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    if (lines.length === 0) {
      Alert.alert('No Songs Entered', 'Enter 1 or more song names (one per line).');
      return;
    }

    const initial: BatchDownloadItem[] = lines.map((query) => ({
      query,
      status: 'queued',
    }));
    setItems(initial);
    setRunning(true);

    let successCount = 0;

    for (let i = 0; i < lines.length; i++) {
      const q = lines[i];
      setItems((prev) =>
        prev.map((it, idx) => (idx === i ? { ...it, status: 'searching' } : it))
      );

      try {
        const track = await resolveTopMatch(q, backendUrl);

        setItems((prev) =>
          prev.map((it, idx) =>
            idx === i ? { ...it, status: 'downloading', title: track.title } : it
          )
        );

        await downloadToOffline({
          id: track.id,
          title: track.title,
          artist: track.artist,
          album: 'Batch Download',
          duration: track.duration,
          durationSeconds: track.durationSeconds,
          thumbnail: track.thumbnail,
          directStreamUrl: track.directStreamUrl,
          source: 'ytmusic',
        });

        successCount++;
        setItems((prev) =>
          prev.map((it, idx) => (idx === i ? { ...it, status: 'done' } : it))
        );
      } catch (err: any) {
        setItems((prev) =>
          prev.map((it, idx) =>
            idx === i
              ? { ...it, status: 'error', error: err?.message || 'Failed' }
              : it
          )
        );
      }
    }

    setRunning(false);
    Alert.alert(
      'Batch Complete',
      `Downloaded ${successCount} of ${lines.length} songs to your device storage.`
    );
  };

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={['rgba(168, 85, 247, 0.2)', 'rgba(13, 14, 24, 0.96)']}
        style={styles.card}
      >
        <View style={styles.headerRow}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Layers size={18} color={COLORS.primary} />
            <Text style={styles.title}>ADVANCE BATCH DOWNLOADER</Text>
          </View>
          <TouchableOpacity
            style={styles.sampleBtn}
            onPress={() =>
              setRawInput('Blinding Lights\nStarboy The Weeknd\nKesariya Arijit Singh')
            }
            disabled={running}
          >
            <Sparkles size={12} color={COLORS.accent} />
            <Text style={styles.sampleText}>Sample</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.sub}>
          Paste 5, 50, or 100+ song names (one per line). Exact or top YT Music matches are
          automatically saved to your phone storage.
        </Text>

        <TextInput
          style={styles.textarea}
          multiline
          placeholder={'Blinding Lights\nStarboy The Weeknd\nKesariya Arijit Singh'}
          placeholderTextColor={COLORS.textDim}
          value={rawInput}
          onChangeText={setRawInput}
          editable={!running}
          textAlignVertical="top"
        />

        <TouchableOpacity
          onPress={handleBatchDownload}
          disabled={running}
          style={{ borderRadius: 14, overflow: 'hidden' }}
        >
          <LinearGradient
            colors={[COLORS.primary, COLORS.primaryDark]}
            style={[styles.btn, running && { opacity: 0.7 }]}
          >
            {running ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Search size={18} color="#fff" />
            )}
            <Text style={styles.btnText}>
              {running
                ? `Downloading (${doneCount}/${items.length})...`
                : 'Search & Download All'}
            </Text>
          </LinearGradient>
        </TouchableOpacity>
      </LinearGradient>

      <FlatList
        data={items}
        keyExtractor={(_, idx) => String(idx)}
        contentContainerStyle={{ paddingBottom: 140 }}
        showsVerticalScrollIndicator={false}
        renderItem={({ item }) => (
          <View style={styles.queueItem}>
            <View style={{ flex: 1 }}>
              <Text style={styles.queueTitle} numberOfLines={1}>
                {item.title || item.query}
              </Text>
              <Text style={styles.queueSub}>
                {item.status === 'queued' && 'Waiting in queue...'}
                {item.status === 'searching' && 'Searching YT Music...'}
                {item.status === 'downloading' && 'Saving to phone storage...'}
                {item.status === 'done' && 'Saved to Offline Library'}
                {item.status === 'error' && `Error: ${item.error}`}
              </Text>
            </View>
            {(item.status === 'searching' || item.status === 'downloading') && (
              <ActivityIndicator size="small" color={COLORS.primary} />
            )}
            {item.status === 'done' && (
              <CheckCircle2 size={20} color={COLORS.success} />
            )}
            {item.status === 'error' && <XCircle size={20} color={COLORS.danger} />}
          </View>
        )}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 16 },
  card: {
    borderRadius: 24,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: { color: '#fff', fontSize: 12, fontWeight: '900', letterSpacing: 1.3 },
  sampleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(168, 85, 247, 0.16)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
  },
  sampleText: { color: COLORS.accent, fontSize: 11, fontWeight: '700' },
  sub: {
    color: COLORS.textMuted,
    fontSize: 12,
    marginTop: 8,
    marginBottom: 12,
    lineHeight: 17,
  },
  textarea: {
    backgroundColor: COLORS.bg,
    borderRadius: 16,
    padding: 12,
    color: '#fff',
    fontSize: 14,
    height: 125,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    marginBottom: 12,
  },
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    gap: 8,
  },
  btnText: { color: '#fff', fontWeight: '900', fontSize: 14 },
  queueItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    gap: 10,
  },
  queueTitle: { color: '#fff', fontSize: 14, fontWeight: '700' },
  queueSub: { color: COLORS.textMuted, fontSize: 12, marginTop: 2 },
});
