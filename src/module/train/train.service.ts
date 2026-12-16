import { SeatStatus } from "../../../generated/prisma/enums.js";
import { prisma } from "../../lib/prisma.js";

export async function searchTrains(params: {
  from?: string;
  to?: string;
  classType?: string;
}) {
  const trains = await prisma.train.findMany({
    where: {
      ...(params.from
        ? { origin: { equals: params.from.trim(), mode: "insensitive" } }
        : {}),
      ...(params.to
        ? { destination: { equals: params.to.trim(), mode: "insensitive" } }
        : {}),
    },
    include: {
      coaches: {
        where: params.classType ? { classType: params.classType as never } : undefined,
        include: {
          seats: { select: { status: true, lockedUntil: true } },
        },
      },
      stops: { orderBy: { stopOrder: "asc" } },
    },
    orderBy: { departureTime: "asc" },
  });

  const now = new Date();

  return trains.map((train) => ({
    id: train.id,
    number: train.number,
    name: train.name,
    origin: train.origin,
    destination: train.destination,
    departureTime: train.departureTime,
    arrivalTime: train.arrivalTime,
    status: train.status,
    delayMinutes: train.delayMinutes,
    coaches: train.coaches.map((coach) => {
      const availableSeats = coach.seats.filter(
        (s) =>
          s.status === SeatStatus.AVAILABLE ||
          (s.status === SeatStatus.LOCKED && s.lockedUntil && s.lockedUntil <= now)
      ).length;

      return {
        id: coach.id,
        code: coach.code,
        classType: coach.classType,
        fare: coach.fare,
        totalSeats: coach.seats.length,
        availableSeats,
      };
    }),
  }));
}

export async function getLiveRouteStatus(trainId: string) {
  const train = await prisma.train.findUnique({
    where: { id: trainId },
    include: {
      stops: { orderBy: { stopOrder: "asc" } },
    },
  });

  if (!train) return null;

  return {
    trainId: train.id,
    number: train.number,
    name: train.name,
    status: train.status,
    delayMinutes: train.delayMinutes,
    currentStopOrder: train.currentStopOrder,
    stops: train.stops.map((stop) => ({
      ...stop,
      state:
        stop.stopOrder < train.currentStopOrder
          ? "PASSED"
          : stop.stopOrder === train.currentStopOrder
          ? "CURRENT"
          : "UPCOMING",
    })),
  };
}
