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
  Download,
  Eye,
  X,
} from "lucide-react";
import { formatPaise } from "@/lib/money";

interface OrderItem {
  id: string;
  providerOrderId?: string | null;
  providerPaymentId?: string | null;
  provider: string;
  userName: string;
  userEmail?: string | null;
  itemName: string;
  deliveryMode?: string | null;
  grossMinor: number;
  feeMinor: number;
  refundMinor: number;
  netMinor: number;
  status: string;
  paidAt?: string | null;
  createdAt?: string;
}

interface TrainerPayoutInfo {
  accountHolder: string;
  bankName: string;
  accountLast4: string;
  ifsc: string;
  upiId: string;
}

interface PaymentHistoryViewProps {
  grossMinor: number;
  feeMinor: number;
  refundMinor: number;
  netMinor: number;
  rateSource: string;
  rateBps: number;
  settlement: string;
  trainerName?: string;
  trainerPayout?: TrainerPayoutInfo;
  orders: OrderItem[];
}

function formatIstDateTime(iso?: string | null): string {
  if (!iso) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "medium",
    timeStyle: "medium",
  }).format(new Date(iso));
}

export function PaymentHistoryView({
  grossMinor,
  feeMinor,
  refundMinor,
  netMinor,
  rateSource,
  rateBps,
  settlement,
  trainerName,
  trainerPayout,
  orders,
}: PaymentHistoryViewProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [selectedInvoiceOrder, setSelectedInvoiceOrder] = useState<OrderItem | null>(null);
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
                  <th className="py-3 px-4 text-right">Invoice</th>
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
                    <td className="py-3.5 px-4 text-right">
                      {o.status === "PAID" || o.status === "REFUNDED" ? (
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSelectedInvoiceOrder(o)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-[#0F172A] hover:border-[#FECDD3] hover:bg-[#FFF1F2] hover:text-[#E11D48] transition"
                          >
                            <FileText className="h-3.5 w-3.5 text-[#F43F5E]" />
                            <span>Invoice</span>
                          </button>
                          <a
                            href={`/api/payments/orders/${o.id}/invoice`}
                            download={`invoice-${o.id.slice(0, 8)}.pdf`}
                            title="Download Receipt PDF"
                            className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:border-[#FECDD3] hover:bg-[#FFF1F2] hover:text-[#E11D48] transition"
                          >
                            <Download className="h-3.5 w-3.5" />
                          </a>
                        </div>
                      ) : (
                        <span className="text-slate-300">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {/* Professional Invoice Preview Modal */}
      {selectedInvoiceOrder ? (
        <div
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedInvoiceOrder(null);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/50 p-4 backdrop-blur-[2px]"
        >
          <div className="flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-2xl">
            <div className="flex items-start justify-between border-b border-[#E2E8F0] bg-[#0F172A] px-6 py-4 text-white">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#FDA4AF]">
                  Fight D Fear · Payment Receipt &amp; Invoice
                </p>
                <div className="mt-1 flex items-center gap-2.5">
                  <h2 className="text-base font-extrabold tracking-tight">
                    FDF-INV-{selectedInvoiceOrder.id.slice(-8).toUpperCase()}
                  </h2>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      selectedInvoiceOrder.status === "PAID"
                        ? "bg-emerald-500/20 text-emerald-300 border border-emerald-400/30"
                        : "bg-rose-500/20 text-rose-200 border border-rose-400/30"
                    }`}
                  >
                    {selectedInvoiceOrder.status}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedInvoiceOrder(null)}
                aria-label="Close invoice modal"
                className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-4 p-5 text-xs">
              {/* Transaction & Razorpay Details */}
              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Transaction &amp; Gateway Details
                </p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <p className="text-[10px] font-semibold uppercase text-slate-400">Payment Gateway</p>
                    <p className="mt-0.5 font-bold text-[#0F172A]">{selectedInvoiceOrder.provider}</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold uppercase text-slate-400">Date &amp; Time (IST)</p>
                    <p className="mt-0.5 font-bold text-[#0F172A]">
                      {formatIstDateTime(selectedInvoiceOrder.paidAt || selectedInvoiceOrder.createdAt)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold uppercase text-slate-400">Razorpay Payment / Transfer ID</p>
                    <p className="mt-0.5 font-mono text-[11px] font-bold text-[#0F172A] break-all">
                      {selectedInvoiceOrder.providerPaymentId || "—"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold uppercase text-slate-400">Razorpay Order ID</p>
                    <p className="mt-0.5 font-mono text-[11px] font-semibold text-slate-700 break-all">
                      {selectedInvoiceOrder.providerOrderId || "—"}
                    </p>
                  </div>
                </div>
              </div>

              {/* Client, Service & Bank Settlement Details */}
              <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 space-y-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Client &amp; Settlement Details
                </p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <p className="text-[10px] font-semibold uppercase text-slate-400">Client Name</p>
                    <p className="mt-0.5 font-bold text-[#0F172A]">{selectedInvoiceOrder.userName}</p>
                    {selectedInvoiceOrder.userEmail ? (
                      <p className="text-[11px] text-slate-500 truncate">{selectedInvoiceOrder.userEmail}</p>
                    ) : null}
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold uppercase text-slate-400">Service / Package</p>
                    <p className="mt-0.5 font-bold text-[#0F172A]">{selectedInvoiceOrder.itemName}</p>
                    {selectedInvoiceOrder.deliveryMode ? (
                      <p className="text-[11px] text-slate-500">{selectedInvoiceOrder.deliveryMode}</p>
                    ) : null}
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold uppercase text-slate-400">Trainer / Payee</p>
                    <p className="mt-0.5 font-bold text-[#0F172A]">
                      {trainerPayout?.accountHolder || trainerName || "Fitness Coach"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold uppercase text-slate-400">Settlement Bank / UPI</p>
                    {trainerPayout?.bankName || trainerPayout?.upiId ? (
                      <div className="mt-0.5 space-y-0.5">
                        {trainerPayout.bankName ? (
                          <p className="font-bold text-[#0F172A]">
                            {trainerPayout.bankName}
                            {trainerPayout.accountLast4 ? ` (•••• ${trainerPayout.accountLast4})` : ""}
                          </p>
                        ) : null}
                        {trainerPayout.ifsc ? (
                          <p className="font-mono text-[10.5px] text-slate-500">IFSC: {trainerPayout.ifsc}</p>
                        ) : null}
                        {trainerPayout.upiId ? (
                          <p className="font-mono text-[10.5px] text-slate-600">UPI: {trainerPayout.upiId}</p>
                        ) : null}
                      </div>
                    ) : (
                      <p className="mt-0.5 text-[11px] text-slate-500">Configured in Profile → Payout</p>
                    )}
                  </div>
                </div>
              </div>

              {/* Financial Breakdown */}
              <div className="space-y-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">Gross Amount Paid</span>
                  <span className="font-bold text-[#0F172A]">{formatPaise(selectedInvoiceOrder.grossMinor)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">Platform Commission ({(rateBps / 100).toFixed(1)}%)</span>
                  <span className="font-semibold text-rose-600">-{formatPaise(selectedInvoiceOrder.feeMinor)}</span>
                </div>
                {selectedInvoiceOrder.refundMinor > 0 ? (
                  <div className="flex items-center justify-between">
                    <span className="text-slate-600">Refunded</span>
                    <span className="font-semibold text-rose-600">-{formatPaise(selectedInvoiceOrder.refundMinor)}</span>
                  </div>
                ) : null}
                <div className="flex items-center justify-between border-t border-slate-200 pt-2.5">
                  <span className="font-bold text-[#0F172A]">Net Trainer Earnings</span>
                  <span className="text-base font-extrabold text-emerald-700">
                    {formatPaise(selectedInvoiceOrder.netMinor)}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-[#E2E8F0] bg-[#F8FAFC] px-5 py-3.5">
              <span className="font-mono text-[10px] text-slate-400">Ref: {selectedInvoiceOrder.id}</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedInvoiceOrder(null)}
                  className="h-9 rounded-xl border border-slate-200 bg-white px-4 text-xs font-bold text-slate-700 hover:bg-slate-50"
                >
                  Close
                </button>
                <a
                  href={`/api/payments/orders/${selectedInvoiceOrder.id}/invoice`}
                  download={`receipt-${selectedInvoiceOrder.id.slice(0, 8)}.pdf`}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#F43F5E] px-4 text-xs font-bold text-white shadow-xs hover:bg-[#E11D48] transition"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Download Receipt</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
