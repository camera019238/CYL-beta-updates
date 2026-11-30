import { motion, useReducedMotion } from 'motion/react';
import {
  Bot,
  Calculator,
  Crown,
  Flame,
  Heart,
  Play,
  Tv,
  Type,
  Users,
  Zap,
} from 'lucide-react';
import type { DictionaryStats } from '../engine/dictionary';
import type { GameMode, PlayerStats } from '../engine/storage';

interface StudioLobbyPortalProps {
  selectedMode: GameMode;
  onSelectMode: (mode: GameMode) => void;
  stats: PlayerStats;
  dictStats: DictionaryStats;
  onOpenGamePage: () => void;
}

const LOBBY_MODE_OPTIONS: {
  id: GameMode;
  label: string;
  desc: string;
  icon: typeof Tv;
}[] = [
  {
    id: 'partida',
    label: 'Partida TV',
    desc: 'Alterna rondas clásicas de Cifras y Letras al estilo del programa.',
    icon: Tv,
  },
  {
    id: 'duelo_cpu',
    label: 'Vs Máquina',
    desc: 'Compite ronda a ronda contra la CPU según tu nivel elegido.',
    icon: Bot,
  },
  {
    id: 'duelo_local',
    label: '2 Jugadores',
    desc: 'Duelo local por turnos ocultos sobre los mismos tableros.',
    icon: Users,
  },
  {
    id: 'supervivencia',
    label: 'Supervivencia',
    desc: '3 vidas iniciales, multiplicador de racha y objetivos crecientes.',
    icon: Heart,
  },
  {
    id: 'duelo_final',
    label: 'Duelo Final',
    desc: 'Desafío de 35s contra el nivel Maestro sin margen de error.',
    icon: Crown,
  },
  {
    id: 'blitz',
    label: 'Blitz 30s',
    desc: 'Contrarreloj frenético de 30 segundos por prueba con racha.',
    icon: Zap,
  },
  {
    id: 'cifras',
    label: 'Sólo Cifras',
    desc: 'Entrenamiento continuo exclusivo del tablero numérico.',
    icon: Calculator,
  },
  {
    id: 'letras',
    label: 'Sólo Letras',
    desc: 'Rondas continuas de palabras verificadas por tribunal Gemini.',
    icon: Type,
  },
];

const DECORATIVE_TILES: {
  label: string;
  kind: 'cifra' | 'letra';
  pos: string;
  rot: number;
  delay: number;
}[] = [
  { label: '100', kind: 'cifra', pos: 'top-6 left-6 sm:left-12', rot: -10, delay: 0.05 },
  { label: 'C', kind: 'letra', pos: 'top-8 right-6 sm:right-14', rot: 9, delay: 0.12 },
  { label: '75', kind: 'cifra', pos: 'bottom-7 left-8 sm:left-16', rot: 7, delay: 0.18 },
  { label: 'L', kind: 'letra', pos: 'bottom-6 right-8 sm:right-16', rot: -8, delay: 0.24 },
];

export function StudioLobbyPortal({
  selectedMode,
  onSelectMode,
  stats,
  dictStats: _dictStats,
  onOpenGamePage,
}: StudioLobbyPortalProps) {
  const prefersReducedMotion = useReducedMotion();
  const activeModeInfo =
    LOBBY_MODE_OPTIONS.find((m) => m.id === selectedMode) ?? LOBBY_MODE_OPTIONS[0];

  return (
    <motion.section
      initial="hidden"
      animate="visible"
      exit="exit"
      variants={{
        hidden: {},
        visible: {
          transition: { staggerChildren: 0.075, delayChildren: 0.04 },
        },
        exit: {
          transition: { staggerChildren: 0.05, staggerDirection: -1 },
        },
      }}
      className="w-full max-w-5xl mx-auto min-h-[calc(100vh-12rem)] flex items-center justify-center py-4 sm:py-8"
    >
      <motion.div
        variants={{
          hidden: { opacity: 0, y: 28, scale: 0.94 },
          visible: {
            opacity: 1,
            y: 0,
            scale: 1,
            transition: { type: 'spring', stiffness: 250, damping: 21 },
          },
          exit: {
            opacity: 0,
            y: -48,
            scale: 0.84,
            filter: 'blur(8px)',
            transition: { duration: 0.42, ease: [0.4, 0, 0.2, 1] },
          },
        }}
        className="relative w-full overflow-hidden rounded-3xl broadcast-card bg-gradient-to-b from-[#101F3D] via-[#0B162C] to-[#081020] border border-cyan-500/35 px-5 py-10 sm:px-10 sm:py-12 text-center flex flex-col items-center justify-center gap-6"
      >
        {/* Studio spotlight beams & radial grid */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 studio-floor-grid opacity-55"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[560px] h-[340px] rounded-full bg-[radial-gradient(circle,rgba(34,211,238,0.16)_0%,rgba(251,191,36,0.08)_42%,transparent_72%)] blur-2xl"
        />

        {/* Metallic highlight rails */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cyan-300/75 to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-amber-400/60 to-transparent"
        />

        {/* Decorative floating corner tiles */}
        {DECORATIVE_TILES.map((tile) => (
          <motion.div
            key={tile.label}
            aria-hidden="true"
            variants={{
              hidden: { opacity: 0, scale: 0.4, rotate: tile.rot * 2 },
              visible: {
                opacity: 0.85,
                scale: 1,
                rotate: tile.rot,
                transition: {
                  type: 'spring',
                  stiffness: 260,
                  damping: 18,
                  delay: tile.delay,
                },
              },
              exit: {
                opacity: 0,
                scale: 0.35,
                y: -36,
                transition: { duration: 0.32, ease: [0.4, 0, 0.2, 1] },
              },
            }}
            animate={
              prefersReducedMotion
                ? undefined
                : {
                    y: [0, -7, 0],
                    transition: {
                      duration: 3.4 + tile.delay * 3,
                      repeat: Infinity,
                      ease: 'easeInOut',
                    },
                  }
            }
            className={`hidden sm:flex absolute ${tile.pos} w-12 h-12 rounded-xl font-mono font-black text-base items-center justify-center border ${
              tile.kind === 'cifra'
                ? 'bg-cyan-950/75 border-cyan-400/45 text-cyan-200 shadow-[0_0_24px_rgba(34,211,238,0.18)]'
                : 'bg-amber-950/75 border-amber-400/45 text-amber-200 shadow-[0_0_24px_rgba(251,191,36,0.18)]'
            }`}
          >
            {tile.label}
          </motion.div>
        ))}

        {/* Flanking studio emblem + orbital frame */}
        <motion.div
          variants={{
            hidden: { opacity: 0, scale: 0.65, y: 18 },
            visible: {
              opacity: 1,
              scale: 1,
              y: 0,
              transition: { type: 'spring', stiffness: 280, damping: 18 },
            },
            exit: {
              opacity: 0,
              scale: 0.55,
              y: -34,
              transition: { duration: 0.32, ease: [0.4, 0, 0.2, 1] },
            },
          }}
          className="relative flex items-center justify-center gap-4"
        >
          <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl game-tile flex items-center justify-center font-mono font-black text-2xl sm:text-3xl text-cyan-200 -rotate-6">
            9
          </div>
          <div className="px-5 py-2.5 rounded-2xl bg-slate-950/90 border border-white/15 shadow-[0_0_32px_rgba(34,211,238,0.2)]">
            <span className="font-display font-black text-3xl sm:text-4xl tracking-tight bg-gradient-to-r from-cyan-300 via-white to-amber-300 bg-clip-text text-transparent">
              CYL2
            </span>
          </div>
          <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl game-tile-selected flex items-center justify-center font-display font-black text-2xl sm:text-3xl text-white rotate-6">
            A
          </div>
        </motion.div>

        {/* Clean Title + Unboxed Broadcast Metadata */}
        <motion.div
          variants={{
            hidden: { opacity: 0, y: 16 },
            visible: {
              opacity: 1,
              y: 0,
              transition: { type: 'spring', stiffness: 260, damping: 20 },
            },
            exit: {
              opacity: 0,
              y: -28,
              scale: 0.9,
              transition: { duration: 0.3, ease: [0.4, 0, 0.2, 1] },
            },
          }}
          className="relative z-10 space-y-2.5 max-w-2xl"
        >
          <h1 className="font-display font-black text-3xl sm:text-5xl tracking-tight text-white">
            El Plató de <span className="text-amber-400">Cifras y Letras</span>
          </h1>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-xl mx-auto">
            Elige el formato de concurso antes de entrar al estudio y afronta el
            reloj oficial.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2.5 text-xs font-mono text-slate-400 tabular-nums pt-0.5">
            <span>{stats.totalPoints} puntos acumulados</span>
            <span aria-hidden="true">·</span>
            <span>{stats.roundsPlayed} rondas</span>
            <span aria-hidden="true">·</span>
            <span>Verificación léxica por API Gemini</span>
          </div>
        </motion.div>

        {/* Pre-entry Mode Selector */}
        <motion.div
          variants={{
            hidden: { opacity: 0, y: 18, scale: 0.94 },
            visible: {
              opacity: 1,
              y: 0,
              scale: 1,
              transition: { type: 'spring', stiffness: 270, damping: 20 },
            },
            exit: {
              opacity: 0,
              y: 28,
              scale: 0.88,
              filter: 'blur(6px)',
              transition: { duration: 0.32, ease: [0.4, 0, 0.2, 1] },
            },
          }}
          className="relative z-10 w-full max-w-3xl space-y-2.5"
        >
          <div className="text-xs font-bold uppercase tracking-widest text-cyan-300 flex items-center justify-center gap-1.5">
            <Flame className="w-3.5 h-3.5 text-amber-400" />
            <span>Selecciona el modo de juego</span>
          </div>

          <div
            role="radiogroup"
            aria-label="Modo de partida antes de entrar al plató"
            className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-slate-950/75 border border-slate-800/90 p-2 rounded-2xl"
          >
            {LOBBY_MODE_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const isSelected = selectedMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() => onSelectMode(opt.id)}
                  className={`min-h-[44px] px-3 py-2 rounded-xl flex items-center justify-center gap-2 text-xs sm:text-sm font-bold whitespace-nowrap transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-gradient-to-r from-cyan-400 to-sky-400 text-slate-950 shadow-[0_0_20px_rgba(34,211,238,0.28)]'
                      : 'bg-slate-900/75 text-slate-300 hover:text-white hover:bg-slate-800/80 border border-slate-800/70'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>

          <p className="text-xs text-slate-400 min-h-[18px]">
            <span className="text-amber-300 font-semibold">
              {activeModeInfo.label}:
            </span>{' '}
            {activeModeInfo.desc}
          </p>
        </motion.div>

        {/* ONE SINGLE PRIMARY CTA BUTTON opening the dedicated Game Page */}
        <motion.div
          variants={{
            hidden: { opacity: 0, scale: 0.72, y: 20 },
            visible: {
              opacity: 1,
              scale: 1,
              y: 0,
              transition: { type: 'spring', stiffness: 300, damping: 18 },
            },
            exit: {
              opacity: 0,
              scale: 1.18,
              y: 26,
              filter: 'blur(6px)',
              transition: { duration: 0.32, ease: [0.4, 0, 0.2, 1] },
            },
          }}
          className="relative z-10 pt-1"
        >
          <motion.button
            type="button"
            onClick={onOpenGamePage}
            whileHover={{ scale: 1.05, y: -2 }}
            whileTap={{ scale: 0.95 }}
            className="group relative overflow-hidden inline-flex items-center justify-center gap-3 min-h-[58px] px-10 py-4 rounded-2xl bg-gradient-to-r from-cyan-400 via-sky-400 to-amber-400 text-slate-950 font-display font-black text-lg tracking-wide whitespace-nowrap shrink-0 shadow-[0_12px_40px_rgba(34,211,238,0.35)] cursor-pointer"
          >
            {!prefersReducedMotion && (
              <motion.span
                aria-hidden="true"
                animate={{ x: ['-160%', '240%'] }}
                transition={{
                  duration: 2.3,
                  repeat: Infinity,
                  repeatDelay: 1.4,
                  ease: 'easeInOut',
                }}
                className="pointer-events-none absolute inset-y-0 w-16 -skew-x-20 bg-gradient-to-r from-transparent via-white/45 to-transparent"
              />
            )}
            <Play className="w-5 h-5 fill-current relative z-10 transition-transform group-hover:translate-x-0.5" />
            <span className="relative z-10">Entrar al Plató</span>
          </motion.button>
        </motion.div>
      </motion.div>
    </motion.section>
  );
}
