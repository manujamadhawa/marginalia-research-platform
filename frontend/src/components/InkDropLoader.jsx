import { motion } from 'framer-motion';

export default function InkDropLoader({ label = 'Unrolling illuminated folio…' }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 gap-3">
      <div className="relative w-12 h-12 flex items-center justify-center">
        <motion.svg
          viewBox="0 0 48 48"
          className="w-12 h-12"
          initial={{ scale: 0.7, opacity: 0.6 }}
          animate={{ scale: [0.75, 1.12, 0.85], opacity: [0.6, 1, 0.7] }}
          transition={{ duration: 1.5, repeat: Infinity, ease: 'easeInOut' }}
        >
          <circle
            cx="24"
            cy="24"
            r="18"
            fill="none"
            stroke="#C9A227"
            strokeWidth="1.2"
            strokeDasharray="4 3"
          />
          <path
            d="M24 9C24 9 14 21 14 28C14 33.52 18.48 38 24 38C29.52 38 34 33.52 34 28C34 21 24 9 24 9Z"
            fill="#2B2118"
            stroke="#9E3B2E"
            strokeWidth="1.5"
          />
          <circle cx="20.5" cy="27.5" r="2.2" fill="#F7F0DE" opacity="0.45" />
        </motion.svg>
      </div>
      <p className="font-display italic text-base text-[#7A6A55]">{label}</p>
    </div>
  );
}
