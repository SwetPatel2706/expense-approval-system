// server/src/config/http.config.ts

export const httpConfig = {
  apiPrefix: "/api",
  bodyLimit: "1mb",
  requestTimeoutMs: 10_000,
  cors: {
    origin: "*",  // restrict per env when credentials are needed
  },
};
