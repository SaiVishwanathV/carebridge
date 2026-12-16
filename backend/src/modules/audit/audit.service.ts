import crypto from 'node:crypto';
import { v4 as uuidv4 } from 'uuid';
import type { UserRole } from '@carebridge/shared-types';
import { AuditEventModel } from '../../models';
import { logger } from '../../common/logger';

export interface RecordAuditInput {
  actorId: string;
  actorRole: UserRole;
  action: string;
  resourceType: string;
  resourceId: string;
  correlationId?: string;
  metadata?: Record<string, unknown>;
}

export async function recordAuditEvent(input: RecordAuditInput): Promise<void> {
  try {
    const lastEvent = await AuditEventModel.findOne().sort({ createdAt: -1 }).select('integrityHash').lean();
    const previousHash = lastEvent?.integrityHash ?? 'GENESIS_00000000000000000000000000000000';
    const eventId = `evt_${uuidv4().replace(/-/g, '').slice(0, 12)}`;
    const correlationId = input.correlationId ?? `corr_${uuidv4().replace(/-/g, '').slice(0, 12)}`;
    const timestamp = new Date().toISOString();

    const payload = JSON.stringify({
      eventId,
      actorId: input.actorId,
      actorRole: input.actorRole,
      action: input.action,
      resourceType: input.resourceType,
      resourceId: input.resourceId,
      correlationId,
      previousHash,
      timestamp,
      metadata: input.metadata ?? {},
    });

    const integrityHash = `sha256:${crypto.createHash('sha256').update(payload).digest('hex')}`;

    await AuditEventModel.create({
      eventId,
      actorId: input.actorId,
      actorRole: input.actorRole,
      action: input.action,
      resourceType: input.resourceType,
      resourceId: input.resourceId,
      correlationId,
      integrityHash,
      previousHash,
      metadata: input.metadata ?? {},
    });
  } catch (err) {
    logger.error({ err, action: input.action }, 'Failed to record audit event');
  }
}
