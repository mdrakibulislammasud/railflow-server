import type { Request, Response } from "express";
import { getLiveRouteStatus, searchTrains } from "./train.service.js";

export async function handleSearchTrains(req: Request, res: Response) {
  try {
    const from = typeof req.query.from === "string" ? req.query.from : undefined;
    const to = typeof req.query.to === "string" ? req.query.to : undefined;
    const classType =
      typeof req.query.classType === "string" ? req.query.classType : undefined;

    const trains = await searchTrains({ from, to, classType });
    return res.status(200).json({ trains });
  } catch (error) {
    console.error("Error searching trains:", error);
    return res.status(500).json({ error: "Failed to fetch trains" });
  }
}

export async function handleLiveRouteStatus(req: Request, res: Response) {
  try {
    const data = await getLiveRouteStatus(req.params.trainId as string);
    if (!data) {
      return res.status(404).json({ error: "Train not found" });
    }
    return res.status(200).json(data);
  } catch (error) {
    console.error("Error fetching live route:", error);
    return res.status(500).json({ error: "Failed to fetch live route status" });
  }
}
