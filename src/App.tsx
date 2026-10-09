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
import {
  createViewerSession,
  DEFAULT_RECAP_PREFERENCE,
  feedbackLabel,
  preferenceLabel,
  type RecapFeedback,
  type ViewerRecapPreference,
} from './context/viewerPreferences';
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
  disabled = false,
  fullWidth = false,
}: {
  label: string;
  onPress: () => void;
  styles: Styles;
  preferred?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
}) => {
  const [focused, setFocused] = useState(false);
  const buttonRef = useRef<
    (React.ElementRef<typeof Pressable> & {requestTVFocus?: () => void}) | null
  >(null);

  // TV focus is not reliably reassigned when a conditional control replaces
  // the previously focused one. Request it deliberately for the sole primary
  // action in each screen state rather than leaving that decision to layout.
  useEffect(() => {
    if (preferred && !disabled) {
      buttonRef.current?.requestTVFocus?.();
    }
  }, [disabled, preferred]);

  return (
    <Pressable
      ref={buttonRef}
      accessibilityRole="button"
      accessibilityLabel={label}
      hasTVPreferredFocus={preferred}
      disabled={disabled}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      onPress={onPress}
      style={[
        styles.actionButton,
        fullWidth && styles.actionButtonFullWidth,
        disabled && styles.actionButtonDisabled,
        focused && !disabled && styles.actionButtonFocused,
      ]}>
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
const BoundaryBar = ({
  time,
  duration,
  styles,
}: {
  time: number;
  duration: number;
  styles: Styles;
}) => {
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

// A stepped top/bottom gradient so text reads on bright frames without boxes.
const SCRIM_STEPS = 36;
const Scrim = ({edge, height, opacity}: {edge: 'top' | 'bottom'; height: number; opacity: number}) => (
  <View pointerEvents="none" style={[scrimStyles.base, scrimStyles[edge], {height}]}>
    {Array.from({length: SCRIM_STEPS}, (_, step) => {
      const fromEdge = edge === 'top' ? step : SCRIM_STEPS - 1 - step;
      return (
        <View
          key={step}
          style={[
            scrimStyles.step,
            {backgroundColor: `rgba(0,0,0,${(opacity * (1 - fromEdge / SCRIM_STEPS)).toFixed(3)})`},
          ]}
        />
      );
    })}
  </View>
);

const scrimStyles = StyleSheet.create({
  base: {position: 'absolute', left: 0, right: 0},
  top: {top: 0},
  bottom: {bottom: 0},
  step: {flex: 1},
});

const PlayerScreen = ({onExit}: {onExit: () => void}) => {
  const styles = useStyles();
  const playerRef = useRef<VideoPlayer | null>(null);
  const surfaceRef = useRef<string | null>(null);
  const [status, setStatus] = useState('Initializing player…');
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [ended, setEnded] = useState(false);
  const endedRef = useRef(false);
  const [card, setCard] = useState<ReturnType<typeof createContextResponse>>();
  const [tuningRecap, setTuningRecap] = useState(false);
  const [contextLoading, setContextLoading] = useState(false);
  // No login or PII: this opaque pair scopes AgentCore Memory to one viewing session.
  const viewerSession = useRef(createViewerSession()).current;
  // AgentCore is the durable source when reachable. This in-memory copy keeps
  // an explicit viewing choice intact during a transient provider failure.
  const [recapPreference, setRecapPreference] = useState<ViewerRecapPreference>(
    DEFAULT_RECAP_PREFERENCE,
  );
  const [started, setStarted] = useState(false);
  const [devProof, setDevProof] = useState(false);
  const [duration, setDuration] = useState(demoMedia.durationSeconds);
  // Live streams report no finite duration, so they switch to live mode even
  // when the media config says otherwise.
  const live = demoMedia.kind === 'live' || !Number.isFinite(duration);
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
        if (ended && !live) {
          player.currentTime = 0;
          setTime(0);
        }
        await player.play();
        setPlaying(true);
        setStarted(true);
        endedRef.current = false;
        setEnded(false);
        setCard(undefined);
        setTuningRecap(false);
      } catch {
        setPlaying(false);
        setStatus('Unable to start playback');
      }
    } else {
      player.pause();
      setPlaying(false);
    }
  }, [ended, live]);

  const openCue = useCallback(async (action: ContextAction) => {
    const player = playerRef.current;
    const currentTime = player?.currentTime ?? 0;
    player?.pause();
    setPlaying(false);
    setTime(currentTime);
    setStatus('Checking what you’ve watched…');
    setCard(undefined);
    setTuningRecap(false);
    setContextLoading(true);
    try {
      const result = await requestContextCue(
        action,
        currentTime,
        viewerSession,
        undefined,
        action === 'recap' ? recapPreference : undefined,
      );
      setCard(result);
      if (result.action === 'recap' && result.recapPreference) {
        setRecapPreference(result.recapPreference);
      }
      setStatus('Paused');
    } finally {
      setContextLoading(false);
    }
  }, [recapPreference, viewerSession]);

  const improveRecap = useCallback(async (feedback: RecapFeedback) => {
    const currentCard = card;
    if (!currentCard || currentCard.action !== 'recap') {
      return;
    }
    setContextLoading(true);
    setTuningRecap(false);
    setStatus('Tailoring your recap…');
    try {
      const result = await requestContextCue(
        'recap',
        currentCard.boundary,
        viewerSession,
        feedback,
        recapPreference,
      );
      setCard(result);
      if (result.recapPreference) {
        setRecapPreference(result.recapPreference);
      }
      setStatus('Paused');
    } finally {
      setContextLoading(false);
    }
  }, [card, recapPreference, viewerSession]);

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
        if (tuningRecap) {
          setTuningRecap(false);
        } else {
          setCard(undefined);
        }
        revealChrome();
      } else if (chrome) {
        setChrome(false);
      } else {
        onExit();
      }
      return true;
    });
    return () => back.remove();
  }, [card, chrome, onExit, revealChrome, tuningRecap]);

  useEffect(() => {
    const player = new VideoPlayer();
    playerRef.current = player;

    const onMetadata = () => {
      player.muted = demoMedia.muted;
      if (player.duration > 0) {
        setDuration(player.duration);
      }
      setStatus('Ready');
    };
    const onTime = () => setTime(player.currentTime || 0);
    // Moving the playhead moves the spoiler boundary, so any open card is stale.
    const onSeeked = () => {
      const nextTime = player.currentTime || 0;
      setTime(nextTime);
      if (!Number.isFinite(player.duration) || nextTime < player.duration - 0.5) {
        endedRef.current = false;
        setEnded(false);
      }
      setCard(undefined);
      setTuningRecap(false);
      revealChrome();
    };
    const onPlaying = () => {
      setPlaying(true);
      setStarted(true);
      endedRef.current = false;
      setEnded(false);
      setStatus('Playing');
    };
    const onPause = () => {
      if (endedRef.current) {
        return;
      }
      setPlaying(false);
      setStatus('Paused');
      revealChrome();
    };
    const onEnded = () => {
      if (live) {
        endedRef.current = false;
        setEnded(false);
        setPlaying(false);
        setStatus('Live stream ended');
        setCard(undefined);
        revealChrome();
        return;
      }
      setPlaying(false);
      endedRef.current = true;
      setEnded(true);
      setStarted(true);
      setTime(player.duration || demoMedia.durationSeconds);
      setStatus('Finished');
      setCard(undefined);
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
    player.addEventListener('ended', onEnded);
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
  }, [live, revealChrome]);

  const onSurfaceCreated = useCallback((handle: string) => {
    surfaceRef.current = handle;
    playerRef.current?.setSurfaceHandle(handle);
  }, []);

  const onSurfaceDestroyed = useCallback((handle: string) => {
    playerRef.current?.clearSurfaceHandle(handle);
    surfaceRef.current = null;
  }, []);

  const statusLine =
    status === 'Playing' ? '' : status === 'Paused' ? 'Paused' : status === 'Ready' ? 'Ready to watch' : status;
  const cardAnswerLines = card?.recapPreference?.recapDepth === 'detailed' ? 5 : 4;

  return (
    <View style={styles.player}>
      <KeplerVideoSurfaceView
        style={styles.video}
        onSurfaceViewCreated={onSurfaceCreated}
        onSurfaceViewDestroyed={onSurfaceDestroyed}
      />

      {chrome && !card && <Scrim edge="top" height={styles.topScrim.height} opacity={0.6} />}
      {chrome && <Scrim edge="bottom" height={styles.bottomScrim.height} opacity={0.75} />}

      {chrome && !card && (
        <View style={styles.titleBlock}>
          <Text style={styles.titleText}>{demoMedia.attribution.work}</Text>
          <Text style={styles.titleMeta}>ContextCue{statusLine ? ` · ${statusLine}` : ''}</Text>
        </View>
      )}

      {card && !tuningRecap && (
        <View style={styles.contextCard}>
          <View style={styles.cardHeader}>
            <View style={styles.cardAccent} />
            <Text style={styles.cardLabel}>{card.label}</Text>
          </View>
          <Text style={styles.cardAnswer} numberOfLines={cardAnswerLines}>
            {card.answer}
          </Text>
          {card.action === 'recap' && card.recapPreference && card.preferenceSource !== 'default' && (
            <Text style={styles.preferenceSummary}>
              TAILORED FOR THIS SESSION · {preferenceLabel(card.recapPreference).toUpperCase()}
            </Text>
          )}
          {live ? (
            <Text style={styles.guard}>
              <Text style={styles.guardCheck}>✓ Spoiler-safe</Text> · Based only on what has
              aired so far
            </Text>
          ) : (
            <>
              <BoundaryBar time={card.boundary} duration={duration} styles={styles} />
              <Text style={styles.guard}>
                <Text style={styles.guardCheck}>✓ Spoiler-safe</Text> · Only context through{' '}
                {formatTime(card.boundary)} were used
              </Text>
            </>
          )}
        </View>
      )}

      {card && tuningRecap && (
        <View style={styles.contextCard}>
          <View style={styles.cardHeader}>
            <View style={styles.cardAccent} />
            <Text style={styles.cardLabel}>MAKE THIS RECAP BETTER</Text>
          </View>
          <Text style={styles.tuningBody}>
            Choose a style ContextCue should use for the rest of this viewing session.
          </Text>
          <View style={styles.tuningActions}>
            {(['more_context', 'shorter', 'simpler'] as RecapFeedback[]).map((feedback, index) => (
              <ActionButton
                key={feedback}
                label={feedbackLabel(feedback)}
                onPress={() => improveRecap(feedback)}
                styles={styles}
                preferred={index === 0}
                disabled={contextLoading}
                fullWidth
              />
            ))}
            <ActionButton
              label="Back"
              onPress={() => setTuningRecap(false)}
              styles={styles}
              disabled={contextLoading}
              fullWidth
            />
          </View>
          <Text style={styles.tuningHint}>Your story data is never saved as a preference.</Text>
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

      {chrome && !tuningRecap && (
        <View style={styles.bottomChrome}>
          {live ? (
            <View style={styles.progressRow}>
              <View style={styles.liveBadge}>
                <Text style={styles.liveText}>LIVE</Text>
              </View>
            </View>
          ) : (
            <View style={styles.progressRow}>
              <Text style={styles.progressTime}>{formatTime(time)}</Text>
              <View style={styles.progressTrack}>
                <View
                  style={[styles.progressFill, {width: `${Math.min(time / duration, 1) * 100}%`}]}
                />
              </View>
              <Text style={styles.progressTime}>{formatTime(duration)}</Text>
            </View>
          )}
          <View style={styles.controls}>
            <ActionButton
              key={card ? 'resume-from-context' : 'playback-control'}
              label={!live && ended ? 'Watch again' : playing ? 'Pause' : started ? 'Resume' : 'Play'}
              onPress={togglePlayback}
              styles={styles}
              preferred={!card || card.action !== 'recap'}
              disabled={contextLoading}
            />
            {card?.action === 'recap' ? (
              <ActionButton
                label="Make this recap better"
                onPress={() => setTuningRecap(true)}
                styles={styles}
                preferred
                disabled={contextLoading}
              />
            ) : !card ? (
              <>
                <ActionButton
                  label="Catch me up"
                  onPress={() => openCue('recap')}
                  styles={styles}
                  disabled={contextLoading}
                />
                <ActionButton
                  label="Who's that?"
                  onPress={() => openCue('who')}
                  styles={styles}
                  disabled={contextLoading}
                />
              </>
            ) : null}
          </View>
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
      paddingHorizontal: u(48),
      paddingVertical: u(24),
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
    // 5% title/action-safe margins: 96×54 px at 1080p.
    topScrim: {height: u(80)},
    bottomScrim: {height: u(120)},
    titleBlock: {position: 'absolute', top: u(18), left: u(32)},
    titleText: {color: '#FFFFFF', fontSize: u(13), fontWeight: '700'},
    titleMeta: {color: 'rgba(255,255,255,0.75)', fontSize: u(9), marginTop: u(2)},
    bottomChrome: {position: 'absolute', left: u(32), right: u(32), bottom: u(18)},
    progressRow: {flexDirection: 'row', alignItems: 'center', gap: u(8)},
    progressTime: {color: 'rgba(255,255,255,0.85)', fontSize: u(8), minWidth: u(22)},
    progressTrack: {
      flex: 1,
      height: u(3),
      borderRadius: u(1.5),
      backgroundColor: 'rgba(255,255,255,0.25)',
      overflow: 'hidden',
    },
    progressFill: {height: '100%', backgroundColor: '#FFFFFF'},
    liveBadge: {
      backgroundColor: '#E53935',
      borderRadius: u(3),
      paddingHorizontal: u(6),
      paddingVertical: u(1.5),
    },
    liveText: {color: '#FFFFFF', fontSize: u(8), fontWeight: '700', letterSpacing: u(0.8)},
    controls: {flexDirection: 'row', justifyContent: 'center', gap: u(8), marginTop: u(10)},
    actionButton: {
      minWidth: u(72),
      minHeight: u(26),
      paddingHorizontal: u(14),
      borderRadius: u(6),
      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.14)',
      backgroundColor: 'rgba(0,0,0,0.45)',
      justifyContent: 'center',
      alignItems: 'center',
    },
    actionButtonFocused: {
      backgroundColor: '#FFFFFF',
      borderColor: '#FFFFFF',
      transform: [{scale: 1.06}],
    },
    actionButtonFullWidth: {alignSelf: 'stretch'},
    actionButtonDisabled: {opacity: 0.45},
    actionText: {color: 'rgba(255,255,255,0.92)', fontSize: u(10), fontWeight: '700'},
    actionTextFocused: {color: '#0B1620'},
    contextCard: {
      position: 'absolute',
      top: u(18),
      right: u(32),
      width: u(240),
      backgroundColor: 'rgba(6,12,18,0.7)',
      borderColor: 'rgba(255,255,255,0.12)',
      borderWidth: 1,
      borderRadius: u(10),
      padding: u(12),
    },
    cardHeader: {flexDirection: 'row', alignItems: 'center', gap: u(5)},
    cardAccent: {width: u(2), height: u(9), borderRadius: u(1), backgroundColor: '#77E0C1'},
    cardLabel: {
      color: 'rgba(255,255,255,0.75)',
      fontSize: u(8),
      fontWeight: '700',
      letterSpacing: u(0.8),
    },
    cardAnswer: {color: '#FFFFFF', fontSize: u(11), lineHeight: u(15), marginTop: u(5)},
    preferenceSummary: {
      color: '#77E0C1',
      fontSize: u(7),
      fontWeight: '700',
      letterSpacing: u(0.45),
      lineHeight: u(10),
      marginTop: u(7),
    },
    tuningBody: {color: '#FFFFFF', fontSize: u(11), lineHeight: u(15), marginTop: u(7)},
    tuningActions: {gap: u(6), marginTop: u(10)},
    tuningHint: {color: 'rgba(255,255,255,0.62)', fontSize: u(7), lineHeight: u(10), marginTop: u(9)},
    boundary: {marginTop: u(10)},
    boundaryTrack: {flexDirection: 'row', height: u(5), gap: u(1.5), alignItems: 'center'},
    boundarySegment: {height: u(3), borderRadius: u(1.5), backgroundColor: 'rgba(255,255,255,0.2)'},
    boundarySegmentWatched: {backgroundColor: '#77E0C1'},
    boundaryMarker: {
      position: 'absolute',
      top: -u(2.5),
      width: u(10),
      height: u(10),
      marginLeft: -u(5),
      borderRadius: u(5),
      backgroundColor: '#FFFFFF',
      borderWidth: u(1.5),
      borderColor: 'rgba(0,0,0,0.35)',
    },
    boundaryLabels: {flexDirection: 'row', justifyContent: 'space-between', marginTop: u(4)},
    boundaryLabel: {color: 'rgba(255,255,255,0.6)', fontSize: u(8)},
    guard: {color: 'rgba(255,255,255,0.75)', fontSize: u(8), marginTop: u(8)},
    guardCheck: {color: '#77E0C1', fontWeight: '700'},
    devPanel: {
      position: 'absolute',
      top: u(18),
      left: u(32),
      width: u(200),
      backgroundColor: 'rgba(6,12,18,0.68)',
      borderColor: 'rgba(255,255,255,0.12)',
      borderWidth: 1,
      borderRadius: u(10),
      padding: u(12),
    },
    devTitle: {color: 'rgba(255,255,255,0.6)', fontSize: u(8), fontWeight: '700', letterSpacing: u(1)},
    devProof: {color: 'rgba(255,255,255,0.85)', fontSize: u(8), lineHeight: u(11), marginTop: u(4)},
  });
};
