import { motion } from 'framer-motion';
import { useMarginaliaStore } from '../store/useMarginaliaStore.js';

export default function WaxSealStamp({ resolvedByName, onToggle, disabled }) {
  const reducedMotion = useMarginaliaStore((s) => s.reducedMotion);

  return (
    <motion.button
      type="button"
      disabled={disabled}
      onClick={(e) => {
        e.stopPropagation();
        if (!disabled) onToggle?.();
      }}
      initial={reducedMotion ? { opacity: 1 } : { scale: 1.9, opacity: 0, rotate: -22 }}
      animate={{ scale: 1, opacity: 1, rotate: -8 }}
      exit={reducedMotion ? { opacity: 0 } : { scale: 0.6, opacity: 0 }}
      transition={reducedMotion ? { duration: 0 } : { type: 'spring', stiffness: 420, damping: 20 }}
      title={
        resolvedByName
          ? `Resolved by ${resolvedByName} (click to unseal)`
          : 'Resolved (click to unseal)'
      }
      className="relative w-12 h-12 shrink-0 flex items-center justify-center cursor-pointer disabled:cursor-default group"
    >
      <svg viewBox="0 0 64 64" className="w-12 h-12 drop-shadow-md">
        {/* Scalloped Wax Edge */}
        <path
          d="M32 3 L37 7 L43 5 L46 11 L52 12 L52 18 L58 21 L55 27 L60 32 L55 37 L58 43 L52 46 L52 52 L46 53 L43 59 L37 57 L32 61 L27 57 L21 59 L18 53 L12 52 L12 46 L6 43 L9 37 L4 32 L9 27 L6 21 L12 18 L12 12 L18 11 L21 5 L27 7 Z"
          fill="#9E3B2E"
          stroke="#6E2219"
          strokeWidth="1.5"
        />
        {/* Inner Embossed Ring */}
        <circle
          cx="32"
          cy="32"
          r="20"
          fill="#862D22"
          stroke="#C9A227"
          strokeWidth="1.3"
          strokeDasharray="2 1.5"
        />
        {/* Embossed Check / Quill Emblem */}
        <path
          d="M23 33 L29 39 L41 25"
          fill="none"
          stroke="#F7E8B5"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <text
          x="32"
          y="49"
          textAnchor="middle"
          fontSize="6.2"
          fontWeight="700"
          fill="#F7E8B5"
          letterSpacing="0.8"
          fontFamily="EB Garamond, serif"
        >
          RESOLVED
        </text>
      </svg>
    </motion.button>
  );
}
