import type { Request, Response } from "express";
import { getCoachSeats, lockSeats, unlockSeats } from "./seat.service.js";

export async function handleGetSeats(req: Request, res: Response) {
  try {
    const coachId = typeof req.query.coachId === "string" ? req.query.coachId : undefined;
    const data = await getCoachSeats(req.params.trainId as string, coachId);
    if (!data) {
      return res.status(404).json({ error: "Coach or train seats not found" });
    }
    return res.status(200).json(data);
  } catch (error) {
    console.error("Error getting seats:", error);
    return res.status(500).json({ error: "Failed to load seats" });
  }
}

export async function handleLockSeats(req: Request, res: Response) {
  const { seatIds, sessionId } = req.body ?? {};
  const result = await lockSeats({
    seatIds: Array.isArray(seatIds) ? seatIds : [],
    sessionId: typeof sessionId === "string" ? sessionId : "",
  });

  if (!result.ok) {
    return res.status(result.status).json({
      error: result.error,
      ...("conflictingSeatIds" in result ? { conflictingSeatIds: result.conflictingSeatIds } : {}),
    });
  }

  return res.status(200).json(result);
}

export async function handleUnlockSeats(req: Request, res: Response) {
  const { seatIds, sessionId } = req.body ?? {};
  if (!Array.isArray(seatIds) || typeof sessionId !== "string") {
    return res.status(400).json({ error: "seatIds array and sessionId are required" });
  }
  await unlockSeats(seatIds, sessionId);
  return res.status(200).json({ unlocked: true });
}
