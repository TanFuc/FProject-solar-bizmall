import React, { useId } from 'react';

interface SolarAiOrbIconProps {
  size?: number;
  className?: string;
  animated?: boolean;
}

/**
 * Signature BM SOLAR AI Orb Icon — sapphire energy sphere ringed by a warm solar orbit
 * and a precision 4-point AI spark. Pure vector SVG, crisp at every DPI.
 */
export function SolarAiOrbIcon({
  size = 28,
  className = '',
  animated = true,
}: SolarAiOrbIconProps) {
  const uid = useId().replace(/:/g, '');
  const orbGradId = `bms-orb-${uid}`;
  const arcGradId = `bms-arc-${uid}`;
  const sparkGradId = `bms-spark-${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`solar-ai-orb-svg ${animated ? 'is-animated' : ''} ${className}`}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={orbGradId} cx="32%" cy="26%" r="76%">
          <stop offset="0%" stopColor="#3b9eff" />
          <stop offset="48%" stopColor="#0d4ea6" />
          <stop offset="100%" stopColor="#071e42" />
        </radialGradient>
        <linearGradient id={arcGradId} x1="4" y1="34" x2="36" y2="6" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ff6b19" />
          <stop offset="55%" stopColor="#ffae42" />
          <stop offset="100%" stopColor="#fff3d6" />
        </linearGradient>
        <linearGradient id={sparkGradId} x1="12" y1="10" x2="28" y2="30" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="100%" stopColor="#ffd9b3" />
        </linearGradient>
      </defs>

      {/* Core sapphire orb */}
      <circle cx="20" cy="20" r="15.5" fill={`url(#${orbGradId})`} />

      {/* Subtle glass highlight on upper-left */}
      <ellipse cx="15" cy="12.5" rx="6.2" ry="3.2" transform="rotate(-24 15 12.5)" fill="#ffffff" fillOpacity="0.22" />

      {/* Orbital solar ring */}
      <g className="solar-ai-orbit-ring">
        <path
          d="M5.5 24.5C3.5 18.2 7.4 10.6 14.8 7.4C22.2 4.2 30.8 6.4 34.4 12.2"
          stroke={`url(#${arcGradId})`}
          strokeWidth="2.1"
          strokeLinecap="round"
        />
        <circle cx="34.2" cy="12.2" r="2.2" fill="#ff8c42" />
      </g>

      {/* Precision 4-point AI primary spark */}
      <path
        d="M20 10.8L21.95 17.05L28.2 19L21.95 20.95L20 27.2L18.05 20.95L11.8 19L18.05 17.05L20 10.8Z"
        fill={`url(#${sparkGradId})`}
      />

      {/* Companion micro spark */}
      <path
        d="M27.6 23.4L28.35 25.65L30.6 26.4L28.35 27.15L27.6 29.4L26.85 27.15L24.6 26.4L26.85 25.65L27.6 23.4Z"
        fill="#ffbe76"
      />
    </svg>
  );
}
