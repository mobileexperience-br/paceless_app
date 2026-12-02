import type { SensorContact } from '@/lib/heartRate/parseHeartRate.ts';

export interface ReadingWindow {
  count: number;
  min: number | null;
  max: number | null;
  last: number | null;
  lastAt: number | null;
  maxGapMs: number;
  contactLost: number;
  rrCount: number;
}

export interface WindowReading {
  bpm: number;
  contact: SensorContact;
  rrCount: number;
  at: number;
}

export const READING_WINDOW_MS = 10000;

export const emptyWindow: ReadingWindow = {
  count: 0,
  min: null,
  max: null,
  last: null,
  lastAt: null,
  maxGapMs: 0,
  contactLost: 0,
  rrCount: 0,
};

export function addToWindow(window: ReadingWindow, reading: WindowReading): ReadingWindow {
  const gap = window.lastAt === null ? 0 : reading.at - window.lastAt;
  return {
    count: window.count + 1,
    min: window.min === null ? reading.bpm : Math.min(window.min, reading.bpm),
    max: window.max === null ? reading.bpm : Math.max(window.max, reading.bpm),
    last: reading.bpm,
    lastAt: reading.at,
    maxGapMs: Math.max(window.maxGapMs, gap),
    contactLost: window.contactLost + (reading.contact === 'lost' ? 1 : 0),
    rrCount: window.rrCount + reading.rrCount,
  };
}

export function windowSummary(window: ReadingWindow): Record<string, number | null> {
  return {
    count: window.count,
    min: window.min,
    max: window.max,
    last: window.last,
    gaps_ms: window.maxGapMs,
    contact_lost: window.contactLost,
    rr_count: window.rrCount,
  };
}

export function carryWindow(window: ReadingWindow): ReadingWindow {
  return { ...emptyWindow, lastAt: window.lastAt };
}
