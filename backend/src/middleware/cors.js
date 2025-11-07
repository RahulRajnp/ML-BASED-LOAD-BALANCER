import cors from "cors";

const corsOptions = {
  origin: [
    "http://localhost:3000",
    "http://localhost:3001",
    "https://your-vercel-app.vercel.app",
    process.env.CORS_ORIGIN,
  ].filter(Boolean),
  methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
  allowedHeaders: [
    "Content-Type",
    "Authorization",
    "X-Requested-With",
    "Accept",
    "Origin",
  ],
  credentials: true,
  maxAge: 86400, // 24 hours
};

export default cors(corsOptions);
