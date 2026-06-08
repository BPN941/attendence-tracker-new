require("dotenv").config();
const express = require("express");
const cors = require("cors");
const attendanceRoutes = require("./routes/attendanceRoutes");
const { initDB } = require("./db");

const app = express();
const PORT = process.env.PORT || 3000;

// Initialize the Database Schema (Turso / Local SQLite)
initDB();

// Dynamic CORS Configuration
const allowedOrigins = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(",").map(o => o.trim())
  : [
      "https://attendance-tracker-pi.vercel.app",
      "http://localhost:5500",
      "http://127.0.0.1:5500",
      "http://localhost:3000",
      "http://127.0.0.1:3000"
    ];

app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (like mobile apps, postman, server-to-server)
    if (!origin) return callback(null, true);
    
    // Check if origin is in the allowed list or if wildcard is used
    if (allowedOrigins.includes(origin) || allowedOrigins.includes("*")) {
      return callback(null, true);
    } else {
      console.warn(`CORS blocked for origin: ${origin}`);
      return callback(new Error("Not allowed by CORS"));
    }
  },
  credentials: true
}));

app.use(express.json());

// Serve static frontend files
const path = require("path");
app.use(express.static(path.join(__dirname, "../frontend")));

app.use("/api", attendanceRoutes);

app.listen(PORT, () =>
  console.log(`🚀 Server running on http://localhost:${PORT}`)
);
