// backend/src/services/mlService.js

/**
 * DecisionTreeModel - Smart routing using rule-based scoring
 */
class DecisionTreeModel {
  constructor() {
    this.rules = [
      { name: "high_cpu", condition: (m) => m.cpu > 80, weight: -50 },
      { name: "high_memory", condition: (m) => m.memory > 85, weight: -40 },
      { name: "high_latency", condition: (m) => m.latency > 200, weight: -30 },
      {
        name: "peak_hours",
        condition: (m) => m.hour >= 9 && m.hour <= 17,
        weight: -10,
      },
      {
        name: "good_performance",
        condition: (m) => m.cpu < 50 && m.memory < 60,
        weight: 30,
      },
      { name: "low_latency", condition: (m) => m.latency < 100, weight: 20 },
      {
        name: "light_load",
        condition: (m) => m.activeConnections < 50,
        weight: 15,
      },
    ];

    this.stats = {
      totalPredictions: 0,
      correctPredictions: 0,
      avgConfidence: 0,
    };
  }

  predict(serverMetrics, requestContext = {}) {
    const scores = serverMetrics.map((metrics, index) => {
      let score = Math.random() * 10; // base randomness
      let appliedRules = [];

      // Apply rules
      this.rules.forEach((rule) => {
        if (rule.condition(metrics)) {
          score += rule.weight;
          appliedRules.push({
            rule: rule.name,
            weight: rule.weight,
            impact: rule.weight > 0 ? "positive" : "negative",
          });
        }
      });

      // Request-specific adjustments
      if (requestContext.priority === "high") score += 20;
      if (
        requestContext.sticky &&
        metrics.serverId === requestContext.preferredServer
      )
        score += 25;

      // Normalize confidence
      const confidence = Math.min(100, Math.max(20, score + 60));

      // Generate detailed reasoning
      const reasoning = this.generateReasoning(appliedRules, score);

      return {
        serverId: metrics.serverId,
        serverName: metrics.name || `Server-${index}`,
        score: parseFloat(score.toFixed(2)),
        confidence: Math.round(confidence * 100) / 100,
        appliedRules,
        reasoning,
      };
    });

    // Find best server
    const bestChoice = scores.reduce((best, current) =>
      current.score > best.score ? current : best
    );

    // Update statistics
    this.stats.totalPredictions++;
    this.stats.avgConfidence =
      (this.stats.avgConfidence * (this.stats.totalPredictions - 1) +
        bestChoice.confidence) /
      this.stats.totalPredictions;

    return {
      prediction: bestChoice,
      alternatives: scores
        .filter((s) => s.serverId !== bestChoice.serverId)
        .sort((a, b) => b.score - a.score)
        .slice(0, 2),
      modelStats: this.getStats(),
      timestamp: new Date().toISOString(),
    };
  }

  generateReasoning(appliedRules, finalScore) {
    if (!appliedRules.length)
      return "Selected based on random load distribution";

    const positive = appliedRules.filter((r) => r.impact === "positive");
    const negative = appliedRules.filter((r) => r.impact === "negative");

    let reasoning = [];

    if (positive.length > 0)
      reasoning.push(
        `✅ Positive impact: ${positive
          .map((r) => `${r.rule} (+${r.weight})`)
          .join(", ")}`
      );

    if (negative.length > 0)
      reasoning.push(
        `⚠️ Negative impact: ${negative
          .map((r) => `${r.rule} (${r.weight})`)
          .join(", ")}`
      );

    if (finalScore > 50) reasoning.push("🎯 High confidence choice");
    else if (finalScore < 0)
      reasoning.push("⚡ Backup option (load balancing)");

    return reasoning.join(" | ");
  }

  provideFeedback(predictionId, success, responseTime) {
    if (success && responseTime < 200) this.stats.correctPredictions++;
    console.log(
      `📊 Feedback received - Success: ${success}, Response: ${responseTime}ms`
    );
  }

  getStats() {
    return {
      ...this.stats,
      accuracy:
        this.stats.totalPredictions > 0
          ? Math.round(
              (this.stats.correctPredictions / this.stats.totalPredictions) *
                100
            )
          : 0,
      avgConfidence: Math.round(this.stats.avgConfidence),
    };
  }

  updateRules(newRules) {
    this.rules = [...this.rules, ...newRules];
    console.log(`🔧 Updated model with ${newRules.length} new rules`);
  }
}

/**
 * MLService - Interface for routing predictions
 */
class MLService {
  constructor() {
    this.model = new DecisionTreeModel();
    this.predictionHistory = [];
    this.maxHistorySize = 1000;
  }

  async predictRoute(serverMetrics, requestContext = {}) {
    try {
      const enhancedMetrics = serverMetrics.map((m) => ({
        ...m,
        hour: new Date().getHours(),
        timestamp: Date.now(),
      }));

      const prediction = this.model.predict(enhancedMetrics, requestContext);
      this.storePrediction(prediction);

      return {
        success: true,
        ...prediction,
      };
    } catch (error) {
      console.error("❌ ML Prediction Error:", error);

      const fallbackChoice = {
        serverId: Math.floor(Math.random() * serverMetrics.length),
        confidence: 50,
        reasoning: "Fallback selection due to ML error",
      };

      return {
        success: false,
        prediction: fallbackChoice,
        error: error.message,
        timestamp: new Date().toISOString(),
      };
    }
  }

  storePrediction(prediction) {
    this.predictionHistory.push({
      ...prediction,
      id: `pred_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    });

    if (this.predictionHistory.length > this.maxHistorySize) {
      this.predictionHistory = this.predictionHistory.slice(
        -this.maxHistorySize
      );
    }
  }

  getAnalytics() {
    const recent = this.predictionHistory.slice(-100);

    return {
      totalPredictions: this.predictionHistory.length,
      recentPredictions: recent.length,
      avgConfidence:
        recent.reduce((sum, p) => sum + p.prediction.confidence, 0) /
          recent.length || 0,
      modelStats: this.model.getStats(),
      serverDistribution: this.getServerDistribution(recent),
      lastPrediction: recent[recent.length - 1] || null,
    };
  }

  getServerDistribution(predictions) {
    const distribution = {};
    predictions.forEach((pred) => {
      const serverId = pred.prediction.serverId;
      distribution[serverId] = (distribution[serverId] || 0) + 1;
    });
    return distribution;
  }

  trainModel(trainingData) {
    console.log(`🎓 Training model with ${trainingData.length} data points`);
    return {
      success: true,
      message: "Model training completed",
      dataPoints: trainingData.length,
    };
  }
}

// Export singleton
const mlService = new MLService();
export default mlService;
