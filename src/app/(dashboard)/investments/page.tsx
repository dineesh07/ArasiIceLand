'use client';

import React, { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  PiggyBank,
  Plus,
  Wallet,
  Smartphone,
  Landmark,
  Trash2,
  RefreshCw,
  Calendar,
  TrendingUp,
} from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { formatINR } from '@/lib/formatters';
import { formatISTDisplay, todayIST } from '@/lib/dates';
import { useInvestments } from '@/lib/api-hooks';
import { CustomDatePicker } from '@/components/ui/custom-date-picker';
import { Modal } from '@/components/ui/modal';

interface Investment {
  id: string;
  investment_date: string;
  title: string;
  category: string;
  amount: number;
  method: 'cash' | 'upi' | 'bank';
  note: string | null;
}

interface MonthBreakdown {
  month: string;
  label: string;
  total: number;
}

interface YearBreakdown {
  year: string;
  total: number;
}

const INVESTMENT_PRESETS = [
  'Chit Fund',
  'Gold / Jewellery',
  'Bank RD / FD',
  'Cash Box Savings',
  'Post Office',
  'Mutual Fund',
  'Other Savings',
];

export default function InvestmentsPage() {
  const today = todayIST();
  const currentYear = today.substring(0, 4);
  const currentMonth = today.substring(0, 7);
  const queryClient = useQueryClient();

  const [selectedYear, setSelectedYear] = useState(currentYear);
  const [selectedMonth, setSelectedMonth] = useState(currentMonth); // 'YYYY-MM' or 'all'

  const { data: invData, isLoading } = useInvestments(selectedMonth, selectedYear);

  const investments = (invData?.investments || []) as Investment[];
  const selectedTotal = invData?.selectedTotal ?? 0;
  const thisMonthTotal = invData?.thisMonthTotal ?? 0;
  const yearTotal = invData?.yearTotal ?? 0;
  const allTimeTotal = invData?.allTimeTotal ?? 0;
  const monthlyBreakdown = (invData?.monthlyBreakdown || []) as MonthBreakdown[];
  const yearlyBreakdown = (invData?.yearlyBreakdown || []) as YearBreakdown[];

  // Build available years list (current year, +/- nearby years, plus any years with saved data)
  const yearSet = new Set<string>([
    currentYear,
    String(parseInt(currentYear, 10) - 1),
    selectedYear,
    ...yearlyBreakdown.map((y) => y.year),
  ]);
  const availableYears = Array.from(yearSet).sort((a, b) => b.localeCompare(a));

  // Add Investment Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [invDate, setInvDate] = useState(today);
  const [category, setCategory] = useState('Chit Fund');
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<'cash' | 'upi' | 'bank'>('cash');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const openAddModal = () => {
    setInvDate(today);
    setCategory('Chit Fund');
    setTitle('');
    setAmount('');
    setMethod('cash');
    setNote('');
    setFormError(null);
    setModalOpen(true);
  };

  const handleAddInvestment = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const parsedAmt = parseInt(amount, 10);
    if (!parsedAmt || parsedAmt <= 0) {
      setFormError('Amount must be greater than zero');
      return;
    }

    setSaving(true);
    try {
      const res = await fetch('/api/investments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          investment_date: invDate,
          category,
          title: title.trim() || category,
          amount: parsedAmt,
          method,
          note,
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        setFormError(err.error || 'Failed to save investment');
        setSaving(false);
        return;
      }

      setModalOpen(false);
      queryClient.invalidateQueries({ queryKey: ['investments'] });
    } catch {
      setFormError('Error recording investment');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (inv: Investment) => {
    if (!confirm(`Delete "${inv.title}" (${formatINR(inv.amount)})?`)) return;
    try {
      const res = await fetch(`/api/investments?id=${inv.id}`, { method: 'DELETE' });
      if (res.ok) {
        queryClient.invalidateQueries({ queryKey: ['investments'] });
      }
    } catch {
      alert('Failed to delete entry');
    }
  };

  const handleYearChange = (newYear: string) => {
    setSelectedYear(newYear);
    if (selectedMonth !== 'all') {
      const monthPart = selectedMonth.substring(5, 7) || '01';
      setSelectedMonth(`${newYear}-${monthPart}`);
    }
  };

  const activeMonthLabel =
    selectedMonth === 'all'
      ? `All Months (${selectedYear})`
      : monthlyBreakdown.find((m) => m.month === selectedMonth)?.label
      ? `${monthlyBreakdown.find((m) => m.month === selectedMonth)?.label} ${selectedYear}`
      : selectedMonth;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Investments &amp; Savings</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Track monthly savings, chit funds, gold, bank deposits &amp; yearly growth
          </p>
        </div>

        <Button
          onClick={openAddModal}
          className="flex items-center gap-2 font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm"
        >
          <Plus className="w-5 h-5" />
          <span>Add Savings</span>
        </Button>
      </div>

      {/* Top Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Card className="p-4 bg-emerald-50/80 border-emerald-200">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-800">
              This Month&apos;s Savings
            </span>
            <PiggyBank className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl sm:text-3xl font-black text-slate-900 mt-1.5">
            {formatINR(thisMonthTotal)}
          </p>
          <p className="text-xs text-emerald-700 font-medium mt-1">
            Saved in current month ({currentMonth})
          </p>
        </Card>

        <Card className="p-4 bg-sky-50/80 border-sky-200">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-sky-800">
              Yearly Savings ({selectedYear})
            </span>
            <Calendar className="w-4 h-4 text-sky-600" />
          </div>
          <p className="text-2xl sm:text-3xl font-black text-slate-900 mt-1.5">
            {formatINR(yearTotal)}
          </p>
          <p className="text-xs text-sky-700 font-medium mt-1">
            Total saved across {selectedYear}
          </p>
        </Card>

        <Card className="p-4 bg-white border-slate-200">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              All-Time Total Savings
            </span>
            <TrendingUp className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl sm:text-3xl font-black text-slate-900 mt-1.5">
            {formatINR(allTimeTotal)}
          </p>
          <p className="text-xs text-slate-500 font-medium mt-1">
            Combined savings across all years
          </p>
        </Card>
      </div>

      {/* Month-by-Month Breakdown for Selected Year */}
      <Card className="p-4 sm:p-5 bg-white border-slate-200 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-base font-extrabold text-slate-900">
              Monthly Savings — {selectedYear}
            </h2>
            <p className="text-xs text-slate-500">
              Tap any month below to view its savings entries
            </p>
          </div>

          <div className="flex items-center gap-2">
            <select
              value={selectedYear}
              onChange={(e) => handleYearChange(e.target.value)}
              className="h-10 rounded-xl border-2 border-slate-200 bg-white px-3 text-xs font-bold text-slate-800 focus:border-sky-500 focus:outline-none"
            >
              {availableYears.map((y) => (
                <option key={y} value={y}>
                  Year {y}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setSelectedMonth('all')}
              className={`h-10 px-3.5 rounded-xl text-xs font-bold transition-colors ${
                selectedMonth === 'all'
                  ? 'bg-sky-600 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              Full Year ({selectedYear})
            </button>
          </div>
        </div>

        {/* 12 Months Grid */}
        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2">
          {monthlyBreakdown.map((m) => {
            const isSelected = selectedMonth === m.month;
            const hasSavings = m.total > 0;
            return (
              <button
                key={m.month}
                type="button"
                onClick={() => setSelectedMonth(m.month)}
                className={`p-2.5 rounded-xl border text-left transition-all ${
                  isSelected
                    ? 'border-emerald-600 bg-emerald-50 ring-2 ring-emerald-200'
                    : hasSavings
                    ? 'border-emerald-200 bg-white hover:bg-emerald-50/40'
                    : 'border-slate-200 bg-slate-50/60 hover:bg-slate-100'
                }`}
              >
                <span
                  className={`text-[11px] font-bold uppercase block ${
                    isSelected ? 'text-emerald-800' : 'text-slate-500'
                  }`}
                >
                  {m.label}
                </span>
                <span
                  className={`text-sm font-black mt-0.5 block ${
                    hasSavings ? 'text-slate-900' : 'text-slate-400'
                  }`}
                >
                  {formatINR(m.total)}
                </span>
              </button>
            );
          })}
        </div>

        {/* Yearly Summary Pills if multiple years or data exists */}
        {yearlyBreakdown.length > 0 && (
          <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-slate-500 uppercase mr-1">Yearly Totals:</span>
            {yearlyBreakdown.map((yb) => (
              <button
                key={yb.year}
                type="button"
                onClick={() => handleYearChange(yb.year)}
                className={`px-3 py-1 rounded-full text-xs font-bold border transition-colors ${
                  selectedYear === yb.year
                    ? 'bg-sky-50 border-sky-300 text-sky-800'
                    : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {yb.year}: {formatINR(yb.total)}
              </button>
            ))}
          </div>
        )}
      </Card>

      {/* Selected Period Header */}
      <div className="flex items-center justify-between px-1">
        <h3 className="text-sm font-extrabold text-slate-800 uppercase tracking-wide">
          Savings Entries — {activeMonthLabel}
        </h3>
        <span className="text-sm font-black text-emerald-700">
          Total: {formatINR(selectedTotal)}
        </span>
      </div>

      {/* Investments List */}
      {isLoading && investments.length === 0 ? (
        <div className="py-12 text-center text-slate-400 flex items-center justify-center gap-2">
          <RefreshCw className="w-5 h-5 animate-spin" />
          <span>Loading savings...</span>
        </div>
      ) : investments.length === 0 ? (
        <Card className="p-8 text-center text-slate-400">
          <PiggyBank className="w-10 h-10 mx-auto text-slate-300 mb-2" />
          <p className="font-semibold text-slate-700">
            No savings recorded for {activeMonthLabel}
          </p>
          <p className="text-xs text-slate-400 mt-1">
            Tap &quot;Add Savings&quot; above to add money to your savings or investments.
          </p>
        </Card>
      ) : (
        <>
          {/* Mobile Cards */}
          <div className="md:hidden space-y-3">
            {investments.map((inv) => (
              <Card key={inv.id} className="p-4 bg-white border border-slate-200 shadow-xs space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <h3 className="font-bold text-slate-900 text-base leading-tight">
                        {inv.title}
                      </h3>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                        {inv.category}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 font-medium mt-0.5">
                      {formatISTDisplay(inv.investment_date)}
                    </p>
                  </div>
                  <span className="font-black text-lg text-emerald-700 shrink-0">
                    {formatINR(inv.amount)}
                  </span>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                  <Badge variant="default" className="text-[10px] uppercase font-bold">
                    {inv.method}
                  </Badge>
                  <button
                    type="button"
                    onClick={() => handleDelete(inv)}
                    className="p-1 text-slate-400 hover:text-red-600 rounded-lg transition-colors"
                    title="Delete entry"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                {inv.note && (
                  <p className="text-xs text-slate-500 italic bg-slate-50 p-2 rounded-lg border border-slate-100">
                    &quot;{inv.note}&quot;
                  </p>
                )}
              </Card>
            ))}
          </div>

          {/* Desktop Table */}
          <Card className="hidden md:block overflow-hidden bg-white">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-500 uppercase tracking-wider">
                    <th className="p-3.5 pl-5">Date</th>
                    <th className="p-3.5">Savings / Investment</th>
                    <th className="p-3.5">Type</th>
                    <th className="p-3.5">Method</th>
                    <th className="p-3.5">Note</th>
                    <th className="p-3.5 text-right">Amount</th>
                    <th className="p-3.5 pr-5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {investments.map((inv) => (
                    <tr key={inv.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="p-3.5 pl-5 font-semibold text-slate-900 whitespace-nowrap">
                        {formatISTDisplay(inv.investment_date)}
                      </td>
                      <td className="p-3.5 font-bold text-slate-900">{inv.title}</td>
                      <td className="p-3.5">
                        <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                          {inv.category}
                        </span>
                      </td>
                      <td className="p-3.5">
                        <Badge variant="default" className="text-[10px] uppercase font-bold">
                          {inv.method}
                        </Badge>
                      </td>
                      <td className="p-3.5 text-slate-500 text-xs max-w-xs truncate">
                        {inv.note || '—'}
                      </td>
                      <td className="p-3.5 text-right font-black text-emerald-700 text-base">
                        {formatINR(inv.amount)}
                      </td>
                      <td className="p-3.5 pr-5 text-right">
                        <button
                          type="button"
                          onClick={() => handleDelete(inv)}
                          className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg transition-colors"
                          title="Delete entry"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}

      {/* Add Savings / Investment Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Add Savings / Investment"
        maxWidth="md"
      >
        {formError && (
          <div className="p-3 mb-4 text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl">
            {formError}
          </div>
        )}

        <form onSubmit={handleAddInvestment} className="space-y-4">
          <div className="space-y-1">
            <label className="text-xs font-bold text-slate-700">Date *</label>
            <CustomDatePicker
              required
              value={invDate}
              onChange={(val) => setInvDate(val)}
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="inv-category" className="text-xs font-bold text-slate-700">
              Savings Type *
            </label>
            <select
              id="inv-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full h-11 rounded-xl border-2 border-slate-200 bg-white px-3.5 text-sm font-semibold text-slate-800 focus:border-emerald-500 focus:outline-none"
            >
              {INVESTMENT_PRESETS.map((preset) => (
                <option key={preset} value={preset}>
                  {preset}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-slate-700">
              Name / Description (Optional)
            </label>
            <Input
              placeholder={`e.g. Monthly ${category}`}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-slate-700">Amount Saved (₹) *</label>
            <Input
              type="number"
              min="1"
              required
              placeholder="e.g. 2000"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="text-lg font-bold"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-slate-700">Method *</label>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setMethod('cash')}
                className={`p-2.5 rounded-xl border-2 font-bold text-xs flex items-center justify-center gap-1.5 ${
                  method === 'cash'
                    ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                    : 'border-slate-200 bg-white text-slate-600'
                }`}
              >
                <Wallet className="w-4 h-4" />
                <span>Cash</span>
              </button>

              <button
                type="button"
                onClick={() => setMethod('upi')}
                className={`p-2.5 rounded-xl border-2 font-bold text-xs flex items-center justify-center gap-1.5 ${
                  method === 'upi'
                    ? 'border-sky-600 bg-sky-50 text-sky-800'
                    : 'border-slate-200 bg-white text-slate-600'
                }`}
              >
                <Smartphone className="w-4 h-4" />
                <span>UPI</span>
              </button>

              <button
                type="button"
                onClick={() => setMethod('bank')}
                className={`p-2.5 rounded-xl border-2 font-bold text-xs flex items-center justify-center gap-1.5 ${
                  method === 'bank'
                    ? 'border-purple-600 bg-purple-50 text-purple-800'
                    : 'border-slate-200 bg-white text-slate-600'
                }`}
              >
                <Landmark className="w-4 h-4" />
                <span>Bank</span>
              </button>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-slate-700">Note (Optional)</label>
            <Input
              placeholder="e.g. 5th installment, Diwali gold chit"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={saving}
              className="font-bold bg-emerald-600 hover:bg-emerald-700 text-white"
            >
              {saving ? 'Saving...' : 'Save Investment'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
