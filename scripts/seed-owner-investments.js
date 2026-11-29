const fs = require('fs');
const { Pool } = require('pg');

const env = fs.readFileSync('.env.local', 'utf8');
const match = env.match(/DATABASE_URL=["']?([^"'\r\n]+)["']?/);
const pool = new Pool({ connectionString: match[1], ssl: { rejectUnauthorized: false } });

const MOCK_INVESTMENTS = [
  // 2026 entries across multiple months
  { date: '2026-11-25', title: 'Monthly Gold Chit', category: 'Gold / Jewellery', amount: 3000, method: 'upi', note: 'November installment' },
  { date: '2026-11-12', title: 'Diwali Cash Box Savings', category: 'Cash Box Savings', amount: 2500, method: 'cash', note: 'Shop counter savings' },
  { date: '2026-11-05', title: 'Post Office RD', category: 'Post Office', amount: 1500, method: 'cash', note: 'Monthly RD deposit' },
  { date: '2026-10-22', title: 'Monthly Gold Chit', category: 'Gold / Jewellery', amount: 3000, method: 'upi', note: 'October installment' },
  { date: '2026-10-10', title: 'Bank Recurring Deposit', category: 'Bank RD / FD', amount: 2000, method: 'bank', note: 'SBI RD auto-transfer' },
  { date: '2026-10-03', title: 'Post Office RD', category: 'Post Office', amount: 1500, method: 'cash', note: 'Monthly RD deposit' },
  { date: '2026-09-20', title: 'Monthly Gold Chit', category: 'Gold / Jewellery', amount: 3000, method: 'upi', note: 'September installment' },
  { date: '2026-09-08', title: 'Local Chit Fund', category: 'Chit Fund', amount: 4000, method: 'cash', note: 'Group A chit #9' },
  { date: '2026-08-18', title: 'Bank Recurring Deposit', category: 'Bank RD / FD', amount: 2000, method: 'bank', note: 'August RD' },
  { date: '2026-07-15', title: 'Local Chit Fund', category: 'Chit Fund', amount: 4000, method: 'cash', note: 'Group A chit #7' },
  // 2025 entries for yearly comparison
  { date: '2025-12-20', title: 'Year-End Gold Savings', category: 'Gold / Jewellery', amount: 5000, method: 'upi', note: '2025 bonus savings' },
  { date: '2025-11-15', title: 'Bank Fixed Deposit', category: 'Bank RD / FD', amount: 10000, method: 'bank', note: '1-year FD' },
  { date: '2025-10-10', title: 'Local Chit Fund', category: 'Chit Fund', amount: 4000, method: 'cash', note: '2025 chit' },
];

async function run() {
  console.log('Seeding mock investments for workspace = "owner"...');

  // Clear previous mock investments in owner workspace to avoid duplicates on re-run
  await pool.query("DELETE FROM investments WHERE workspace = 'owner'");

  for (const item of MOCK_INVESTMENTS) {
    await pool.query(
      `INSERT INTO investments (investment_date, title, category, amount, method, note, workspace)
       VALUES ($1::date, $2, $3, $4, $5, $6, 'owner')`,
      [item.date, item.title, item.category, item.amount, item.method, item.note]
    );
  }

  const ownerCount = await pool.query("SELECT count(*), coalesce(sum(amount), 0) as total FROM investments WHERE workspace = 'owner'");
  const kalaiCount = await pool.query("SELECT count(*) FROM investments WHERE workspace = 'kalai'");
  console.log('Owner investments:', ownerCount.rows[0]);
  console.log('Kalai investments (untouched):', kalaiCount.rows[0]);

  await pool.end();
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
