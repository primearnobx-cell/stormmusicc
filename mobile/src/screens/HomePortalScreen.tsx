import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import {
  Check,
  Download,
  Flame,
  Play,
  Search,
  Sparkles,
  TrendingUp,
  X,
} from 'lucide-react-native';
import { COLORS } from '../config/constants';
import { useAuth } from '../context/AuthContext';
import { usePlayer } from '../context/PlayerContext';
import {
  getAudioStreamUrl,
  getSearchSuggestions,
  getViral2026Tracks,
  searchTracks,
  YTTrackResult,
} from '../services/ytService';
import { Track } from '../types';

const TRENDING_CHIPS = [
  'Viral 2026',
  'Hope XXXTENTACION',
  'Arijit Singh',
  'The Weeknd',
  'Lo-Fi Chill',
  'Phonk',
];

export const HomePortalScreen: React.FC = () => {
  const { backendUrl } = useAuth();
  const { library, currentTrack, playTrack, downloadToOffline } = usePlayer();
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [mode, setMode] = useState<'music' | 'video'>('music');
  const [loading, setLoading] = useState(true);
  const [streamingId, setStreamingId] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [viralTracks, setViralTracks] = useState<YTTrackResult[]>([]);
  const [results, setResults] = useState<YTTrackResult[]>([]);
  const [sectionLabel, setSectionLabel] = useState('VIRAL 2026 CHART');

  const suggestTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    loadViral2026();
  }, []);

  const handleQueryChange = (text: string) => {
    setQuery(text);
    if (suggestTimer.current) clearTimeout(suggestTimer.current);
    if (text.trim().length < 2) {
      setSuggestions([]);
      return;
    }
    suggestTimer.current = setTimeout(async () => {
      const list = await getSearchSuggestions(text);
      setSuggestions(list);
    }, 200);
  };

  const loadViral2026 = async () => {
    setLoading(true);
    try {
      const tracks = await getViral2026Tracks();
      setViralTracks(tracks);
      setResults(tracks);
      setSectionLabel('VIRAL 2026 CHART');
    } catch {
      // ignore initial error
    } finally {
      setLoading(false);
    }
  };

  const runSearch = async (searchText: string) => {
    setSuggestions([]);
    const q = searchText.trim();
    if (!q) {
      setResults(viralTracks);
      setSectionLabel('VIRAL 2026 CHART');
      return;
    }
    if (q.toLowerCase() === 'viral 2026') {
      await loadViral2026();
      return;
    }
    setLoading(true);
    try {
      const items = await searchTracks(q, mode, backendUrl);
      setResults(items);
      setSectionLabel(`TOP RESULTS FOR "${q.toUpperCase()}"`);
    } catch (err: any) {
      Alert.alert(
        'Search Error',
        err?.message || 'Unable to search right now. Check your internet connection.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleStream = async (item: YTTrackResult, list: YTTrackResult[]) => {
    setStreamingId(item.id);
    try {
      const streamUrl = await getAudioStreamUrl(item, backendUrl);
      const streamTrack: Track = {
        id: item.id,
        title: item.title,
        artist: item.artist,
        album: item.album,
        duration: item.duration,
        durationSeconds: item.durationSeconds,
        thumbnail: item.thumbnail,
        uri: streamUrl,
        directStreamUrl: streamUrl,
        isLocal: false,
        source: mode === 'music' ? 'ytmusic' : 'youtube',
        addedAt: Date.now(),
      };
      const queueTracks: Track[] = list
        .filter((x) => x.directStreamUrl || x.id === item.id)
        .map((x) => ({
          id: x.id,
          title: x.title,
          artist: x.artist,
          album: x.album,
          duration: x.duration,
          durationSeconds: x.durationSeconds,
          thumbnail: x.thumbnail,
          uri: x.id === item.id ? streamUrl : x.directStreamUrl || '',
          directStreamUrl: x.id === item.id ? streamUrl : x.directStreamUrl,
          isLocal: false,
          source: mode === 'music' ? 'ytmusic' : 'youtube',
          addedAt: Date.now(),
        }));
      await playTrack(streamTrack, queueTracks.length ? queueTracks : [streamTrack]);
    } catch (err: any) {
      Alert.alert('Stream Failed', err?.message || 'Could not stream this track.');
    } finally {
      setStreamingId(null);
    }
  };

  const handleDownload = async (item: YTTrackResult) => {
    setDownloadingId(item.id);
    try {
      await downloadToOffline({
        id: item.id,
        title: item.title,
        artist: item.artist,
        album: item.album,
        duration: item.duration,
        durationSeconds: item.durationSeconds,
        thumbnail: item.thumbnail,
        directStreamUrl: item.directStreamUrl,
        source: mode === 'music' ? 'ytmusic' : 'youtube',
      });
      Alert.alert('Saved Offline', `"${item.title}" saved to your Offline Library!`);
    } catch (err: any) {
      Alert.alert('Download Failed', err?.message || 'Could not download song.');
    } finally {
      setDownloadingId(null);
    }
  };

  const isDownloaded = (id: string) => library.some((t) => t.id === id);

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={['rgba(168, 85, 247, 0.28)', 'rgba(13, 14, 24, 0.96)']}
        style={styles.portalBanner}
      >
        <View style={styles.bannerTop}>
          <View style={styles.bannerTitleRow}>
            <Sparkles size={15} color={COLORS.cyan} />
            <Text style={styles.bannerTitle}>DISCOVER & DOWNLOAD</Text>
          </View>
          <View style={styles.modeRow}>
            <TouchableOpacity
              style={[styles.modeBtn, mode === 'music' && styles.modeBtnActive]}
              onPress={() => setMode('music')}
            >
              <Text style={[styles.modeText, mode === 'music' && styles.modeTextActive]}>
                YT Music
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.modeBtn, mode === 'video' && styles.modeBtnActive]}
              onPress={() => setMode('video')}
            >
              <Text style={[styles.modeText, mode === 'video' && styles.modeTextActive]}>
                YT Link
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.searchBar}>
          <Search size={18} color={COLORS.accent} />
          <TextInput
            style={styles.searchInput}
            placeholder="Type song name (e.g. Hope) or YT link..."
            placeholderTextColor={COLORS.textDim}
            value={query}
            onChangeText={handleQueryChange}
            onSubmitEditing={() => runSearch(query)}
            returnKeyType="search"
          />
          {query.length > 0 && (
            <TouchableOpacity
              onPress={() => {
                setQuery('');
                setSuggestions([]);
                setResults(viralTracks);
                setSectionLabel('VIRAL 2026 CHART');
              }}
              style={styles.clearBtn}
            >
              <X size={15} color={COLORS.textMuted} />
            </TouchableOpacity>
          )}
          <TouchableOpacity onPress={() => runSearch(query)}>
            <LinearGradient
              colors={[COLORS.primary, COLORS.primaryDark]}
              style={styles.goBtn}
            >
              <Text style={styles.goText}>Go</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>

        {/* Live Autocomplete Dropdown */}
        {suggestions.length > 0 && (
          <View style={styles.suggestBox}>
            {suggestions.map((sug, idx) => (
              <TouchableOpacity
                key={`${sug}_${idx}`}
                style={styles.suggestItem}
                onPress={() => {
                  setQuery(sug);
                  runSearch(sug);
                }}
              >
                <Search size={13} color={COLORS.textMuted} />
                <Text style={styles.suggestText} numberOfLines={1}>
                  {sug}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsRow}
        >
          {TRENDING_CHIPS.map((chip) => (
            <TouchableOpacity
              key={chip}
              style={styles.chip}
              onPress={() => {
                setQuery(chip === 'Viral 2026' ? '' : chip);
                runSearch(chip);
              }}
            >
              <Flame size={12} color={COLORS.accent} />
              <Text style={styles.chipText}>{chip}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </LinearGradient>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.loadingText}>Loading Viral 2026 & Music...</Text>
        </View>
      ) : (
        <FlatList
          data={results}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ paddingBottom: 145 }}
          showsVerticalScrollIndicator={false}
          ListHeaderComponent={
            <>
              {viralTracks.length > 0 && sectionLabel === 'VIRAL 2026 CHART' && (
                <View style={{ marginBottom: 16 }}>
                  <View style={styles.sectionHeader}>
                    <TrendingUp size={16} color={COLORS.cyan} />
                    <Text style={styles.sectionHeading}>HOTTEST VIRAL 2026</Text>
                  </View>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={{ gap: 12, paddingVertical: 6 }}
                  >
                    {viralTracks.slice(0, 6).map((item) => (
                      <TouchableOpacity
                        key={item.id}
                        style={styles.featuredCard}
                        onPress={() => handleStream(item, viralTracks)}
                      >
                        <Image
                          source={{ uri: item.thumbnail }}
                          style={styles.featuredArt}
                        />
                        <LinearGradient
                          colors={['transparent', 'rgba(5,5,10,0.92)']}
                          style={styles.featuredOverlay}
                        >
                          <Text style={styles.featuredTitle} numberOfLines={1}>
                            {item.title}
                          </Text>
                          <Text style={styles.featuredArtist} numberOfLines={1}>
                            {item.artist}
                          </Text>
                        </LinearGradient>
                        <View style={styles.featuredPlay}>
                          <Play size={14} color="#fff" />
                        </View>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                </View>
              )}
              <Text style={styles.sectionHeading}>{sectionLabel}</Text>
            </>
          }
          renderItem={({ item }) => {
            const saved = isDownloaded(item.id);
            const active = currentTrack?.id === item.id;
            return (
              <View style={[styles.trackCard, active && styles.trackCardActive]}>
                <Image source={{ uri: item.thumbnail }} style={styles.thumb} />
                <View style={styles.trackInfo}>
                  <Text style={styles.trackTitle} numberOfLines={1}>
                    {item.title}
                  </Text>
                  <Text style={styles.trackArtist} numberOfLines={1}>
                    {item.artist} {item.duration !== '0:00' ? `• ${item.duration}` : ''}
                  </Text>
                </View>

                <TouchableOpacity
                  style={styles.streamBtn}
                  onPress={() => handleStream(item, results)}
                  disabled={streamingId === item.id}
                >
                  {streamingId === item.id ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <Play size={16} color="#fff" />
                  )}
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.dlBtn, saved && styles.dlBtnSaved]}
                  onPress={() => handleDownload(item)}
                  disabled={downloadingId === item.id}
                >
                  {downloadingId === item.id ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : saved ? (
                    <Check size={16} color="#fff" />
                  ) : (
                    <Download size={16} color="#fff" />
                  )}
                </TouchableOpacity>
              </View>
            );
          }}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 16 },
  portalBanner: {
    borderRadius: 24,
    padding: 15,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 14,
  },
  bannerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
    gap: 8,
  },
  bannerTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 },
  bannerTitle: { color: '#fff', fontSize: 11, fontWeight: '900', letterSpacing: 1.2 },
  modeRow: { flexDirection: 'row', gap: 6 },
  modeBtn: {
    paddingVertical: 5,
    paddingHorizontal: 11,
    borderRadius: 16,
    backgroundColor: 'rgba(5, 5, 10, 0.7)',
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
  },
  modeBtnActive: {
    backgroundColor: COLORS.primaryDark,
    borderColor: COLORS.primary,
  },
  modeText: { color: COLORS.textMuted, fontSize: 11, fontWeight: '700' },
  modeTextActive: { color: '#fff' },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.bg,
    borderRadius: 16,
    paddingLeft: 12,
    paddingRight: 6,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 8,
  },
  searchInput: { flex: 1, color: '#fff', fontSize: 14 },
  clearBtn: { padding: 4 },
  goBtn: { paddingHorizontal: 16, paddingVertical: 9, borderRadius: 11 },
  goText: { color: '#fff', fontWeight: '900', fontSize: 13 },
  suggestBox: {
    marginTop: 8,
    backgroundColor: COLORS.bg,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
  },
  suggestItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderSubtle,
  },
  suggestText: { color: '#E5E7EB', fontSize: 13, flex: 1 },
  chipsRow: { gap: 8, paddingTop: 11 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255,255,255,0.07)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
  },
  chipText: { color: '#E5E7EB', fontSize: 12, fontWeight: '600' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 },
  loadingText: { color: COLORS.textMuted, fontSize: 13 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 },
  sectionHeading: {
    color: COLORS.accent,
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1.4,
    marginBottom: 8,
  },
  featuredCard: {
    width: 148,
    height: 164,
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceElevated,
  },
  featuredArt: { width: '100%', height: '100%', resizeMode: 'cover' },
  featuredOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: 10,
  },
  featuredTitle: { color: '#fff', fontSize: 13, fontWeight: '800' },
  featuredArtist: { color: COLORS.textMuted, fontSize: 11, marginTop: 1 },
  featuredPlay: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(124, 58, 237, 0.88)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  trackCard: {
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
  trackCardActive: {
    borderColor: COLORS.primary,
    backgroundColor: 'rgba(168, 85, 247, 0.12)',
  },
  thumb: { width: 54, height: 54, borderRadius: 12, backgroundColor: '#111' },
  trackInfo: { flex: 1 },
  trackTitle: { color: '#fff', fontSize: 14, fontWeight: '800' },
  trackArtist: { color: COLORS.textMuted, fontSize: 12, marginTop: 3 },
  streamBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: 'rgba(34, 211, 238, 0.18)',
    borderWidth: 1,
    borderColor: 'rgba(34, 211, 238, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dlBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: COLORS.primaryDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dlBtnSaved: { backgroundColor: COLORS.success },
});
