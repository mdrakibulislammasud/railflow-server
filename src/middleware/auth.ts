import type {} from "../types/express.js";
import type { NextFunction, Request, Response } from "express";
import { fromNodeHeaders } from "better-auth/node";
import { auth as authFromLib } from "../lib/auth.js";

export enum UserRole {
  USER = "USER",
  ADMIN = "ADMIN",
}

interface AuthOptions {
  optional?: boolean;
}

const auth = (...args: [...UserRole[]] | [...UserRole[], AuthOptions]) => {
  const lastArg = args[args.length - 1];
  const hasOptions = typeof lastArg === "object" && lastArg !== null;
  const options: AuthOptions = hasOptions ? (lastArg as AuthOptions) : {};
  const roles = (hasOptions ? args.slice(0, -1) : args) as UserRole[];

  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const session = await authFromLib.api.getSession({
        headers: fromNodeHeaders(req.headers),
      });

      if (!session || !session.user) {
        if (options.optional) {
          return next();
        }
        return res.status(401).json({
          success: false,
          message: "Unauthorized",
        });
      }

      const userStatus = (session.user as { status?: string }).status?.toUpperCase();
      if (userStatus === "BANNED") {
        return res.status(403).json({
          success: false,
          message: "Your account has been banned",
        });
      }

      const userRole = String((session.user as { role?: string }).role ?? "USER").toUpperCase();
      if (roles.length > 0 && !roles.includes(userRole as UserRole)) {
        return res.status(403).json({
          success: false,
          message: "Forbidden",
        });
      }

      req.user = session.user;
      req.session = session.session;

      return next();
    } catch (error) {
      console.error("Auth middleware error:", error);
      if (options.optional) {
        return next();
      }
      return res.status(500).json({
        success: false,
        message: "Authentication check failed",
      });
    }
  };
};

export default auth;

