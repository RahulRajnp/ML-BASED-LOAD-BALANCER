import mlService from "./mlService.js";
import metricsCollector from "./metricsCollector.js";
import { v4 as uuidv4 } from "uuid";

/**
 * Request Router - Handles actual traffic routing based on ML predictions
 * Think of this as a smart traffic controller that directs requests to optimal servers
 */

class RequestRouter {
  constructor() {
    this.activeRequests = new Map(); // Track ongoing requests
    this.routingHistory = []; // Store routing decisions
    this.routingStats = {
      totalRequests: 0,
      successfulRoutes: 0,
      failedRoutes: 0,
      avgResponseTime: 0,
      routingStrategies: {
        ml_prediction: 0,
        fallback_roundrobin: 0,
        sticky_session: 0,
        health_check: 0,
      },
    };

    // Configuration
    this.config = {
      maxRetries: 3,
      timeoutMs: 5000,
      enableStickySession: true,
      enableHealthCheck: true,
      fallbackStrategy: "round_robin", // 'round_robin' | 'random' | 'least_connections'
      maxHistorySize: 1000,
    };

    console.log("🚦 Request Router initialized");
  }

  /**
   * Route an incoming request to the best available server
   * Main entry point for traffic routing
   */
  async routeRequest(requestDetails, options = {}) {
    const requestId = uuidv4();
    const startTime = Date.now();

    try {
      // Extract request context
      const requestContext = {
        id: requestId,
        method: requestDetails.method || "GET",
        path: requestDetails.path || "/",
        userAgent: requestDetails.userAgent,
        clientIp: requestDetails.clientIp,
        sessionId: requestDetails.sessionId,
        priority: requestDetails.priority || "normal", // 'low', 'normal', 'high'
        sticky:
          options.enableStickySession !== false &&
          this.config.enableStickySession,
        preferredServer: requestDetails.sessionId
          ? this.getServerForSession(requestDetails.sessionId)
          : null,
        timestamp: startTime,
      };

      console.log(
        `🔄 Routing request ${requestId} - ${requestContext.method} ${requestContext.path}`
      );

      // Track active request
      this.activeRequests.set(requestId, {
        ...requestContext,
        status: "routing",
        startTime,
      });

      // Get current server metrics
      const servers = metricsCollector.getAllServers();

      if (servers.length === 0) {
        throw new Error("No servers available for routing");
      }

      // Filter healthy servers if health check is enabled
      let availableServers = servers;
      if (this.config.enableHealthCheck) {
        availableServers = servers.filter(
          (server) =>
            server.metrics.status === "healthy" ||
            server.metrics.status === "slow"
        );

        // If no healthy servers, use all servers as fallback
        if (availableServers.length === 0) {
          availableServers = servers;
          console.log("⚠️  No healthy servers found, using all servers");
        }
      }

      // Determine routing strategy and select server
      let selectedServer;
      let routingStrategy;

      // 1. Try sticky session first (if enabled and session exists)
      if (requestContext.sticky && requestContext.preferredServer) {
        const preferredServer = availableServers.find(
          (s) => s.id === requestContext.preferredServer
        );
        if (
          preferredServer &&
          preferredServer.metrics.status !== "overloaded"
        ) {
          selectedServer = preferredServer;
          routingStrategy = "sticky_session";
        }
      }

      // 2. Use ML prediction if no sticky session or preferred server unavailable
      if (!selectedServer) {
        try {
          const prediction = await this.getMlPrediction(
            availableServers,
            requestContext
          );
          selectedServer = availableServers[prediction.prediction.serverId];
          routingStrategy = "ml_prediction";
        } catch (mlError) {
          console.warn("⚠️  ML prediction failed:", mlError.message);
          selectedServer = this.getFallbackServer(availableServers);
          routingStrategy = this.config.fallbackStrategy;
        }
      }

      // 3. Final fallback if somehow no server selected
      if (!selectedServer) {
        selectedServer = availableServers[0];
        routingStrategy = "fallback_first_available";
      }

      // Execute the routing
      const routingResult = await this.executeRouting(
        requestId,
        selectedServer,
        requestContext
      );

      // Update statistics
      this.updateRoutingStats(routingStrategy, true, Date.now() - startTime);

      // Store routing decision
      this.storeRoutingDecision(
        requestId,
        selectedServer,
        routingStrategy,
        requestContext,
        routingResult
      );

      console.log(
        `✅ Request ${requestId} routed to ${selectedServer.name} via ${routingStrategy}`
      );

      return {
        success: true,
        requestId,
        selectedServer: {
          id: selectedServer.id,
          name: selectedServer.name,
          host: selectedServer.host,
          port: selectedServer.port,
        },
        routingStrategy,
        responseTime: Date.now() - startTime,
        ...routingResult,
      };
    } catch (error) {
      console.error(
        `❌ Routing failed for request ${requestId}:`,
        error.message
      );

      this.updateRoutingStats("error", false, Date.now() - startTime);

      // Clean up active request
      this.activeRequests.delete(requestId);

      return {
        success: false,
        requestId,
        error: error.message,
        responseTime: Date.now() - startTime,
      };
    }
  }

  /**
   * Get ML prediction for server selection
   */
  async getMlPrediction(servers, requestContext) {
    const serverMetrics = servers.map((server) => ({
      ...server.metrics,
      serverId: server.id,
      name: server.name,
      activeConnections: server.metrics.activeConnections || 0,
    }));

    return await mlService.predictRoute(serverMetrics, {
      priority: requestContext.priority,
      sticky: requestContext.sticky,
      preferredServer: requestContext.preferredServer,
      requestType: this.categorizeRequest(requestContext),
    });
  }

  /**
   * Categorize request type for better ML decisions
   */
  categorizeRequest(requestContext) {
    const path = requestContext.path.toLowerCase();

    if (path.includes("/api/")) return "api";
    if (
      path.includes("/static/") ||
      path.includes(".css") ||
      path.includes(".js")
    )
      return "static";
    if (path.includes("/upload") || path.includes("/download"))
      return "file_transfer";
    if (requestContext.method === "POST") return "write_operation";

    return "web_page";
  }

  /**
   * Get fallback server using configured strategy
   */
  getFallbackServer(servers) {
    switch (this.config.fallbackStrategy) {
      case "round_robin":
        return this.getRoundRobinServer(servers);
      case "least_connections":
        return this.getLeastConnectionsServer(servers);
      case "random":
      default:
        return servers[Math.floor(Math.random() * servers.length)];
    }
  }

  /**
   * Round-robin server selection
   */
  getRoundRobinServer(servers) {
    if (!this.roundRobinIndex) {
      this.roundRobinIndex = 0;
    }

    const server = servers[this.roundRobinIndex % servers.length];
    this.roundRobinIndex++;

    return server;
  }

  /**
   * Least connections server selection
   */
  getLeastConnectionsServer(servers) {
    return servers.reduce((best, current) => {
      const bestConnections = best.metrics.activeConnections || 0;
      const currentConnections = current.metrics.activeConnections || 0;
      return currentConnections < bestConnections ? current : best;
    });
  }

  /**
   * Execute the actual routing (simulate request forwarding)
   */
  async executeRouting(requestId, server, requestContext) {
    return new Promise((resolve, reject) => {
      // Simulate network request to target server
      const networkDelay = server.metrics.latency + Math.random() * 20; // Add some jitter

      setTimeout(() => {
        // Simulate server response based on server health
        const serverLoad = (server.metrics.cpu + server.metrics.memory) / 2;
        const errorProbability = Math.max(0, ((serverLoad - 70) / 30) * 0.1); // Higher load = higher error chance

        if (Math.random() < errorProbability) {
          reject(
            new Error(`Server ${server.name} returned error (overloaded)`)
          );
          return;
        }

        // Update server metrics (increment connections)
        server.metrics.activeConnections =
          (server.metrics.activeConnections || 0) + 1;

        // Store session mapping for sticky sessions
        if (requestContext.sessionId) {
          this.setServerForSession(requestContext.sessionId, server.id);
        }

        // Clean up active request
        this.activeRequests.delete(requestId);

        resolve({
          serverResponse: {
            status: 200,
            latency: Math.round(networkDelay),
            serverId: server.id,
            serverName: server.name,
          },
        });

        // Simulate connection cleanup after some time
        setTimeout(() => {
          server.metrics.activeConnections = Math.max(
            0,
            (server.metrics.activeConnections || 1) - 1
          );
        }, 1000 + Math.random() * 5000); // 1-6 seconds
      }, networkDelay);
    });
  }

  /**
   * Sticky session management
   */
  setServerForSession(sessionId, serverId) {
    if (!this.sessionServerMap) {
      this.sessionServerMap = new Map();
    }

    this.sessionServerMap.set(sessionId, {
      serverId,
      lastAccess: Date.now(),
    });

    // Clean up old sessions periodically
    if (this.sessionServerMap.size > 1000) {
      this.cleanupOldSessions();
    }
  }

  getServerForSession(sessionId) {
    if (!this.sessionServerMap) {
      return null;
    }

    const session = this.sessionServerMap.get(sessionId);
    if (!session) return null;

    // Check if session is still valid (24 hours)
    const maxAge = 24 * 60 * 60 * 1000;
    if (Date.now() - session.lastAccess > maxAge) {
      this.sessionServerMap.delete(sessionId);
      return null;
    }

    // Update last access
    session.lastAccess = Date.now();
    return session.serverId;
  }

  cleanupOldSessions() {
    const now = Date.now();
    const maxAge = 24 * 60 * 60 * 1000; // 24 hours

    for (const [sessionId, session] of this.sessionServerMap.entries()) {
      if (now - session.lastAccess > maxAge) {
        this.sessionServerMap.delete(sessionId);
      }
    }
  }

  /**
   * Update routing statistics
   */
  updateRoutingStats(strategy, success, responseTime) {
    this.routingStats.totalRequests++;

    if (success) {
      this.routingStats.successfulRoutes++;
    } else {
      this.routingStats.failedRoutes++;
    }

    // Update average response time
    const prevAvg = this.routingStats.avgResponseTime;
    const totalRequests = this.routingStats.totalRequests;
    this.routingStats.avgResponseTime =
      (prevAvg * (totalRequests - 1) + responseTime) / totalRequests;

    // Track strategy usage
    if (this.routingStats.routingStrategies[strategy] !== undefined) {
      this.routingStats.routingStrategies[strategy]++;
    }
  }

  /**
   * Store routing decision for analysis
   */
  storeRoutingDecision(requestId, server, strategy, requestContext, result) {
    const decision = {
      requestId,
      timestamp: new Date().toISOString(),
      server: {
        id: server.id,
        name: server.name,
        metrics: { ...server.metrics },
      },
      strategy,
      requestContext: {
        method: requestContext.method,
        path: requestContext.path,
        priority: requestContext.priority,
      },
      result: {
        success: true,
        responseTime: result.serverResponse?.latency || 0,
      },
    };

    this.routingHistory.push(decision);

    // Keep history size manageable
    if (this.routingHistory.length > this.config.maxHistorySize) {
      this.routingHistory.splice(
        0,
        this.routingHistory.length - this.config.maxHistorySize
      );
    }
  }

  /**
   * Get routing statistics and analytics
   */
  getRoutingStats() {
    const successRate =
      this.routingStats.totalRequests > 0
        ? (this.routingStats.successfulRoutes /
            this.routingStats.totalRequests) *
          100
        : 0;

    return {
      ...this.routingStats,
      successRate: Math.round(successRate * 100) / 100,
      avgResponseTime: Math.round(this.routingStats.avgResponseTime),
      activeRequests: this.activeRequests.size,
      recentDecisions: this.routingHistory.slice(-10),
      sessionMapSize: this.sessionServerMap?.size || 0,
    };
  }

  /**
   * Get active requests
   */
  getActiveRequests() {
    return Array.from(this.activeRequests.values());
  }

  /**
   * Update router configuration
   */
  updateConfig(newConfig) {
    this.config = { ...this.config, ...newConfig };
    console.log("🔧 Router configuration updated:", newConfig);
  }
}

// Export singleton instance
const requestRouter = new RequestRouter();

export default requestRouter;
