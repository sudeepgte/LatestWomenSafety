"use client";

import { useState } from "react";
import Link from "next/link";
import {
  DollarSign,
  Search,
  Filter,
  CheckCircle2,
  Calendar,
  Layers,
  ArrowDownRight,
  ArrowUpRight,
  RefreshCw,
  FileText,
  AlertCircle,
  Eye,
  X,
} from "lucide-react";
import { formatPaise } from "@/lib/money";

interface OrderItem {
  id: string;
  providerPaymentId?: string | null;
  provider: string;
  userName: string;
  itemName: string;
  grossMinor: number;
  feeMinor: number;
  refundMinor: number;
  netMinor: number;
  status: string;
  createdAt?: string;
}

interface PaymentHistoryViewProps {
  grossMinor: number;
  feeMinor: number;
  refundMinor: number;
  netMinor: number;
  rateSource: string;
  rateBps: number;
  settlement: string;
  orders: OrderItem[];
}

export function PaymentHistoryView({
  grossMinor,
  feeMinor,
  refundMinor,
  netMinor,
  rateSource,
  rateBps,
  settlement,
  orders,
}: PaymentHistoryViewProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [selectedOrder, setSelectedOrder] = useState<OrderItem | null>(null);

  const filteredOrders = orders.filter((o) => {
    if (statusFilter !== "ALL" && o.status !== statusFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      if (!o.userName.toLowerCase().includes(q) && !o.itemName.toLowerCase().includes(q) && !o.id.toLowerCase().includes(q)) {
        return false;
      }
    }
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 mb-1">
            <span>Trainer Studio</span>
            <span>/</span>
            <span className="text-[var(--primary-button)] font-bold">Payment History</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Payment History & Financial Ledger
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Track payments received from package subscriptions and coaching sessions. Standard platform commission: {(rateBps / 100).toFixed(1)}%.
          </p>
        </div>
      </div>

      {/* Financial KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <span className="text-[10px] uppercase font-bold text-slate-500 block">Total Received</span>
          <span className="text-2xl font-black text-slate-900 mt-1 block">{formatPaise(grossMinor)}</span>
          <span className="text-[10px] text-slate-400 mt-1 block">From clients</span>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <span className="text-[10px] uppercase font-bold text-[var(--primary-button)] block">Platform Fee</span>
          <span className="text-2xl font-black text-slate-900 mt-1 block">{formatPaise(feeMinor)}</span>
          <span className="text-[10px] text-slate-400 mt-1 block">Platform commission</span>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <span className="text-[10px] uppercase font-bold text-slate-500 block">Refunds</span>
          <span className="text-2xl font-black text-slate-900 mt-1 block">{formatPaise(refundMinor)}</span>
          <span className="text-[10px] text-slate-400 mt-1 block">Recorded refunds</span>
        </div>

        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4 shadow-xs">
          <span className="text-[10px] uppercase font-bold text-emerald-700 block">Trainer Net Share</span>
          <span className="text-2xl font-black text-emerald-800 mt-1 block">{formatPaise(netMinor)}</span>
          <span className="text-[10px] text-emerald-600 mt-1 block">Calculated ledger balance</span>
        </div>
      </div>

      {/* Notice Banner */}
      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600 flex items-start gap-3">
        <AlertCircle className="h-4 w-4 text-slate-500 shrink-0 mt-0.5" />
        <div>
          <span className="font-bold text-slate-800">Sandbox Ledger Transparency</span>
          <p className="mt-0.5 text-slate-500 leading-relaxed">
            {settlement} All figures represent captured member payments inside the development sandbox ledger. Calculated trainer shares are not settled bank transfers.
          </p>
        </div>
      </div>

      {/* Search and Filters */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs flex flex-col md:flex-row items-stretch md:items-center gap-3">
        <div className="relative flex-1 min-w-0">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by client name, item, or order ID..."
            className="w-full rounded-xl border border-slate-200 pl-9 pr-3 py-2 text-xs font-medium focus:border-[var(--primary-button)] focus:outline-none"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="w-full md:w-auto shrink-0 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-[var(--primary-button)] focus:outline-none"
        >
          <option value="ALL">All Payment Statuses</option>
          <option value="PAID">Paid</option>
          <option value="REFUNDED">Refunded</option>
          <option value="FAILED">Failed</option>
        </select>
      </div>

      {/* Ledger Table */}
      <div className="rounded-3xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        {filteredOrders.length === 0 ? (
          <div className="p-12 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-[var(--primary-button)] mb-3">
              <DollarSign className="h-6 w-6" />
            </div>
            <h3 className="text-sm font-bold text-slate-900">No Transaction Records Found</h3>
            <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
              As trainees book and pay for your packages and personal sessions, verified transactions will appear in this ledger.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-bold border-b border-slate-200/80">
                <tr>
                  <th className="py-3 px-4">Order ID & Gateway</th>
                  <th className="py-3 px-4">Client</th>
                  <th className="py-3 px-4">Item / Service</th>
                  <th className="py-3 px-4">Gross</th>
                  <th className="py-3 px-4">Platform Fee</th>
                  <th className="py-3 px-4">Refund</th>
                  <th className="py-3 px-4">Trainer Share</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                {filteredOrders.map((o) => (
                  <tr key={o.id} className="hover:bg-slate-50/60 transition">
                    <td className="py-3.5 px-4 font-mono">
                      <span className="font-bold text-slate-900 block">{o.id.slice(0, 10)}</span>
                      <span className="text-[10px] text-slate-400">{o.providerPaymentId || o.provider}</span>
                    </td>
                    <td className="py-3.5 px-4 font-bold text-slate-900">{o.userName}</td>
                    <td className="py-3.5 px-4 text-slate-600">{o.itemName}</td>
                    <td className="py-3.5 px-4 font-bold text-slate-900">{formatPaise(o.grossMinor)}</td>
                    <td className="py-3.5 px-4 text-rose-600">-{formatPaise(o.feeMinor)}</td>
                    <td className="py-3.5 px-4 text-slate-400">
                      {o.refundMinor > 0 ? `-${formatPaise(o.refundMinor)}` : "—"}
                    </td>
                    <td className="py-3.5 px-4 font-extrabold text-emerald-700">{formatPaise(o.netMinor)}</td>
                    <td className="py-3.5 px-4">
                      <span className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        o.status === "PAID"
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          : o.status === "REFUNDED"
                          ? "bg-rose-50 text-rose-700 border border-rose-200"
                          : "bg-slate-100 text-slate-600"
                      }`}>
                        {o.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
