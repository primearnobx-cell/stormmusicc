import React, { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  SafeAreaView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import {
  Bell,
  Disc3,
  Layers,
  Music,
  Pause,
  Play,
  Search,
  Settings,
  X,
} from 'lucide-react-native';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import { PlayerProvider, usePlayer } from './src/context/PlayerContext';
import { COLORS } from './src/config/constants';
import { IntroScreen } from './src/screens/IntroScreen';
import { AuthScreen } from './src/screens/AuthScreen';
import { ExpiredLockScreen } from './src/screens/ExpiredLockScreen';
import { HomePortalScreen } from './src/screens/HomePortalScreen';
import { AdvanceBatchScreen } from './src/screens/AdvanceBatchScreen';
import { LibraryScreen } from './src/screens/LibraryScreen';
import { PlayerModal } from './src/screens/PlayerModal';
import { SettingsScreen } from './src/screens/SettingsScreen';

type TabKey = 'portal' | 'advance' | 'library' | 'settings';

const MainShell: React.FC = () => {
  const {
    user,
    profile,
    loading,
    isExpired,
    latestAnnouncement,
    dismissAnnouncement,
  } = useAuth();
  const { currentTrack, isPlaying, togglePlayPause } = usePlayer();

  const [showIntro, setShowIntro] = useState(true);
  const [activeTab, setActiveTab] = useState<TabKey>('portal');
  const [playerOpen, setPlayerOpen] = useState(false);

  if (showIntro) {
    return <IntroScreen onFinish={() => setShowIntro(false)} />;
  }

  if (loading) {
    return (
      <View style={styles.loadingWrap}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  if (!user && !profile) {
    return <AuthScreen />;
  }

  if (isExpired) {
    return <ExpiredLockScreen />;
  }

  return (
    <SafeAreaView style={styles.safe}>
      {/* Top Header */}
      <View style={styles.topBar}>
        <View style={styles.brandRow}>
          <Image source={require('./assets/logo.jpg')} style={styles.miniLogo} />
          <View>
            <Text style={styles.brandTitle}>STORM MUSIC</Text>
            <Text style={styles.greeting}>Hi, {profile?.displayName || 'Listener'}</Text>
          </View>
        </View>
        <TouchableOpacity
          style={styles.settingsChip}
          onPress={() => setActiveTab('settings')}
        >
          <Settings size={17} color={COLORS.accent} />
        </TouchableOpacity>
      </View>

      {/* Admin Announcement Banner */}
      {latestAnnouncement && (
        <View style={styles.announceBanner}>
          <Bell size={16} color={COLORS.cyan} />
          <View style={{ flex: 1 }}>
            <Text style={styles.announceTitle}>{latestAnnouncement.title}</Text>
            <Text style={styles.announceMsg}>{latestAnnouncement.message}</Text>
          </View>
          <TouchableOpacity onPress={dismissAnnouncement} style={{ padding: 4 }}>
            <X size={16} color={COLORS.textMuted} />
          </TouchableOpacity>
        </View>
      )}

      {/* Active Screen */}
      <View style={{ flex: 1 }}>
        {activeTab === 'portal' && <HomePortalScreen />}
        {activeTab === 'advance' && <AdvanceBatchScreen />}
        {activeTab === 'library' && <LibraryScreen />}
        {activeTab === 'settings' && <SettingsScreen />}
      </View>

      {/* Floating Mini Player */}
      {currentTrack && (
        <TouchableOpacity
          activeOpacity={0.92}
          style={styles.miniPlayer}
          onPress={() => setPlayerOpen(true)}
        >
          <Disc3 size={24} color={COLORS.primary} />
          <View style={{ flex: 1 }}>
            <Text style={styles.miniTitle} numberOfLines={1}>
              {currentTrack.title}
            </Text>
            <Text style={styles.miniArtist} numberOfLines={1}>
              {currentTrack.artist}
            </Text>
          </View>
          <TouchableOpacity
            style={styles.miniPlayBtn}
            onPress={(e) => {
              e.stopPropagation();
              togglePlayPause();
            }}
          >
            {isPlaying ? (
              <Pause size={18} color="#fff" />
            ) : (
              <Play size={18} color="#fff" />
            )}
          </TouchableOpacity>
        </TouchableOpacity>
      )}

      {/* Comfortable 4-Tab Bottom Bar */}
      <View style={styles.tabBar}>
        <TouchableOpacity
          style={styles.tabItem}
          onPress={() => setActiveTab('portal')}
        >
          <Search
            size={20}
            color={activeTab === 'portal' ? COLORS.primary : COLORS.textMuted}
          />
          <Text
            style={[
              styles.tabLabel,
              activeTab === 'portal' && styles.tabLabelActive,
            ]}
          >
            Discover
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.tabItem}
          onPress={() => setActiveTab('advance')}
        >
          <Layers
            size={20}
            color={activeTab === 'advance' ? COLORS.primary : COLORS.textMuted}
          />
          <Text
            style={[
              styles.tabLabel,
              activeTab === 'advance' && styles.tabLabelActive,
            ]}
          >
            Advance
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.tabItem}
          onPress={() => setActiveTab('library')}
        >
          <Music
            size={20}
            color={activeTab === 'library' ? COLORS.primary : COLORS.textMuted}
          />
          <Text
            style={[
              styles.tabLabel,
              activeTab === 'library' && styles.tabLabelActive,
            ]}
          >
            Offline
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.tabItem}
          onPress={() => setActiveTab('settings')}
        >
          <Settings
            size={20}
            color={activeTab === 'settings' ? COLORS.primary : COLORS.textMuted}
          />
          <Text
            style={[
              styles.tabLabel,
              activeTab === 'settings' && styles.tabLabelActive,
            ]}
          >
            Settings
          </Text>
        </TouchableOpacity>
      </View>

      <PlayerModal visible={playerOpen} onClose={() => setPlayerOpen(false)} />
    </SafeAreaView>
  );
};

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; errorMsg: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMsg: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, errorMsg: error?.message || 'Unexpected error' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <View style={styles.loadingWrap}>
          <Text style={{ color: '#EF4444', fontSize: 16, fontWeight: '800', marginBottom: 8 }}>
            STORM MUSIC Recovery
          </Text>
          <Text style={{ color: '#9CA3AF', fontSize: 13, textAlign: 'center', paddingHorizontal: 24 }}>
            {this.state.errorMsg}
          </Text>
        </View>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <AppErrorBoundary>
      <AuthProvider>
        <PlayerProvider>
          <StatusBar style="light" />
          <MainShell />
        </PlayerProvider>
      </AuthProvider>
    </AppErrorBoundary>
  );
}

const styles = StyleSheet.create({
  loadingWrap: {
    flex: 1,
    backgroundColor: COLORS.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  safe: { flex: 1, backgroundColor: COLORS.bg },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 12,
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  miniLogo: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.primary,
  },
  brandTitle: { color: '#fff', fontSize: 15, fontWeight: '900', letterSpacing: 1.5 },
  greeting: { color: COLORS.textMuted, fontSize: 12 },
  settingsChip: {
    width: 40,
    height: 40,
    borderRadius: 13,
    backgroundColor: COLORS.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
  },
  announceBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginHorizontal: 16,
    marginBottom: 10,
    padding: 12,
    borderRadius: 16,
    backgroundColor: 'rgba(34, 211, 238, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(34, 211, 238, 0.35)',
  },
  announceTitle: { color: '#fff', fontSize: 12, fontWeight: '800' },
  announceMsg: { color: '#D1D5DB', fontSize: 12, marginTop: 2 },
  miniPlayer: {
    position: 'absolute',
    bottom: 72,
    left: 14,
    right: 14,
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: 18,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: COLORS.primary,
  },
  miniTitle: { color: '#fff', fontSize: 13, fontWeight: '800' },
  miniArtist: { color: COLORS.textMuted, fontSize: 11 },
  miniPlayBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.primaryDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderSubtle,
    paddingVertical: 10,
    paddingBottom: 14,
  },
  tabItem: { flex: 1, alignItems: 'center', gap: 4 },
  tabLabel: { color: COLORS.textMuted, fontSize: 11, fontWeight: '700' },
  tabLabelActive: { color: COLORS.primary },
});
