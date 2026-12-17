import mongoose from 'mongoose';
import { env } from '../../config/env';
import { sendMail } from '../../config/mailer';
import { escapeHtml } from '../../common/escapeHtml';
import { AgencyModel, BookingModel, NurseProfileModel, UserModel } from '../../models';
import { DeliveryModel, type BookingEvent, type BookingEventType } from '../../models/Notification';

type Audience = 'patient' | 'provider';

const MESSAGES: Record<BookingEventType, { subject: string } & Record<Audience, string>> = {
  'booking.created': {
    subject: 'Booking requested',
    patient: 'We have received your booking request. We will email you when it is accepted.',
    provider: 'You have a new booking request. Please sign in to accept or decline it.',
  },
  'booking.accepted': {
    subject: 'Booking accepted',
    patient: 'Good news: your booking has been accepted.',
    provider: 'You have accepted this booking.',
  },
  'booking.assigned': {
    subject: 'Nurse assigned',
    patient: 'A nurse has been assigned to your visit.',
    provider: 'A nurse has been assigned to this visit.',
  },
  'booking.rejected': {
    subject: 'Booking declined',
    patient: 'Sorry, your booking request was declined. You can choose another time or care provider.',
    provider: 'You have declined this booking request.',
  },
  'booking.cancelled': {
    subject: 'Booking cancelled',
    patient: 'Your booking has been cancelled.',
    provider: 'This booking has been cancelled and the time is free again.',
  },
};

async function findRecipients(booking: {
  patientId: mongoose.Types.ObjectId;
  nurseId?: mongoose.Types.ObjectId | null;
  assignedNurseId?: mongoose.Types.ObjectId | null;
  agencyId?: mongoose.Types.ObjectId | null;
}) {
  const people: { userId: mongoose.Types.ObjectId; audience: Audience }[] = [
    { userId: booking.patientId, audience: 'patient' },
  ];
  const nurseId = booking.assignedNurseId ?? booking.nurseId;
  if (nurseId) {
    const nurse = await NurseProfileModel.findById(nurseId).select('userId').lean();
    if (nurse) people.push({ userId: nurse.userId, audience: 'provider' });
  }
  if (booking.agencyId) {
    const agency = await AgencyModel.findById(booking.agencyId).select('ownerUserId').lean();
    if (agency) people.push({ userId: agency.ownerUserId, audience: 'provider' });
  }
  return people;
}

/** Emails everyone involved. Throws if any email fails, so the caller can retry. */
export async function sendBookingEmails(event: BookingEvent): Promise<void> {
  const booking = await BookingModel.findById(event.bookingId).lean();
  if (!booking) return;
  const copy = MESSAGES[event.type];
  if (!copy) return;

  const when = booking.scheduledStart.toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    dateStyle: 'full',
    timeStyle: 'short',
  });
  const facts: [string, string][] = [
    ['Booking', booking.bookingCode],
    ['Service', booking.serviceName],
    ['Starts', `${when} (IST)`],
    ['Duration', `${booking.durationHours} hour(s)`],
    ['City', booking.city],
    ['Total', `INR ${booking.totalAmountInr}`],
  ];
  const link = `${env.FRONTEND_URL}/bookings/${booking._id}`;

  for (const { userId, audience } of await findRecipients(booking)) {
    const user = await UserModel.findById(userId).select('email fullName').lean();
    if (!user) continue;
    const key = `${event.eventId}:${user.email}`;
    if (await DeliveryModel.exists({ _id: key })) continue;

    const url = audience === 'patient' ? link : env.FRONTEND_URL;
    const messageId = await sendMail({
      to: user.email,
      subject: `CareBridge: ${copy.subject} (${booking.bookingCode})`,
      text: `${copy[audience]}\n\n${facts.map(([k, v]) => `${k}: ${v}`).join('\n')}\n\n${url}`,
      html: `<div style="font-family:Inter,sans-serif;max-width:520px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px;">
        <h2 style="color:#1E3C66;margin-top:0;">${copy.subject}</h2>
        <p>Hi ${escapeHtml(user.fullName)},</p>
        <p>${copy[audience]}</p>
        <table style="font-size:14px;">${facts
          .map(([k, v]) => `<tr><td style="color:#64748B;padding:2px 12px 2px 0;">${k}</td><td>${escapeHtml(v)}</td></tr>`)
          .join('')}</table>
        <p><a href="${url}" style="color:#0E8492;">Open CareBridge</a></p>
      </div>`,
    });
    if (!messageId) throw new Error(`Email to a ${audience} failed for ${event.type}`);
    await DeliveryModel.create({ _id: key });
  }
}
