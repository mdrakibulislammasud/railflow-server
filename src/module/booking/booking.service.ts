import crypto from "crypto";
import { BookingStatus, SeatStatus } from "../../../generated/prisma/enums.js";
import { prisma } from "../../lib/prisma.js";
import { releaseExpiredLocks } from "../seat/seat.service.js";

function generateTicketCode() {
  return `RLW-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
}

export async function createBooking(input: {
  trainId: string;
  coachId: string;
  seatIds: string[];
  passengerName: string;
  passengerPhone: string;
  sessionId: string;
  userId?: string;
}) {
  if (
    !input.trainId ||
    !input.coachId ||
    !input.seatIds.length ||
    !input.passengerName ||
    !input.passengerPhone ||
    !input.sessionId
  ) {
    return { ok: false as const, status: 400, error: "Missing required booking fields" };
  }

  await releaseExpiredLocks();
  const now = new Date();

  try {
    const booking = await prisma.$transaction(async (tx) => {
      const coach = await tx.coach.findFirst({
        where: { id: input.coachId, trainId: input.trainId },
      });

      if (!coach) {
        throw new Error("COACH_NOT_FOUND");
      }

      const seats = await tx.seat.findMany({
        where: { id: { in: input.seatIds }, coachId: input.coachId },
      });

      if (seats.length !== input.seatIds.length) {
        throw new Error("SEAT_NOT_FOUND");
      }

      const invalidSeat = seats.find((seat) => {
        if (seat.status === SeatStatus.BOOKED) return true;
        if (
          seat.status === SeatStatus.LOCKED &&
          seat.lockedBySession !== input.sessionId &&
          seat.lockedUntil &&
          seat.lockedUntil > now
        ) {
          return true;
        }
        return false;
      });

      if (invalidSeat) {
        throw new Error("SEAT_UNAVAILABLE");
      }

      const totalFare = coach.fare * seats.length;
      const ticketCode = generateTicketCode();

      const created = await tx.booking.create({
        data: {
          ticketCode,
          userId: input.userId,
          trainId: input.trainId,
          coachId: input.coachId,
          passengerName: input.passengerName.trim(),
          passengerPhone: input.passengerPhone.trim(),
          totalFare,
          status: BookingStatus.CONFIRMED,
          seats: {
            create: seats.map((s) => ({ seatId: s.id })),
          },
        },
        include: {
          train: true,
          coach: true,
          seats: { include: { seat: true } },
        },
      });

      await tx.seat.updateMany({
        where: { id: { in: input.seatIds } },
        data: {
          status: SeatStatus.BOOKED,
          lockedBySession: null,
          lockedUntil: null,
        },
      });

      return created;
    });

    return { ok: true as const, booking };
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message === "COACH_NOT_FOUND" || message === "SEAT_NOT_FOUND") {
      return { ok: false as const, status: 404, error: "Train, coach, or seat not found" };
    }
    if (message === "SEAT_UNAVAILABLE") {
      return {
        ok: false as const,
        status: 409,
        error: "One or more seats are already booked or held by another session",
      };
    }
    console.error("Booking error:", error);
    return { ok: false as const, status: 500, error: "Failed to complete booking" };
  }
}

export async function getBookingByTicketCode(ticketCode: string) {
  return prisma.booking.findUnique({
    where: { ticketCode: ticketCode.trim().toUpperCase() },
    include: {
      train: true,
      coach: true,
      seats: { include: { seat: true } },
    },
  });
}

export async function markTicketUsed(ticketCode: string) {
  const existing = await getBookingByTicketCode(ticketCode);
  if (!existing) {
    return { ok: false as const, status: 404, error: "Ticket not found" };
  }

  if (existing.status === BookingStatus.USED) {
    return { ok: false as const, status: 409, error: "Ticket already scanned/used", booking: existing };
  }

  if (existing.status === BookingStatus.CANCELLED) {
    return { ok: false as const, status: 400, error: "Ticket is cancelled", booking: existing };
  }

  const updated = await prisma.booking.update({
    where: { id: existing.id },
    data: { status: BookingStatus.USED },
    include: {
      train: true,
      coach: true,
      seats: { include: { seat: true } },
    },
  });

  return { ok: true as const, booking: updated };
}
