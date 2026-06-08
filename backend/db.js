const { createClient } = require("@libsql/client");
require("dotenv").config();

const url = process.env.TURSO_DATABASE_URL || "file:attendance.db";
const authToken = process.env.TURSO_AUTH_TOKEN || "";

const client = createClient({
  url: url,
  authToken: authToken,
});

const initDB = async () => {
  try {
    console.log("Initializing database...");
    
    // Create subjects table
    await client.execute(`
      CREATE TABLE IF NOT EXISTS subjects (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT UNIQUE NOT NULL,
        total_classes INTEGER DEFAULT 0,
        attended_classes INTEGER DEFAULT 0
      )
    `);

    // Create attendance table
    await client.execute(`
      CREATE TABLE IF NOT EXISTS attendance (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        subject_id INTEGER NOT NULL,
        date TEXT NOT NULL,
        status TEXT CHECK(status IN ('present', 'absent')) NOT NULL,
        FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE
      )
    `);

    console.log("✅ Database initialized successfully.");
  } catch (err) {
    console.error("❌ Error initializing database:", err.message);
    process.exit(1);
  }
};

module.exports = {
  client,
  initDB,
};
