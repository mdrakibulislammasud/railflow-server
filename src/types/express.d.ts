import "express-serve-static-core";

declare module "express-serve-static-core" {
  interface Request {
    user?: {
      id: string;
      name?: string | null;
      email?: string | null;
      emailVerified?: boolean;
      image?: string | null;
      role?: string | null;
      status?: string | null;
      phone?: string | null;
    };

    session?: {
      id?: string;
      userId?: string;
      expiresAt?: Date | string;
    };
  }
}
