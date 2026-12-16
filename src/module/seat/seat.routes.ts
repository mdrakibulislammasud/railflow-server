import { Router } from "express";
import { handleGetSeats, handleLockSeats, handleUnlockSeats } from "./seat.controller.js";

const router = Router();

router.get("/trains/:trainId/seats", handleGetSeats);
router.post("/seats/lock", handleLockSeats);
router.post("/seats/unlock", handleUnlockSeats);

export default router;
