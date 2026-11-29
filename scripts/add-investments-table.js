const fs = require('fs');
const { Pool } = require('pg');

const env = fs.readFileSync('.env.local', 'utf8');
const match = env.match(/DATABASE_URL=["']?([^"'\r\n]+)["']?/);
const pool = new Pool({ connectionString: match[1], ssl: { rejectUnauthorized: false } });

async function run() {
  console.log('Creating investments table...');

  await pool.query(`
    CREATE TABLE IF NOT EXISTS investments (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      investment_date date NOT NULL,
      title text NOT NULL,
      category text NOT NULL DEFAULT 'Savings',
      amount int NOT NULL CHECK (amount > 0),
      method text NOT NULL DEFAULT 'cash' CHECK (method IN ('cash', 'upi', 'bank')),
      note text NULL,
      workspace text NOT NULL DEFAULT 'owner',
      deleted_at timestamptz NULL,
      created_at timestamptz DEFAULT now()
    );
    CREATE INDEX IF NOT EXISTS idx_investments_workspace_date
      ON investments (workspace, investment_date DESC)
      WHERE deleted_at IS NULL;
  `);

  console.log('✓ investments table created successfully!');
  await pool.end();
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
