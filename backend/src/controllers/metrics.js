import metricsCollector from "../services/metricsCollector.js";
import requestRouter from "../services/requestRouter.js";
import mlService from "../services/mlService.js";

/**
 * Metrics Controller - Analytics, monitoring, and performance insights
 * Like a business intelligence dashboard for your load balancer
 */

class MetricsController {
  /**
   * Get comprehensive system metrics
   */
  async getSystemMetrics(req, res) {
    try {
      const timeRange = req.query.timeRange || "1h";
      const includeHistory = req.query.includeHistory === "true";

      // Gather metrics from all components
      const servers = metricsCollector.getAllServers();
      const clusterMetrics = metricsCollector.getClusterMetrics();
      const routingStats = requestRouter.getRoutingStats();
      const mlAnalytics = mlService.getAnalytics();

      const systemMetrics = {
        timestamp: new Date().toISOString(),
        timeRange,

        // System overview
        overview: {
          totalServers: servers.length,
          healthyServers: servers.filter((s) => s.metrics.status === "healthy")
            .length,
          totalRequests: routingStats.totalRequests,
          successRate: routingStats.successRate,
          avgResponseTime: routingStats.avgResponseTime,
        },

        // Server metrics
        servers: {
          individual: servers.map((server) => ({
            id: server.id,
            name: server.name,
            status: server.metrics.status,
            cpu: Math.round(server.metrics.cpu * 100) / 100,
            memory: Math.round(server.metrics.memory * 100) / 100,
            latency: Math.round(server.metrics.latency),
            activeConnections: server.metrics.activeConnections || 0,
            requestsHandled: server.metrics.requestsPerSecond || 0,
          })),
          cluster: clusterMetrics,
        },

        // Routing performance
        routing: {
          strategies: routingStats.routingStrategies,
          activeRequests: routingStats.activeRequests,
          failureRate: (
            (routingStats.failedRoutes /
              Math.max(routingStats.totalRequests, 1)) *
            100
          ).toFixed(2),
          sessionMapSize: routingStats.sessionMapSize || 0,
        },

        // ML performance
        ml: {
          accuracy: mlAnalytics.modelStats?.accuracy || 0,
          avgConfidence: Math.round(mlAnalytics.avgConfidence || 0),
          totalPredictions: mlAnalytics.totalPredictions || 0,
          serverDistribution: mlAnalytics.serverDistribution || {},
        },

        // Performance insights
        insights: {
          bottlenecks: this.identifyBottlenecks(servers, routingStats),
          recommendations: this.generateRecommendations(
            servers,
            routingStats,
            mlAnalytics
          ),
          alerts: this.generateAlerts(servers, routingStats),
        },

        ...(includeHistory && {
          history: {
            recentDecisions: routingStats.recentDecisions?.slice(-10) || [],
            serverHistory: this.getRecentServerHistory(servers, 20),
          },
        }),
      };

      res.json({
        success: true,
        data: systemMetrics,
      });
    } catch (error) {
      console.error("❌ System Metrics Error:", error);
      res.status(500).json({
        success: false,
        error: {
          message: "Failed to retrieve system metrics",
          details: error.message,
        },
      });
    }
  }

  /**
   * Get server performance analytics
   */
  async getServerAnalytics(req, res) {
    try {
      const { serverId } = req.params;
      const timeRange = req.query.timeRange || "1h";
      const historyLimit = parseInt(req.query.limit) || 100;

      if (!serverId) {
        return res.status(400).json({
          success: false,
          error: {
            message: "Server ID is required",
            code: "MISSING_SERVER_ID",
          },
        });
      }

      const server = metricsCollector.getServer(serverId);
      if (!server) {
        return res.status(404).json({
          success: false,
          error: {
            message: "Server not found",
            code: "SERVER_NOT_FOUND",
          },
        });
      }

      const history = metricsCollector.getServerHistory(serverId, historyLimit);

      const analytics = {
        server: {
          id: server.id,
          name: server.name,
          status: server.metrics.status,
          uptime: this.calculateUptime(server.createdAt),
        },

        currentMetrics: {
          cpu: server.metrics.cpu,
          memory: server.metrics.memory,
          latency: server.metrics.latency,
          activeConnections: server.metrics.activeConnections,
          requestsPerSecond: server.metrics.requestsPerSecond,
          errorRate: server.metrics.errorRate,
        },

        trends: this.calculateTrends(history),

        performance: {
          averages: this.calculateAverages(history),
          peaks: this.findPeaks(history),
          stability: this.calculateStability(history),
        },

        predictions: {
          nextHourLoad: this.predictLoad(history),
          recommendedActions: this.getServerRecommendations(server, history),
        },

        history: history.slice(-50), // Last 50 data points
        timestamp: new Date().toISOString(),
      };

      res.json({
        success: true,
        data: analytics,
      });
    } catch (error) {
      console.error("❌ Server Analytics Error:", error);
      res.status(500).json({
        success: false,
        error: {
          message: "Failed to retrieve server analytics",
          details: error.message,
        },
      });
    }
  }

  /**
   * Get real-time performance dashboard data
   */
  async getDashboardData(req, res) {
    try {
      const refreshRate = req.query.refreshRate || "5s";

      // Get live data for dashboard widgets
      const servers = metricsCollector.getAllServers();
      const routingStats = requestRouter.getRoutingStats();
      const activeRequests = requestRouter.getActiveRequests();

      const dashboardData = {
        timestamp: new Date().toISOString(),
        refreshRate,

        // Key metrics widgets
        widgets: {
          serverStatus: {
            total: servers.length,
            healthy: servers.filter((s) => s.metrics.status === "healthy")
              .length,
            warning: servers.filter((s) => s.metrics.status === "slow").length,
            critical: servers.filter((s) => s.metrics.status === "overloaded")
              .length,
          },

          traffic: {
            totalRequests: routingStats.totalRequests,
            requestsPerMinute: this.calculateRequestsPerMinute(routingStats),
            successRate: routingStats.successRate,
            avgResponseTime: routingStats.avgResponseTime,
            activeRequests: activeRequests.length,
          },

          resources: {
            avgCpuUsage: this.calculateAverageMetric(servers, "cpu"),
            avgMemoryUsage: this.calculateAverageMetric(servers, "memory"),
            avgLatency: this.calculateAverageMetric(servers, "latency"),
            totalConnections: servers.reduce(
              (sum, s) => sum + (s.metrics.activeConnections || 0),
              0
            ),
          },

          alerts: this.getActiveAlerts(servers, routingStats),
        },

        // Chart data
        charts: {
          serverLoads: servers.map((s) => ({
            name: s.name,
            cpu: Math.round(s.metrics.cpu),
            memory: Math.round(s.metrics.memory),
            latency: Math.round(s.metrics.latency),
          })),

          routingDistribution: this.getRoutingDistribution(routingStats),

          responseTimeHistogram:
            this.generateResponseTimeHistogram(routingStats),
        },

        // Live server list
        servers: servers.map((server) => ({
          id: server.id,
          name: server.name,
          status: server.metrics.status,
          load: Math.round((server.metrics.cpu + server.metrics.memory) / 2),
          connections: server.metrics.activeConnections || 0,
          lastSeen: server.lastUpdated,
        })),
      };

      res.json({
        success: true,
        data: dashboardData,
      });
    } catch (error) {
      console.error("❌ Dashboard Data Error:", error);
      res.status(500).json({
        success: false,
        error: {
          message: "Failed to retrieve dashboard data",
          details: error.message,
        },
      });
    }
  }

  /**
   * Export metrics data for external analysis
   */
  async exportMetrics(req, res) {
    try {
      const format = req.query.format || "json"; // json, csv
      const timeRange = req.query.timeRange || "24h";
      const includeServers = req.query.servers
        ? req.query.servers.split(",")
        : null;

      const servers = metricsCollector.getAllServers();
      const routingStats = requestRouter.getRoutingStats();

      let exportData = {
        exportedAt: new Date().toISOString(),
        timeRange,
        summary: {
          totalServers: servers.length,
          totalRequests: routingStats.totalRequests,
          successRate: routingStats.successRate,
        },
        servers: servers
          .filter((s) => !includeServers || includeServers.includes(s.id))
          .map((server) => ({
            id: server.id,
            name: server.name,
            host: server.host,
            port: server.port,
            region: server.region,
            currentMetrics: server.metrics,
            history: metricsCollector.getServerHistory(server.id, 100),
          })),
        routing: routingStats,
      };

      if (format === "csv") {
        const csv = this.convertToCSV(exportData);
        res.setHeader("Content-Type", "text/csv");
        res.setHeader(
          "Content-Disposition",
          `attachment; filename=metrics-${Date.now()}.csv`
        );
        res.send(csv);
      } else {
        res.setHeader("Content-Type", "application/json");
        res.setHeader(
          "Content-Disposition",
          `attachment; filename=metrics-${Date.now()}.json`
        );
        res.json({
          success: true,
          data: exportData,
        });
      }
    } catch (error) {
      console.error("❌ Export Metrics Error:", error);
      res.status(500).json({
        success: false,
        error: {
          message: "Failed to export metrics",
          details: error.message,
        },
      });
    }
  }

  // Helper methods

  identifyBottlenecks(servers, routingStats) {
    const bottlenecks = [];

    // High latency servers
    const highLatencyServers = servers.filter((s) => s.metrics.latency > 200);
    if (highLatencyServers.length > 0) {
      bottlenecks.push({
        type: "HIGH_LATENCY",
        severity: "medium",
        affected: highLatencyServers.map((s) => s.name),
        description: "Some servers are experiencing high response times",
      });
    }

    // Overloaded servers
    const overloadedServers = servers.filter(
      (s) => s.metrics.status === "overloaded"
    );
    if (overloadedServers.length > 0) {
      bottlenecks.push({
        type: "SERVER_OVERLOAD",
        severity: "high",
        affected: overloadedServers.map((s) => s.name),
        description: "Servers are running at maximum capacity",
      });
    }

    // Low success rate
    if (routingStats.successRate < 95) {
      bottlenecks.push({
        type: "LOW_SUCCESS_RATE",
        severity: "high",
        description: `Success rate is ${routingStats.successRate}%`,
      });
    }

    return bottlenecks;
  }

  generateRecommendations(servers, routingStats, mlAnalytics) {
    const recommendations = [];

    // Scale recommendations
    const avgLoad = this.calculateAverageMetric(servers, "cpu");
    if (avgLoad > 75) {
      recommendations.push({
        type: "SCALE_UP",
        priority: "high",
        action: "Add more servers to handle increased load",
      });
    } else if (avgLoad < 25 && servers.length > 2) {
      recommendations.push({
        type: "SCALE_DOWN",
        priority: "low",
        action: "Consider reducing server count to optimize costs",
      });
    }

    // ML model recommendations
    if (mlAnalytics.modelStats?.accuracy < 70) {
      recommendations.push({
        type: "ML_TRAINING",
        priority: "medium",
        action: "Retrain ML model with more historical data",
      });
    }

    return recommendations;
  }

  generateAlerts(servers, routingStats) {
    const alerts = [];

    // Critical server alerts
    servers.forEach((server) => {
      if (server.metrics.cpu > 90) {
        alerts.push({
          type: "CRITICAL",
          server: server.name,
          message: `CPU usage is ${server.metrics.cpu.toFixed(1)}%`,
          timestamp: new Date().toISOString(),
        });
      }

      if (server.metrics.memory > 90) {
        alerts.push({
          type: "CRITICAL",
          server: server.name,
          message: `Memory usage is ${server.metrics.memory.toFixed(1)}%`,
          timestamp: new Date().toISOString(),
        });
      }
    });

    // Routing alerts
    if (routingStats.successRate < 90) {
      alerts.push({
        type: "WARNING",
        message: `Low success rate: ${routingStats.successRate}%`,
        timestamp: new Date().toISOString(),
      });
    }

    return alerts;
  }

  calculateAverageMetric(servers, metric) {
    if (servers.length === 0) return 0;
    const total = servers.reduce(
      (sum, server) => sum + server.metrics[metric],
      0
    );
    return Math.round((total / servers.length) * 100) / 100;
  }

  calculateUptime(createdAt) {
    const now = Date.now();
    const created = new Date(createdAt).getTime();
    const uptimeMs = now - created;

    const hours = Math.floor(uptimeMs / (1000 * 60 * 60));
    const minutes = Math.floor((uptimeMs % (1000 * 60 * 60)) / (1000 * 60));

    return `${hours}h ${minutes}m`;
  }

  calculateTrends(history) {
    if (history.length < 10) return null;

    const recent = history.slice(-10);
    const older = history.slice(-20, -10);

    if (older.length === 0) return null;

    const recentAvg = {
      cpu: recent.reduce((s, h) => s + h.cpu, 0) / recent.length,
      memory: recent.reduce((s, h) => s + h.memory, 0) / recent.length,
      latency: recent.reduce((s, h) => s + h.latency, 0) / recent.length,
    };

    const olderAvg = {
      cpu: older.reduce((s, h) => s + h.cpu, 0) / older.length,
      memory: older.reduce((s, h) => s + h.memory, 0) / older.length,
      latency: older.reduce((s, h) => s + h.latency, 0) / older.length,
    };

    return {
      cpu: recentAvg.cpu > olderAvg.cpu ? "increasing" : "decreasing",
      memory: recentAvg.memory > olderAvg.memory ? "increasing" : "decreasing",
      latency:
        recentAvg.latency > olderAvg.latency ? "increasing" : "decreasing",
    };
  }

  calculateAverages(history) {
    if (history.length === 0) return null;

    return {
      cpu: Math.round(history.reduce((s, h) => s + h.cpu, 0) / history.length),
      memory: Math.round(
        history.reduce((s, h) => s + h.memory, 0) / history.length
      ),
      latency: Math.round(
        history.reduce((s, h) => s + h.latency, 0) / history.length
      ),
    };
  }

  findPeaks(history) {
    if (history.length === 0) return null;

    return {
      maxCpu: Math.max(...history.map((h) => h.cpu)),
      maxMemory: Math.max(...history.map((h) => h.memory)),
      maxLatency: Math.max(...history.map((h) => h.latency)),
    };
  }

  calculateStability(history) {
    if (history.length < 5) return "insufficient_data";

    // Calculate coefficient of variation for CPU
    const cpuValues = history.map((h) => h.cpu);
    const mean = cpuValues.reduce((a, b) => a + b, 0) / cpuValues.length;
    const variance =
      cpuValues.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) /
      cpuValues.length;
    const stdDev = Math.sqrt(variance);
    const cv = stdDev / mean;

    if (cv < 0.1) return "very_stable";
    if (cv < 0.2) return "stable";
    if (cv < 0.4) return "moderate";
    return "unstable";
  }

  predictLoad(history) {
    // Simple linear prediction based on recent trend
    if (history.length < 5) return null;

    const recent = history.slice(-5);
    const trend = (recent[4].cpu - recent[0].cpu) / 4;
    const nextHourCpu = Math.max(0, Math.min(100, recent[4].cpu + trend * 12)); // 12 intervals per hour

    return {
      predictedCpu: Math.round(nextHourCpu),
      confidence: trend === 0 ? "high" : Math.abs(trend) < 2 ? "medium" : "low",
    };
  }

  getServerRecommendations(server, history) {
    const recommendations = [];
    const metrics = server.metrics;

    if (metrics.cpu > 80) {
      recommendations.push("Consider reducing load on this server");
    }

    if (metrics.latency > 200) {
      recommendations.push("Investigate network or processing delays");
    }

    if (metrics.errorRate > 5) {
      recommendations.push("Check server logs for errors");
    }

    return recommendations;
  }

  getRecentServerHistory(servers, limit) {
    const history = {};
    servers.forEach((server) => {
      history[server.id] = metricsCollector.getServerHistory(server.id, limit);
    });
    return history;
  }

  calculateRequestsPerMinute(routingStats) {
    // This is a simplified calculation
    // In a real system, you'd track requests over time
    return Math.round(
      routingStats.totalRequests / Math.max(1, process.uptime() / 60)
    );
  }

  getActiveAlerts(servers, routingStats) {
    const alerts = this.generateAlerts(servers, routingStats);
    return alerts.filter((alert) => alert.type === "CRITICAL").slice(0, 5); // Top 5 critical alerts
  }

  getRoutingDistribution(routingStats) {
    return Object.entries(routingStats.routingStrategies).map(
      ([strategy, count]) => ({
        strategy,
        count,
        percentage:
          routingStats.totalRequests > 0
            ? Math.round((count / routingStats.totalRequests) * 100)
            : 0,
      })
    );
  }

  generateResponseTimeHistogram(routingStats) {
    // Simplified histogram - in a real system you'd collect actual response times
    const avgTime = routingStats.avgResponseTime;
    return [
      { range: "0-50ms", count: Math.floor(Math.random() * 20) },
      { range: "50-100ms", count: Math.floor(Math.random() * 40) },
      { range: "100-200ms", count: Math.floor(Math.random() * 30) },
      { range: "200ms+", count: Math.floor(Math.random() * 10) },
    ];
  }

  convertToCSV(data) {
    // Simplified CSV conversion
    let csv = "Server,CPU,Memory,Latency,Status\n";
    data.servers.forEach((server) => {
      csv += `${server.name},${server.currentMetrics.cpu},${server.currentMetrics.memory},${server.currentMetrics.latency},${server.currentMetrics.status}\n`;
    });
    return csv;
  }
}

// Export singleton instance
const metricsController = new MetricsController();

export default metricsController;
