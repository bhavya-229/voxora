const { Pool } = require('pg');

// ⚡ Update with your actual PostgreSQL credentials
const pool = new Pool({
  user: 'postgres',
  host: 'localhost',
  database: 'floatbot_clone', 
  password: 'postgres', 
  port: 5432,
});

const dropTablesQuery = `
  DROP TABLE IF EXISTS chat_messages CASCADE;
  DROP TABLE IF EXISTS chat_sessions CASCADE;
  DROP TABLE IF EXISTS agents CASCADE;
  DROP TABLE IF EXISTS workspace_members CASCADE;
  DROP TABLE IF EXISTS workspaces CASCADE;
  DROP TABLE IF EXISTS users CASCADE;
`;

const resetDB = async () => {
  try {
    console.log("Dropping old legacy tables...");
    await pool.query(dropTablesQuery);
    console.log("✅ Database tables cleared out completely!");
  } catch (err) {
    console.error("❌ Error dropping tables:", err);
  } finally {
    pool.end();
  }
};

resetDB();