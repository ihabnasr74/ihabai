'use client';

import React from 'react';
import Image from 'next/image';
import { motion, useReducedMotion } from 'motion/react';

export type OrbState = 'idle' | 'listening' | 'thinking' | 'speaking' | 'error';

interface AiOrbProps {
  state: OrbState;
  amplitude?: number;
  size?: 'compact' | 'hero' | 'voice';
  onClick?: () => void;
  ariaLabel?: string;
}

const ORB_IMAGE_SRC = '/assets/aistudio/Neon_Crystalline_Ribbon_Orb_04c411a1.png';

export function AiOrb({
  state,
  amplitude = 0,
  size = 'hero',
  onClick,
  ariaLabel = 'IHAB AI Crystal Orb',
}: AiOrbProps) {
  const prefersReducedMotion = useReducedMotion();
  const clampedAmp = Math.max(0, Math.min(1, amplitude));

  const dimensions =
    size === 'compact'
      ? 'w-10 h-10'
      : size === 'voice'
        ? 'w-60 h-60 sm:w-72 sm:h-72'
        : 'w-44 h-44 sm:w-52 sm:h-52';

  const coreDimensions =
    size === 'compact'
      ? 'w-8 h-8'
      : size === 'voice'
        ? 'w-48 h-48 sm:w-56 sm:h-56'
        : 'w-36 h-36 sm:w-44 sm:h-44';

  const reactiveScale =
    prefersReducedMotion
      ? 1
      : state === 'listening'
        ? 1 + clampedAmp * 0.14
        : state === 'speaking'
          ? 1 + clampedAmp * 0.2
          : state === 'thinking'
            ? 1.04
            : state === 'error'
              ? 0.98
              : 1;

  const ribbonDuration =
    state === 'thinking' ? 6 : state === 'speaking' ? 9 : state === 'listening' ? 12 : 24;

  const auraGradient =
    state === 'error'
      ? 'radial-gradient(circle, rgba(239,68,68,0.52) 0%, rgba(236,72,153,0.22) 52%, transparent 76%)'
      : state === 'listening'
        ? 'radial-gradient(circle, rgba(34,211,238,0.58) 0%, rgba(59,130,246,0.34) 48%, rgba(139,92,246,0.12) 72%, transparent 86%)'
        : state === 'speaking'
          ? 'radial-gradient(circle, rgba(236,72,153,0.52) 0%, rgba(139,92,246,0.44) 45%, rgba(34,211,238,0.26) 68%, transparent 84%)'
          : state === 'thinking'
            ? 'radial-gradient(circle, rgba(168,85,247,0.58) 0%, rgba(59,130,246,0.35) 50%, transparent 82%)'
            : 'radial-gradient(circle, rgba(139,92,246,0.42) 0%, rgba(56,189,248,0.24) 48%, rgba(236,72,153,0.14) 68%, transparent 84%)';

  const coreContent = (
    <div
      data-testid="ihab-ai-orb"
      data-orb-state={state}
      className={`relative flex items-center justify-center select-none ${dimensions}`}
    >
      {/* External soft neon atmosphere glow */}
      <motion.div
        aria-hidden="true"
        animate={
          prefersReducedMotion
            ? { opacity: 0.45, scale: 1 }
            : {
                scale: [reactiveScale * 0.96, reactiveScale * 1.1, reactiveScale * 0.96],
                opacity:
                  state === 'idle'
                    ? [0.45, 0.68, 0.45]
                    : state === 'error'
                      ? [0.5, 0.85, 0.5]
                      : [0.6, 0.92, 0.6],
              }
        }
        transition={{
          duration: state === 'thinking' ? 1.5 : state === 'error' ? 1.2 : 4.2,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
        className="absolute inset-0 rounded-full blur-2xl"
        style={{ background: auraGradient }}
      />

      {/* Speaking & Listening dynamic shockwave rings */}
      {size !== 'compact' && (state === 'listening' || state === 'speaking') && !prefersReducedMotion && (
        <motion.div
          aria-hidden="true"
          animate={{
            scale: [0.88, 1.24 + clampedAmp * 0.2],
            opacity: [0.65, 0],
          }}
          transition={{
            duration: state === 'speaking' ? 1.3 : 1.8,
            repeat: Infinity,
            ease: 'easeOut',
          }}
          className="absolute inset-3 rounded-full border"
          style={{
            borderColor:
              state === 'listening' ? 'rgba(34, 211, 238, 0.7)' : 'rgba(236, 72, 153, 0.65)',
          }}
        />
      )}

      {/* Outer faceted refraction orbit ring */}
      {size !== 'compact' && (
        <motion.div
          aria-hidden="true"
          animate={
            prefersReducedMotion
              ? { rotate: 0, scale: 1 }
              : {
                  rotate: 360,
                  scale: reactiveScale,
                }
          }
          transition={{
            rotate: { duration: ribbonDuration, repeat: Infinity, ease: 'linear' },
            scale: { duration: 0.16, ease: 'easeOut' },
          }}
          className="absolute inset-2 rounded-full border border-white/10"
          style={{
            borderTopColor:
              state === 'error'
                ? 'rgba(239, 68, 68, 0.85)'
                : state === 'listening'
                  ? 'rgba(34, 211, 238, 0.85)'
                  : 'rgba(168, 85, 247, 0.8)',
            borderRightColor:
              state === 'error' ? 'rgba(248, 113, 113, 0.45)' : 'rgba(56, 189, 248, 0.55)',
            borderBottomColor:
              state === 'error' ? 'rgba(239, 68, 68, 0.35)' : 'rgba(236, 72, 153, 0.55)',
          }}
        />
      )}

      {/* Main crystalline faceted ribbon sphere */}
      <motion.div
        aria-hidden="true"
        animate={
          prefersReducedMotion
            ? { y: 0, scale: 1 }
            : {
                y: size === 'compact' ? 0 : [0, -6, 0],
                scale:
                  state === 'idle'
                    ? [1, 1.025, 1]
                    : [reactiveScale * 0.98, reactiveScale * 1.04, reactiveScale * 0.98],
              }
        }
        transition={{
          y: { duration: 5.2, repeat: Infinity, ease: 'easeInOut' },
          scale: {
            duration: state === 'idle' ? 4 : 0.75,
            repeat: Infinity,
            ease: 'easeInOut',
          },
        }}
        className={`relative rounded-full flex items-center justify-center ${coreDimensions}`}
      >
        {/* Slowly rotating crystal ribbon reference sphere blended seamlessly into midnight space */}
        <motion.div
          animate={
            prefersReducedMotion
              ? { rotate: 0 }
              : {
                  rotate: state === 'thinking' ? [0, 360] : [0, 360],
                }
          }
          transition={{
            rotate: { duration: ribbonDuration, repeat: Infinity, ease: 'linear' },
          }}
          className="relative w-full h-full rounded-full overflow-hidden"
          style={{
            maskImage: 'radial-gradient(circle, black 55%, rgba(0,0,0,0.65) 64%, transparent 74%)',
            WebkitMaskImage:
              'radial-gradient(circle, black 55%, rgba(0,0,0,0.65) 64%, transparent 74%)',
          }}
        >
          <Image
            src={ORB_IMAGE_SRC}
            alt="IHAB AI Crystalline Orb"
            fill
            priority={size !== 'compact'}
            sizes={size === 'voice' ? '240px' : size === 'hero' ? '180px' : '40px'}
            referrerPolicy="no-referrer"
            className="object-cover scale-[1.24] mix-blend-screen"
          />

          {/* Crystalline prism refraction overlay matching state hue */}
          <div
            className="absolute inset-0 rounded-full pointer-events-none transition-colors duration-300"
            style={{
              background:
                state === 'error'
                  ? 'radial-gradient(circle at 40% 35%, rgba(239,68,68,0.45), rgba(153,27,27,0.35) 65%, transparent 100%)'
                  : state === 'listening'
                    ? 'radial-gradient(circle at 35% 30%, rgba(34,211,238,0.28), rgba(59,130,246,0.18) 65%, transparent 100%)'
                    : state === 'speaking'
                      ? 'radial-gradient(circle at 60% 35%, rgba(236,72,153,0.24), rgba(139,92,246,0.2) 65%, transparent 100%)'
                      : 'radial-gradient(circle at 30% 25%, rgba(255,255,255,0.16), transparent 60%)',
              mixBlendMode: 'screen',
            }}
          />
        </motion.div>

        {/* Glass facet specular rim & interwoven geometric light arc */}
        <svg
          viewBox="0 0 200 200"
          className="absolute inset-0 w-full h-full pointer-events-none"
          fill="none"
        >
          <defs>
            <linearGradient id="crystal-rim" x1="15%" y1="10%" x2="85%" y2="90%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.6" />
              <stop offset="40%" stopColor="#22D3EE" stopOpacity="0.45" />
              <stop offset="75%" stopColor="#A855F7" stopOpacity="0.4" />
              <stop offset="100%" stopColor="#EC4899" stopOpacity="0.55" />
            </linearGradient>
          </defs>
          <circle
            cx="100"
            cy="100"
            r="79"
            stroke="url(#crystal-rim)"
            strokeWidth={size === 'compact' ? '2.5' : '1.25'}
            strokeOpacity="0.7"
          />
          {size !== 'compact' && (
            <ellipse
              cx="100"
              cy="100"
              rx="76"
              ry="32"
              transform="rotate(-24 100 100)"
              stroke="rgba(255,255,255,0.28)"
              strokeWidth="1"
            />
          )}
        </svg>
      </motion.div>

      {/* Reflective floor glow beneath hero/voice orb */}
      {size !== 'compact' && (
        <div
          aria-hidden="true"
          className="absolute -bottom-3 w-3/4 h-4 rounded-full blur-xl opacity-75"
          style={{
            background:
              state === 'error'
                ? 'radial-gradient(ellipse, rgba(239,68,68,0.65) 0%, transparent 72%)'
                : state === 'listening'
                  ? 'radial-gradient(ellipse, rgba(34,211,238,0.65) 0%, rgba(139,92,246,0.3) 50%, transparent 75%)'
                  : 'radial-gradient(ellipse, rgba(217,70,239,0.58) 0%, rgba(56,189,248,0.35) 55%, transparent 78%)',
          }}
        />
      )}
    </div>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label={ariaLabel}
        className="group focus:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE] rounded-full transition-transform duration-200 hover:scale-[1.03] active:scale-[0.98]"
      >
        {coreContent}
      </button>
    );
  }

  return coreContent;
}
