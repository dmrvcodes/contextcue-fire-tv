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
import {attributionLine, demoMedia, timeline} from './media/demoMedia';

const EVENT_KEY_DOWN = 0;
const SEEK_STEP_SECONDS = 10;
// Vega seeks the active W3C player on the remote's rewind/forward keys itself;
// the app only follows along through the player's `seeked` event.
const DEV_PROOF_EVENTS = ['menu', 'info', 'context_menu'];

const formatTime = (value: number) => {
  const seconds = Math.max(0, Math.floor(value));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
};

type Screen = 'home' | 'player';

const ActionButton = ({
  label,
  onPress,
  preferred = false,
  compact = false,
  primary = false,
}: {
  label: string;
  onPress: () => void;
  preferred?: boolean;
  compact?: boolean;
  primary?: boolean;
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
      style={[
        styles.actionButton,
        compact && styles.actionButtonCompact,
        primary && styles.actionButtonPrimary,
        focused && styles.actionButtonFocused,
      ]}>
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
      {attributionLine}
    </Text>
  </View>
);

// Shows which scenes the answer could use: everything up to the playhead.
const BoundaryBar = ({time}: {time: number}) => {
  const duration = demoMedia.durationSeconds;
  const marker = `${Math.min(Math.max(time / duration, 0), 1) * 100}%` as const;
  return (
    <View style={styles.boundary}>
      <View style={styles.boundaryTrack}>
        {timeline.map(cue => (
          <View
            key={cue.start}
            style={[
              styles.boundarySegment,
              {flex: cue.end - cue.start},
              cue.start <= time && styles.boundarySegmentWatched,
            ]}
          />
        ))}
        <View style={[styles.boundaryMarker, {left: marker}]} />
      </View>
      <View style={styles.boundaryLabels}>
        <Text style={styles.boundaryLabel}>Watched</Text>
        <Text style={styles.boundaryLabel}>Upcoming</Text>
      </View>
    </View>
  );
};

const PlayerScreen = ({onExit}: {onExit: () => void}) => {
  const playerRef = useRef<VideoPlayer | null>(null);
  const surfaceRef = useRef<string | null>(null);
  const [status, setStatus] = useState('Initializing player…');
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [card, setCard] = useState<ReturnType<typeof createContextResponse>>();
  const [started, setStarted] = useState(false);
  const [devProof, setDevProof] = useState(false);

  const togglePlayback = useCallback(async () => {
    const player = playerRef.current;
    if (!player) {
      return;
    }
    if (player.paused) {
      try {
        await player.play();
        setPlaying(true);
        setStarted(true);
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

  const seekBy = useCallback((delta: number) => {
    const player = playerRef.current;
    if (!player) {
      return;
    }
    const duration = player.duration || demoMedia.durationSeconds;
    const next = Math.min(
      Math.max((player.currentTime ?? 0) + delta, 0),
      Math.max(duration - 0.5, 0),
    );
    player.currentTime = next;
  }, []);

  const openCue = useCallback(async (action: ContextAction) => {
    const player = playerRef.current;
    const currentTime = player?.currentTime ?? 0;
    player?.pause();
    setPlaying(false);
    setTime(currentTime);
    setStatus('Checking what you’ve watched…');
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
    } else if (DEV_PROOF_EVENTS.includes(event.eventType)) {
      setDevProof(value => !value);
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

    const onMetadata = () => {
      player.muted = demoMedia.muted;
      setStatus('Ready');
    };
    const onTime = () => setTime(player.currentTime || 0);
    // Moving the playhead moves the spoiler boundary, so any open card is stale.
    const onSeeked = () => {
      setTime(player.currentTime || 0);
      setCard(undefined);
    };
    const onPlaying = () => {
      setPlaying(true);
      setStarted(true);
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
    player.addEventListener('seeked', onSeeked);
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
        player.src = demoMedia.videoUrl;
        player.load();
        setStatus('Loading demo…');
      })
      .catch((error: unknown) =>
        setStatus(
          `Player initialization failed${error instanceof Error ? `: ${error.message.slice(0, 70)}` : ''}`,
        ),
      );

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

  const statusLine =
    status === 'Playing' || status === 'Paused'
      ? `${playing ? 'Watching' : 'Paused'} at ${formatTime(time)}`
      : status === 'Ready'
      ? 'Ready to watch'
      : status;

  return (
    <View style={styles.player}>
      <KeplerVideoSurfaceView
        style={styles.video}
        onSurfaceViewCreated={onSurfaceCreated}
        onSurfaceViewDestroyed={onSurfaceDestroyed}
      />
      <View style={styles.topBar}>
        <Text style={styles.brand}>ContextCue</Text>
        <Text style={styles.status}>{statusLine}</Text>
      </View>

      {card && (
        <View style={styles.contextCard}>
          <Text style={styles.cardLabel}>{card.label}</Text>
          <Text style={styles.cardAnswer} numberOfLines={4}>
            {card.answer}
          </Text>
          <BoundaryBar time={card.boundary} />
          <Text style={styles.guard}>
            ✓ Spoiler-safe · Only scenes before {formatTime(card.boundary)} were used
          </Text>
        </View>
      )}

      {card && devProof && (
        <View style={styles.devPanel}>
          <Text style={styles.devTitle}>DEVELOPER PROOF</Text>
          <Text style={styles.devProof}>
            Eligible scenes: {card.scenesUsed} of {card.scenesTotal} · later scenes
            are never used or sent
          </Text>
          <Text style={styles.devProof}>{card.evidence}</Text>
        </View>
      )}

      <View style={styles.controls}>
        <ActionButton
          label={playing ? 'Pause' : started ? 'Resume' : 'Play'}
          onPress={togglePlayback}
          preferred
        />
        <ActionButton label="Catch me up" primary onPress={() => openCue('recap')} />
        <ActionButton label="Who's that?" onPress={() => openCue('who')} />
        <ActionButton label="Explain simply" onPress={() => openCue('simplify')} />
        <ActionButton
          label={`−${SEEK_STEP_SECONDS}s`}
          compact
          onPress={() => seekBy(-SEEK_STEP_SECONDS)}
        />
        <ActionButton
          label={`+${SEEK_STEP_SECONDS}s`}
          compact
          onPress={() => seekBy(SEEK_STEP_SECONDS)}
        />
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
    paddingVertical: 48,
    justifyContent: 'center',
  },
  eyebrow: {color: '#77E0C1', fontSize: 20, fontWeight: '700', letterSpacing: 3},
  title: {color: '#FFFFFF', fontSize: 56, fontWeight: '700', marginTop: 12},
  subtitle: {color: '#77E0C1', fontSize: 56, fontWeight: '700'},
  body: {color: '#C7D4DE', fontSize: 26, lineHeight: 36, width: '72%', marginTop: 20},
  homeActions: {flexDirection: 'row', marginTop: 32},
  finePrint: {color: '#8393A0', fontSize: 16, marginTop: 28},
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
    gap: 12,
    backgroundColor: 'rgba(3,16,27,0.88)',
    borderRadius: 18,
    padding: 14,
  },
  actionButton: {
    minWidth: 120,
    minHeight: 60,
    paddingHorizontal: 18,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#385063',
    backgroundColor: '#10283A',
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionButtonCompact: {minWidth: 72, paddingHorizontal: 12},
  actionButtonPrimary: {backgroundColor: '#1B4F45', borderColor: '#77E0C1'},
  actionButtonFocused: {
    backgroundColor: '#2C806A',
    borderColor: '#FFFFFF',
    transform: [{scale: 1.05}],
  },
  actionText: {color: '#FFFFFF', fontSize: 19, fontWeight: '700'},
  contextCard: {
    position: 'absolute',
    top: 108,
    right: 44,
    width: 560,
    backgroundColor: 'rgba(7,24,39,0.96)',
    borderColor: '#77E0C1',
    borderWidth: 2,
    borderRadius: 18,
    padding: 24,
  },
  cardLabel: {color: '#77E0C1', fontSize: 18, fontWeight: '700'},
  cardAnswer: {color: '#FFFFFF', fontSize: 27, lineHeight: 36, marginTop: 10},
  boundary: {marginTop: 20},
  boundaryTrack: {flexDirection: 'row', height: 8, gap: 3, alignItems: 'center'},
  boundarySegment: {height: 6, borderRadius: 3, backgroundColor: '#33475A'},
  boundarySegmentWatched: {backgroundColor: '#77E0C1'},
  boundaryMarker: {
    position: 'absolute',
    top: -5,
    width: 18,
    height: 18,
    marginLeft: -9,
    borderRadius: 9,
    backgroundColor: '#FFFFFF',
    borderWidth: 3,
    borderColor: '#77E0C1',
  },
  boundaryLabels: {flexDirection: 'row', justifyContent: 'space-between', marginTop: 8},
  boundaryLabel: {color: '#8FA3B3', fontSize: 14},
  guard: {color: '#77E0C1', fontSize: 17, marginTop: 14},
  devPanel: {
    position: 'absolute',
    top: 108,
    left: 44,
    width: 290,
    backgroundColor: 'rgba(7,24,39,0.92)',
    borderColor: '#385063',
    borderWidth: 1,
    borderRadius: 14,
    padding: 18,
  },
  devTitle: {color: '#8FA3B3', fontSize: 13, fontWeight: '700', letterSpacing: 2},
  devProof: {color: '#C7D4DE', fontSize: 15, lineHeight: 21, marginTop: 8},
});
