import cron from "node-cron";
import { v4 as uuidv4 } from "uuid";

/**
 * Metrics Collector - Monitors server health and performance
 * Like a network monitoring dashboard that tracks all your servers
 */

class MetricsCollector {
  constructor() {
    this.servers = new Map(); // Store server instances
    this.metricsHistory = new Map(); // Store historical data
    this.isCollecting = false;
    this.collectionInterval = null;
    this.callbacks = new Set(); // Subscribers for real-time updates

    // Initialize with some demo servers
    this.initializeDemoServers();
  }

  /**
   * Initialize demo servers for development (like mock API endpoints)
   */
  initializeDemoServers() {
    const demoServers = [
      {
        id: "server-a",
        name: "Server-A",
        host: "192.168.1.10",
        port: 8080,
        region: "us-east-1",
        type: "web",
      },
      {
        id: "server-b",
        name: "Server-B",
        host: "192.168.1.11",
        port: 8080,
        region: "us-west-1",
        type: "web",
      },
      {
        id: "server-c",
        name: "Server-C",
        host: "192.168.1.12",
        port: 8080,
        region: "eu-west-1",
        type: "api",
      },
    ];

    demoServers.forEach((server) => {
      this.addServer(server);
    });

    console.log(`🖥️  Initialized ${demoServers.length} demo servers`);
  }

  /**
   * Add a new server to monitor
   */
  addServer(serverConfig) {
    const server = {
      id: serverConfig.id || uuidv4(),
      name: serverConfig.name,
      host: serverConfig.host,
      port: serverConfig.port,
      region: serverConfig.region || "unknown",
      type: serverConfig.type || "web",

      // Current metrics
      metrics: {
        cpu: Math.random() * 40 + 20, // 20-60% initial CPU
        memory: Math.random() * 50 + 30, // 30-80% initial memory
        latency: Math.random() * 100 + 80, // 80-180ms initial latency
        activeConnections: Math.floor(Math.random() * 100),
        requestsPerSecond: Math.floor(Math.random() * 50),
        errorRate: Math.random() * 5, // 0-5% error rate
        uptime: Date.now(),
        status: "healthy",
      },

      // Metadata
      createdAt: new Date().toISOString(),
      lastUpdated: new Date().toISOString(),
    };

    this.servers.set(server.id, server);
    this.metricsHistory.set(server.id, []);

    console.log(
      `➕ Added server: ${server.name} (${server.host}:${server.port})`
    );
    return server;
  }

  /**
   * Remove server from monitoring
   */
  removeServer(serverId) {
    if (this.servers.has(serverId)) {
      const server = this.servers.get(serverId);
      this.servers.delete(serverId);
      this.metricsHistory.delete(serverId);
      console.log(`➖ Removed server: ${server.name}`);
      return true;
    }
    return false;
  }

  /**
   * Simulate realistic server metrics (like real monitoring agents)
   */
  updateServerMetrics(serverId) {
    const server = this.servers.get(serverId);
    if (!server) return null;

    const metrics = server.metrics;
    const now = Date.now();

    // Simulate realistic metric changes with some randomness
    const cpuChange = (Math.random() - 0.5) * 10;
    const memoryChange = (Math.random() - 0.5) * 8;
    const latencyChange = (Math.random() - 0.5) * 20;
    const connectionsChange = Math.floor((Math.random() - 0.5) * 20);

    // Update metrics with bounds checking
    metrics.cpu = Math.max(10, Math.min(95, metrics.cpu + cpuChange));
    metrics.memory = Math.max(20, Math.min(90, metrics.memory + memoryChange));
    metrics.latency = Math.max(
      50,
      Math.min(300, metrics.latency + latencyChange)
    );
    metrics.activeConnections = Math.max(
      0,
      Math.min(500, metrics.activeConnections + connectionsChange)
    );

    // Simulate request rate based on time of day
    const hour = new Date().getHours();
    const peakMultiplier = hour >= 9 && hour <= 17 ? 1.5 : 0.7;
    metrics.requestsPerSecond = Math.floor(
      (Math.random() * 30 + 20) * peakMultiplier
    );

    // Error rate correlates with high load
    if (metrics.cpu > 80 || metrics.memory > 85) {
      metrics.errorRate = Math.min(15, metrics.errorRate + Math.random() * 2);
    } else {
      metrics.errorRate = Math.max(0, metrics.errorRate - Math.random());
    }

    // Update server status based on metrics
    if (metrics.cpu > 90 || metrics.memory > 90 || metrics.errorRate > 10) {
      metrics.status = "overloaded";
    } else if (metrics.latency > 250) {
      metrics.status = "slow";
    } else {
      metrics.status = "healthy";
    }

    server.lastUpdated = new Date().toISOString();

    // Store historical data
    const history = this.metricsHistory.get(serverId);
    history.push({
      timestamp: now,
      ...metrics,
    });

    // Keep last 100 data points per server
    if (history.length > 100) {
      history.splice(0, history.length - 100);
    }

    return server;
  }

  /**
   * Start collecting metrics from all servers
   */
  startCollection(callback) {
    if (this.isCollecting) {
      console.log("⚠️  Metrics collection already running");
      return;
    }

    if (callback) {
      this.callbacks.add(callback);
    }

    const intervalMs = parseInt(process.env.METRICS_INTERVAL) || 5000;

    // Update metrics every interval (like cron job)
    this.collectionInterval = setInterval(() => {
      const updatedServers = [];

      for (const [serverId] of this.servers) {
        const server = this.updateServerMetrics(serverId);
        if (server) {
          updatedServers.push(server);
        }
      }

      // Notify all subscribers
      this.callbacks.forEach((callback) => {
        try {
          callback({
            servers: updatedServers,
            timestamp: new Date().toISOString(),
            totalServers: this.servers.size,
          });
        } catch (error) {
          console.error("❌ Error in metrics callback:", error);
        }
      });
    }, intervalMs);

    this.isCollecting = true;
    console.log(`📊 Started metrics collection (${intervalMs}ms intervals)`);
  }

  /**
   * Stop metrics collection
   */
  stopCollection() {
    if (this.collectionInterval) {
      clearInterval(this.collectionInterval);
      this.collectionInterval = null;
    }

    this.isCollecting = false;
    this.callbacks.clear();
    console.log("🛑 Stopped metrics collection");
  }

  /**
   * Get current metrics for all servers
   */
  getAllServers() {
    return Array.from(this.servers.values()).map((server) => ({
      ...server,
      metrics: { ...server.metrics },
    }));
  }

  /**
   * Get specific server metrics
   */
  getServer(serverId) {
    return this.servers.get(serverId) || null;
  }

  /**
   * Get historical metrics for a server
   */
  getServerHistory(serverId, limit = 50) {
    const history = this.metricsHistory.get(serverId) || [];
    return history.slice(-limit);
  }

  /**
   * Get aggregated cluster metrics
   */
  getClusterMetrics() {
    const servers = this.getAllServers();

    if (servers.length === 0) {
      return null;
    }

    const totals = servers.reduce(
      (acc, server) => {
        const m = server.metrics;
        return {
          cpu: acc.cpu + m.cpu,
          memory: acc.memory + m.memory,
          latency: acc.latency + m.latency,
          connections: acc.connections + m.activeConnections,
          requests: acc.requests + m.requestsPerSecond,
          errors: acc.errors + m.errorRate,
        };
      },
      { cpu: 0, memory: 0, latency: 0, connections: 0, requests: 0, errors: 0 }
    );

    const count = servers.length;

    return {
      totalServers: count,
      healthyServers: servers.filter((s) => s.metrics.status === "healthy")
        .length,
      averageMetrics: {
        cpu: Math.round(totals.cpu / count),
        memory: Math.round(totals.memory / count),
        latency: Math.round(totals.latency / count),
        connectionsPerServer: Math.round(totals.connections / count),
        requestsPerSecond: Math.round(totals.requests),
        errorRate: Math.round((totals.errors / count) * 100) / 100,
      },
      totalMetrics: {
        activeConnections: totals.connections,
        requestsPerSecond: totals.requests,
      },
    };
  }

  /**
   * Health check for a specific server
   */
  async healthCheck(serverId) {
    const server = this.servers.get(serverId);
    if (!server) {
      return { healthy: false, error: "Server not found" };
    }

    // Simulate health check (in real system, you'd ping the server)
    const isHealthy =
      server.metrics.status === "healthy" &&
      server.metrics.cpu < 95 &&
      server.metrics.memory < 95;

    return {
      serverId: server.id,
      serverName: server.name,
      healthy: isHealthy,
      status: server.metrics.status,
      lastCheck: new Date().toISOString(),
      responseTime: server.metrics.latency,
    };
  }
}

// Export singleton instance
const metricsCollector = new MetricsCollector();

export default metricsCollector;
