import type { Request, Response } from "express";
import {
  createBooking,
  getBookingByTicketCode,
  markTicketUsed,
} from "./booking.service.js";

export async function handleCreateBooking(req: Request, res: Response) {
  const user = (req as Request & { user?: { id: string } }).user;
  const { trainId, coachId, seatIds, passengerName, passengerPhone, sessionId } =
    req.body ?? {};

  const result = await createBooking({
    trainId,
    coachId,
    seatIds: Array.isArray(seatIds) ? seatIds : [],
    passengerName,
    passengerPhone,
    sessionId,
    userId: user?.id,
  });

  if (!result.ok) {
    return res.status(result.status).json({ error: result.error });
  }

  return res.status(201).json({ booking: result.booking });
}

export async function handleVerifyTicket(req: Request, res: Response) {
  try {
    const booking = await getBookingByTicketCode(req.params.ticketCode as string);
    if (!booking) {
      return res.status(404).json({ valid: false, error: "Invalid ticket code" });
    }

    return res.status(200).json({
      valid: booking.status === "CONFIRMED",
      booking,
    });
  } catch (error) {
    console.error("Ticket verify error:", error);
    return res.status(500).json({ error: "Failed to verify ticket" });
  }
}

export async function handleConsumeTicket(req: Request, res: Response) {
  const result = await markTicketUsed(req.params.ticketCode as string);
  if (!result.ok) {
    return res.status(result.status).json({
      valid: false,
      error: result.error,
      ...("booking" in result ? { booking: result.booking } : {}),
    });
  }

  return res.status(200).json({
    valid: true,
    message: "Passenger boarded successfully",
    booking: result.booking,
  });
}
