import React, { useCallback, useRef, useState } from 'react';
import { BOARD_HEIGHT_U, BOARD_WIDTH_U, GK37_KEYS, GK37_KEY_MAP, KeyDef } from '../keyboard/layout';

export type KeyboardInteractionMode =
  | 'select'
  | 'paint'
  | 'erase'
  | 'eyedropper'
  | 'fill'
  | 'calibrate';

interface KeyboardCanvasProps {
  keyColors: Record<string, string>;
  onionSkinColors?: Record<string, string> | null;
  pressedKeys?: Set<string>;
  selectedKeys?: Set<string>;
  onSelectionChange?: (next: Set<string>) => void;
  interactionMode?: KeyboardInteractionMode;
  activeColor?: string;
  mirrorPaint?: boolean;
  onPaintKey?: (keyId: string, hex: string) => void;
  onEraseKey?: (keyId: string) => void;
  onEyedropKey?: (keyId: string, hex: string) => void;
  onFillKey?: (keyId: string) => void;
  onCalibrateKey?: (keyId: string) => void;
  ledMapping?: Record<string, number>;
  showCalibrationBadges?: boolean;
  highContrast?: boolean;
  interactive?: boolean;
  compact?: boolean;
  svgExternalRef?: React.MutableRefObject<SVGSVGElement | null>;
}

const UNIT = 56;
const PAD_X = 24;
const PAD_Y = 24;
const GAP = 4;

const VIEW_W = BOARD_WIDTH_U * UNIT + PAD_X * 2;
const VIEW_H = BOARD_HEIGHT_U * UNIT + PAD_Y * 2;

export const KeyboardCanvas: React.FC<KeyboardCanvasProps> = ({
  keyColors,
  onionSkinColors = null,
  pressedKeys = new Set<string>(),
  selectedKeys = new Set<string>(),
  onSelectionChange,
  interactionMode = 'select',
  activeColor = '#00E5FF',
  mirrorPaint = false,
  onPaintKey,
  onEraseKey,
  onEyedropKey,
  onFillKey,
  onCalibrateKey,
  ledMapping = {},
  showCalibrationBadges = false,
  highContrast = false,
  interactive = true,
  compact = false,
  svgExternalRef,
}) => {
  const internalRef = useRef<SVGSVGElement | null>(null);
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const [isPointerDown, setIsPointerDown] = useState(false);
  const [dragRect, setDragRect] = useState<{ x1: number; y1: number; x2: number; y2: number } | null>(
    null
  );
  const lastClickedIdxRef = useRef<number | null>(null);

  const setSvgRef = useCallback(
    (node: SVGSVGElement | null) => {
      internalRef.current = node;
      if (svgExternalRef) svgExternalRef.current = node;
    },
    [svgExternalRef]
  );

  const clientToSvgPoint = useCallback((clientX: number, clientY: number) => {
    const svg = internalRef.current;
    if (!svg) return { x: 0, y: 0 };
    const rect = svg.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * VIEW_W;
    const y = ((clientY - rect.top) / rect.height) * VIEW_H;
    return { x, y };
  }, []);

  const handleKeyPointerDown = (e: React.PointerEvent, k: KeyDef, idx: number) => {
    if (!interactive) return;
    e.stopPropagation();
    setIsPointerDown(true);

    if (interactionMode === 'calibrate') {
      onCalibrateKey?.(k.keyId);
      return;
    }
    if (interactionMode === 'eyedropper') {
      const hex = keyColors[k.keyId] || '#00E5FF';
      onEyedropKey?.(k.keyId, hex);
      return;
    }
    if (interactionMode === 'fill') {
      onFillKey?.(k.keyId);
      return;
    }
    if (interactionMode === 'paint') {
      onPaintKey?.(k.keyId, activeColor);
      return;
    }
    if (interactionMode === 'erase') {
      onEraseKey?.(k.keyId);
      return;
    }

    if (!onSelectionChange) return;
    const next = new Set(selectedKeys);
    if (e.shiftKey && lastClickedIdxRef.current !== null) {
      const start = Math.min(lastClickedIdxRef.current, idx);
      const end = Math.max(lastClickedIdxRef.current, idx);
      for (let i = start; i <= end; i++) {
        next.add(GK37_KEYS[i].keyId);
      }
      onSelectionChange(next);
      return;
    }

    if (e.ctrlKey || e.metaKey) {
      if (next.has(k.keyId)) next.delete(k.keyId);
      else next.add(k.keyId);
      lastClickedIdxRef.current = idx;
      onSelectionChange(next);
      return;
    }

    if (next.size === 1 && next.has(k.keyId)) {
      next.clear();
    } else {
      next.clear();
      next.add(k.keyId);
    }
    lastClickedIdxRef.current = idx;
    onSelectionChange(next);
  };

  const handleKeyPointerEnter = (k: KeyDef) => {
    setHoveredKey(k.keyId);
    if (!interactive || !isPointerDown) return;
    if (interactionMode === 'paint') {
      onPaintKey?.(k.keyId, activeColor);
    } else if (interactionMode === 'erase') {
      onEraseKey?.(k.keyId);
    }
  };

  const handleSvgPointerDown = (e: React.PointerEvent) => {
    if (!interactive || interactionMode !== 'select') return;
    const pt = clientToSvgPoint(e.clientX, e.clientY);
    setIsPointerDown(true);
    setDragRect({ x1: pt.x, y1: pt.y, x2: pt.x, y2: pt.y });
  };

  const handleSvgPointerMove = (e: React.PointerEvent) => {
    if (!dragRect || !isPointerDown) return;
    const pt = clientToSvgPoint(e.clientX, e.clientY);
    setDragRect((prev) => (prev ? { ...prev, x2: pt.x, y2: pt.y } : null));
  };

  const handleSvgPointerUp = (e: React.PointerEvent) => {
    if (dragRect && onSelectionChange) {
      const minX = Math.min(dragRect.x1, dragRect.x2);
      const maxX = Math.max(dragRect.x1, dragRect.x2);
      const minY = Math.min(dragRect.y1, dragRect.y2);
      const maxY = Math.max(dragRect.y1, dragRect.y2);

      if (maxX - minX > 6 || maxY - minY > 6) {
        const next = e.ctrlKey || e.metaKey ? new Set(selectedKeys) : new Set<string>();
        for (const k of GK37_KEYS) {
          const kx1 = PAD_X + k.x * UNIT;
          const ky1 = PAD_Y + k.y * UNIT;
          const kx2 = kx1 + k.w * UNIT;
          const ky2 = ky1 + k.h * UNIT;
          if (kx2 >= minX && kx1 <= maxX && ky2 >= minY && ky1 <= maxY) {
            next.add(k.keyId);
          }
        }
        onSelectionChange(next);
      }
    }
    setIsPointerDown(false);
    setDragRect(null);
  };

  const hoveredDef = hoveredKey ? GK37_KEY_MAP[hoveredKey] : null;
  const hoveredColor = hoveredKey ? keyColors[hoveredKey] || '#182032' : null;
  const hoveredLed = hoveredKey ? ledMapping[hoveredKey] : undefined;

  return (
    <div
      className={`relative w-full select-none rounded-2xl border border-slate-800/90 bg-gradient-to-b from-[#111726] via-[#0c101b] to-[#080b12] shadow-2xl ${
        compact ? 'p-2.5' : 'p-4'
      }`}
    >
      {/* Chassis header + floating contextual key inspector */}
      {!compact && (
        <div className="mb-2 flex min-h-[20px] flex-wrap items-center justify-between gap-2 px-1 text-[11px] font-medium tracking-wider text-slate-500 uppercase">
          <div className="flex items-center gap-2">
            <span className="inline-block h-1.5 w-1.5 rounded-full bg-accent shadow-glow" />
            <span>COSMIC BYTE FIREFLY CB-GK-37 • 87-KEY ANSI TKL</span>
          </div>

          {hoveredDef ? (
            <div className="flex items-center gap-2 rounded-full border border-slate-700/80 bg-obsidian-950/90 px-2.5 py-0.5 font-mono text-[10px] normal-case text-slate-300">
              <span
                className="h-2.5 w-2.5 rounded-full border border-white/25"
                style={{ backgroundColor: hoveredColor ?? '#182032' }}
              />
              <strong className="text-white">{hoveredDef.label}</strong>
              <span className="text-slate-500">({hoveredDef.group})</span>
              <span className="text-accent">{hoveredColor?.toUpperCase()}</span>
              <span className="text-slate-400">
                LED: {typeof hoveredLed === 'number' ? `#${hoveredLed}` : 'Uncalibrated'}
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-3 font-mono text-[10px]">
              <span className="flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-slate-600" /> CAPS
              </span>
              <span className="flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-slate-600" /> SCRLK
              </span>
              <span className="flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-slate-600" /> WIN
              </span>
            </div>
          )}
        </div>
      )}

      <svg
        ref={setSvgRef}
        viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
        className={`h-auto w-full ${
          interactive && (interactionMode === 'paint' || interactionMode === 'eyedropper')
            ? 'cursor-crosshair'
            : interactive && (interactionMode === 'erase' || interactionMode === 'fill')
            ? 'cursor-cell'
            : interactive
            ? 'cursor-pointer'
            : 'cursor-default'
        }`}
        onPointerDown={handleSvgPointerDown}
        onPointerMove={handleSvgPointerMove}
        onPointerUp={handleSvgPointerUp}
        onPointerLeave={() => {
          setHoveredKey(null);
          if (isPointerDown) {
            setIsPointerDown(false);
            setDragRect(null);
          }
        }}
      >
        <defs>
          <filter id="rgbGlow" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="3.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <linearGradient id="plateGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#141b2d" />
            <stop offset="100%" stopColor="#090d16" />
          </linearGradient>
          <linearGradient id="keycapTop" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1e273d" stopOpacity="0.92" />
            <stop offset="100%" stopColor="#111726" stopOpacity="0.96" />
          </linearGradient>
        </defs>

        <rect
          x={10}
          y={10}
          width={VIEW_W - 20}
          height={VIEW_H - 20}
          rx={16}
          fill="url(#plateGrad)"
          stroke="#1f2a44"
          strokeWidth={1.5}
        />

        {/* Symmetry axis guide line when Mirror Paint is enabled */}
        {mirrorPaint && (
          <line
            x1={VIEW_W / 2}
            y1={14}
            x2={VIEW_W / 2}
            y2={VIEW_H - 14}
            stroke="rgb(var(--accent-rgb))"
            strokeWidth={1.5}
            strokeDasharray="6 4"
            opacity={0.55}
          />
        )}

        {GK37_KEYS.map((k, idx) => {
          const x = PAD_X + k.x * UNIT + GAP / 2;
          const y = PAD_Y + k.y * UNIT + GAP / 2;
          const w = k.w * UNIT - GAP;
          const h = k.h * UNIT - GAP;
          const color = keyColors[k.keyId] || '#182032';
          const onionColor = onionSkinColors?.[k.keyId];
          const isLit =
            color.toLowerCase() !== '#141926' &&
            color.toLowerCase() !== '#182032' &&
            color.toLowerCase() !== '#000000';
          const isSelected = selectedKeys.has(k.keyId);
          const isPressed = pressedKeys.has(k.keyId);
          const isHovered = hoveredKey === k.keyId;
          const ledIdx = ledMapping[k.keyId];
          const hasCal = typeof ledIdx === 'number';

          return (
            <g
              key={k.keyId}
              onPointerDown={(e) => handleKeyPointerDown(e, k, idx)}
              onPointerEnter={() => handleKeyPointerEnter(k)}
              transform={isPressed ? `translate(0, 1.5)` : undefined}
            >
              {/* Underglow LED bleed */}
              {(isLit || isPressed) && (
                <rect
                  x={x - 1}
                  y={y - 1}
                  width={w + 2}
                  height={h + 2}
                  rx={8}
                  fill={isPressed ? '#FFFFFF' : color}
                  opacity={isPressed ? 0.55 : 0.32}
                  filter="url(#rgbGlow)"
                />
              )}

              {/* Outer keycap housing */}
              <rect
                x={x}
                y={y}
                width={w}
                height={h}
                rx={7}
                fill="#0b101b"
                stroke={
                  isPressed
                    ? '#FFFFFF'
                    : isSelected
                    ? '#FFFFFF'
                    : isHovered
                    ? '#94A3B8'
                    : isLit
                    ? color
                    : '#24304a'
                }
                strokeWidth={isPressed || isSelected ? 2.5 : isHovered ? 1.6 : 1.15}
              />

              {/* Sculpted inner keycap surface */}
              <rect
                x={x + 4}
                y={y + 3}
                width={w - 8}
                height={h - 9}
                rx={5}
                fill="url(#keycapTop)"
              />

              {/* Optional Animation Onion-Skin Ghost Overlay */}
              {onionColor && !isLit && (
                <rect
                  x={x + 5}
                  y={y + 4}
                  width={w - 10}
                  height={h - 11}
                  rx={4}
                  fill={onionColor}
                  opacity={0.28}
                />
              )}

              {/* Colored translucent LED diffuser bar */}
              <rect
                x={x + 5}
                y={y + h - 7}
                width={w - 10}
                height={2.5}
                rx={1.25}
                fill={color}
                opacity={isLit ? 0.95 : 0.25}
              />

              {k.subLabel && (
                <text
                  x={x + 10}
                  y={y + 15}
                  fill={highContrast ? '#FFFFFF' : isLit ? color : '#64748b'}
                  fontSize="9.5"
                  fontFamily="Inter, sans-serif"
                  fontWeight="600"
                  opacity={highContrast ? 0.9 : 0.7}
                >
                  {k.subLabel}
                </text>
              )}

              <text
                x={x + w / 2}
                y={y + h / 2 + (k.subLabel ? 5 : 2)}
                textAnchor="middle"
                dominantBaseline="middle"
                fill={highContrast ? '#FFFFFF' : isLit ? color : '#94a3b8'}
                fontSize={k.label.length > 4 ? '10.5' : k.label.length > 2 ? '11.5' : '13'}
                fontFamily="Inter, sans-serif"
                fontWeight="700"
                style={{
                  textShadow: isLit ? `0 0 8px ${color}` : 'none',
                  pointerEvents: 'none',
                }}
              >
                {k.label}
              </text>

              {showCalibrationBadges && (
                <g style={{ pointerEvents: 'none' }}>
                  <rect
                    x={x + w - 22}
                    y={y + 3}
                    width={19}
                    height={13}
                    rx={3.5}
                    fill={hasCal ? '#059669' : '#334155'}
                  />
                  <text
                    x={x + w - 12.5}
                    y={y + 10.5}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fill="#ffffff"
                    fontSize="8.5"
                    fontFamily="JetBrains Mono, monospace"
                    fontWeight="700"
                  >
                    {hasCal ? ledIdx : '?'}
                  </text>
                </g>
              )}
            </g>
          );
        })}

        {dragRect && (
          <rect
            x={Math.min(dragRect.x1, dragRect.x2)}
            y={Math.min(dragRect.y1, dragRect.y2)}
            width={Math.abs(dragRect.x2 - dragRect.x1)}
            height={Math.abs(dragRect.y2 - dragRect.y1)}
            fill="rgb(var(--accent-rgb) / 0.14)"
            stroke="rgb(var(--accent-rgb))"
            strokeWidth={1.5}
            strokeDasharray="5 3"
            rx={4}
          />
        )}
      </svg>
    </div>
  );
};
