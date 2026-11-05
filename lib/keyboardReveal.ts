import type { ComponentRef } from 'react';
import type { ScrollView, View } from 'react-native';

export type ViewInstance = ComponentRef<typeof View>;
export type ScrollInstance = ComponentRef<typeof ScrollView>;

export interface WindowRect {
  y: number;
  height: number;
}

export interface Measurable {
  measureInWindow: (callback: (x: number, y: number, width: number, height: number) => void) => void;
}

export interface RevealGeometry {
  viewport: WindowRect;
  field: WindowRect;
  actions: WindowRect;
  keyboardTop: number;
}

export interface RevealMargins {
  top: number;
  bottom: number;
}

export function measureWindow(node: Measurable): Promise<WindowRect> {
  return new Promise((resolve) => {
    node.measureInWindow((_x, y, _width, height) => {
      resolve({ y, height });
    });
  });
}

export function revealScrollDelta(geometry: RevealGeometry, margins: RevealMargins): number {
  const visibleBottom = Math.min(geometry.viewport.y + geometry.viewport.height, geometry.keyboardTop) - margins.bottom;
  const actionsOverflow = geometry.actions.y + geometry.actions.height - visibleBottom;
  if (actionsOverflow <= 0) {
    const fieldOverflow = geometry.field.y - (geometry.viewport.y + margins.top);
    return fieldOverflow < 0 ? fieldOverflow : 0;
  }
  const fieldRoom = geometry.field.y - geometry.viewport.y;
  return Math.max(0, Math.min(actionsOverflow, fieldRoom));
}
