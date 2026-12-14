import React, { useEffect, useRef, useState } from 'react';
import { Star } from 'lucide-react';
import { hexToRgb8, rgb8ToHex } from '../hardware/protocol';

interface ColorWheelProps {
  value: string;
  onChange: (hex: string) => void;
  recentColors?: string[];
  favoriteColors?: string[];
  onToggleFavorite?: (hex: string) => void;
  onCommitColor?: (hex: string) => void;
}

function rgbToHsv(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === rn) h = ((gn - bn) / d) % 6;
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  const s = max === 0 ? 0 : d / max;
  return [h, s, max];
}

function hsvToRgb(h: number, s: number, v: number): [number, number, number] {
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  let r = 0,
    g = 0,
    b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)];
}

const WHEEL_SIZE = 188;

export const ColorWheel: React.FC<ColorWheelProps> = ({
  value,
  onChange,
  recentColors = [],
  favoriteColors = [],
  onToggleFavorite,
  onCommitColor,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [hexDraft, setHexDraft] = useState(value.toUpperCase());

  const [r, g, b] = (() => {
    try {
      return hexToRgb8(value);
    } catch {
      return [0, 229, 255] as [number, number, number];
    }
  })();

  const [hue, sat, val] = rgbToHsv(r, g, b);

  useEffect(() => {
    setHexDraft(value.toUpperCase());
  }, [value]);

  // Draw HSV color wheel
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const radius = WHEEL_SIZE / 2;
    const img = ctx.createImageData(WHEEL_SIZE, WHEEL_SIZE);
    const data = img.data;

    for (let y = 0; y < WHEEL_SIZE; y++) {
      for (let x = 0; x < WHEEL_SIZE; x++) {
        const dx = x - radius;
        const dy = y - radius;
        const dist = Math.hypot(dx, dy);
        const idx = (y * WHEEL_SIZE + x) * 4;
        if (dist <= radius) {
          let angle = (Math.atan2(dy, dx) * 180) / Math.PI;
          if (angle < 0) angle += 360;
          const s = Math.min(1, dist / radius);
          const [rr, gg, bb] = hsvToRgb(angle, s, val);
          data[idx] = rr;
          data[idx + 1] = gg;
          data[idx + 2] = bb;
          data[idx + 3] = 255;
        } else {
          data[idx + 3] = 0;
        }
      }
    }
    ctx.putImageData(img, 0, 0);
  }, [val]);

  const pickFromPointer = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const radius = rect.width / 2;
    const dx = clientX - rect.left - radius;
    const dy = clientY - rect.top - radius;
    let angle = (Math.atan2(dy, dx) * 180) / Math.PI;
    if (angle < 0) angle += 360;
    const s = Math.min(1, Math.hypot(dx, dy) / radius);
    const [nr, ng, nb] = hsvToRgb(angle, s, Math.max(0.12, val));
    onChange(rgb8ToHex(nr, ng, nb));
  };

  const markerX = WHEEL_SIZE / 2 + Math.cos((hue * Math.PI) / 180) * sat * (WHEEL_SIZE / 2 - 4);
  const markerY = WHEEL_SIZE / 2 + Math.sin((hue * Math.PI) / 180) * sat * (WHEEL_SIZE / 2 - 4);
  const isFav = favoriteColors.some((c) => c.toUpperCase() === value.toUpperCase());

  const updateRgbChannel = (channel: 0 | 1 | 2, raw: number) => {
    const clamped = Math.max(0, Math.min(255, Number.isFinite(raw) ? raw : 0));
    const next: [number, number, number] = [r, g, b];
    next[channel] = clamped;
    const hx = rgb8ToHex(...next);
    onChange(hx);
    onCommitColor?.(hx);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
        {/* Interactive Wheel */}
        <div className="relative flex-shrink-0">
          <canvas
            ref={canvasRef}
            width={WHEEL_SIZE}
            height={WHEEL_SIZE}
            className="cursor-crosshair rounded-full ring-2 ring-slate-700/80 shadow-lg"
            onPointerDown={(e) => {
              setDragging(true);
              pickFromPointer(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (dragging) pickFromPointer(e.clientX, e.clientY);
            }}
            onPointerUp={() => {
              if (dragging) {
                setDragging(false);
                onCommitColor?.(value);
              }
            }}
            onPointerLeave={() => {
              if (dragging) {
                setDragging(false);
                onCommitColor?.(value);
              }
            }}
          />
          <div
            className="pointer-events-none absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow"
            style={{ left: markerX, top: markerY, backgroundColor: value }}
          />
        </div>

        {/* Controls */}
        <div className="w-full flex-1 space-y-3">
          {/* Active swatch + HEX + Fav */}
          <div className="flex items-center gap-2.5">
            <div
              className="h-10 w-10 flex-shrink-0 rounded-xl border border-white/20 shadow-inner"
              style={{ backgroundColor: value, boxShadow: `0 0 16px ${value}55` }}
            />
            <div className="flex-1">
              <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                HEX
              </label>
              <input
                type="text"
                value={hexDraft}
                onChange={(e) => {
                  const v = e.target.value.toUpperCase();
                  setHexDraft(v);
                  if (/^#?[0-9A-F]{6}$/.test(v)) {
                    const normalized = v.startsWith('#') ? v : `#${v}`;
                    onChange(normalized);
                  }
                }}
                onBlur={() => {
                  if (/^#?[0-9A-F]{6}$/.test(hexDraft)) {
                    const normalized = hexDraft.startsWith('#') ? hexDraft : `#${hexDraft}`;
                    onCommitColor?.(normalized);
                  } else {
                    setHexDraft(value.toUpperCase());
                  }
                }}
                className="studio-input mt-0.5 w-full font-mono text-xs"
              />
            </div>
            {onToggleFavorite && (
              <button
                type="button"
                onClick={() => onToggleFavorite(value)}
                title={isFav ? 'Remove from Favourites' : 'Save to Favourites'}
                className={`mt-4 rounded-xl border p-2 transition ${
                  isFav
                    ? 'border-amber-400/50 bg-amber-500/15 text-amber-300'
                    : 'border-slate-700 bg-obsidian-800 text-slate-400 hover:text-white'
                }`}
              >
                <Star className={`h-4 w-4 ${isFav ? 'fill-amber-300' : ''}`} />
              </button>
            )}
          </div>

          {/* Value / Brightness slider */}
          <div>
            <div className="mb-1 flex justify-between text-[11px] text-slate-400">
              <span>Colour Intensity</span>
              <span className="font-mono">{Math.round(val * 100)}%</span>
            </div>
            <input
              type="range"
              min={5}
              max={100}
              value={Math.round(val * 100)}
              onChange={(e) => {
                const nv = Number(e.target.value) / 100;
                const [nr, ng, nb] = hsvToRgb(hue, sat, nv);
                onChange(rgb8ToHex(nr, ng, nb));
              }}
              onMouseUp={() => onCommitColor?.(value)}
              className="w-full"
            />
          </div>

          {/* RGB inputs */}
          <div className="grid grid-cols-3 gap-2">
            {(['R', 'G', 'B'] as const).map((label, idx) => (
              <div key={label}>
                <label className="block text-[10px] font-semibold text-slate-400">{label}</label>
                <input
                  type="number"
                  min={0}
                  max={255}
                  value={[r, g, b][idx]}
                  onChange={(e) => updateRgbChannel(idx as 0 | 1 | 2, Number(e.target.value))}
                  className="studio-input mt-0.5 w-full font-mono text-xs"
                />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Favourite & Recent Swatches */}
      {favoriteColors.length > 0 && (
        <div>
          <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Favourite Colours
          </div>
          <div className="flex flex-wrap gap-2">
            {favoriteColors.map((hx) => (
              <button
                key={`fav_${hx}`}
                type="button"
                onClick={() => {
                  onChange(hx);
                  onCommitColor?.(hx);
                }}
                title={hx}
                className="h-6 w-6 rounded-lg border border-white/20 transition hover:scale-110"
                style={{ backgroundColor: hx }}
              />
            ))}
          </div>
        </div>
      )}

      {recentColors.length > 0 && (
        <div>
          <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Recently Used
          </div>
          <div className="flex flex-wrap gap-2">
            {recentColors.map((hx) => (
              <button
                key={`rec_${hx}`}
                type="button"
                onClick={() => {
                  onChange(hx);
                  onCommitColor?.(hx);
                }}
                title={hx}
                className="h-6 w-6 rounded-lg border border-white/15 transition hover:scale-110"
                style={{ backgroundColor: hx }}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
