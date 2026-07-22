import { InboundMessage, StatusReport } from "./webhook";

const MAX_EVENTS = 200;

export interface StoredInbound extends InboundMessage {
  receivedAt: string;
}

export interface StoredStatus extends StatusReport {
  receivedAt: string;
}

const inbound: StoredInbound[] = [];
const status: StoredStatus[] = [];

export function recordInbound(message: InboundMessage): void {
  inbound.unshift({ ...message, receivedAt: new Date().toISOString() });
  if (inbound.length > MAX_EVENTS) inbound.pop();
}

export function recordStatus(report: StatusReport): void {
  status.unshift({ ...report, receivedAt: new Date().toISOString() });
  if (status.length > MAX_EVENTS) status.pop();
}

export function getEvents(): { inbound: StoredInbound[]; status: StoredStatus[] } {
  return { inbound, status };
}
