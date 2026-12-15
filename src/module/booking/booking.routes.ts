import { Router } from "express";
import { optionalAuth } from "../../middleware/auth";
import {
  handleConsumeTicket,
  handleCreateBooking,
  handleVerifyTicket,
} from "./booking.controller";

const router = Router();

router.post("/", optionalAuth, handleCreateBooking);
router.get("/verify/:ticketCode", handleVerifyTicket);
router.patch("/verify/:ticketCode/consume", handleConsumeTicket);

export default router;