import React, { useRef, useState } from 'react';

interface VirtualJoystickProps {
  onChange: (x: number, y: number) => void;
}

export const VirtualJoystick: React.FC<VirtualJoystickProps> = ({ onChange }) => {
  const baseRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const [knob, setKnob] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  const maxRadius = 34;

  const updateFromClient = (clientX: number, clientY: number) => {
    const el = baseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxRadius) {
      dx = (dx / dist) * maxRadius;
      dy = (dy / dist) * maxRadius;
    }
    setKnob({ x: dx, y: dy });
    onChange(dx / maxRadius, dy / maxRadius);
  };

  const resetStick = () => {
    pointerIdRef.current = null;
    setKnob({ x: 0, y: 0 });
    onChange(0, 0);
  };

  return (
    <div
      ref={baseRef}
      role="slider"
      aria-label="Movement Joystick"
      aria-valuetext={`${Math.round(knob.x)}, ${Math.round(knob.y)}`}
      tabIndex={-1}
      onPointerDown={(e) => {
        e.stopPropagation();
        e.preventDefault();
        pointerIdRef.current = e.pointerId;
        try {
          if (e.currentTarget.isConnected) {
            e.currentTarget.setPointerCapture(e.pointerId);
          }
        } catch {
          // ignore InvalidStateError for synthetic or inactive pointers
        }
        updateFromClient(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;
        e.stopPropagation();
        updateFromClient(e.clientX, e.clientY);
      }}
      onPointerUp={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;
        e.stopPropagation();
        resetStick();
      }}
      onPointerCancel={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;
        resetStick();
      }}
      className="relative w-24 h-24 touch-none select-none flex items-center justify-center cursor-grab active:cursor-grabbing"
    >
      {/* Pixelated Octagonal Pad Base */}
      <svg
        viewBox="0 0 24 24"
        shapeRendering="crispEdges"
        className="pixelated absolute inset-0 w-full h-full pointer-events-none drop-shadow-[0_4px_0_rgba(2,6,23,0.9)]"
        aria-hidden="true"
      >
        {/* Outer pixel rim */}
        <path
          d="M7 0h10v1h3v1h2v2h1v3h1v10h-1v3h-1v2h-2v1h-3v1H7v-1H4v-1H2v-2H1v-3H0V7h1V4h1V2h2V1h3z"
          fill="#020617"
        />
        {/* Slate pixel bevel */}
        <path
          d="M7 1h10v1h3v2h2v3h1v10h-1v3h-2v2h-3v1H7v-1H4v-2H2v-3H1V7h1V4h2V2h3z"
          fill="#475569"
        />
        {/* Inner dark deck */}
        <path
          d="M7 2h10v1h2v2h2v2h1v10h-1v2h-2v2h-2v1H7v-1H5v-2H3v-2H2V7h1V5h2V3h2z"
          fill="#090d16"
          fillOpacity="0.92"
        />
        {/* Pixelated crosshair axes */}
        <rect x="11" y="4" width="2" height="1" fill="#334155" />
        <rect x="11" y="19" width="2" height="1" fill="#334155" />
        <rect x="4" y="11" width="1" height="2" fill="#334155" />
        <rect x="19" y="11" width="1" height="2" fill="#334155" />
        <rect x="11" y="6" width="2" height="12" fill="#1e293b" />
        <rect x="6" y="11" width="12" height="2" fill="#1e293b" />
        {/* Center pixel dot */}
        <rect x="11" y="11" width="2" height="2" fill="#475569" />
      </svg>

      {/* Pixelated Movable Red Thumb Knob */}
      <svg
        viewBox="0 0 12 12"
        shapeRendering="crispEdges"
        className="pixelated relative z-10 w-10 h-10 pointer-events-none drop-shadow-[0_3px_0_rgba(69,10,10,0.9)]"
        style={{
          transform: `translate3d(${Math.round(knob.x)}px, ${Math.round(knob.y)}px, 0)`,
        }}
        aria-hidden="true"
      >
        {/* Black pixel outline */}
        <path d="M4 0h4v1h2v1h1v2h1v4h-1v2h-1v1H8v1H4v-1H2v-1H1V8H0V4h1V2h1V1h2z" fill="#090d16" />
        {/* Bright top highlight rim */}
        <path d="M4 1h4v1h2v2h1v4h-1v2H8v1H4v-1H2V8H1V4h1V2h2z" fill="#fca5a5" />
        {/* Core crimson body */}
        <path d="M4 2h4v1h2v5H9v1H8v1H4V9H3V8H2V3h2z" fill="#dc2626" />
        {/* Bottom-right shade */}
        <rect x="8" y="6" width="2" height="2" fill="#991b1b" />
        <rect x="4" y="9" width="4" height="1" fill="#991b1b" />
        {/* Top-left shine */}
        <rect x="4" y="3" width="2" height="1" fill="#fecaca" />
        <rect x="3" y="4" width="1" height="1" fill="#fecaca" />
      </svg>
    </div>
  );
};
