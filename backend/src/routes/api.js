import express from "express";
import serversController from "../controllers/server.js";
import loadBalancerController from "../controllers/loadBalancer.js";
import metricsController from "../controllers/metrics.js";
import { getPrediction } from "../controllers/mlController.js";

const router = express.Router();

// ========== SERVER MANAGEMENT ROUTES ==========
router.get("/servers", serversController.getAllServers.bind(serversController));
router.post("/servers", serversController.addServer.bind(serversController));
router.get(
  "/servers/:serverId",
  serversController.getServer.bind(serversController)
);
router.put(
  "/servers/:serverId",
  serversController.updateServer.bind(serversController)
);
router.delete(
  "/servers/:serverId",
  serversController.removeServer.bind(serversController)
);
router.get(
  "/servers/:serverId/health",
  serversController.getServerHealth.bind(serversController)
);
router.get(
  "/servers/cluster/metrics",
  serversController.getClusterMetrics.bind(serversController)
);

// ========== LOAD BALANCING ROUTES ==========
router.post(
  "/route",
  loadBalancerController.routeRequest.bind(loadBalancerController)
);
router.post(
  "/predict",
  loadBalancerController.predictOptimalServer.bind(loadBalancerController)
);
router.get(
  "/analytics",
  loadBalancerController.getAnalytics.bind(loadBalancerController)
);
router.post(
  "/loadtest",
  loadBalancerController.runLoadTest.bind(loadBalancerController)
);

// ========== METRICS AND MONITORING ROUTES ==========
router.get(
  "/metrics/system",
  metricsController.getSystemMetrics.bind(metricsController)
);
router.get(
  "/metrics/servers/:serverId",
  metricsController.getServerAnalytics.bind(metricsController)
);
router.get(
  "/dashboard",
  metricsController.getDashboardData.bind(metricsController)
);
router.get(
  "/metrics/export",
  metricsController.exportMetrics.bind(metricsController)
);

// ========= MACHINE LEARNING ROUTE ==========
router.post("/predict", getPrediction);


// ========== BACKWARD COMPATIBILITY ROUTES ==========
router.get("/stats/routing", async (req, res) => {
  try {
    const requestRouter = (await import("../services/requestRouter.js"))
      .default;
    const stats = requestRouter.getRoutingStats();
    res.json({ success: true, data: stats });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

router.get("/stats/ml", async (req, res) => {
  try {
    const mlService = (await import("../services/mlService.js")).default;
    const analytics = mlService.getAnalytics();
    res.json({ success: true, data: analytics });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

router.get("/requests/active", async (req, res) => {
  try {
    const requestRouter = (await import("../services/requestRouter.js"))
      .default;
    const activeRequests = requestRouter.getActiveRequests();
    const routingStats = requestRouter.getRoutingStats();
    res.json({
      success: true,
      data: {
        count: activeRequests.length,
        requests: activeRequests,
        totalProcessed: routingStats.totalRequests,
        timestamp: new Date().toISOString(),
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// ========== API DOCUMENTATION ENDPOINT ==========
router.get("/", (req, res) => {
  res.json({
    message: "🧠 ML Load Balancer API v1",
    version: "1.0.0",
    timestamp: new Date().toISOString(),
    endpoints: {
      /* your endpoints structure */
    },
    usage: {
      baseUrl: `${req.protocol}://${req.get("host")}/api/v1`,
      documentation: "Visit /api/v1 for endpoint list",
      healthCheck: "/health",
      webSocket: `ws://${req.get("host")}/`,
    },
    examples: {
      /* your examples structure */
    },
  });
});

export default router;
