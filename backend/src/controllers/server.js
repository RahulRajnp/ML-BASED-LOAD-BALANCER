import metricsCollector from "../services/metricsCollector.js";

/**
 * Servers Controller - Server lifecycle and monitoring management
 * Like a server fleet manager that handles adding, removing, and monitoring servers
 */

class ServersController {
  /**
   * Get all servers with current metrics
   */
  async getAllServers(req, res) {
    try {
      const includeHistory = req.query.includeHistory === "true";
      const includeCluster = req.query.includeCluster !== "false";

      const servers = metricsCollector.getAllServers();
      const response = {
        success: true,
        data: {
          servers: servers.map((server) => ({
            ...server,
            ...(includeHistory && {
              recentHistory: metricsCollector.getServerHistory(server.id, 10),
            }),
          })),
          timestamp: new Date().toISOString(),
        },
      };

      // Add cluster metrics if requested
      if (includeCluster) {
        response.data.cluster = metricsCollector.getClusterMetrics();
      }

      res.json(response);
    } catch (error) {
      console.error("❌ Get Servers Error:", error);
      res.status(500).json({
        success: false,
        error: {
          message: "Failed to retrieve servers",
          details: error.message,
        },
      });
    }
  }

  /**
   * Get specific server details
   */
  async getServer(req, res) {
    try {
      const { serverId } = req.params;
      const includeHistory = req.query.includeHistory !== "false";
      const historyLimit = parseInt(req.query.historyLimit) || 50;

      const server = metricsCollector.getServer(serverId);

      if (!server) {
        return res.status(404).json({
          success: false,
          error: {
            message: "Server not found",
            code: "SERVER_NOT_FOUND",
            serverId,
          },
        });
      }

      // Get server health status
      const healthCheck = await metricsCollector.healthCheck(serverId);

      const response = {
        success: true,
        data: {
          server,
          health: healthCheck,
          ...(includeHistory && {
            history: metricsCollector.getServerHistory(serverId, historyLimit),
          }),
          analytics: this.calculateServerAnalytics(server),
          timestamp: new Date().toISOString(),
        },
      };

      res.json(response);
    } catch (error) {
      console.error("❌ Get Server Error:", error);
      res.status(500).json({
        success: false,
        error: {
          message: "Failed to retrieve server details",
          details: error.message,
        },
      });
    }
  }

  /**
   * Add new server to the cluster
   */
  async addServer(req, res) {
    try {
      const { name, host, port, region, type, tags } = req.body;

      // Validation
      const validationErrors = this.validateServerConfig({
        name,
        host,
        port,
        region,
        type,
      });
      if (validationErrors.length > 0) {
        return res.status(400).json({
          success: false,
          error: {
            message: "Invalid server configuration",
            details: validationErrors,
          },
        });
      }

      // Check if server already exists (by host:port combination)
      const existingServers = metricsCollector.getAllServers();
      const duplicate = existingServers.find(
        (s) => s.host === host && s.port === parseInt(port)
      );

      if (duplicate) {
        return res.status(409).json({
          success: false,
          error: {
            message: "Server already exists",
            code: "DUPLICATE_SERVER",
            existingServer: {
              id: duplicate.id,
              name: duplicate.name,
            },
          },
        });
      }

      // Add the server
      const serverConfig = {
        name,
        host,
        port: parseInt(port),
        region: region || "unknown",
        type: type || "web",
        tags: tags || [],
      };

      const newServer = metricsCollector.addServer(serverConfig);

      console.log(`✅ Server added: ${name} at ${host}:${port}`);

      res.status(201).json({
        success: true,
        data: {
          server: newServer,
          message: `Server '${name}' added successfully`,
          nextSteps: [
            "Server will start receiving metrics collection",
            "Health checks will begin automatically",
            "Server will be available for load balancing",
          ],
        },
      });
    } catch (error) {
      console.error("❌ Add Server Error:", error);
      res.status(500).json({
        success: false,
        error: {
          message: "Failed to add server",
          details: error.message,
        },
      });
    }
  }

  /**
   * Update server configuration
   */
  async updateServer(req, res) {
    try {
      const { serverId } = req.params;
      const updates = req.body;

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

      // Validate updates
      const allowedUpdates = ["name", "region", "type", "tags"];
      const invalidUpdates = Object.keys(updates).filter(
        (key) => !allowedUpdates.includes(key)
      );

      if (invalidUpdates.length > 0) {
        return res.status(400).json({
          success: false,
          error: {
            message: "Invalid update fields",
            details: `Cannot update: ${invalidUpdates.join(", ")}`,
            allowedFields: allowedUpdates,
          },
        });
      }

      // Apply updates
      Object.assign(server, updates);
      server.lastUpdated = new Date().toISOString();

      console.log(`🔄 Server updated: ${server.name} (${serverId})`);

      res.json({
        success: true,
        data: {
          server,
          message: `Server '${server.name}' updated successfully`,
          updatedFields: Object.keys(updates),
        },
      });
    } catch (error) {
      console.error("❌ Update Server Error:", error);
      res.status(500).json({
        success: false,
        error: {
          message: "Failed to update server",
          details: error.message,
        },
      });
    }
  }

  /**
   * Remove server from cluster
   */
  async removeServer(req, res) {
    try {
      const { serverId } = req.params;
      const { force = false } = req.query;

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

      // Safety check - don't remove if it's the only healthy server
      if (!force) {
        const allServers = metricsCollector.getAllServers();
        const healthyServers = allServers.filter(
          (s) => s.metrics.status === "healthy"
        );

        if (
          healthyServers.length === 1 &&
          server.metrics.status === "healthy"
        ) {
          return res.status(400).json({
            success: false,
            error: {
              message: "Cannot remove the only healthy server",
              code: "LAST_HEALTHY_SERVER",
              suggestion: "Add another healthy server first or use force=true",
            },
          });
        }
      }

      const removed = metricsCollector.removeServer(serverId);

      if (!removed) {
        return res.status(500).json({
          success: false,
          error: {
            message: "Failed to remove server",
          },
        });
      }

      console.log(`🗑️  Server removed: ${server.name} (${serverId})`);

      res.json({
        success: true,
        data: {
          message: `Server '${server.name}' removed successfully`,
          removedServer: {
            id: server.id,
            name: server.name,
            host: server.host,
            port: server.port,
          },
        },
      });
    } catch (error) {
      console.error("❌ Remove Server Error:", error);
      res.status(500).json({
        success: false,
        error: {
          message: "Failed to remove server",
          details: error.message,
        },
      });
    }
  }

  /**
   * Get server health status
   */
  async getServerHealth(req, res) {
    try {
      const { serverId } = req.params;

      const healthCheck = await metricsCollector.healthCheck(serverId);

      if (!healthCheck.healthy && healthCheck.error === "Server not found") {
        return res.status(404).json({
          success: false,
          error: {
            message: "Server not found",
            code: "SERVER_NOT_FOUND",
          },
        });
      }

      res.json({
        success: true,
        data: healthCheck,
      });
    } catch (error) {
      console.error("❌ Health Check Error:", error);
      res.status(500).json({
        success: false,
        error: {
          message: "Health check failed",
          details: error.message,
        },
      });
    }
  }

  /**
   * Get cluster-wide server metrics
   */
  async getClusterMetrics(req, res) {
    try {
      const clusterMetrics = metricsCollector.getClusterMetrics();

      if (!clusterMetrics) {
        return res.status(404).json({
          success: false,
          error: {
            message: "No cluster metrics available",
            code: "NO_SERVERS_AVAILABLE",
          },
        });
      }

      // Add additional cluster insights
      const servers = metricsCollector.getAllServers();
      const clusterInsights = {
        ...clusterMetrics,
        insights: {
          capacityUtilization: this.calculateCapacityUtilization(servers),
          loadDistribution: this.analyzeLoadDistribution(servers),
          recommendations: this.generateClusterRecommendations(servers),
        },
        timestamp: new Date().toISOString(),
      };

      res.json({
        success: true,
        data: clusterInsights,
      });
    } catch (error) {
      console.error("❌ Cluster Metrics Error:", error);
      res.status(500).json({
        success: false,
        error: {
          message: "Failed to get cluster metrics",
          details: error.message,
        },
      });
    }
  }

  /**
   * Helper: Validate server configuration
   */
  validateServerConfig(config) {
    const errors = [];

    if (!config.name || config.name.length < 2) {
      errors.push("Server name must be at least 2 characters");
    }

    if (!config.host || !/^[\w\.-]+$/.test(config.host)) {
      errors.push("Invalid host format");
    }

    const port = parseInt(config.port);
    if (!port || port < 1 || port > 65535) {
      errors.push("Port must be between 1 and 65535");
    }

    return errors;
  }

  /**
   * Helper: Calculate server analytics
   */
  calculateServerAnalytics(server) {
    const metrics = server.metrics;

    return {
      loadScore: Math.round((metrics.cpu + metrics.memory) / 2),
      performanceRating: this.getPerformanceRating(metrics),
      utilization: {
        cpu: `${metrics.cpu.toFixed(1)}%`,
        memory: `${metrics.memory.toFixed(1)}%`,
        connections: metrics.activeConnections || 0,
      },
      trends: {
        // In a real system, you'd calculate trends from historical data
        cpuTrend: "stable",
        memoryTrend: "stable",
        latencyTrend: "stable",
      },
    };
  }

  /**
   * Helper: Get performance rating
   */
  getPerformanceRating(metrics) {
    const avgLoad = (metrics.cpu + metrics.memory) / 2;

    if (avgLoad < 40) return "excellent";
    if (avgLoad < 60) return "good";
    if (avgLoad < 80) return "fair";
    return "poor";
  }

  /**
   * Helper: Calculate cluster capacity utilization
   */
  calculateCapacityUtilization(servers) {
    if (servers.length === 0) return 0;

    const totalCapacity = servers.length * 100; // 100% per server
    const usedCapacity = servers.reduce((sum, server) => {
      return sum + (server.metrics.cpu + server.metrics.memory) / 2;
    }, 0);

    return Math.round((usedCapacity / totalCapacity) * 100);
  }

  /**
   * Helper: Analyze load distribution across servers
   */
  analyzeLoadDistribution(servers) {
    const loads = servers.map((s) => (s.metrics.cpu + s.metrics.memory) / 2);
    const avgLoad = loads.reduce((a, b) => a + b, 0) / loads.length;
    const maxLoad = Math.max(...loads);
    const minLoad = Math.min(...loads);

    return {
      average: Math.round(avgLoad),
      max: Math.round(maxLoad),
      min: Math.round(minLoad),
      variance: Math.round(maxLoad - minLoad),
      balance: maxLoad - minLoad < 20 ? "well-balanced" : "imbalanced",
    };
  }

  /**
   * Helper: Generate cluster recommendations
   */
  generateClusterRecommendations(servers) {
    const recommendations = [];

    const overloadedServers = servers.filter(
      (s) => s.metrics.status === "overloaded"
    );
    if (overloadedServers.length > 0) {
      recommendations.push("Consider scaling up or redistributing load");
    }

    const underutilizedServers = servers.filter(
      (s) => s.metrics.cpu < 20 && s.metrics.memory < 30
    );
    if (underutilizedServers.length > servers.length / 2) {
      recommendations.push(
        "Some servers are underutilized - consider scaling down"
      );
    }

    return recommendations;
  }
}

// Export singleton instance
const serversController = new ServersController();

export default serversController;
