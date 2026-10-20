// AI chat subset of veterinary-clinic-web/src/api/prescreening.api.ts.
// The server keeps no session: the client sends the whole `draft` back every turn.
import { apiClient } from './client';
import { PriorityColor } from '@/types/enums';

export type AiChatDraft = Record<string, unknown>;

export interface AiChatBooking {
  id: string;
  code: string;
  petName: string;
  branchName: string;
  branchAddress: string;
  serviceName: string;
  doctorName?: string | null;
  startAt: string;
  status: string;
}

export interface AiChatDelivery {
  channel: 'ZALO' | 'EMAIL' | 'SMS' | 'PUSH';
  recipient: string;
  status: 'PENDING' | 'SENT' | 'FAILED';
  error: string | null;
}

export interface AiChatResponse {
  sessionId: string;
  reply: string;
  intent: 'GREETING' | 'THANKS' | 'TRIAGE' | 'BOOKING' | 'SCHEDULE_LOOKUP' | 'VACCINE_INFO' | 'RESET' | 'HELP';
  draft: AiChatDraft;
  missingFields: string[];
  quickReplies: string[];
  suggestBooking: boolean;
  requiresLogin: boolean;
  triage?: {
    priorityColor: PriorityColor;
    reasoning: string | null;
    suspectedDiseases: { name: string; confidence: number }[];
    analyzedImages: number;
    analyzedVideos: number;
  };
  booking?: AiChatBooking;
  notifications?: { simulated: boolean; deliveries: AiChatDelivery[] } | null;
}

export const aiChatApi = {
  send: (payload: { sessionId?: string; message: string; images?: string[]; videos?: string[]; draft?: AiChatDraft }) =>
    apiClient.post<AiChatResponse>('/ai-chat', payload, { timeout: 60_000 }).then((r) => r.data),
};
