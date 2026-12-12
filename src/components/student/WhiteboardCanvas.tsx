'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pen, Eraser, Highlighter, Minus, Square, Undo2, Trash2, Download, Save } from 'lucide-react';
import { WhiteboardData, WhiteboardStroke } from '@/types';

interface WhiteboardCanvasProps {
  initialData?: WhiteboardData;
  canSave?: boolean;
  onSave?: (data: WhiteboardData) => Promise<void> | void;
}

const LOGICAL_WIDTH = 960;
const LOGICAL_HEIGHT = 540;

const COLORS = ['#ffffff', '#fbbf24', '#38bdf8', '#34d399', '#fb7185'];

export function WhiteboardCanvas({ initialData, canSave = false, onSave }: WhiteboardCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [strokes, setStrokes] = useState<WhiteboardStroke[]>(initialData?.strokes || []);
  const [activeStroke, setActiveStroke] = useState<WhiteboardStroke | null>(null);
  const [tool, setTool] = useState<WhiteboardStroke['tool']>('pen');
  const [color, setColor] = useState<string>('#ffffff');
  const [width, setWidth] = useState<number>(3);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setStrokes(initialData?.strokes || []);
  }, [initialData]);

  const drawStroke = useCallback((ctx: CanvasRenderingContext2D, stroke: WhiteboardStroke) => {
    if (!stroke.points || stroke.points.length === 0) return;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = stroke.tool === 'eraser' ? '#0f172a' : stroke.color;
    ctx.lineWidth = stroke.tool === 'highlighter' ? stroke.width * 3 : stroke.tool === 'eraser' ? stroke.width * 4 : stroke.width;
    ctx.globalAlpha = stroke.tool === 'highlighter' ? 0.35 : 1;

    if (stroke.tool === 'line' && stroke.points.length >= 2) {
      const start = stroke.points[0];
      const end = stroke.points[stroke.points.length - 1];
      ctx.beginPath();
      ctx.moveTo(start.x, start.y);
      ctx.lineTo(end.x, end.y);
      ctx.stroke();
    } else if (stroke.tool === 'rect' && stroke.points.length >= 2) {
      const start = stroke.points[0];
      const end = stroke.points[stroke.points.length - 1];
      ctx.strokeRect(start.x, start.y, end.x - start.x, end.y - start.y);
    } else {
      ctx.beginPath();
      ctx.moveTo(stroke.points[0].x, stroke.points[0].y);
      for (let i = 1; i < stroke.points.length; i++) {
        ctx.lineTo(stroke.points[i].x, stroke.points[i].y);
      }
      if (stroke.points.length === 1) {
        ctx.lineTo(stroke.points[0].x + 0.1, stroke.points[0].y + 0.1);
      }
      ctx.stroke();
    }
    ctx.restore();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

    // Subtle grid
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
    ctx.lineWidth = 1;
    for (let x = 40; x < LOGICAL_WIDTH; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, LOGICAL_HEIGHT);
      ctx.stroke();
    }
    for (let y = 40; y < LOGICAL_HEIGHT; y += 40) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(LOGICAL_WIDTH, y);
      ctx.stroke();
    }

    strokes.forEach((s) => drawStroke(ctx, s));
    if (activeStroke) drawStroke(ctx, activeStroke);
  }, [strokes, activeStroke, drawStroke]);

  const toLogicalPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: Math.round(((e.clientX - rect.left) / Math.max(1, rect.width)) * LOGICAL_WIDTH),
      y: Math.round(((e.clientY - rect.top) / Math.max(1, rect.height)) * LOGICAL_HEIGHT),
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = toLogicalPoint(e);
    setActiveStroke({
      id: `st-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      tool,
      color,
      width,
      points: [pt],
    });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!activeStroke) return;
    const pt = toLogicalPoint(e);
    setActiveStroke((prev) =>
      prev
        ? {
            ...prev,
            points:
              prev.tool === 'line' || prev.tool === 'rect'
                ? [prev.points[0], pt]
                : [...prev.points, pt],
          }
        : null
    );
  };

  const handlePointerUp = () => {
    if (!activeStroke) return;
    setStrokes((prev) => [...prev, activeStroke]);
    setActiveStroke(null);
  };

  const handleExportPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = `whiteboard-${Date.now()}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  const handleSaveBoard = async () => {
    if (!onSave) return;
    setSaving(true);
    try {
      await onSave({
        strokes,
        updatedAt: new Date().toISOString(),
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="w-full h-full flex flex-col bg-slate-950 p-3 gap-2">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-900 border border-slate-800 rounded-2xl px-3 py-2 text-xs">
        <div className="flex items-center gap-1">
          {[
            { id: 'pen', icon: Pen, label: 'Bút' },
            { id: 'highlighter', icon: Highlighter, label: 'Highlight' },
            { id: 'line', icon: Minus, label: 'Thước kẻ' },
            { id: 'rect', icon: Square, label: 'Khung' },
            { id: 'eraser', icon: Eraser, label: 'Tẩy' },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTool(item.id as WhiteboardStroke['tool'])}
                title={item.label}
                className={`p-1.5 rounded-lg transition-colors ${
                  tool === item.id ? 'bg-amber-400 text-slate-950' : 'text-slate-300 hover:bg-slate-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5">
          {COLORS.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => {
                setColor(c);
                if (tool === 'eraser') setTool('pen');
              }}
              style={{ backgroundColor: c }}
              className={`w-4 h-4 rounded-full border ${
                color === c && tool !== 'eraser' ? 'ring-2 ring-amber-400 border-white scale-110' : 'border-slate-600'
              }`}
            />
          ))}
          <select
            value={width}
            onChange={(e) => setWidth(Number(e.target.value))}
            className="ml-1 bg-slate-800 text-slate-200 rounded-lg px-1.5 py-0.5 text-[11px] border border-slate-700"
          >
            <option value={2}>Mảnh</option>
            <option value={4}>Vừa</option>
            <option value={8}>Đậm</option>
          </select>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={strokes.length === 0}
            onClick={() => setStrokes((prev) => prev.slice(0, -1))}
            className="p-1.5 rounded-lg text-slate-300 hover:bg-slate-800 disabled:opacity-40"
            title="Hoàn tác"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={strokes.length === 0}
            onClick={() => setStrokes([])}
            className="p-1.5 rounded-lg text-rose-300 hover:bg-slate-800 disabled:opacity-40"
            title="Xóa bảng"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleExportPng}
            className="p-1.5 rounded-lg text-sky-300 hover:bg-slate-800"
            title="Tải ảnh PNG"
          >
            <Download className="w-3.5 h-3.5" />
          </button>
          {canSave && onSave && (
            <button
              type="button"
              disabled={saving}
              onClick={handleSaveBoard}
              className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold flex items-center gap-1 text-[11px]"
            >
              <Save className="w-3 h-3" />
              <span>{saving ? 'Đang lưu...' : 'Lưu bảng'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Interactive Canvas */}
      <div className="flex-1 min-h-[260px] rounded-2xl overflow-hidden border border-slate-800 bg-slate-900 relative">
        <canvas
          ref={canvasRef}
          width={LOGICAL_WIDTH}
          height={LOGICAL_HEIGHT}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="w-full h-full touch-none cursor-crosshair block"
        />
      </div>
    </div>
  );
}
