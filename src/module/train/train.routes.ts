import { Router } from "express";
import { handleLiveRouteStatus, handleSearchTrains } from "./train.controller.js";

const router = Router();

router.get("/", handleSearchTrains);
router.get("/:trainId/live-status", handleLiveRouteStatus);

export default router;
