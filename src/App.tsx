import {HWEvent, useTVEventHandler} from '@amazon-devices/react-native-kepler';
import {
  KeplerVideoSurfaceView,
  VideoPlayer,
} from '@amazon-devices/react-native-w3cmedia';
import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  BackHandler,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {ContextAction, createContextResponse} from './context/contextEngine';
import {requestContextCue} from './context/contextApi';

const VIDEO_URL =
  'https://test-videos.co.uk/vids/bigbuckbunny/mp4/h264/720/Big_Buck_Bunny_720_10s_1MB.mp4';
const EVENT_KEY_DOWN = 0;

const formatTime = (value: number) => {
  const seconds = Math.max(0, Math.floor(value));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
};

type Screen = 'home' | 'player';

const ActionButton = ({
  label,
  onPress,
  preferred = false,
}: {
  label: string;
  onPress: () => void;
  preferred?: boolean;
}) => {
  const [focused, setFocused] = useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hasTVPreferredFocus={preferred}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      onPress={onPress}
      style={[styles.actionButton, focused && styles.actionButtonFocused]}>
      <Text style={styles.actionText}>{label}</Text>
    </Pressable>
  );
};

const HomeScreen = ({onStart}: {onStart: () => void}) => (
  <View style={styles.home}>
    <Text style={styles.eyebrow}>CONTEXTCUE FOR FIRE TV</Text>
    <Text style={styles.title}>Understand what you're watching.</Text>
    <Text style={styles.subtitle}>Without spoilers.</Text>
    <Text style={styles.body}>
      Timeline-aware explanations for interruptions, unfamiliar characters and
      complex dialogue — built for the TV remote.
    </Text>
    <View style={styles.homeActions}>
      <ActionButton label="Start demo" onPress={onStart} preferred />
    </View>
    <Text style={styles.finePrint}>
      Temporary technical test media from the official Amazon Vega sample
    </Text>
  </View>
);

const PlayerScreen = ({onExit}: {onExit: () => void}) => {
  const playerRef = useRef<VideoPlayer | null>(null);
  const surfaceRef = useRef<string | null>(null);
  const [status, setStatus] = useState('Initializing player…');
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [card, setCard] = useState<ReturnType<typeof createContextResponse>>();

  const togglePlayback = useCallback(async () => {
    const player = playerRef.current;
    if (!player) {
      return;
    }
    if (player.paused) {
      try {
        await player.play();
        setPlaying(true);
        setCard(undefined);
      } catch {
        setPlaying(false);
        setStatus('Unable to start playback');
      }
    } else {
      player.pause();
      setPlaying(false);
    }
  }, []);

  const openCue = useCallback(async (action: ContextAction) => {
    const player = playerRef.current;
    const currentTime = player?.currentTime ?? 0;
    player?.pause();
    setPlaying(false);
    setTime(currentTime);
    setStatus('Asking Amazon Bedrock…');
    const result = await requestContextCue(action, currentTime);
    setCard(result);
    setStatus('Paused');
  }, []);

  useTVEventHandler((event: HWEvent) => {
    if (!Platform.isTV || event?.eventKeyAction !== EVENT_KEY_DOWN) {
      return;
    }
    if (event.eventType === 'playPause' || event.eventType === 'playpause') {
      togglePlayback();
    }
  });

  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      if (card) {
        setCard(undefined);
        return true;
      }
      onExit();
      return true;
    });
    return () => back.remove();
  }, [card, onExit]);

  useEffect(() => {
    const player = new VideoPlayer();
    playerRef.current = player;

    const onMetadata = () => setStatus('Ready');
    const onTime = () => setTime(player.currentTime || 0);
    const onPlaying = () => {
      setPlaying(true);
      setStatus('Playing');
    };
    const onPause = () => {
      setPlaying(false);
      setStatus('Paused');
    };
    const onError = (event: any) => {
      setPlaying(false);
      const mediaError = event?.target?.mediaControlStateUtil?.mError;
      const message = mediaError?.message_ || event?.target?.error?.message;
      const code = mediaError?.code_ || event?.target?.error?.code;
      setStatus(
        `Playback error${code ? ` ${code}` : ''}${message ? `: ${String(message).slice(0, 70)}` : ''}`,
      );
    };

    player.addEventListener('loadedmetadata', onMetadata);
    player.addEventListener('timeupdate', onTime);
    player.addEventListener('playing', onPlaying);
    player.addEventListener('pause', onPause);
    player.addEventListener('error', onError);

    player
      .initialize()
      .then(() => {
        if (surfaceRef.current) {
          player.setSurfaceHandle(surfaceRef.current);
        }
        player.autoplay = false;
        player.src = VIDEO_URL;
        player.load();
        setStatus('Loading demo…');
      })
      .catch(() => setStatus('Player initialization failed'));

    return () => {
      player.pause();
      if (surfaceRef.current) {
        player.clearSurfaceHandle(surfaceRef.current);
      }
      player.deinitializeSync(1000);
      playerRef.current = null;
    };
  }, []);

  const onSurfaceCreated = useCallback((handle: string) => {
    surfaceRef.current = handle;
    playerRef.current?.setSurfaceHandle(handle);
  }, []);

  const onSurfaceDestroyed = useCallback((handle: string) => {
    playerRef.current?.clearSurfaceHandle(handle);
    surfaceRef.current = null;
  }, []);

  return (
    <View style={styles.player}>
      <KeplerVideoSurfaceView
        style={styles.video}
        onSurfaceViewCreated={onSurfaceCreated}
        onSurfaceViewDestroyed={onSurfaceDestroyed}
      />
      <View style={styles.topBar}>
        <Text style={styles.brand}>ContextCue</Text>
        <Text style={styles.status}>
          {status} · {formatTime(time)} · Spoiler boundary {formatTime(time)}
        </Text>
      </View>

      {card && (
        <View style={styles.contextCard}>
          <Text style={styles.cardLabel}>{card.label}</Text>
          <Text style={styles.cardAnswer}>{card.answer}</Text>
          <Text style={styles.cardEvidence}>{card.evidence}</Text>
          <Text style={styles.guard}>✓ Spoiler Guard · future cues excluded</Text>
        </View>
      )}

      <View style={styles.controls}>
        <ActionButton
          label={playing ? 'Pause' : 'Play'}
          onPress={togglePlayback}
          preferred
        />
        <ActionButton label="What did I miss?" onPress={() => openCue('recap')} />
        <ActionButton label="Who is this?" onPress={() => openCue('who')} />
        <ActionButton label="Simplify" onPress={() => openCue('simplify')} />
      </View>
    </View>
  );
};

export const App = () => {
  const [screen, setScreen] = useState<Screen>('home');
  return screen === 'home' ? (
    <HomeScreen onStart={() => setScreen('player')} />
  ) : (
    <PlayerScreen onExit={() => setScreen('home')} />
  );
};

const styles = StyleSheet.create({
  home: {
    flex: 1,
    backgroundColor: '#071827',
    paddingHorizontal: 96,
    paddingVertical: 72,
    justifyContent: 'center',
  },
  eyebrow: {color: '#77E0C1', fontSize: 20, fontWeight: '700', letterSpacing: 3},
  title: {color: '#FFFFFF', fontSize: 64, fontWeight: '700', marginTop: 16},
  subtitle: {color: '#77E0C1', fontSize: 64, fontWeight: '700'},
  body: {color: '#C7D4DE', fontSize: 26, lineHeight: 36, width: '72%', marginTop: 26},
  homeActions: {flexDirection: 'row', marginTop: 44},
  finePrint: {color: '#8393A0', fontSize: 16, marginTop: 36},
  player: {flex: 1, backgroundColor: '#000000'},
  video: {position: 'absolute', top: 0, left: 0, right: 0, bottom: 0},
  topBar: {
    position: 'absolute',
    top: 24,
    left: 40,
    right: 40,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: 'rgba(3,16,27,0.82)',
    borderRadius: 14,
    paddingHorizontal: 24,
    paddingVertical: 14,
  },
  brand: {color: '#77E0C1', fontSize: 26, fontWeight: '700'},
  status: {color: '#FFFFFF', fontSize: 18},
  controls: {
    position: 'absolute',
    left: 40,
    right: 40,
    bottom: 28,
    flexDirection: 'row',
    gap: 16,
    backgroundColor: 'rgba(3,16,27,0.88)',
    borderRadius: 18,
    padding: 18,
  },
  actionButton: {
    minWidth: 170,
    minHeight: 64,
    paddingHorizontal: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#385063',
    backgroundColor: '#10283A',
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionButtonFocused: {
    backgroundColor: '#2C806A',
    borderColor: '#FFFFFF',
    transform: [{scale: 1.05}],
  },
  actionText: {color: '#FFFFFF', fontSize: 21, fontWeight: '700'},
  contextCard: {
    position: 'absolute',
    top: 120,
    right: 44,
    width: 500,
    backgroundColor: 'rgba(7,24,39,0.96)',
    borderColor: '#77E0C1',
    borderWidth: 2,
    borderRadius: 18,
    padding: 28,
  },
  cardLabel: {color: '#77E0C1', fontSize: 18, fontWeight: '700'},
  cardAnswer: {color: '#FFFFFF', fontSize: 29, lineHeight: 38, marginTop: 12},
  cardEvidence: {color: '#B7C7D3', fontSize: 17, lineHeight: 24, marginTop: 16},
  guard: {color: '#77E0C1', fontSize: 16, marginTop: 20},
});
