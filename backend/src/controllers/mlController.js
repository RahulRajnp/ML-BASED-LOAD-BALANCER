import { spawn } from "child_process";

export const getPrediction = (req, res) => {
  const { cpu_usage, memory_usage, request_rate, server_load } = req.body;

  const input = {
    cpu_usage,
    memory_usage,
    request_rate,
    server_load, // optional, not used in prediction but useful for debugging
  };

  // Spawn Python process
  const python = spawn("python3", ["ml-models/predict.py"]);

  let output = "";

  // Send JSON input to Python
  python.stdin.write(JSON.stringify(input));
  python.stdin.end();

  // Collect Python output
  python.stdout.on("data", (data) => {
    output += data.toString();
  });

  // Handle Python process close
  python.on("close", (code) => {
    try {
      const result = JSON.parse(output);
      res.json(result); // send { prediction: value } back
    } catch (err) {
      res
        .status(500)
        .json({
          error: "Failed to parse Python response",
          details: err.message,
        });
    }
  });

  // Handle errors
  python.stderr.on("data", (data) => {
    console.error(`Python error: ${data}`);
  });
};
