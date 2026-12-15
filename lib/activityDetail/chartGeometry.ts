import type { ChartPoint } from './derive.ts';

export interface ChartGeometry {
  line: string;
  area: string;
  length: number;
  averageOffset: number;
}

export function buildChartGeometry(points: readonly ChartPoint[], width: number, height: number, invert: boolean): ChartGeometry {
  const xs = points.map((point) => point.x);
  const ys = points.map((point) => point.y);
  const minX = Math.min(...xs);
  const spanX = Math.max(...xs) - minX || 1;
  const minY = Math.min(...ys);
  const spanY = Math.max(...ys) - minY || 1;
  const toY = (value: number): number => {
    const ratio = (value - minY) / spanY;
    return (invert ? ratio : 1 - ratio) * height;
  };
  const coords = points.map((point) => ({ x: ((point.x - minX) / spanX) * width, y: toY(point.y) }));
  let length = 0;
  for (let index = 1; index < coords.length; index += 1) {
    const previous = coords[index - 1];
    const current = coords[index];
    if (previous && current) length += Math.hypot(current.x - previous.x, current.y - previous.y);
  }
  const line = `M${coords.map((coord) => `${coord.x.toFixed(1)},${coord.y.toFixed(1)}`).join(' L')}`;
  const average = ys.reduce((sum, value) => sum + value, 0) / Math.max(1, ys.length);
  return {
    line,
    area: `${line} L${String(width)},${String(height)} L0,${String(height)} Z`,
    length: Math.ceil(length),
    averageOffset: toY(average),
  };
}
