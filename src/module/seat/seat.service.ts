import { SeatStatus } from "../../../generated/prisma/enums.js";
import { prisma } from "../../lib/prisma.js";

const LOCK_DURATION_MS = 5 * 60 * 1000; // 5 minutes

export async function releaseExpiredLocks(coachId?: string) {
  const now = new Date();
  await prisma.seat.updateMany({
    where: {
      ...(coachId ? { coachId } : {}),
      status: SeatStatus.LOCKED,
      lockedUntil: { lte: now },
    },
    data: {
      status: SeatStatus.AVAILABLE,
      lockedBySession: null,
      lockedUntil: null,
    },
  });
}

export async function getCoachSeats(trainId: string, coachId?: string) {
  await releaseExpiredLocks(coachId);

  const coach = await prisma.coach.findFirst({
    where: {
      trainId,
      ...(coachId ? { id: coachId } : {}),
    },
    include: {
      seats: {
        orderBy: { seatNumber: "asc" },
        select: {
          id: true,
          seatNumber: true,
          seatType: true,
          status: true,
          lockedUntil: true,
        },
      },
    },
  });

  if (!coach) return null;

  return {
    coach: {
      id: coach.id,
      code: coach.code,
      classType: coach.classType,
      fare: coach.fare,
    },
    seats: coach.seats,
  };
}

export async function lockSeats(input: {
  seatIds: string[];
  sessionId: string;
}) {
  if (!input.seatIds.length || !input.sessionId) {
    return { ok: false as const, status: 400, error: "seatIds and sessionId are required" };
  }

  await releaseExpiredLocks();
  const lockedUntil = new Date(Date.now() + LOCK_DURATION_MS);

  try {
    const result = await prisma.$transaction(async (tx) => {
      const seats = await tx.seat.findMany({
        where: { id: { in: input.seatIds } },
      });

      if (seats.length !== input.seatIds.length) {
        return { ok: false as const, status: 404, error: "One or more seats not found" };
      }

      const unavailable = seats.filter(
        (seat) =>
          seat.status === SeatStatus.BOOKED ||
          (seat.status === SeatStatus.LOCKED && seat.lockedBySession !== input.sessionId)
      );

      if (unavailable.length > 0) {
        return {
          ok: false as const,
          status: 409,
          error: "One or more selected seats are already booked or locked by another user",
          conflictingSeatIds: unavailable.map((s) => s.id),
        };
      }

      await tx.seat.updateMany({
        where: { id: { in: input.seatIds } },
        data: {
          status: SeatStatus.LOCKED,
          lockedBySession: input.sessionId,
          lockedUntil,
        },
      });

      return {
        ok: true as const,
        lockedSeatIds: input.seatIds,
        lockedUntil,
      };
    });

    return result;
  } catch (error) {
    console.error("Seat lock transaction error:", error);
    return { ok: false as const, status: 500, error: "Failed to lock seats" };
  }
}

export async function unlockSeats(seatIds: string[], sessionId: string) {
  await prisma.seat.updateMany({
    where: {
      id: { in: seatIds },
      status: SeatStatus.LOCKED,
      lockedBySession: sessionId,
    },
    data: {
      status: SeatStatus.AVAILABLE,
      lockedBySession: null,
      lockedUntil: null,
    },
  });
}
