/**
 * Custom logging middleware for request tracking
 */

const logger = (req, res, next) => {
  const start = Date.now();
  const timestamp = new Date().toISOString();

  // Log incoming request
  console.log(
    `📝 ${timestamp} - ${req.method} ${req.originalUrl} - IP: ${req.ip}`
  );

  // Log response when finished
  res.on("finish", () => {
    const duration = Date.now() - start;
    const status = res.statusCode;

    // Color code status
    let statusColor = "";
    if (status >= 200 && status < 300) statusColor = "✅";
    else if (status >= 300 && status < 400) statusColor = "🔄";
    else if (status >= 400 && status < 500) statusColor = "⚠️";
    else if (status >= 500) statusColor = "❌";

    console.log(
      `${statusColor} ${req.method} ${req.originalUrl} - ${status} - ${duration}ms`
    );
  });

  next();
};

export default logger;
