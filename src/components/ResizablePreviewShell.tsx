import React, { useCallback, useEffect, useRef, useState } from 'react';
import { GripHorizontal } from 'lucide-react';
import { useStudio } from '../store/useStudioStore';

export const MIN_PREVIEW_HEIGHT = 110;
export const MAX_PREVIEW_HEIGHT = 340;
export const DEFAULT_PREVIEW_HEIGHT = 195;

const SIZE_PRESETS = [
  { label: 'S', px: 130 },
  { label: 'M', px: 195 },
  { label: 'L', px: 265 },
  { label: 'XL', px: 330 },
] as const;

interface ResizablePreviewShellProps {
  header: React.ReactNode;
  children: (heightPx: number) => React.ReactNode;
  className?: string;
}

export const ResizablePreviewShell: React.FC<ResizablePreviewShellProps> = ({
  header,
  children,
  className = '',
}) => {
  const { preferences, updatePreferences } = useStudio();
  const savedHeight = Math.min(
    MAX_PREVIEW_HEIGHT,
    Math.max(MIN_PREVIEW_HEIGHT, preferences.previewHeight || DEFAULT_PREVIEW_HEIGHT)
  );

  const [liveHeight, setLiveHeight] = useState<number>(savedHeight);
  const [dragging, setDragging] = useState(false);
  const dragStartRef = useRef<{ y: number; startH: number } | null>(null);
  const liveHeightRef = useRef<number>(savedHeight);

  useEffect(() => {
    if (!dragging) {
      setLiveHeight(savedHeight);
      liveHeightRef.current = savedHeight;
    }
  }, [savedHeight, dragging]);

  const commitHeight = useCallback(
    (next: number) => {
      const clamped = Math.round(Math.min(MAX_PREVIEW_HEIGHT, Math.max(MIN_PREVIEW_HEIGHT, next)));
      setLiveHeight(clamped);
      liveHeightRef.current = clamped;
      updatePreferences({ previewHeight: clamped });
    },
    [updatePreferences]
  );

  useEffect(() => {
    if (!dragging) return;

    const onMove = (e: PointerEvent) => {
      const start = dragStartRef.current;
      if (!start) return;
      const next = Math.round(
        Math.min(MAX_PREVIEW_HEIGHT, Math.max(MIN_PREVIEW_HEIGHT, start.startH + (e.clientY - start.y)))
      );
      setLiveHeight(next);
      liveHeightRef.current = next;
    };

    const onUp = () => {
      setDragging(false);
      dragStartRef.current = null;
      updatePreferences({ previewHeight: liveHeightRef.current });
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    document.body.style.cursor = 'ns-resize';
    document.body.style.userSelect = 'none';

    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };
  }, [dragging, updatePreferences]);

  const startDrag = (e: React.PointerEvent) => {
    e.preventDefault();
    dragStartRef.current = { y: e.clientY, startH: liveHeightRef.current };
    setDragging(true);
  };

  return (
    <div className={`studio-panel relative flex-shrink-0 px-2.5 pt-2.5 pb-1 ${className}`}>
      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-2">
          {header}
        </div>
        <div
          className="flex flex-shrink-0 items-center gap-0.5 rounded-lg border border-slate-800 bg-obsidian-950 p-0.5 text-[9px]"
          title="Resize live keyboard preview (or drag bottom handle)"
        >
          {SIZE_PRESETS.map((p) => {
            const active = Math.abs(liveHeight - p.px) <= 12;
            return (
              <button
                key={p.label}
                type="button"
                onClick={() => commitHeight(p.px)}
                className={`rounded px-1.5 py-0.5 font-mono font-semibold transition ${
                  active ? 'bg-accent text-obsidian-950' : 'text-slate-400 hover:text-white'
                }`}
              >
                {p.label}
              </button>
            );
          })}
          <span className="tabular px-1 font-mono text-[9px] text-slate-500">{liveHeight}px</span>
        </div>
      </div>

      {children(liveHeight)}

      {/* Drag-to-resize bottom handle */}
      <div
        role="separator"
        aria-orientation="horizontal"
        aria-label="Resize live keyboard preview"
        onPointerDown={startDrag}
        onDoubleClick={() => commitHeight(DEFAULT_PREVIEW_HEIGHT)}
        title="Drag to resize preview • Double-click to reset"
        className={`group mt-1 flex h-3 w-full cursor-ns-resize items-center justify-center rounded-b-lg transition ${
          dragging ? 'bg-accent/15' : 'hover:bg-slate-800/60'
        }`}
      >
        <GripHorizontal
          className={`h-3 w-4 transition ${
            dragging ? 'text-accent' : 'text-slate-600 group-hover:text-slate-300'
          }`}
        />
      </div>
    </div>
  );
};
