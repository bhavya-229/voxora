const { Pool } = require('pg');
require('dotenv').config(); // Ensure it can read your passwords

const pool = new Pool({
    user: 'postgres',
    host: 'localhost',
    database: 'voxora_bot',
    password: 'postgres', // Or process.env.DB_PASSWORD
    port: 5432,
});

// Export it so other files can use it!
module.exports = pool;