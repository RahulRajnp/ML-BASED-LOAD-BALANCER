import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";

// Import routes
import apiRoutes from "./routes/api.js";
import healthRoutes from "./routes/health.js";

// Import middleware
import corsMiddleware from "./middleware/cors.js";
import logger from "./middleware/logger.js";

const app = express();

// Security middleware (like a bouncer for your API)
app.use(helmet());

// CORS configuration
app.use(corsMiddleware);

// Request parsing
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true }));

// Logging middleware
app.use(morgan("combined"));
app.use(logger);

// Routes
app.use("/health", healthRoutes);
app.use("/api/v1", apiRoutes);

// Root endpoint
app.get("/", (req, res) => {
  res.json({
    message: "🧠 ML Load Balancer API",
    version: "1.0.0",
    status: "running",
    endpoints: {
      health: "/health",
      api: "/api/v1",
      routes: {
        servers: "/api/v1/servers",
        metrics: "/api/v1/metrics",
        predict: "/api/v1/predict",
        route: "/api/v1/route",
      },
    },
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    error: "Endpoint not found",
    message: `${req.method} ${req.originalUrl} is not a valid route`,
    availableRoutes: ["/health", "/api/v1"],
  });
});

// Global error handler (like a try-catch for the whole app)
app.use((err, req, res, next) => {
  console.error("❌ Error:", err.message);
  console.error(err.stack);

  res.status(err.status || 500).json({
    error:
      process.env.NODE_ENV === "production"
        ? "Internal Server Error"
        : err.message,
    ...(process.env.NODE_ENV !== "production" && { stack: err.stack }),
  });
});

export default app;
