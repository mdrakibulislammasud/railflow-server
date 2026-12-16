import express from "express";
import cors from "cors";
import { toNodeHandler } from "better-auth/node";
import { auth } from "./lib/auth.js";
import trainRoutes from "./module/train/train.routes.js";
import seatRoutes from "./module/seat/seat.routes.js";
import bookingRoutes from "./module/booking/booking.routes.js";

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


app.get("/", (_req, res) => {
  res.json({
    success: true,
    message: "RailFlow API is running",
    status: "healthy",
  });
});
app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.use("/api/trains", trainRoutes);
app.use("/api", seatRoutes);
app.use("/api/bookings", bookingRoutes);

export default app;

