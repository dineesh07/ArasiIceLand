import { NextResponse } from 'next/server';
import { query, queryOne } from '@/lib/db';
import { todayIST } from '@/lib/dates';
import { getActiveWorkspace } from '@/lib/auth';

const MONTH_LABELS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

export async function GET(request: Request) {
  try {
    const workspace = await getActiveWorkspace();
    const today = todayIST();
    const currentYear = today.substring(0, 4);
    const currentMonth = today.substring(0, 7);

    const { searchParams } = new URL(request.url);
    const year = searchParams.get('year') || currentYear;
    const month = searchParams.get('month') || currentMonth; // 'YYYY-MM' or 'all'

    // 1. Fetch list of investments for selected month (or whole year if month === 'all')
    let listSql = `
      select
        id,
        investment_date::text as investment_date,
        title,
        category,
        amount,
        method,
        note,
        created_at
      from investments
      where deleted_at is null and workspace = $1
    `;
    const listParams: any[] = [workspace];

    if (month && month !== 'all') {
      listParams.push(`${month}%`);
      listSql += ` and investment_date::text like $${listParams.length}`;
    } else if (year) {
      listParams.push(`${year}%`);
      listSql += ` and investment_date::text like $${listParams.length}`;
    }

    listSql += ' order by investment_date desc, created_at desc';
    const investments = await query(listSql, listParams);

    const selectedTotal = investments.reduce((sum: number, item: any) => sum + (item.amount || 0), 0);

    // 2. Monthly breakdown for selected year (all 12 months)
    const monthlyRows = await query<{ month_num: number; total: number }>(`
      select
        extract(month from investment_date)::int as month_num,
        coalesce(sum(amount), 0)::int as total
      from investments
      where deleted_at is null
        and workspace = $1
        and extract(year from investment_date)::int = $2::int
      group by extract(month from investment_date)::int
      order by month_num asc
    `, [workspace, parseInt(year, 10) || parseInt(currentYear, 10)]);

    const monthlyMap = new Map<number, number>();
    for (const r of monthlyRows) {
      monthlyMap.set(r.month_num, r.total);
    }

    const monthlyBreakdown = MONTH_LABELS.map((label, idx) => {
      const mNum = idx + 1;
      const monthKey = `${year}-${String(mNum).padStart(2, '0')}`;
      return {
        month: monthKey,
        label,
        total: monthlyMap.get(mNum) || 0,
      };
    });

    const yearTotal = monthlyBreakdown.reduce((sum, m) => sum + m.total, 0);

    // 3. Yearly breakdown across all years
    const yearlyBreakdown = await query<{ year: string; total: number }>(`
      select
        extract(year from investment_date)::int::text as year,
        coalesce(sum(amount), 0)::int as total
      from investments
      where deleted_at is null and workspace = $1
      group by extract(year from investment_date)::int
      order by year desc
    `, [workspace]);

    const allTimeTotal = yearlyBreakdown.reduce((sum, y) => sum + (y.total || 0), 0);

    // 4. Current calendar month total (quick glance)
    const thisMonthRow = await queryOne<{ total: number }>(`
      select coalesce(sum(amount), 0)::int as total
      from investments
      where deleted_at is null
        and workspace = $1
        and investment_date::text like $2
    `, [workspace, `${currentMonth}%`]);

    return NextResponse.json({
      investments,
      selectedTotal,
      thisMonthTotal: thisMonthRow?.total || 0,
      yearTotal,
      allTimeTotal,
      monthlyBreakdown,
      yearlyBreakdown,
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const workspace = await getActiveWorkspace();
    const body = await request.json();
    const { investment_date, title, category, amount, method, note } = body;

    const parsedAmount = parseInt(amount);
    if (!parsedAmount || parsedAmount <= 0) {
      return NextResponse.json({ error: 'Amount must be greater than zero' }, { status: 400 });
    }

    const cleanTitle = (title && typeof title === 'string' && title.trim())
      ? title.trim()
      : (category && typeof category === 'string' && category.trim() ? category.trim() : 'Monthly Savings');

    const cleanCategory = (category && typeof category === 'string' && category.trim())
      ? category.trim()
      : 'Savings';

    const cleanMethod = ['cash', 'upi', 'bank'].includes(method) ? method : 'cash';

    const finalDate =
      investment_date && typeof investment_date === 'string' && investment_date.trim()
        ? investment_date.trim()
        : todayIST();

    const investment = await queryOne(`
      insert into investments (investment_date, title, category, amount, method, note, workspace)
      values ($1::date, $2, $3, $4, $5, $6, $7)
      returning *, investment_date::text as investment_date
    `, [
      finalDate,
      cleanTitle,
      cleanCategory,
      parsedAmount,
      cleanMethod,
      note && typeof note === 'string' && note.trim() ? note.trim() : null,
      workspace,
    ]);

    return NextResponse.json({ investment }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const workspace = await getActiveWorkspace();
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'Investment ID is required' }, { status: 400 });
    }

    await query(
      'update investments set deleted_at = now() where id = $1 and workspace = $2',
      [id, workspace]
    );
    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
