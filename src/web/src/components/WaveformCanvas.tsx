import React, { useRef, useEffect, useCallback, useMemo, memo } from 'react';
import type { WaveformPoint } from '../types';

interface WaveformCanvasProps {
  data: WaveformPoint[];
  color?: string;
  backgroundColor?: string;
  gridColor?: string;
  minValue?: number;
  maxValue?: number;
  gridLines?: number;
  lineWidth?: number;
  displayWindow?: number;
}

interface CanvasDimensions {
  width: number;
  height: number;
  dpr: number;
}

// Memoized grid renderer
function drawGrid(
  ctx: CanvasRenderingContext2D,
  dimensions: CanvasDimensions,
  gridLines: number,
  gridColor: string,
  minValue: number,
  maxValue: number
): void {
  const { width, height, dpr } = dimensions;
  const scaledWidth = width * dpr;
  const scaledHeight = height * dpr;

  ctx.strokeStyle = gridColor;
  ctx.lineWidth = 1;
  ctx.setLineDash([2, 4]);

  // Horizontal grid lines
  for (let i = 0; i <= gridLines; i++) {
    const y = (i / gridLines) * scaledHeight;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(scaledWidth, y);
    ctx.stroke();
  }

  // Vertical grid lines (time-based, every 1 second)
  const verticalLines = 10;
  for (let i = 0; i <= verticalLines; i++) {
    const x = (i / verticalLines) * scaledWidth;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, scaledHeight);
    ctx.stroke();
  }

  ctx.setLineDash([]);

  // Draw scale labels
  ctx.fillStyle = '#666';
  ctx.font = `${10 * dpr}px sans-serif`;
  ctx.textAlign = 'left';

  const valueRange = maxValue - minValue;
  for (let i = 0; i <= gridLines; i++) {
    const value = maxValue - (i / gridLines) * valueRange;
    const y = (i / gridLines) * scaledHeight;
    ctx.fillText(value.toFixed(0), 4 * dpr, y + 10 * dpr);
  }
}

// Optimized waveform drawing with path batching
function drawWaveform(
  ctx: CanvasRenderingContext2D,
  data: WaveformPoint[],
  dimensions: CanvasDimensions,
  color: string,
  lineWidth: number,
  minValue: number,
  maxValue: number,
  displayWindow: number
): void {
  if (data.length < 2) return;

  const { width, height, dpr } = dimensions;
  const scaledWidth = width * dpr;
  const scaledHeight = height * dpr;
  const valueRange = maxValue - minValue;

  // Find time range
  const latestTime = data[data.length - 1].time;
  const startTime = latestTime - displayWindow;

  // Filter data within display window
  const visibleData = data.filter((p) => p.time >= startTime);
  if (visibleData.length < 2) return;

  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth * dpr;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Use Path2D for better performance
  const path = new Path2D();

  let started = false;
  for (const point of visibleData) {
    const x = ((point.time - startTime) / displayWindow) * scaledWidth;
    const normalizedValue = (point.value - minValue) / valueRange;
    const y = (1 - normalizedValue) * scaledHeight;

    // Clamp y value
    const clampedY = Math.max(0, Math.min(scaledHeight, y));

    if (!started) {
      path.moveTo(x, clampedY);
      started = true;
    } else {
      path.lineTo(x, clampedY);
    }
  }

  ctx.stroke(path);

  // Draw current value indicator
  if (visibleData.length > 0) {
    const lastPoint = visibleData[visibleData.length - 1];
    const lastX = scaledWidth;
    const lastNormalizedValue = (lastPoint.value - minValue) / valueRange;
    const lastY = (1 - lastNormalizedValue) * scaledHeight;
    const clampedLastY = Math.max(0, Math.min(scaledHeight, lastY));

    // Draw indicator dot
    ctx.beginPath();
    ctx.arc(lastX - 2 * dpr, clampedLastY, 4 * dpr, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();

    // Draw current value text
    ctx.fillStyle = color;
    ctx.font = `bold ${12 * dpr}px sans-serif`;
    ctx.textAlign = 'right';
    ctx.fillText(
      lastPoint.value.toFixed(1),
      scaledWidth - 8 * dpr,
      clampedLastY - 8 * dpr
    );
  }
}

// Main component with React.memo for render optimization
export const WaveformCanvas = memo(function WaveformCanvas({
  data,
  color = '#4fc3f7',
  backgroundColor = '#0a0a1a',
  gridColor = '#2a2a4a',
  minValue = 0,
  maxValue = 100,
  gridLines = 5,
  lineWidth = 2,
  displayWindow = 10,
}: WaveformCanvasProps): React.ReactElement {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const dimensionsRef = useRef<CanvasDimensions>({ width: 0, height: 0, dpr: 1 });
  const animationFrameRef = useRef<number | null>(null);
  const lastDataLengthRef = useRef<number>(0);

  // Memoize static draw parameters
  const drawParams = useMemo(
    () => ({
      color,
      backgroundColor,
      gridColor,
      minValue,
      maxValue,
      gridLines,
      lineWidth,
      displayWindow,
    }),
    [color, backgroundColor, gridColor, minValue, maxValue, gridLines, lineWidth, displayWindow]
  );

  // Setup canvas dimensions
  const setupCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const rect = container.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;

    const width = rect.width;
    const height = rect.height;

    // Only update if dimensions changed
    if (
      dimensionsRef.current.width !== width ||
      dimensionsRef.current.height !== height
    ) {
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;

      dimensionsRef.current = { width, height, dpr };
    }
  }, []);

  // Main render function
  const render = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const { width, height, dpr } = dimensionsRef.current;
    if (width === 0 || height === 0) return;

    // Clear canvas
    ctx.fillStyle = drawParams.backgroundColor;
    ctx.fillRect(0, 0, width * dpr, height * dpr);

    // Draw grid
    drawGrid(
      ctx,
      dimensionsRef.current,
      drawParams.gridLines,
      drawParams.gridColor,
      drawParams.minValue,
      drawParams.maxValue
    );

    // Draw waveform
    drawWaveform(
      ctx,
      data,
      dimensionsRef.current,
      drawParams.color,
      drawParams.lineWidth,
      drawParams.minValue,
      drawParams.maxValue,
      drawParams.displayWindow
    );
  }, [data, drawParams]);

  // Handle resize
  useEffect(() => {
    const handleResize = () => {
      setupCanvas();
      render();
    };

    // Use ResizeObserver for efficient resize handling
    const container = containerRef.current;
    if (!container) return;

    const resizeObserver = new ResizeObserver(() => {
      handleResize();
    });

    resizeObserver.observe(container);
    handleResize();

    return () => {
      resizeObserver.disconnect();
    };
  }, [setupCanvas, render]);

  // Optimized render loop - only render when data changes
  useEffect(() => {
    // Skip render if no new data
    if (data.length === lastDataLengthRef.current && data.length > 0) {
      return;
    }
    lastDataLengthRef.current = data.length;

    // Use requestAnimationFrame for smooth rendering
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
    }

    animationFrameRef.current = requestAnimationFrame(() => {
      render();
    });

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [data, render]);

  // Force re-render when draw params change
  useEffect(() => {
    render();
  }, [drawParams, render]);

  return (
    <div
      ref={containerRef}
      style={{
        width: '100%',
        height: '100%',
        minHeight: '80px',
        position: 'relative',
      }}
    >
      <canvas
        ref={canvasRef}
        style={{
          display: 'block',
          width: '100%',
          height: '100%',
        }}
      />
    </div>
  );
});

export default WaveformCanvas;
