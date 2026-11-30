import { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowLeft, Settings, Volume2 } from 'lucide-react';
import { type DictionaryStats } from '../engine/dictionary';
import {
  type AppSettings,
  type GameMode,
  type GamePhase,
  type PlayerStats,
  type RoundHistoryEntry,
  type SavedPuzzle,
} from '../engine/storage';
import { GameArena } from './GameArena';

interface GamePageProps {
  initialMode: GameMode;
  settings: AppSettings;
  onToggleSound: () => void;
  onOpenSettings: () => void;
  onChangeTimeLimit: (seconds: number, phase?: GamePhase) => void;
  dictStats: DictionaryStats;
  stats: PlayerStats;
  pendingPuzzle: SavedPuzzle | null;
  onClearPendingPuzzle: () => void;
  onSavePuzzle: (puzzle: SavedPuzzle) => void;
  onRecordSurvivalBest: (roundsCleared: number) => void;
  onRecordDueloFinalWin: (won: boolean) => void;
  onRecordRound: (entry: RoundHistoryEntry) => void;
  onRecordMatchEnd: (outcome: 'win' | 'loss' | 'draw' | 'solo') => void;
  onBackToLobby: () => void;
}

const STAGE_AMBIENT_MOTES = [
  { id: 'm1', text: '100', x: '4%', y: '18%', dur: 7.2, kind: 'cyan' },
  { id: 'm2', text: 'A', x: '94%', y: '22%', dur: 6.4, kind: 'amber' },
  { id: 'm3', text: '×', x: '6%', y: '56%', dur: 8.1, kind: 'slate' },
  { id: 'm4', text: '75', x: '93%', y: '60%', dur: 7.6, kind: 'cyan' },
  { id: 'm5', text: 'L', x: '5%', y: '84%', dur: 6.8, kind: 'amber' },
  { id: 'm6', text: '=', x: '94%', y: '86%', dur: 7.9, kind: 'slate' },
];

export function GamePage({
  initialMode,
  settings,
  onToggleSound,
  onOpenSettings,
  onChangeTimeLimit,
  dictStats,
  stats,
  pendingPuzzle,
  onClearPendingPuzzle,
  onSavePuzzle,
  onRecordSurvivalBest,
  onRecordDueloFinalWin,
  onRecordRound,
  onRecordMatchEnd,
  onBackToLobby,
}: GamePageProps) {
  const prefersReducedMotion = useReducedMotion();
  const [confirmExitOpen, setConfirmExitOpen] = useState(false);

  return (
    <motion.div
      key="dedicated-game-page"
      initial="hidden"
      animate="visible"
      exit="exit"
      variants={{
        hidden: { opacity: 0 },
        visible: {
          opacity: 1,
          transition: { duration: 0.35, when: 'beforeChildren' },
        },
        exit: {
          opacity: 0,
          transition: { duration: 0.42, ease: [0.4, 0, 0.2, 1] },
        },
      }}
      className={`relative min-h-screen flex flex-col bg-[#050A14] overflow-hidden studio-theme-${settings.studioTheme}`}
    >
      {/* Over-decorated studio backdrop: perspective floor grid + sweeping overhead spotlight cones */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 studio-floor-grid opacity-45"
      />

      <motion.div
        aria-hidden="true"
        initial={{ opacity: 0, scale: 0.85 }}
        animate={
          prefersReducedMotion
            ? { opacity: 0.22, scale: 1 }
            : {
                opacity: [0.16, 0.28, 0.16],
                rotate: [-14, 10, -14],
                scale: 1,
              }
        }
        transition={{
          opacity: { duration: 5.5, repeat: Infinity, ease: 'easeInOut' },
          rotate: { duration: 11, repeat: Infinity, ease: 'easeInOut' },
          scale: { duration: 0.7 },
        }}
        className="pointer-events-none fixed -top-1/3 left-[10%] w-[48vw] h-[125vh] origin-top bg-gradient-to-b from-cyan-400/20 via-cyan-500/5 to-transparent blur-3xl"
      />

      <motion.div
        aria-hidden="true"
        initial={{ opacity: 0, scale: 0.85 }}
        animate={
          prefersReducedMotion
            ? { opacity: 0.2, scale: 1 }
            : {
                opacity: [0.14, 0.25, 0.14],
                rotate: [14, -10, 14],
                scale: 1,
              }
        }
        transition={{
          opacity: { duration: 6.2, repeat: Infinity, ease: 'easeInOut' },
          rotate: { duration: 12, repeat: Infinity, ease: 'easeInOut' },
          scale: { duration: 0.7 },
        }}
        className="pointer-events-none fixed -top-1/3 right-[10%] w-[46vw] h-[125vh] origin-top bg-gradient-to-b from-amber-400/20 via-amber-500/5 to-transparent blur-3xl"
      />

      {/* Ambient radial studio glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_top,rgba(14,116,144,0.22)_0%,transparent_55%),radial-gradient(ellipse_at_bottom,rgba(217,119,6,0.14)_0%,transparent_52%)]"
      />

      {/* Ambient drifting stage motes */}
      {!prefersReducedMotion && (
        <div aria-hidden="true" className="pointer-events-none fixed inset-0 hidden xl:block">
          {STAGE_AMBIENT_MOTES.map((m) => (
            <motion.div
              key={m.id}
              style={{ left: m.x, top: m.y }}
              animate={{
                y: [0, -14, 0],
                opacity: [0.16, 0.34, 0.16],
                rotate: [-4, 5, -4],
              }}
              transition={{ duration: m.dur, repeat: Infinity, ease: 'easeInOut' }}
              className={`absolute -translate-x-1/2 -translate-y-1/2 w-10 h-10 rounded-xl border flex items-center justify-center font-mono font-black text-xs ${
                m.kind === 'cyan'
                  ? 'border-cyan-400/20 bg-cyan-950/30 text-cyan-300/45'
                  : m.kind === 'amber'
                    ? 'border-amber-400/20 bg-amber-950/30 text-amber-300/45'
                    : 'border-white/10 bg-slate-900/30 text-slate-400/40'
              }`}
            >
              {m.text}
            </motion.div>
          ))}
        </div>
      )}

      {/* Ornamental 4-Corner Broadcast Frame Brackets */}
      <motion.div
        aria-hidden="true"
        variants={{
          hidden: { opacity: 0, scale: 1.06 },
          visible: { opacity: 1, scale: 1, transition: { duration: 0.45 } },
          exit: { opacity: 0, scale: 1.05, transition: { duration: 0.25 } },
        }}
        className="pointer-events-none fixed inset-3 z-20 hidden sm:block"
      >
        <span className="absolute top-0 left-0 w-7 h-7 border-t-2 border-l-2 border-cyan-400/40 rounded-tl-xl" />
        <span className="absolute top-0 right-0 w-7 h-7 border-t-2 border-r-2 border-amber-400/40 rounded-tr-xl" />
        <span className="absolute bottom-0 left-0 w-7 h-7 border-b-2 border-l-2 border-amber-400/40 rounded-bl-xl" />
        <span className="absolute bottom-0 right-0 w-7 h-7 border-b-2 border-r-2 border-cyan-400/40 rounded-br-xl" />
      </motion.div>

      {/* Top Studio Broadcast Stage Bar — Horizontal curtain-scale entrance */}
      <motion.header
        variants={{
          hidden: { opacity: 0, y: -42, scaleX: 0.78 },
          visible: {
            opacity: 1,
            y: 0,
            scaleX: 1,
            transition: { type: 'spring', stiffness: 250, damping: 21 },
          },
          exit: {
            opacity: 0,
            y: -52,
            scaleX: 0.85,
            transition: { duration: 0.3, ease: [0.4, 0, 0.2, 1] },
          },
        }}
        className="sticky top-0 z-30 h-16 bg-[#070E1D]/90 backdrop-blur-md border-b border-cyan-500/30 px-4"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-amber-400/60 to-transparent"
        />

        <div className="max-w-6xl mx-auto h-full flex items-center justify-between gap-4">
          {/* Back to Lobby button */}
          <div className="relative flex items-center gap-2 shrink-0">
            {confirmExitOpen ? (
              <div className="flex items-center gap-1.5 bg-slate-900 border border-rose-500/50 rounded-xl p-1">
                <button
                  type="button"
                  onClick={() => {
                    setConfirmExitOpen(false);
                    onBackToLobby();
                  }}
                  className="min-h-[36px] px-3 rounded-lg bg-rose-500 hover:bg-rose-400 text-slate-950 font-bold text-xs cursor-pointer"
                >
                  Confirmar salida
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmExitOpen(false)}
                  className="min-h-[36px] px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs cursor-pointer"
                >
                  Cancelar
                </button>
              </div>
            ) : (
              <motion.button
                type="button"
                whileHover={{ x: -2 }}
                whileTap={{ scale: 0.94 }}
                onClick={() => {
                  if (settings.confirmBeforeExitGame) {
                    setConfirmExitOpen(true);
                  } else {
                    onBackToLobby();
                  }
                }}
                className="inline-flex items-center gap-2 min-h-[42px] px-3.5 py-2 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-slate-700/80 text-slate-200 hover:text-white text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4 text-cyan-400" />
                <span>Volver al menú</span>
              </motion.button>
            )}
          </div>

          {/* Centered Broadcast Stage Wordmark */}
          <div className="relative overflow-hidden flex items-center gap-2.5 px-4 py-1.5 rounded-xl bg-slate-950/90 border border-white/15 shadow-[0_0_24px_rgba(34,211,238,0.16)]">
            {!prefersReducedMotion && (
              <motion.span
                aria-hidden="true"
                animate={{ x: ['-140%', '220%'] }}
                transition={{
                  duration: 2.6,
                  repeat: Infinity,
                  repeatDelay: 2,
                  ease: 'easeInOut',
                }}
                className="pointer-events-none absolute inset-y-0 w-10 -skew-x-20 bg-gradient-to-r from-transparent via-white/25 to-transparent"
              />
            )}
            <span className="font-display font-black text-base sm:text-lg tracking-tight bg-gradient-to-r from-cyan-300 via-white to-amber-300 bg-clip-text text-transparent whitespace-nowrap">
              Cifras y Letras · Plató
            </span>
          </div>

          {/* Right Controls: Sound & Settings */}
          <div className="flex items-center gap-2 shrink-0">
            <motion.button
              type="button"
              whileHover={{ scale: 1.06 }}
              whileTap={{ scale: 0.92 }}
              onClick={onToggleSound}
              className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl bg-slate-900 hover:bg-slate-800 border border-amber-500/40 text-amber-400 transition-colors cursor-pointer"
              aria-label="Sonido siempre activado (ajustar volumen)"
              title="Sonido siempre activado · Ajustar volumen"
            >
              <Volume2 className="w-4 h-4" />
            </motion.button>
            <motion.button
              type="button"
              whileHover={{ scale: 1.06, rotate: 20 }}
              whileTap={{ scale: 0.92 }}
              onClick={onOpenSettings}
              className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700/80 text-slate-200 transition-colors cursor-pointer"
              aria-label="Abrir ajustes"
              title="Ajustes del Plató y PWA"
            >
              <Settings className="w-4 h-4" />
            </motion.button>
          </div>
        </div>
      </motion.header>

      {/* Main Dedicated Game Stage */}
      <main className="relative z-10 flex-1 px-3 sm:px-6 py-5 sm:py-7">
        <GameArena
          initialMode={initialMode}
          settings={settings}
          onChangeTimeLimit={onChangeTimeLimit}
          dictStats={dictStats}
          stats={stats}
          pendingPuzzle={pendingPuzzle}
          onClearPendingPuzzle={onClearPendingPuzzle}
          onSavePuzzle={onSavePuzzle}
          onRecordSurvivalBest={onRecordSurvivalBest}
          onRecordDueloFinalWin={onRecordDueloFinalWin}
          onRecordRound={onRecordRound}
          onRecordMatchEnd={onRecordMatchEnd}
        />
      </main>
    </motion.div>
  );
}
