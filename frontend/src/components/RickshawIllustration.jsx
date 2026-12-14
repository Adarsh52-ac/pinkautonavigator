export default function RickshawIllustration({ className = 'w-full max-w-md' }) {
  return (
    <svg
      viewBox="0 0 520 380"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Woman driving a PinkRide Goa auto-rickshaw"
    >
      <defs>
        <linearGradient id="skyGlow" x1="0" y1="0" x2="520" y2="380" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FCE7F3" />
          <stop offset="100%" stopColor="#EDE9FE" />
        </linearGradient>
        <linearGradient id="autoBody" x1="110" y1="140" x2="400" y2="290" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#EC4899" />
          <stop offset="100%" stopColor="#7C3AED" />
        </linearGradient>
        <linearGradient id="canopyGrad" x1="130" y1="75" x2="360" y2="170" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#4C1D95" />
          <stop offset="100%" stopColor="#7C3AED" />
        </linearGradient>
      </defs>

      {/* Soft Goa backdrop */}
      <rect width="520" height="380" rx="32" fill="url(#skyGlow)" />
      <circle cx="420" cy="78" r="36" fill="#FBCFE8" />
      <circle cx="420" cy="78" r="24" fill="#F472B6" opacity="0.55" />

      {/* Palm trees */}
      <path d="M72 290 Q78 210 64 140" stroke="#7C3AED" strokeWidth="6" strokeLinecap="round" opacity="0.35" />
      <path d="M64 140 Q32 126 18 144" stroke="#EC4899" strokeWidth="5" strokeLinecap="round" opacity="0.45" />
      <path d="M64 140 Q42 108 26 112" stroke="#7C3AED" strokeWidth="5" strokeLinecap="round" opacity="0.4" />
      <path d="M64 140 Q94 114 112 128" stroke="#EC4899" strokeWidth="5" strokeLinecap="round" opacity="0.45" />
      <path d="M64 140 Q92 142 106 162" stroke="#7C3AED" strokeWidth="5" strokeLinecap="round" opacity="0.35" />

      <path d="M452 290 Q446 225 462 170" stroke="#7C3AED" strokeWidth="5" strokeLinecap="round" opacity="0.3" />
      <path d="M462 170 Q435 156 422 170" stroke="#EC4899" strokeWidth="4" strokeLinecap="round" opacity="0.4" />
      <path d="M462 170 Q488 152 502 168" stroke="#7C3AED" strokeWidth="4" strokeLinecap="round" opacity="0.35" />

      {/* Road */}
      <rect x="24" y="294" width="472" height="22" rx="11" fill="#4C1D95" opacity="0.14" />
      <line x1="70" y1="305" x2="130" y2="305" stroke="#FFFFFF" strokeWidth="3" strokeDasharray="12 10" strokeLinecap="round" />
      <line x1="180" y1="305" x2="340" y2="305" stroke="#FFFFFF" strokeWidth="3" strokeDasharray="12 10" strokeLinecap="round" />
      <line x1="380" y1="305" x2="450" y2="305" stroke="#FFFFFF" strokeWidth="3" strokeDasharray="12 10" strokeLinecap="round" />

      {/* Auto-Rickshaw Canopy */}
      <path
        d="M148 168 L170 92 C175 78 188 72 204 72 H318 C340 72 356 86 364 108 L385 168 H148 Z"
        fill="url(#canopyGrad)"
      />
      {/* Side opening & windshield */}
      <path d="M168 168 L184 102 H265 V168 H168 Z" fill="#FFF7FC" opacity="0.92" />
      <path d="M277 102 H332 C344 102 352 110 356 122 L370 168 H277 V102 Z" fill="#FCE7F3" opacity="0.92" />

      {/* Woman Driver */}
      {/* Hair / Dupatta */}
      <circle cx="308" cy="126" r="17" fill="#31105E" />
      {/* Face */}
      <circle cx="312" cy="129" r="12" fill="#FDBA74" />
      {/* Smile */}
      <path d="M312 133 Q316 136 319 133" stroke="#7C2D12" strokeWidth="1.6" strokeLinecap="round" fill="none" />
      {/* Uniform / Kurta */}
      <path d="M294 168 C294 148 304 142 315 142 C326 142 334 150 334 168 Z" fill="#EC4899" />
      {/* Arm on handlebar */}
      <path d="M324 154 L348 164" stroke="#FDBA74" strokeWidth="6" strokeLinecap="round" />
      {/* Handlebar */}
      <path d="M346 168 L354 156 L364 158" stroke="#4C1D95" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />

      {/* Passenger seat silhouette */}
      <rect x="180" y="150" width="52" height="18" rx="6" fill="#DDD6FE" />

      {/* Auto-Rickshaw Lower Body */}
      <path
        d="M132 168 H382 C402 168 416 182 418 202 L422 246 C422 258 412 266 400 266 H138 C124 266 116 254 118 240 L126 182 C127 174 130 168 132 168 Z"
        fill="url(#autoBody)"
      />
      {/* PinkRide Goa Stripe & Badge */}
      <rect x="136" y="200" width="160" height="24" rx="12" fill="#FFFFFF" opacity="0.22" />
      <text x="152" y="216" fill="#FFFFFF" fontSize="11" fontWeight="700" fontFamily="Poppins, sans-serif">
        PINKRIDE GOA
      </text>

      {/* Headlight */}
      <circle cx="416" cy="212" r="10" fill="#FEF08A" stroke="#FFFFFF" strokeWidth="2.5" />
      <path d="M426 206 L466 196 L466 228 L426 218 Z" fill="#FEF08A" opacity="0.28" />

      {/* Front Mudguard & Wheel */}
      <path d="M352 258 C362 232 406 232 416 258" stroke="#4C1D95" strokeWidth="8" strokeLinecap="round" />
      <circle cx="384" cy="272" r="28" fill="#1F2937" />
      <circle cx="384" cy="272" r="15" fill="#FCE7F3" />
      <circle cx="384" cy="272" r="6" fill="#EC4899" />

      {/* Rear Wheel */}
      <circle cx="176" cy="272" r="28" fill="#1F2937" />
      <circle cx="176" cy="272" r="15" fill="#EDE9FE" />
      <circle cx="176" cy="272" r="6" fill="#7C3AED" />
    </svg>
  );
}
