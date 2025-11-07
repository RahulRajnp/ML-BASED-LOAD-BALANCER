import React from "react";

export default function PredictionPanel({ prediction, servers }) {
  if (!prediction) return null;
  const serverName = servers[prediction.serverId]?.name || "Unknown";

  return (
    <div className="bg-gradient-to-r from-green-50 to-blue-50 p-4 rounded-lg border border-green-200 mb-6">
      <h3 className="font-semibold text-gray-800 mb-2">
        🎯 Latest ML Prediction
      </h3>
      <p className="text-gray-700">
        Route to <strong>{serverName}</strong> with{" "}
        <strong>{prediction.confidence}%</strong> confidence (Score:{" "}
        {prediction.score.toFixed(2)})
      </p>
      <p className="text-gray-600 text-sm mt-1">{prediction.reasoning}</p>
    </div>
  );
}
