import { registerRootComponent } from 'expo';
import TrackPlayer from 'react-native-track-player';
import App from './App';
import { playbackService } from './src/services/playbackService';

registerRootComponent(App);

try {
  TrackPlayer.registerPlaybackService(() => playbackService);
} catch (e) {
  console.warn('TrackPlayer service registration warning:', e);
}
