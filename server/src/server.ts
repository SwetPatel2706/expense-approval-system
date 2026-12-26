// server/src/server.ts

import { env } from "./config/env.config.js";
import app from "./app.js";
import prisma from "./db.js";
import { logger } from "./logger.js";
import { getConfigWarnings } from "./config/config-warnings.js";

for (const warning of getConfigWarnings(env)) logger.warn(warning);

const server = app.listen(env.PORT, (error?: Error) => {
  if (error) {
    logger.fatal({ err: error }, `Could not listen on port ${env.PORT}`);
    process.exit(1);
  }
  logger.info(`Server running on port ${env.PORT}`);
});

// Finish in-flight requests before exiting (docker stop, Ctrl+C).
for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, () => {
    server.close(async () => {
      await prisma.$disconnect();
      process.exit(0);
    });
  });
}
