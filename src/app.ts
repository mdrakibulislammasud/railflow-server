import express from "express";
import cors from "cors";
import { toNodeHandler } from "better-auth/node";
import { auth } from "./lib/auth";
import trainRoutes from "./module/train/train.routes";
import seatRoutes from "./module/seat/seat.routes";
import bookingRoutes from "./module/booking/booking.routes";

const app = express();

app.use(
  cors({
    origin: process.env.CLIENT_URL || "http://localhost:3000",
    credentials: true,
  })
);

// Better Auth handler
app.all("/api/auth/*splat", toNodeHandler(auth));

app.use(express.json());

app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.use("/api/trains", trainRoutes);
app.use("/api", seatRoutes);
app.use("/api/bookings", bookingRoutes);

export default app;