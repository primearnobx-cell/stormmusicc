import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { addDoc, collection } from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import {
  Bug,
  Camera,
  Check,
  Instagram,
  LogOut,
  Server,
  User,
} from 'lucide-react-native';
import { COLORS, DEVELOPER_INSTAGRAM, DEVELOPER_NAME } from '../config/constants';
import { db, storage } from '../config/firebase';
import { useAuth } from '../context/AuthContext';

export const SettingsScreen: React.FC = () => {
  const { profile, daysRemaining, backendUrl, setBackendUrl, updateCustomName, logout } =
    useAuth();

  const [nameInput, setNameInput] = useState(profile?.displayName || '');
  const [serverInput, setServerInput] = useState(backendUrl);
  const [bugDesc, setBugDesc] = useState('');
  const [screenshotUri, setScreenshotUri] = useState<string | null>(null);
  const [submittingBug, setSubmittingBug] = useState(false);

  const handleSaveName = async () => {
    if (!nameInput.trim()) return;
    await updateCustomName(nameInput);
    Alert.alert('Profile Updated', 'Your custom name has been saved.');
  };

  const handleSaveServer = async () => {
    await setBackendUrl(serverInput);
    Alert.alert(
      'Server Updated',
      serverInput.trim()
        ? `Custom Server URL set to:\n${serverInput}`
        : 'Using built-in mobile data servers.'
    );
  };

  const pickScreenshot = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.6,
    });
    if (!res.canceled && res.assets[0]) {
      setScreenshotUri(res.assets[0].uri);
    }
  };

  const handleSubmitBug = async () => {
    if (!profile) return;
    if (!bugDesc.trim()) {
      Alert.alert('Describe Feedback', 'Please describe the error or feedback first.');
      return;
    }

    setSubmittingBug(true);
    try {
      let screenshotUrl = '';
      if (screenshotUri) {
        const resp = await fetch(screenshotUri);
        const blob = await resp.blob();
        const storageRef = ref(
          storage,
          `bug_screenshots/${profile.uid}_${Date.now()}.jpg`
        );
        await uploadBytes(storageRef, blob);
        screenshotUrl = await getDownloadURL(storageRef);
      }

      await addDoc(collection(db, 'bug_reports'), {
        uid: profile.uid,
        displayName: profile.displayName,
        email: profile.email,
        expiresAt: profile.expiresAt,
        description: bugDesc.trim(),
        screenshotUrl,
        platform: Platform.OS,
        createdAt: Date.now(),
        status: 'open',
      });

      setBugDesc('');
      setScreenshotUri(null);
      Alert.alert(
        'Feedback Sent',
        'Thank you! Your report and profile have been sent to Jayed Arnob.'
      );
    } catch (err: any) {
      Alert.alert('Submit Failed', err?.message || 'Could not submit report.');
    } finally {
      setSubmittingBug(false);
    }
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ paddingBottom: 150 }}
      showsVerticalScrollIndicator={false}
    >
      {/* Profile & 1-Month Status */}
      <View style={styles.section}>
        <View style={styles.secRow}>
          <User size={16} color={COLORS.primary} />
          <Text style={styles.secTitle}>USER PROFILE</Text>
        </View>
        <Text style={styles.emailText}>{profile?.email}</Text>
        <View style={styles.trialPill}>
          <Text style={styles.trialText}>
            Access Remaining: {daysRemaining} day(s)
          </Text>
        </View>

        <View style={styles.inlineRow}>
          <TextInput
            style={styles.input}
            placeholder="Custom Name"
            placeholderTextColor={COLORS.textDim}
            value={nameInput}
            onChangeText={setNameInput}
          />
          <TouchableOpacity style={styles.smallBtn} onPress={handleSaveName}>
            <Check size={16} color="#fff" />
          </TouchableOpacity>
        </View>
      </View>

      {/* Report Error / Feedback */}
      <View style={styles.section}>
        <View style={styles.secRow}>
          <Bug size={16} color={COLORS.warning} />
          <Text style={styles.secTitle}>REPORT ERROR / FEEDBACK</Text>
        </View>
        <TextInput
          style={[styles.input, { height: 86, textAlignVertical: 'top', marginTop: 10 }]}
          multiline
          placeholder="Describe any error or feedback..."
          placeholderTextColor={COLORS.textDim}
          value={bugDesc}
          onChangeText={setBugDesc}
        />

        <TouchableOpacity style={styles.ssBtn} onPress={pickScreenshot}>
          <Camera size={16} color={COLORS.accent} />
          <Text style={styles.ssBtnText}>
            {screenshotUri ? 'Change Screenshot' : 'Attach Screenshot'}
          </Text>
        </TouchableOpacity>

        {screenshotUri && (
          <Image source={{ uri: screenshotUri }} style={styles.previewImg} />
        )}

        <TouchableOpacity
          style={styles.submitBugBtn}
          onPress={handleSubmitBug}
          disabled={submittingBug}
        >
          {submittingBug ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.submitBugText}>Send Report to Admin</Text>
          )}
        </TouchableOpacity>
      </View>

      {/* Developer Info & Instagram Link */}
      <View style={styles.section}>
        <Text style={styles.secTitle}>DEVELOPER LINK</Text>
        <Text style={styles.devName}>Made by {DEVELOPER_NAME}</Text>
        <TouchableOpacity
          style={styles.igBtn}
          onPress={() => Linking.openURL(DEVELOPER_INSTAGRAM)}
        >
          <Instagram size={18} color="#fff" />
          <Text style={styles.igText}>Follow @_jayed._.arnob_ on Instagram</Text>
        </TouchableOpacity>
      </View>

      {/* Optional Custom Server URL */}
      <View style={styles.section}>
        <View style={styles.secRow}>
          <Server size={16} color={COLORS.cyan} />
          <Text style={styles.secTitle}>CUSTOM SERVER URL (OPTIONAL)</Text>
        </View>
        <Text style={styles.emailText}>
          Leave empty to use built-in mobile data servers.
        </Text>
        <View style={[styles.inlineRow, { marginTop: 8 }]}>
          <TextInput
            style={styles.input}
            placeholder="Optional (e.g. https://your-server.com)"
            placeholderTextColor={COLORS.textDim}
            value={serverInput}
            onChangeText={setServerInput}
            autoCapitalize="none"
          />
          <TouchableOpacity style={styles.smallBtn} onPress={handleSaveServer}>
            <Check size={16} color="#fff" />
          </TouchableOpacity>
        </View>
      </View>

      <TouchableOpacity style={styles.logoutBtn} onPress={logout}>
        <LogOut size={18} color={COLORS.danger} />
        <Text style={styles.logoutText}>Sign Out</Text>
      </TouchableOpacity>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 16 },
  section: {
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: 20,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
  },
  secRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  secTitle: { color: COLORS.accent, fontSize: 11, fontWeight: '900', letterSpacing: 1.3 },
  emailText: { color: COLORS.textMuted, fontSize: 12, marginTop: 6 },
  trialPill: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(168, 85, 247, 0.16)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
    marginTop: 8,
    marginBottom: 12,
  },
  trialText: { color: COLORS.accent, fontSize: 12, fontWeight: '700' },
  inlineRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  input: {
    flex: 1,
    backgroundColor: COLORS.bg,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: '#fff',
    fontSize: 13,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
  },
  smallBtn: {
    backgroundColor: COLORS.primaryDark,
    padding: 11,
    borderRadius: 12,
  },
  devName: { color: '#fff', fontSize: 15, fontWeight: '800', marginTop: 6, marginBottom: 12 },
  igBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#C13584',
    paddingVertical: 12,
    borderRadius: 14,
    gap: 8,
  },
  igText: { color: '#fff', fontWeight: '800', fontSize: 13 },
  ssBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
    paddingVertical: 8,
  },
  ssBtnText: { color: COLORS.accent, fontSize: 13, fontWeight: '700' },
  previewImg: {
    width: '100%',
    height: 130,
    borderRadius: 12,
    marginTop: 8,
    resizeMode: 'cover',
  },
  submitBugBtn: {
    backgroundColor: COLORS.primaryDark,
    paddingVertical: 12,
    borderRadius: 14,
    alignItems: 'center',
    marginTop: 10,
  },
  submitBugText: { color: '#fff', fontWeight: '800', fontSize: 13 },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
  },
  logoutText: { color: COLORS.danger, fontWeight: '800', fontSize: 14 },
});
