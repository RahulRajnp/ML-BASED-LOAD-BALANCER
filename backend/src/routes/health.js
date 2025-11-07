import express from "express";
import metricsCollector from "../services/metricsCollector.js";

const router = express.Router();

/**
 * Basic health check endpoint
 */
router.get("/", (req, res) => {
  const uptime = process.uptime();
  const memoryUsage = process.memoryUsage();

  res.json({
    status: "healthy",
    timestamp: new Date().toISOString(),
    uptime: {
      seconds: Math.floor(uptime),
      formatted: `${Math.floor(uptime / 60)}m ${Math.floor(uptime % 60)}s`,
    },
    memory: {
      used: `${Math.round(memoryUsage.heapUsed / 1024 / 1024)}MB`,
      total: `${Math.round(memoryUsage.heapTotal / 1024 / 1024)}MB`,
    },
    node_version: process.version,
    environment: process.env.NODE_ENV,
  });
});

/**
 * Detailed system health
 */
router.get("/detailed", async (req, res) => {
  try {
    const servers = metricsCollector.getAllServers();
    const clusterMetrics = metricsCollector.getClusterMetrics();

    // Check if any servers are unhealthy
    const unhealthyServers = servers.filter(
      (s) => s.metrics.status !== "healthy"
    );
    const overallHealth =
      unhealthyServers.length === 0
        ? "healthy"
        : unhealthyServers.length < servers.length
        ? "degraded"
        : "unhealthy";

    res.json({
      status: overallHealth,
      timestamp: new Date().toISOString(),
      servers: {
        total: servers.length,
        healthy: servers.filter((s) => s.metrics.status === "healthy").length,
        unhealthy: unhealthyServers.length,
        details: servers.map((s) => ({
          id: s.id,
          name: s.name,
          status: s.metrics.status,
          cpu: `${s.metrics.cpu.toFixed(1)}%`,
          memory: `${s.metrics.memory.toFixed(1)}%`,
          latency: `${s.metrics.latency.toFixed(0)}ms`,
        })),
      },
      cluster: clusterMetrics,
      system: {
        uptime: process.uptime(),
        memory: process.memoryUsage(),
        cpu_usage: process.cpuUsage(),
      },
    });
  } catch (error) {
    res.status(500).json({
      status: "error",
      message: error.message,
      timestamp: new Date().toISOString(),
    });
  }
});

export default router;
