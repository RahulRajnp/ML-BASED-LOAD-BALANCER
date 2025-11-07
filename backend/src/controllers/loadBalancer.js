import mlService from "../services/mlService.js";
import requestRouter from "../services/requestRouter.js";
import metricsCollector from "../services/metricsCollector.js";

/**
 * Load Balancer Controller - Main routing and prediction logic
 * Think of this as the control tower coordinating all traffic decisions
 */

class LoadBalancerController {
  /**
   * Route incoming request to optimal server
   * Main entry point for load balancing
   */
  async routeRequest(req, res) {
    try {
      const startTime = Date.now();

      // Extract request details from body and headers
      const requestDetails = {
        method: req.body.method || req.method,
        path: req.body.path || req.originalUrl,
        sessionId: req.body.sessionId || req.headers["x-session-id"],
        priority: req.body.priority || "normal",
        userAgent: req.get("User-Agent"),
        clientIp: req.ip || req.connection.remoteAddress,
        contentType: req.get("Content-Type"),
        requestSize: req.get("Content-Length") || 0,
        timestamp: Date.now(),
      };

      console.log(
        `🔄 LoadBalancer: Processing ${requestDetails.method} ${requestDetails.path}`
      );

      // Route the request
      const routingResult = await requestRouter.routeRequest(requestDetails, {
        enableStickySession: req.body.enableStickySession !== false,
        maxRetries: req.body.maxRetries || 3,
      });

      // Add performance metrics
      const processingTime = Date.now() - startTime;

      const response = {
        success: routingResult.success,
        data: {
          ...routingResult,
          processingTime,
          metadata: {
            requestReceived: new Date(startTime).toISOString(),
            requestProcessed: new Date().toISOString(),
            loadBalancerVersion: "1.0.0",
          },
        },
      };

      // Set appropriate status code
      const statusCode = routingResult.success ? 200 : 503; // Service Unavailable if routing failed

      res.status(statusCode).json(response);
    } catch (error) {
      console.error("❌ LoadBalancer Error:", error);

      res.status(500).json({
        success: false,
        error: {
          message: "Load balancer internal error",
          details:
            process.env.NODE_ENV === "development"
              ? error.message
              : "Internal server error",
          timestamp: new Date().toISOString(),
        },
      });
    }
  }

  /**
   * Get ML prediction for server selection
   * Used for testing and analytics
   */
  async predictOptimalServer(req, res) {
    try {
      const { requestContext, customMetrics } = req.body || {};

      // Get current server metrics or use custom ones for testing
      let serverMetrics;
      if (customMetrics) {
        serverMetrics = customMetrics;
      } else {
        const servers = metricsCollector.getAllServers();
        if (servers.length === 0) {
          return res.status(400).json({
            success: false,
            error: {
              message: "No servers available for prediction",
              code: "NO_SERVERS_AVAILABLE",
            },
          });
        }

        serverMetrics = servers.map((server) => ({
          ...server.metrics,
          serverId: server.id,
          name: server.name,
          host: server.host,
          port: server.port,
        }));
      }

      // Get ML prediction
      const prediction = await mlService.predictRoute(
        serverMetrics,
        requestContext
      );

      // Enhance response with additional context
      const enhancedPrediction = {
        ...prediction,
        requestAnalysis: {
          serverCount: serverMetrics.length,
          healthyServers: serverMetrics.filter((s) => s.status === "healthy")
            .length,
          averageLoad: this.calculateAverageLoad(serverMetrics),
          recommendedAction: this.getRecommendedAction(
            prediction,
            serverMetrics
          ),
        },
      };

      res.json({
        success: true,
        data: enhancedPrediction,
      });
    } catch (error) {
      console.error("❌ ML Prediction Error:", error);

      res.status(500).json({
        success: false,
        error: {
          message: "ML prediction failed",
          details: error.message,
          timestamp: new Date().toISOString(),
        },
      });
    }
  }

  /**
   * Get comprehensive load balancing analytics
   */
  async getAnalytics(req, res) {
    try {
      const timeRange = req.query.timeRange || "1h"; // 1h, 24h, 7d
      const includeHistory = req.query.includeHistory === "true";

      // Gather analytics from all services
      const routingStats = requestRouter.getRoutingStats();
      const mlAnalytics = mlService.getAnalytics();
      const clusterMetrics = metricsCollector.getClusterMetrics();
      const servers = metricsCollector.getAllServers();

      // Calculate additional insights
      const analytics = {
        overview: {
          totalRequests: routingStats.totalRequests,
          successRate: routingStats.successRate,
          avgResponseTime: routingStats.avgResponseTime,
          activeRequests: routingStats.activeRequests,
          timestamp: new Date().toISOString(),
        },

        performance: {
          routing: {
            strategiesUsed: routingStats.routingStrategies,
            mostUsedStrategy: this.getMostUsedStrategy(
              routingStats.routingStrategies
            ),
            failureRate: (
              (routingStats.failedRoutes /
                Math.max(routingStats.totalRequests, 1)) *
              100
            ).toFixed(2),
          },

          ml: {
            modelAccuracy: mlAnalytics.modelStats?.accuracy || 0,
            avgConfidence: mlAnalytics.avgConfidence,
            totalPredictions: mlAnalytics.totalPredictions,
            serverDistribution: mlAnalytics.serverDistribution,
          },
        },

        cluster: {
          servers: {
            total: servers.length,
            healthy: servers.filter((s) => s.metrics.status === "healthy")
              .length,
            overloaded: servers.filter((s) => s.metrics.status === "overloaded")
              .length,
            slow: servers.filter((s) => s.metrics.status === "slow").length,
          },

          resources: clusterMetrics?.averageMetrics || {},

          capacity: {
            totalConnections:
              clusterMetrics?.totalMetrics?.activeConnections || 0,
            requestsPerSecond:
              clusterMetrics?.totalMetrics?.requestsPerSecond || 0,
            estimatedMaxCapacity: this.estimateMaxCapacity(servers),
          },
        },

        recommendations: this.generateRecommendations(
          servers,
          routingStats,
          mlAnalytics
        ),

        ...(includeHistory && {
          history: {
            recentDecisions: routingStats.recentDecisions || [],
            mlPredictions: mlAnalytics.lastPrediction
              ? [mlAnalytics.lastPrediction]
              : [],
          },
        }),
      };

      res.json({
        success: true,
        data: analytics,
        metadata: {
          timeRange,
          generatedAt: new Date().toISOString(),
          version: "1.0.0",
        },
      });
    } catch (error) {
      console.error("❌ Analytics Error:", error);

      res.status(500).json({
        success: false,
        error: {
          message: "Failed to generate analytics",
          details: error.message,
        },
      });
    }
  }

  /**
   * Test load balancer with synthetic traffic
   */
  async runLoadTest(req, res) {
    try {
      const {
        requestCount = 100,
        concurrency = 10,
        requestTypes = ["api", "web_page", "static"],
        duration = 60, // seconds
      } = req.body;

      console.log(
        `🧪 Starting load test: ${requestCount} requests over ${duration}s`
      );

      const testResults = {
        testId: `load_test_${Date.now()}`,
        startTime: new Date().toISOString(),
        configuration: {
          requestCount,
          concurrency,
          requestTypes,
          duration,
        },
        results: {
          totalRequests: 0,
          successfulRequests: 0,
          failedRequests: 0,
          avgResponseTime: 0,
          serverDistribution: {},
          errors: [],
        },
      };

      // Start load test in background
      this.executeLoadTest(
        testResults,
        requestCount,
        concurrency,
        requestTypes
      );

      // Return immediate response
      res.json({
        success: true,
        data: {
          message: "Load test started",
          testId: testResults.testId,
          estimatedDuration: `${duration} seconds`,
          status: "running",
        },
      });
    } catch (error) {
      console.error("❌ Load Test Error:", error);

      res.status(500).json({
        success: false,
        error: {
          message: "Failed to start load test",
          details: error.message,
        },
      });
    }
  }

  /**
   * Helper: Calculate average server load
   */
  calculateAverageLoad(serverMetrics) {
    if (serverMetrics.length === 0) return 0;

    const totalLoad = serverMetrics.reduce((sum, server) => {
      return sum + (server.cpu + server.memory) / 2;
    }, 0);

    return Math.round(totalLoad / serverMetrics.length);
  }

  /**
   * Helper: Get recommended action based on prediction
   */
  getRecommendedAction(prediction, serverMetrics) {
    const selectedServer = serverMetrics[prediction.prediction.serverId];
    const avgLoad = this.calculateAverageLoad(serverMetrics);

    if (avgLoad > 80) {
      return "SCALE_UP"; // Add more servers
    } else if (avgLoad < 30 && serverMetrics.length > 3) {
      return "SCALE_DOWN"; // Remove excess servers
    } else if (selectedServer?.status === "overloaded") {
      return "REDISTRIBUTE_LOAD"; // Balance traffic better
    } else {
      return "MAINTAIN"; // Current setup is optimal
    }
  }

  /**
   * Helper: Get most used routing strategy
   */
  getMostUsedStrategy(strategies) {
    return Object.entries(strategies).reduce((a, b) =>
      strategies[a[0]] > strategies[b[0]] ? a : b
    )[0];
  }

  /**
   * Helper: Estimate maximum cluster capacity
   */
  estimateMaxCapacity(servers) {
    // Simple estimation based on server count and average capacity
    const baseCapacityPerServer = 200; // requests per second
    const healthyServers = servers.filter(
      (s) => s.metrics.status === "healthy"
    ).length;

    return healthyServers * baseCapacityPerServer;
  }

  /**
   * Helper: Generate system recommendations
   */
  generateRecommendations(servers, routingStats, mlAnalytics) {
    const recommendations = [];

    // Server health recommendations
    const unhealthyServers = servers.filter(
      (s) => s.metrics.status !== "healthy"
    ).length;
    if (unhealthyServers > 0) {
      recommendations.push({
        type: "SERVER_HEALTH",
        priority: "HIGH",
        message: `${unhealthyServers} server(s) need attention`,
        action: "Check server resources and optimize",
      });
    }

    // Load balancing strategy recommendations
    if (routingStats.successRate < 95) {
      recommendations.push({
        type: "SUCCESS_RATE",
        priority: "MEDIUM",
        message: `Success rate is ${routingStats.successRate}%`,
        action: "Review routing strategy and server capacity",
      });
    }

    // ML model recommendations
    if (mlAnalytics.modelStats?.accuracy < 70) {
      recommendations.push({
        type: "ML_MODEL",
        priority: "LOW",
        message: "ML model accuracy could be improved",
        action: "Collect more training data and retrain model",
      });
    }

    return recommendations;
  }

  /**
   * Helper: Execute load test (simplified implementation)
   */
  async executeLoadTest(testResults, requestCount, concurrency, requestTypes) {
    // This is a simplified load test - in production you'd use proper load testing tools
    console.log(`🔄 Executing ${requestCount} test requests...`);

    // Simulate load test execution
    // In a real implementation, this would make actual requests
  }
}

// Export singleton instance
const loadBalancerController = new LoadBalancerController();

export default loadBalancerController;
