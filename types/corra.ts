export type CorraPhase = 'walk_run' | 'run_5k' | 'run_10k' | 'maintain';
export type CorraStatus = 'active' | 'paused' | 'suspended' | 'banned';
export type InviteStatus = 'pending' | 'accepted' | 'declined' | 'cancelled' | 'expired' | 'done';
export type ReportReason = 'harassment' | 'violence' | 'spam' | 'fake' | 'minor' | 'other';
export type DayPeriod = 'morning' | 'afternoon' | 'evening';

export interface City {
  id: number;
  name: string;
  uf: string;
}

export interface CorraProfile {
  cityId: number;
  phase: CorraPhase;
  planWeek: number | null;
  showPhoto: boolean;
  status: CorraStatus;
  verifiedPhone: boolean;
}

export interface EventSummary {
  id: string;
  creatorId: string;
  cityId: number;
  title: string;
  neighborhood: string;
  startsAt: Date;
  durationMin: number;
  phase: CorraPhase;
  accessibleRoute: boolean;
  capacity: number;
  isOfficial: boolean;
  isFeatured: boolean;
  creatorFirstName: string;
  participantCount: number;
  joined: boolean;
}

export interface EventDetail extends EventSummary {
  meetingPoint: string | null;
  status: string;
  creatorEventsDone: number;
  creatorAttendanceRate: number | null;
  muted: boolean;
  attended: boolean | null;
  activityId: string | null;
}

export interface PersonSummary {
  userId: string;
  firstName: string;
  avatarPath: string | null;
  phase: CorraPhase;
  planWeek: number | null;
  eventsAttended: number;
}

export interface PersonProfile extends PersonSummary {
  cityName: string;
  badges: string[];
}

export interface CorraMessage {
  id: string;
  authorId: string;
  body: string;
  createdAt: Date;
}

export interface Invite {
  id: string;
  senderId: string;
  recipientId: string;
  startsAt: Date;
  meetingPoint: string;
  cityId: number;
  note: string | null;
  status: InviteStatus;
  senderConfirmedAt: Date | null;
  recipientConfirmedAt: Date | null;
}

export interface Trip {
  id: string;
  cityId: number;
  cityName: string;
  startsOn: string;
  endsOn: string;
}

export interface Standing {
  status: CorraStatus;
  reportId: string | null;
  reportStatus: string | null;
}

export interface ModerationItem {
  id: string;
  targetUserId: string | null;
  targetFirstName: string | null;
  eventId: string | null;
  messageId: string | null;
  reason: ReportReason;
  details: string | null;
  context: CorraMessage[];
  severity: 'high' | 'normal';
  status: string;
  dueAt: Date;
}
