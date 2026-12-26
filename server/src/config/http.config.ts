// server/src/config/http.config.ts

import { env } from "./env.config.js";

export const httpConfig = {
  bodyLimit: "1mb",
  trustProxy: env.TRUST_PROXY,
  cors: {
    // Auth uses Bearer tokens rather than cookies, so "*" is safe by default.
    origin:
      env.CORS_ORIGIN === "*"
        ? "*"
        : env.CORS_ORIGIN.split(",").map((origin) => origin.trim()),
  },
};
