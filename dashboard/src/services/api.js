import axios from "axios";

const API_URL = "http://localhost:3001/api"; // adjust for your backend

export async function fetchPrediction(serverMetrics, requestContext = {}) {
  try {
    const res = await axios.post(`${API_URL}/predict`, {
      serverMetrics,
      requestContext,
    });
    return res.data.data.prediction;
  } catch (error) {
    console.error("API Error:", error);
    return null;
  }
}
