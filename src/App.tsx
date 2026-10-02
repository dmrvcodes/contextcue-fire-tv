import {HWEvent, useTVEventHandler} from '@amazon-devices/react-native-kepler';
import {
  KeplerVideoSurfaceView,
  VideoPlayer,
} from '@amazon-devices/react-native-w3cmedia';
import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  BackHandler,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import {ContextAction, createContextResponse} from './context/contextEngine';
import {requestContextCue} from './context/contextApi';
import {attributionLine, demoMedia, timeline} from './media/demoMedia';

const EVENT_KEY_DOWN = 0;
// Vega seeks the active W3C player on the remote's rewind/forward keys itself;
// the app only follows along through the player's `seeked` event.
const DEV_PROOF_EVENTS = ['menu', 'info', 'context_menu'];
const CHROME_HIDE_MS = 2500;

const formatTime = (value: number) => {
  const seconds = Math.max(0, Math.floor(value));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
};

type Screen = 'home' | 'player';

// Layout is designed on a 640×360 grid and scaled uniformly, so 720p and
// 1080p panels (whatever their density) get the same composition.
const BASE_WIDTH = 640;
const BASE_HEIGHT = 360;

const useStyles = () => {
  const {width, height} = useWindowDimensions();
  const unit = Math.min(width / BASE_WIDTH, height / BASE_HEIGHT) || 1;
  return useMemo(() => makeStyles(unit), [unit]);
};

type Styles = ReturnType<typeof makeStyles>;

const ActionButton = ({
  label,
  onPress,
  styles,
  preferred = false,
}: {
  label: string;
  onPress: () => void;
  styles: Styles;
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
      <Text style={[styles.actionText, focused && styles.actionTextFocused]}>{label}</Text>
    </Pressable>
  );
};

const HomeScreen = ({onStart}: {onStart: () => void}) => {
  const styles = useStyles();
  return (
    <View style={styles.home}>
      <Text style={styles.eyebrow}>CONTEXTCUE FOR FIRE TV</Text>
      <Text style={styles.title}>Understand what you're watching.</Text>
      <Text style={styles.subtitle}>Without spoilers.</Text>
      <Text style={styles.body}>
        Timeline-aware explanations for interruptions, unfamiliar characters and
        complex dialogue — built for the TV remote.
      </Text>
      <View style={styles.homeActions}>
        <ActionButton label="Start demo" onPress={onStart} styles={styles} preferred />
      </View>
      <Text style={styles.finePrint}>{attributionLine}</Text>
    </View>
  );
};

// Shows which scenes the answer could use: everything up to the playhead.
const BoundaryBar = ({time, styles}: {time: number; styles: Styles}) => {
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
  const styles = useStyles();
  const playerRef = useRef<VideoPlayer | null>(null);
  const surfaceRef = useRef<string | null>(null);
  const [status, setStatus] = useState('Initializing player…');
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [card, setCard] = useState<ReturnType<typeof createContextResponse>>();
  const [started, setStarted] = useState(false);
  const [devProof, setDevProof] = useState(false);
  // Player chrome (status pill + controls). While playing it hides itself
  // after a short idle period; any remote key brings it back.
  const [chrome, setChrome] = useState(true);
  const [activity, setActivity] = useState(0);

  const revealChrome = useCallback(() => {
    setChrome(true);
    setActivity(count => count + 1);
  }, []);

  useEffect(() => {
    if (!chrome || !playing || card) {
      return;
    }
    const timer = setTimeout(() => setChrome(false), CHROME_HIDE_MS);
    return () => clearTimeout(timer);
  }, [chrome, playing, card, activity]);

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
    if (event.eventType === 'back') {
      return;
    }
    if (event.eventType === 'playPause' || event.eventType === 'playpause') {
      togglePlayback();
    } else if (DEV_PROOF_EVENTS.includes(event.eventType)) {
      setDevProof(value => !value);
    }
    revealChrome();
  });

  // Back peels one layer at a time: card, then chrome, then leave the player.
  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      if (card) {
        setCard(undefined);
        revealChrome();
      } else if (chrome) {
        setChrome(false);
      } else {
        onExit();
      }
      return true;
    });
    return () => back.remove();
  }, [card, chrome, onExit, revealChrome]);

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
      revealChrome();
    };
    const onPlaying = () => {
      setPlaying(true);
      setStarted(true);
      setStatus('Playing');
    };
    const onPause = () => {
      setPlaying(false);
      setStatus('Paused');
      revealChrome();
    };
    const onError = (event: any) => {
      setPlaying(false);
      const mediaError = event?.target?.mediaControlStateUtil?.mError;
      const message = mediaError?.message_ || event?.target?.error?.message;
      const code = mediaError?.code_ || event?.target?.error?.code;
      setStatus(
        `Playback error${code ? ` ${code}` : ''}${message ? `: ${String(message).slice(0, 70)}` : ''}`,
      );
      revealChrome();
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
  }, [revealChrome]);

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
      ? `${playing ? 'Watching' : 'Paused'} · ${formatTime(time)}`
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

      {chrome && !card && (
        <View style={styles.statusPill}>
          <Text style={styles.brand}>ContextCue</Text>
          <Text style={styles.status}>{statusLine}</Text>
        </View>
      )}

      {card && (
        <View style={styles.contextCard}>
          <View style={styles.cardHeader}>
            <View style={styles.cardAccent} />
            <Text style={styles.cardLabel}>{card.label}</Text>
          </View>
          <Text style={styles.cardAnswer} numberOfLines={4}>
            {card.answer}
          </Text>
          <BoundaryBar time={card.boundary} styles={styles} />
          <Text style={styles.guard}>
            <Text style={styles.guardCheck}>✓ Spoiler-safe</Text> · Only scenes before{' '}
            {formatTime(card.boundary)} were used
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

      {chrome && (
        <View style={styles.controls}>
          <ActionButton
            label={playing ? 'Pause' : started ? 'Resume' : 'Play'}
            onPress={togglePlayback}
            styles={styles}
            preferred
          />
          <ActionButton label="Catch me up" onPress={() => openCue('recap')} styles={styles} />
          <ActionButton label="Who's that?" onPress={() => openCue('who')} styles={styles} />
          <ActionButton
            label="Explain simply"
            onPress={() => openCue('simplify')}
            styles={styles}
          />
        </View>
      )}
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

const makeStyles = (unit: number) => {
  const u = (value: number) => Math.round(value * unit);
  return StyleSheet.create({
    home: {
      flex: 1,
      backgroundColor: '#071827',
      paddingHorizontal: u(64),
      paddingVertical: u(32),
      justifyContent: 'center',
    },
    eyebrow: {color: '#77E0C1', fontSize: u(13), fontWeight: '700', letterSpacing: u(2)},
    title: {color: '#FFFFFF', fontSize: u(37), fontWeight: '700', marginTop: u(8)},
    subtitle: {color: '#77E0C1', fontSize: u(37), fontWeight: '700'},
    body: {color: '#C7D4DE', fontSize: u(17), lineHeight: u(24), width: '72%', marginTop: u(14)},
    homeActions: {flexDirection: 'row', marginTop: u(22)},
    finePrint: {color: '#8393A0', fontSize: u(11), marginTop: u(18)},
    player: {flex: 1, backgroundColor: '#000000'},
    video: {position: 'absolute', top: 0, left: 0, right: 0, bottom: 0},
    statusPill: {
      position: 'absolute',
      top: u(16),
      left: u(20),
      flexDirection: 'row',
      alignItems: 'center',
      gap: u(10),
      backgroundColor: 'rgba(0,0,0,0.45)',
      borderRadius: u(10),
      paddingHorizontal: u(14),
      paddingVertical: u(7),
    },
    brand: {color: 'rgba(255,255,255,0.7)', fontSize: u(12), fontWeight: '700'},
    status: {color: '#FFFFFF', fontSize: u(12)},
    controls: {
      position: 'absolute',
      left: u(20),
      bottom: u(16),
      flexDirection: 'row',
      gap: u(8),
    },
    actionButton: {
      minWidth: u(80),
      minHeight: u(34),
      paddingHorizontal: u(12),
      borderRadius: u(9),
      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.14)',
      backgroundColor: 'rgba(0,0,0,0.5)',
      justifyContent: 'center',
      alignItems: 'center',
    },
    actionButtonFocused: {
      backgroundColor: '#FFFFFF',
      borderColor: '#FFFFFF',
      transform: [{scale: 1.06}],
    },
    actionText: {color: 'rgba(255,255,255,0.92)', fontSize: u(12), fontWeight: '700'},
    actionTextFocused: {color: '#0B1620'},
    contextCard: {
      position: 'absolute',
      top: u(20),
      right: u(20),
      width: u(330),
      backgroundColor: 'rgba(6,12,18,0.68)',
      borderColor: 'rgba(255,255,255,0.12)',
      borderWidth: 1,
      borderRadius: u(14),
      padding: u(14),
    },
    cardHeader: {flexDirection: 'row', alignItems: 'center', gap: u(7)},
    cardAccent: {width: u(3), height: u(12), borderRadius: u(1.5), backgroundColor: '#77E0C1'},
    cardLabel: {
      color: 'rgba(255,255,255,0.75)',
      fontSize: u(11),
      fontWeight: '700',
      letterSpacing: u(1),
    },
    cardAnswer: {color: '#FFFFFF', fontSize: u(17), lineHeight: u(23), marginTop: u(6)},
    boundary: {marginTop: u(14)},
    boundaryTrack: {flexDirection: 'row', height: u(6), gap: u(2), alignItems: 'center'},
    boundarySegment: {height: u(4), borderRadius: u(2), backgroundColor: 'rgba(255,255,255,0.2)'},
    boundarySegmentWatched: {backgroundColor: '#77E0C1'},
    boundaryMarker: {
      position: 'absolute',
      top: -u(4),
      width: u(13),
      height: u(13),
      marginLeft: -u(6.5),
      borderRadius: u(6.5),
      backgroundColor: '#FFFFFF',
      borderWidth: u(2),
      borderColor: 'rgba(0,0,0,0.35)',
    },
    boundaryLabels: {flexDirection: 'row', justifyContent: 'space-between', marginTop: u(6)},
    boundaryLabel: {color: 'rgba(255,255,255,0.55)', fontSize: u(10)},
    guard: {color: 'rgba(255,255,255,0.7)', fontSize: u(11), marginTop: u(10)},
    guardCheck: {color: '#77E0C1', fontWeight: '700'},
    devPanel: {
      position: 'absolute',
      top: u(20),
      left: u(20),
      width: u(200),
      backgroundColor: 'rgba(6,12,18,0.68)',
      borderColor: 'rgba(255,255,255,0.12)',
      borderWidth: 1,
      borderRadius: u(10),
      padding: u(12),
    },
    devTitle: {color: 'rgba(255,255,255,0.55)', fontSize: u(9), fontWeight: '700', letterSpacing: u(1.5)},
    devProof: {color: 'rgba(255,255,255,0.85)', fontSize: u(11), lineHeight: u(15), marginTop: u(6)},
  });
};
