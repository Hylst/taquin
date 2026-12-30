import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  EMPTY,
  SIZE,
  SOLVED_BOARD,
  formatTime,
  isSolved,
  isTileMovable,
  moveByDirection,
  moveTile,
  shuffleBoardByMoves,
} from './puzzle';
import {
  LEVELS,
  dailyBoard,
  dailyLevelIndex,
  formatDateKey,
  formatDateLabel,
  medalForMoves,
  medalLabel,
  type Medal,
} from './levels';
import {
  applyDailyResult,
  applyLevelResult,
  dailyStreak,
  loadBest,
  loadDaily,
  loadStats,
  saveBest,
  saveDaily,
  saveStats,
  type Best,
  type DailyLog,
  type Stats,
} from './storage';

type Direction = 'up' | 'down' | 'left' | 'right';

type AudioEngine = {
  ctx: AudioContext;
  master: GainNode;
  music: GainNode;
};

type HistoryEntry = { board: number[]; delta: number };

function medalShort(medal: Medal): string {
  if (medal === 'gold') return 'Or';
  if (medal === 'silver') return 'Argent';
  if (medal === 'bronze') return 'Bronze';
  return '—';
}

export default function App() {
  const [levelIndex, setLevelIndex] = useState(0);
  const level = LEVELS[levelIndex];
  const [board, setBoard] = useState<number[]>(SOLVED_BOARD);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [moves, setMoves] = useState(0);
  const [started, setStarted] = useState(false);
  const [solved, setSolved] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [best, setBest] = useState<Best | null>(() => loadBest(LEVELS[0].id));
  const [hasShuffled, setHasShuffled] = useState(false);
  const [soundOn, setSoundOn] = useState(true);
  const [musicOn, setMusicOn] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [mode, setMode] = useState<'libre' | 'quotidien'>('libre');
  const [todayKey, setTodayKey] = useState(() => formatDateKey(new Date()));
  const [dailyKey, setDailyKey] = useState<string | null>(null);
  const [dailyLog, setDailyLog] = useState<DailyLog>(() => loadDaily());
  const [stats, setStats] = useState<Stats>(() => loadStats());

  const startTimeRef = useRef<number | null>(null);
  const audioRef = useRef<AudioEngine | null>(null);
  const autoStartNextRef = useRef(false);
  const pendingDailyRef = useRef<string | null>(null);

  const createAudio = useCallback(() => {
    if (audioRef.current) {
      void audioRef.current.ctx.resume();
      return audioRef.current;
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    const ctx = new AudioCtx();
    const master = ctx.createGain();
    const music = ctx.createGain();
    master.gain.value = 0.35;
    music.gain.value = 0;
    music.connect(master);
    master.connect(ctx.destination);

    // A soft procedural ambience, no external audio files required.
    [82.41, 123.47, 164.81].forEach((frequency, index) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      osc.type = index === 0 ? 'sine' : 'triangle';
      osc.frequency.value = frequency;
      filter.type = 'lowpass';
      filter.frequency.value = 620 + index * 140;
      gain.gain.value = index === 0 ? 0.28 : 0.12;
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(music);
      osc.start();
    });

    audioRef.current = { ctx, master, music };
    return audioRef.current;
  }, []);

  const setMusicGain = useCallback((enabled: boolean) => {
    const engine = createAudio();
    const now = engine.ctx.currentTime;
    engine.music.gain.cancelScheduledValues(now);
    engine.music.gain.linearRampToValueAtTime(enabled ? 0.22 : 0, now + 0.45);
  }, [createAudio]);

  const playTone = useCallback(
    (frequency: number, duration = 0.08, type: OscillatorType = 'triangle', gainValue = 0.12, delay = 0) => {
      if (!soundOn) return;
      const engine = createAudio();
      const now = engine.ctx.currentTime + delay;
      const osc = engine.ctx.createOscillator();
      const gain = engine.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(frequency, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(gainValue, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(engine.master);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    },
    [createAudio, soundOn],
  );

  const beginBoard = useCallback(
    (index: number, activeDailyKey: string | null) => {
      const nextLevel = LEVELS[index];
      createAudio();
      playTone(220, 0.08, 'sawtooth', 0.05);
      playTone(330, 0.08, 'triangle', 0.08, 0.06);
      setBoard(activeDailyKey ? dailyBoard(activeDailyKey, nextLevel) : shuffleBoardByMoves(nextLevel.scramble));
      setHistory([]);
      setMoves(0);
      setElapsed(0);
      setStarted(false);
      setSolved(false);
      setHasShuffled(true);
      setDailyKey(activeDailyKey);
      setMode(activeDailyKey ? 'quotidien' : 'libre');
      startTimeRef.current = null;
    },
    [createAudio, playTone],
  );

  const startLevel = useCallback((index = levelIndex) => beginBoard(index, null), [beginBoard, levelIndex]);

  const startDaily = useCallback(() => {
    const key = formatDateKey(new Date());
    setTodayKey(key);
    const index = dailyLevelIndex(key);
    if (index === levelIndex) {
      beginBoard(index, key);
    } else {
      pendingDailyRef.current = key;
      setLevelIndex(index);
    }
  }, [beginBoard, levelIndex]);

  const replayCurrent = useCallback(() => {
    if (mode === 'quotidien' && dailyKey) {
      beginBoard(levelIndex, dailyKey);
    } else {
      startLevel();
    }
  }, [beginBoard, dailyKey, levelIndex, mode, startLevel]);

  useEffect(() => {
    if (!started || solved) return;
    const id = window.setInterval(() => {
      if (startTimeRef.current === null) return;
      const next = Date.now() - startTimeRef.current;
      setElapsed((prev) => (Math.floor(prev / 1000) === Math.floor(next / 1000) ? prev : next));
    }, 200);
    return () => window.clearInterval(id);
  }, [started, solved]);

  useEffect(() => {
    setBest(loadBest(level.id));
    setBoard(SOLVED_BOARD);
    setHistory([]);
    setMoves(0);
    setElapsed(0);
    setStarted(false);
    setSolved(false);
    setHasShuffled(false);
    setDailyKey(null);
    setMode('libre');
    startTimeRef.current = null;
    const pendingDaily = pendingDailyRef.current;
    if (pendingDaily) {
      pendingDailyRef.current = null;
      window.setTimeout(() => beginBoard(levelIndex, pendingDaily), 0);
    } else if (autoStartNextRef.current) {
      autoStartNextRef.current = false;
      window.setTimeout(() => startLevel(levelIndex), 0);
    }
  }, [level.id]);

  useEffect(() => {
    const onFullscreen = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFullscreen);
    return () => document.removeEventListener('fullscreenchange', onFullscreen);
  }, []);

  const applyMove = useCallback(
    (result: { board: number[]; tilesMoved: number } | null) => {
      if (!result || solved || !hasShuffled) return;

      let startedAt = startTimeRef.current;
      if (!started || startedAt === null) {
        startedAt = Date.now();
        startTimeRef.current = startedAt;
        setStarted(true);
      }

      const nextMoves = moves + result.tilesMoved;
      setHistory((items) => [...items, { board, delta: result.tilesMoved }]);
      setBoard(result.board);
      setMoves(nextMoves);
      playTone(260 + result.tilesMoved * 42, 0.075, 'triangle', 0.11);

      if (isSolved(result.board)) {
        const time = Date.now() - startedAt;
        const medal = medalForMoves(level.medals, nextMoves);
        setElapsed(time);
        setSolved(true);
        [392, 494, 587, 784].forEach((note, i) => playTone(note, 0.18, 'sine', 0.16, i * 0.09));
        if (mode === 'quotidien' && dailyKey) {
          setDailyLog((prev) => {
            const next = applyDailyResult(prev, dailyKey, { moves: nextMoves, time, medal });
            saveDaily(next);
            return next;
          });
        } else {
          setBest((prev) => {
            if (!prev || nextMoves < prev.moves || (nextMoves === prev.moves && time < prev.time)) {
              const record = { moves: nextMoves, time };
              saveBest(level.id, record);
              return record;
            }
            return prev;
          });
          setStats((prev) => {
            const next = applyLevelResult(prev, level.id, nextMoves, time, medal);
            saveStats(next);
            return next;
          });
        }
      }
    },
    [board, dailyKey, hasShuffled, level.id, level.medals, mode, moves, playTone, solved, started],
  );

  const undoMove = useCallback(() => {
    if (!history.length || solved) return;
    setHistory((items) => {
      const next = items.slice(0, -1);
      const previous = items[items.length - 1];
      setBoard(previous.board);
      setMoves((m) => Math.max(0, m - previous.delta));
      return next;
    });
    playTone(180, 0.08, 'sine', 0.08);
  }, [history.length, playTone, solved]);

  const selectLevel = useCallback((index: number) => {
    setLevelIndex(index);
  }, []);

  const goNextLevel = useCallback(() => {
    const next = Math.min(LEVELS.length - 1, levelIndex + 1);
    setMode('libre');
    setDailyKey(null);
    autoStartNextRef.current = true;
    setLevelIndex(next);
  }, [levelIndex]);

  const handleTileClick = useCallback((index: number) => applyMove(moveTile(board, index)), [applyMove, board]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const map: Record<string, Direction> = {
        ArrowUp: 'up',
        ArrowDown: 'down',
        ArrowLeft: 'left',
        ArrowRight: 'right',
      };
      const dir = map[e.key];
      if (dir) {
        e.preventDefault();
        applyMove(moveByDirection(board, dir));
      }
      if ((e.key === 'z' || e.key === 'Z') && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        undoMove();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [applyMove, board, undoMove]);

  const tilePositions = useMemo(() => {
    const positions = new Map<number, number>();
    board.forEach((value, index) => {
      if (value !== EMPTY) positions.set(value, index);
    });
    return positions;
  }, [board]);

  const tiles = useMemo(() => Array.from({ length: SIZE * SIZE - 1 }, (_, i) => i + 1), []);
  const correctCount = hasShuffled
    ? board.reduce((count, value, index) => count + (value !== EMPTY && value === SOLVED_BOARD[index] ? 1 : 0), 0)
    : 0;
  const progress = Math.round((correctCount / (SIZE * SIZE - 1)) * 100);
  const statusText = solved
    ? 'Puzzle terminé'
    : started
      ? moves <= level.par
        ? 'Vous êtes dans le rythme'
        : 'Essayez de réduire les coups'
      : 'Mélangez puis lancez le chrono au premier coup';

  const levelStats = stats.levels[level.id] ?? null;
  const todayDailyResult = dailyLog.results[todayKey] ?? null;
  const streak = dailyStreak(dailyLog, todayKey);
  const dailyLevel = LEVELS[dailyLevelIndex(todayKey)];
  const solvedMedal = solved ? medalForMoves(level.medals, moves) : null;
  const nextObjective =
    solvedMedal === 'gold'
      ? "Médaille d'or décrochée"
      : solvedMedal === 'silver'
        ? `Pour l'or : ${level.medals.gold} coups ou moins`
        : solvedMedal === 'bronze'
          ? `Pour l'argent : ${level.medals.silver} coups ou moins`
          : `Pour le bronze : ${level.medals.bronze} coups ou moins`;

  const fullscreenAvailable = typeof document !== 'undefined' && Boolean(document.fullscreenEnabled);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await document.documentElement.requestFullscreen();
      }
    } catch {
      // Le navigateur peut refuser le plein ecran (iOS, permissions).
    }
  }, []);

  useEffect(() => {
    if (!new URLSearchParams(window.location.search).has('debug')) return;
    window.__taquinDebug = {
      prepareSolve(initialMoves = 0) {
        const nextBoard = [...SOLVED_BOARD];
        [nextBoard[14], nextBoard[15]] = [nextBoard[15], nextBoard[14]];
        startTimeRef.current = Date.now() - 15_000;
        setBoard(nextBoard);
        setHistory([]);
        setMoves(initialMoves);
        setElapsed(15_000);
        setStarted(true);
        setSolved(false);
        setHasShuffled(true);
      },
    };
    return () => {
      delete window.__taquinDebug;
    };
  }, []);

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#080a18] px-4 py-5 text-slate-100 sm:px-6 lg:px-8">
      <div className="aurora-bg" />
      <div className="pointer-events-none absolute left-[8%] top-[12%] h-52 w-52 rounded-full bg-cyan-400/20 blur-3xl floating-orb" />
      <div className="pointer-events-none absolute bottom-[8%] right-[6%] h-64 w-64 rounded-full bg-fuchsia-500/20 blur-3xl floating-orb-delayed" />

      <div className="relative z-10 mx-auto flex min-h-[calc(100vh-2.5rem)] max-w-7xl flex-col">
        <header className="flex flex-col gap-5 pt-2 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.35em] text-cyan-200/80">15 puzzle, une case libre</p>
            <h1 className="mt-2 text-5xl font-black tracking-tight sm:text-7xl">
              <span className="block bg-gradient-to-r from-white via-cyan-100 to-fuchsia-200 bg-clip-text text-transparent">
                Taquin
              </span>
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-300 sm:text-base">
              Rangez les tuiles de 1 à 15. Cliquez une tuile alignée avec l'espace vide ou utilisez les flèches du clavier.
            </p>
          </div>

          <div className="flex flex-wrap gap-2 sm:justify-end">
            <ActionButton onClick={() => setSoundOn((v) => !v)} active={soundOn}>
              Son {soundOn ? 'activé' : 'coupé'}
            </ActionButton>
            <ActionButton
              onClick={() => {
                setMusicOn((v) => {
                  const next = !v;
                  setMusicGain(next);
                  return next;
                });
              }}
              active={musicOn}
            >
              Musique {musicOn ? 'active' : 'off'}
            </ActionButton>
            {fullscreenAvailable && (
              <ActionButton onClick={toggleFullscreen} active={isFullscreen}>
                {isFullscreen ? 'Quitter plein écran' : 'Plein écran'}
              </ActionButton>
            )}
          </div>
        </header>

        <section className="mt-7 grid flex-1 items-center gap-8 lg:grid-cols-[1fr_minmax(340px,480px)_1fr]">
          <aside className="order-2 space-y-4 lg:order-1">
            <Panel title="Progression">
              <div className="space-y-4">
                <div>
                  <div className="mb-2 flex items-center justify-between text-sm text-slate-300">
                    <span>{correctCount} tuiles bien placées</span>
                    <span className="font-mono text-white">{progress}%</span>
                  </div>
                  <div className="h-3 overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{ width: `${progress}%`, background: `linear-gradient(90deg, ${level.accent}, #ffffff)` }}
                    />
                  </div>
                </div>
                <p className="text-sm leading-6 text-slate-300" aria-live="polite">{statusText}</p>
                <div className="grid grid-cols-3 gap-3">
                  <Metric label="Coups" value={String(moves)} />
                  <Metric label="Temps" value={formatTime(elapsed)} mono />
                  <Metric label="Par" value={String(level.par)} />
                </div>
              </div>
            </Panel>

            <Panel title="Commandes">
              <div className="grid grid-cols-2 gap-3">
                <PrimaryButton onClick={replayCurrent}>
                  {mode === 'quotidien' && dailyKey ? 'Relancer le défi' : hasShuffled ? 'Remélanger' : 'Démarrer'}
                </PrimaryButton>
                <SecondaryButton onClick={undoMove} disabled={!history.length || solved}>
                  Annuler
                </SecondaryButton>
              </div>
              <p className="mt-4 text-xs leading-5 text-slate-400">
                Astuce : les tuiles jouables reçoivent un halo. Le bouton Annuler, ou Ctrl+Z, revient sur le dernier déplacement.
              </p>
            </Panel>
          </aside>

          <section className="order-1 lg:order-2">
            <div className="mb-4 flex items-end justify-between gap-4">
              <div>
                <p className="text-sm font-semibold uppercase tracking-[0.25em]" style={{ color: level.accent }}>
                  {level.label}
                </p>
                <h2 className="mt-1 text-3xl font-black text-white">{level.name}</h2>
              </div>
              <p className="max-w-[13rem] text-right text-xs leading-5 text-slate-400">{level.description}</p>
            </div>

            <div className="board-shell relative mx-auto aspect-square w-full max-w-[30rem] rounded-[2rem] p-3">
              <div className="absolute inset-0 rounded-[2rem] opacity-70 blur-xl" style={{ background: level.accent }} />
              <div
                className="relative h-full w-full overflow-hidden rounded-[1.55rem] border border-white/15 bg-slate-950/80 p-2 shadow-2xl backdrop-blur-xl"
                role="group"
                aria-label="Plateau du taquin 15 puzzle"
              >
                <div className="absolute inset-2 grid grid-cols-4 grid-rows-4 gap-2">
                  {Array.from({ length: 16 }).map((_, i) => (
                    <div key={i} className="rounded-2xl border border-white/[0.04] bg-white/[0.035] shadow-inner" />
                  ))}
                </div>

                <div className="absolute inset-2">
                  {tiles.map((value) => {
                    const index = tilePositions.get(value)!;
                    const row = Math.floor(index / SIZE);
                    const col = index % SIZE;
                    const correct = value === SOLVED_BOARD[index];
                    const movable = hasShuffled && !solved && isTileMovable(board, index);
                    return (
                      <button
                        key={value}
                        onClick={() => handleTileClick(index)}
                        disabled={solved || !hasShuffled}
                        aria-label={`Tuile ${value}`}
                        className="absolute p-[4px] transition-transform duration-300 ease-[cubic-bezier(.2,.9,.2,1)]"
                        style={{
                          width: '25%',
                          height: '25%',
                          transform: `translate(${col * 100}%, ${row * 100}%)`,
                        }}
                      >
                        <span
                          className={`group relative flex h-full w-full select-none items-center justify-center overflow-hidden rounded-2xl border text-3xl font-black text-white shadow-xl transition duration-200 sm:text-4xl ${
                            movable ? 'ring-2 ring-white/70 ring-offset-2 ring-offset-slate-950 hover:-translate-y-1 hover:scale-[1.03]' : ''
                          }`}
                          style={{
                            background: correct
                              ? 'linear-gradient(145deg, #34d399, #0f766e)'
                              : `linear-gradient(145deg, ${level.tileA}, ${level.tileB})`,
                            borderColor: correct ? 'rgba(167, 243, 208, 0.55)' : 'rgba(255,255,255,0.22)',
                            boxShadow: correct
                              ? '0 18px 35px rgba(16, 185, 129, 0.28), inset 0 1px 0 rgba(255,255,255,0.35)'
                              : `0 18px 35px ${level.accent}35, inset 0 1px 0 rgba(255,255,255,0.35)`,
                          }}
                        >
                          <span className="tile-shine" />
                          <span className="absolute inset-x-3 top-2 h-px bg-white/45" />
                          <span className="relative z-10 drop-shadow-md">{value}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>

                {!hasShuffled && (
                  <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-slate-950/78 px-8 text-center backdrop-blur-md">
                    <p className="text-sm font-bold uppercase tracking-[0.32em]" style={{ color: level.accent }}>
                      Prêt à jouer
                    </p>
                    <h3 className="mt-3 text-3xl font-black text-white">Choisissez votre niveau puis mélangez.</h3>
                    <p className="mt-3 max-w-sm text-sm leading-6 text-slate-300">
                      Le chrono démarre au premier déplacement. Les records sont sauvegardés par niveau.
                    </p>
                    <PrimaryButton onClick={() => startLevel()} className="mt-6">
                      Mélanger le plateau
                    </PrimaryButton>
                  </div>
                )}

                {solved && (
                  <div className="victory-overlay absolute inset-0 z-20 flex flex-col items-center justify-center bg-slate-950/84 px-8 text-center backdrop-blur-md">
                    <p className="text-sm font-bold uppercase tracking-[0.32em] text-emerald-200">
                      {dailyKey ? 'Défi du jour réussi' : 'Niveau résolu'}
                    </p>
                    <h3 className="mt-3 text-4xl font-black text-white">Excellent travail</h3>
                    <p className="mt-3 text-slate-300">
                      {moves} coups en <span className="font-mono text-white">{formatTime(elapsed)}</span>
                    </p>
                    <p className="mt-2 text-sm font-bold text-amber-200">
                      {solvedMedal ? medalLabel(solvedMedal) : 'Pas de médaille cette fois'}
                    </p>
                    <p className="mt-1 text-xs text-slate-300">{nextObjective}</p>
                    <div className="mt-6 flex flex-wrap justify-center gap-3">
                      <PrimaryButton onClick={replayCurrent}>Rejouer</PrimaryButton>
                      {levelIndex < LEVELS.length - 1 && <SecondaryButton onClick={goNextLevel}>Niveau suivant</SecondaryButton>}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </section>

          <aside className="order-3 space-y-4">
            <Panel title="Niveaux">
              <div className="space-y-2">
                {LEVELS.map((item, index) => (
                  <button
                    key={item.id}
                    onClick={() => selectLevel(index)}
                    className={`level-row w-full rounded-2xl border px-4 py-3 text-left transition ${
                      index === levelIndex
                        ? 'border-white/35 bg-white/14 text-white'
                        : 'border-white/10 bg-white/[0.04] text-slate-300 hover:bg-white/[0.08]'
                    }`}
                  >
                    <span className="flex items-center justify-between gap-3">
                      <span>
                        <span className="block text-xs font-bold uppercase tracking-[0.22em] text-slate-400">{item.label}</span>
                        <span className="mt-1 block font-bold">{item.name}</span>
                      </span>
                      <span className="font-mono text-xs" style={{ color: item.accent }}>
                        par {item.par}
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            </Panel>

            <Panel title="Défi du jour">
              <p className="text-sm leading-6 text-slate-300">
                Le défi du <span data-daily-date className="font-semibold text-white">{formatDateLabel(todayKey)}</span> ·{' '}
                {dailyLevel.name}
              </p>
              {todayDailyResult ? (
                <p className="mt-2 text-sm leading-6 text-emerald-200">
                  Défi du jour réussi : {todayDailyResult.moves} coups en {formatTime(todayDailyResult.time)} ·{' '}
                  {medalLabel(todayDailyResult.medal)}
                </p>
              ) : (
                <p className="mt-2 text-xs leading-5 text-slate-400">
                  Un plateau identique pour tout le monde aujourd'hui, déterminé par la date.
                </p>
              )}
              {streak > 0 && (
                <p className="mt-2 text-xs font-semibold text-cyan-100">
                  Série : {streak} jour{streak > 1 ? 's' : ''}
                </p>
              )}
              <PrimaryButton onClick={startDaily} className="mt-4 w-full">
                {todayDailyResult ? 'Refaire le défi' : 'Lancer le défi du jour'}
              </PrimaryButton>
            </Panel>

            <Panel title="Record">
              {best ? (
                <div className="grid grid-cols-2 gap-3">
                  <Metric label="Meilleurs coups" value={String(best.moves)} />
                  <Metric label="Meilleur temps" value={formatTime(best.time)} mono />
                </div>
              ) : (
                <p className="text-sm leading-6 text-slate-300">Résolvez ce niveau pour enregistrer un record local.</p>
              )}
            </Panel>

            <Panel title="Statistiques">
              <div className="grid grid-cols-2 gap-3">
                <Metric label="Résolus" value={String(levelStats?.solved ?? 0)} />
                <Metric label="Temps cumulé" value={formatTime(levelStats?.totalTime ?? 0)} mono />
              </div>
              {levelStats?.bestMedal && (
                <p className="mt-3 text-xs text-slate-300">
                  Meilleure médaille sur ce niveau : {medalLabel(levelStats.bestMedal)} ({medalShort(levelStats.bestMedal)}).
                </p>
              )}
            </Panel>

            <Panel title="Médailles">
              <p className="text-xs leading-5 text-slate-400">Selon le nombre de coups sur ce niveau :</p>
              <ul className="mt-2 space-y-1 text-sm text-slate-200">
                <li>
                  <span className="font-bold text-amber-200">Or</span> : {level.medals.gold} coups ou moins
                </li>
                <li>
                  <span className="font-bold text-slate-200">Argent</span> : {level.medals.silver} coups ou moins
                </li>
                <li>
                  <span className="font-bold text-orange-300">Bronze</span> : {level.medals.bronze} coups ou moins
                </li>
              </ul>
            </Panel>
          </aside>
        </section>

        <footer className="pb-2 pt-6 text-center text-xs leading-5 text-slate-500">
          Créateur de l'app : <span className="text-slate-300">Hylst - Geoffroy avec l'aide d'une IA · Graphismes générés par IA</span>
        </footer>
      </div>
    </main>
  );
}

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-[1.5rem] border border-white/10 bg-white/[0.06] p-4 shadow-2xl shadow-black/20 backdrop-blur-xl">
      <h2 className="mb-4 text-xs font-bold uppercase tracking-[0.25em] text-slate-400">{title}</h2>
      {children}
    </section>
  );
}

function Metric({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <div data-metric={label} className="rounded-2xl border border-white/10 bg-slate-950/40 px-3 py-3 text-center">
      <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500">{label}</p>
      <p className={`mt-1 text-lg font-black text-white ${mono ? 'font-mono tabular-nums' : ''}`}>{value}</p>
    </div>
  );
}

function PrimaryButton({ children, onClick, className = '' }: { children: ReactNode; onClick: () => void; className?: string }) {
  return (
    <button
      onClick={onClick}
      className={`rounded-2xl bg-white px-5 py-3 text-sm font-black uppercase tracking-[0.18em] text-slate-950 shadow-xl shadow-white/10 transition hover:-translate-y-0.5 hover:bg-cyan-100 active:translate-y-0 ${className}`}
    >
      {children}
    </button>
  );
}

function SecondaryButton({ children, onClick, disabled = false }: { children: ReactNode; onClick: () => void; disabled?: boolean }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="rounded-2xl border border-white/15 bg-white/[0.07] px-5 py-3 text-sm font-black uppercase tracking-[0.18em] text-white transition hover:-translate-y-0.5 hover:bg-white/[0.12] active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-35"
    >
      {children}
    </button>
  );
}

function ActionButton({ children, onClick, active }: { children: ReactNode; onClick: () => void; active?: boolean }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className={`rounded-full border px-4 py-2 text-xs font-bold uppercase tracking-[0.18em] backdrop-blur transition hover:-translate-y-0.5 ${
        active ? 'border-cyan-200/50 bg-cyan-300/15 text-cyan-100' : 'border-white/10 bg-white/[0.05] text-slate-300'
      }`}
    >
      {children}
    </button>
  );
}

declare global {
  interface Window {
    webkitAudioContext?: typeof AudioContext;
    __taquinDebug?: {
      prepareSolve: (initialMoves?: number) => void;
    };
  }
}