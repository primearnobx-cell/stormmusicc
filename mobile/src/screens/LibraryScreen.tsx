import React, { useState } from 'react';
import {
  Alert,
  FlatList,
  Image,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { FolderPlus, Music2, Play, Search, Trash2 } from 'lucide-react-native';
import { COLORS } from '../config/constants';
import { usePlayer } from '../context/PlayerContext';

export const LibraryScreen: React.FC = () => {
  const { library, currentTrack, playTrack, importLocalFiles, removeTrack } =
    usePlayer();
  const [filter, setFilter] = useState('');

  const filtered = library.filter(
    (t) =>
      t.title.toLowerCase().includes(filter.toLowerCase()) ||
      t.artist.toLowerCase().includes(filter.toLowerCase())
  );

  const handleImport = async () => {
    try {
      const count = await importLocalFiles();
      if (count > 0) {
        Alert.alert('Imported', `Added ${count} local song(s) to STORM MUSIC.`);
      }
    } catch (err: any) {
      Alert.alert('Import Failed', err?.message || 'Could not import audio files.');
    }
  };

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={['rgba(168, 85, 247, 0.2)', 'rgba(13, 14, 24, 0.96)']}
        style={styles.headerCard}
      >
        <View style={styles.topRow}>
          <View>
            <Text style={styles.heading}>OFFLINE LIBRARY</Text>
            <Text style={styles.count}>{library.length} track(s) ready offline</Text>
          </View>
          <TouchableOpacity onPress={handleImport}>
            <LinearGradient
              colors={[COLORS.primary, COLORS.primaryDark]}
              style={styles.importBtn}
            >
              <FolderPlus size={16} color="#fff" />
              <Text style={styles.importText}>Import Local</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>

        <View style={styles.filterBox}>
          <Search size={16} color={COLORS.textMuted} />
          <TextInput
            style={styles.filterInput}
            placeholder="Filter your offline songs..."
            placeholderTextColor={COLORS.textDim}
            value={filter}
            onChangeText={setFilter}
          />
        </View>
      </LinearGradient>

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ paddingBottom: 140 }}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Music2 size={42} color={COLORS.primary} />
            <Text style={styles.emptyTitle}>No Offline Songs Yet</Text>
            <Text style={styles.emptySub}>
              Download songs from YT Portal / Advance tab, or tap "Import Local" to add
              music already saved on your phone.
            </Text>
          </View>
        }
        renderItem={({ item }) => {
          const active = currentTrack?.id === item.id;
          return (
            <TouchableOpacity
              style={[styles.card, active && styles.cardActive]}
              onPress={() => playTrack(item, filtered)}
            >
              {item.thumbnail ? (
                <Image source={{ uri: item.thumbnail }} style={styles.thumb} />
              ) : (
                <View style={[styles.thumb, styles.thumbPlaceholder]}>
                  <Music2 size={22} color={COLORS.primary} />
                </View>
              )}
              <View style={styles.info}>
                <Text style={styles.title} numberOfLines={1}>
                  {item.title}
                </Text>
                <Text style={styles.artist} numberOfLines={1}>
                  {item.artist} • {item.source.toUpperCase()}
                </Text>
              </View>
              <TouchableOpacity
                style={styles.playBadge}
                onPress={() => playTrack(item, filtered)}
              >
                <Play size={16} color="#fff" />
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.delBtn}
                onPress={() => removeTrack(item.id)}
              >
                <Trash2 size={16} color={COLORS.textMuted} />
              </TouchableOpacity>
            </TouchableOpacity>
          );
        }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 16 },
  headerCard: {
    borderRadius: 24,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 14,
    gap: 12,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heading: { color: '#fff', fontSize: 16, fontWeight: '900', letterSpacing: 1.2 },
  count: { color: COLORS.accent, fontSize: 12, marginTop: 2, fontWeight: '600' },
  importBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 12,
  },
  importText: { color: '#fff', fontWeight: '800', fontSize: 12 },
  filterBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.bg,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    gap: 8,
  },
  filterInput: { flex: 1, color: '#fff', fontSize: 13 },
  empty: { alignItems: 'center', padding: 40, marginTop: 24 },
  emptyTitle: { color: '#fff', fontSize: 16, fontWeight: '800', marginTop: 12 },
  emptySub: {
    color: COLORS.textMuted,
    fontSize: 13,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 19,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.card,
    borderRadius: 18,
    padding: 10,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    gap: 10,
  },
  cardActive: { borderColor: COLORS.primary, backgroundColor: 'rgba(168, 85, 247, 0.1)' },
  thumb: { width: 52, height: 52, borderRadius: 12 },
  thumbPlaceholder: {
    backgroundColor: COLORS.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  info: { flex: 1 },
  title: { color: '#fff', fontSize: 14, fontWeight: '800' },
  artist: { color: COLORS.textMuted, fontSize: 12, marginTop: 2 },
  playBadge: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: COLORS.primaryDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  delBtn: { padding: 6 },
});
