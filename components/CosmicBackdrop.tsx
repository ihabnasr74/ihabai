'use client';

import React from 'react';
import { motion, useReducedMotion } from 'motion/react';

const FLOATING_PARTICLES = [
  { id: 'p1', left: '14%', top: '20%', size: 3, color: '#22D3EE', delay: 0, dur: 9 },
  { id: 'p2', left: '26%', top: '68%', size: 2.5, color: '#A855F7', delay: 1.2, dur: 11 },
  { id: 'p3', left: '72%', top: '18%', size: 3, color: '#EC4899', delay: 0.6, dur: 10 },
  { id: 'p4', left: '84%', top: '62%', size: 2.5, color: '#38BDF8', delay: 1.8, dur: 12 },
  { id: 'p5', left: '48%', top: '12%', size: 2, color: '#F5F7FF', delay: 0.3, dur: 8.5 },
  { id: 'p6', left: '61%', top: '76%', size: 3, color: '#C084FC', delay: 2.1, dur: 10.5 },
  { id: 'p7', left: '35%', top: '34%', size: 2, color: '#22D3EE', delay: 1.5, dur: 9.5 },
  { id: 'p8', left: '89%', top: '32%', size: 2, color: '#F472B6', delay: 0.9, dur: 11.5 },
];

export function CosmicBackdrop() {
  const prefersReducedMotion = useReducedMotion();

  return (
    <div
      className="pointer-events-none fixed inset-0 overflow-hidden z-0"
      aria-hidden="true"
    >
      {/* Deep midnight navy atmospheric base gradients */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 80% 55% at 55% 18%, rgba(76, 29, 149, 0.34) 0%, rgba(30, 27, 75, 0.22) 42%, rgba(6, 7, 20, 0) 75%)',
        }}
      />
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 65% 45% at 85% 32%, rgba(236, 72, 153, 0.16) 0%, rgba(59, 130, 246, 0.1) 45%, transparent 75%)',
        }}
      />
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 75% 42% at 52% 96%, rgba(124, 58, 237, 0.28) 0%, rgba(34, 211, 238, 0.12) 46%, transparent 78%)',
        }}
      />

      {/* Sweeping neon ribbon waves inspired by OrionAI */}
      <motion.svg
        viewBox="0 0 1440 900"
        fill="none"
        preserveAspectRatio="none"
        className="absolute inset-0 w-full h-full opacity-55"
        animate={
          prefersReducedMotion
            ? undefined
            : {
                opacity: [0.46, 0.62, 0.46],
              }
        }
        transition={{ duration: 10, repeat: Infinity, ease: 'easeInOut' }}
      >
        <defs>
          <linearGradient id="ihab-wave-top" x1="0%" y1="30%" x2="100%" y2="55%">
            <stop offset="0%" stopColor="#EC4899" stopOpacity="0.0" />
            <stop offset="22%" stopColor="#A855F7" stopOpacity="0.52" />
            <stop offset="52%" stopColor="#38BDF8" stopOpacity="0.35" />
            <stop offset="82%" stopColor="#F472B6" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#F59E0B" stopOpacity="0.0" />
          </linearGradient>
          <linearGradient id="ihab-wave-bottom" x1="0%" y1="80%" x2="100%" y2="65%">
            <stop offset="0%" stopColor="#7C3AED" stopOpacity="0.0" />
            <stop offset="30%" stopColor="#8B5CF6" stopOpacity="0.48" />
            <stop offset="60%" stopColor="#EC4899" stopOpacity="0.52" />
            <stop offset="85%" stopColor="#22D3EE" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#6366F1" stopOpacity="0.0" />
          </linearGradient>
          <filter id="ihab-wave-blur" x="-10%" y="-10%" width="120%" height="120%">
            <feGaussianBlur stdDeviation="16" />
          </filter>
        </defs>

        <path
          d="M-80 280 C 260 410, 520 110, 880 250 C 1140 350, 1290 210, 1520 120"
          stroke="url(#ihab-wave-top)"
          strokeWidth="36"
          filter="url(#ihab-wave-blur)"
        />
        <path
          d="M-80 280 C 260 410, 520 110, 880 250 C 1140 350, 1290 210, 1520 120"
          stroke="url(#ihab-wave-top)"
          strokeWidth="2.5"
          strokeDasharray="3 8"
          opacity="0.7"
        />

        <path
          d="M-120 830 C 240 690, 560 880, 960 720 C 1200 625, 1340 730, 1540 690"
          stroke="url(#ihab-wave-bottom)"
          strokeWidth="44"
          filter="url(#ihab-wave-blur)"
        />
        <path
          d="M-120 830 C 240 690, 560 880, 960 720 C 1200 625, 1340 730, 1540 690"
          stroke="url(#ihab-wave-bottom)"
          strokeWidth="2"
          strokeDasharray="2 7"
          opacity="0.8"
        />
      </motion.svg>

      {/* Subtle ambient starlight particles */}
      {FLOATING_PARTICLES.map((pt) => (
        <motion.span
          key={pt.id}
          className="absolute rounded-full"
          style={{
            left: pt.left,
            top: pt.top,
            width: pt.size,
            height: pt.size,
            backgroundColor: pt.color,
            boxShadow: `0 0 10px ${pt.color}`,
          }}
          animate={
            prefersReducedMotion
              ? { opacity: 0.35 }
              : {
                  y: [0, -14, 0],
                  opacity: [0.22, 0.72, 0.22],
                  scale: [0.9, 1.25, 0.9],
                }
          }
          transition={{
            duration: pt.dur,
            delay: pt.delay,
            repeat: Infinity,
            ease: 'easeInOut',
          }}
        />
      ))}
    </div>
  );
}
