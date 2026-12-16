import { Router } from "express";
import auth from "../../middleware/auth.js";
import {
  handleConsumeTicket,
  handleCreateBooking,
  handleVerifyTicket,
} from "./booking.controller.js";

const router = Router();

router.post("/", auth({ optional: true }), handleCreateBooking);
router.get("/verify/:ticketCode", handleVerifyTicket);
router.patch("/verify/:ticketCode/consume", handleConsumeTicket);

export default router;