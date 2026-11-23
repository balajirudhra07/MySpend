import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { Expense } from '../types/expense';
import { formatDateDDMMYYYY, formatINRPlain, getTodayISO } from '../utils/format';

function escapeCsvCell(val: string | number): string {
  const str = String(val);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportExpensesToCSV(expenses: Expense[], filenamePrefix = 'myspend-report'): void {
  const headers = ['Date (DD-MM-YYYY)', 'Shop / Merchant', 'Category', 'Payment Method', 'Amount (INR)', 'Description'];
  const rows = expenses.map((e) => [
    formatDateDDMMYYYY(e.date),
    e.shopName,
    e.categoryName,
    e.paymentMethod,
    e.amount.toFixed(2),
    e.description || '',
  ]);

  const csvContent =
    '\uFEFF' +
    [headers, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${filenamePrefix}-${formatDateDDMMYYYY(getTodayISO())}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export interface PDFReportPayload {
  title: string;
  dateRangeLabel: string;
  totalAmount: number;
  transactionCount: number;
  topCategory: { name: string; amount: number } | null;
  topShop: { name: string; amount: number } | null;
  byCategory: { name: string; amount: number; count: number; share: number }[];
  byShop: { name: string; amount: number; count: number }[];
  byPaymentMethod: { method: string; amount: number; count: number; share: number }[];
  expenses: Expense[];
}

export function exportReportToPDF(payload: PDFReportPayload): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  // Brand header
  doc.setFillColor(21, 128, 61);
  doc.rect(0, 0, 210, 26, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('MySpend Expense Report', 14, 12);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(`${payload.title}  |  ${payload.dateRangeLabel}  |  Generated: ${formatDateDDMMYYYY(getTodayISO())}`, 14, 20);

  // Summary block
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('Summary', 14, 36);

  autoTable(doc, {
    startY: 39,
    head: [['Metric', 'Value']],
    body: [
      ['Total Spending', formatINRPlain(payload.totalAmount)],
      ['Total Transactions', String(payload.transactionCount)],
      [
        'Highest Category',
        payload.topCategory ? `${payload.topCategory.name} (${formatINRPlain(payload.topCategory.amount)})` : 'N/A',
      ],
      [
        'Highest Shop',
        payload.topShop ? `${payload.topShop.name} (${formatINRPlain(payload.topShop.amount)})` : 'N/A',
      ],
    ],
    theme: 'grid',
    headStyles: { fillColor: [21, 128, 61] },
    styles: { fontSize: 9 },
  });

  let nextY = (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 75;

  // Category Breakdown
  if (payload.byCategory.length > 0) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('Category-wise Breakdown', 14, nextY + 10);
    autoTable(doc, {
      startY: nextY + 13,
      head: [['Category', 'Transactions', 'Share', 'Amount']],
      body: payload.byCategory.map((c) => [
        c.name,
        String(c.count),
        `${c.share.toFixed(1)}%`,
        formatINRPlain(c.amount),
      ]),
      theme: 'striped',
      headStyles: { fillColor: [21, 128, 61] },
      styles: { fontSize: 9 },
    });
    nextY = (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? nextY + 30;
  }

  // Shop-wise Breakdown
  if (payload.byShop.length > 0) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('Shop-wise Breakdown (Top 15)', 14, nextY + 10);
    autoTable(doc, {
      startY: nextY + 13,
      head: [['Shop / Merchant', 'Visits', 'Total Spent']],
      body: payload.byShop.slice(0, 15).map((s) => [s.name, String(s.count), formatINRPlain(s.amount)]),
      theme: 'striped',
      headStyles: { fillColor: [21, 128, 61] },
      styles: { fontSize: 9 },
    });
    nextY = (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? nextY + 30;
  }

  // Payment Method Breakdown
  if (payload.byPaymentMethod.length > 0) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('Payment Method Breakdown', 14, nextY + 10);
    autoTable(doc, {
      startY: nextY + 13,
      head: [['Method', 'Transactions', 'Share', 'Amount']],
      body: payload.byPaymentMethod.map((p) => [
        p.method,
        String(p.count),
        `${p.share.toFixed(1)}%`,
        formatINRPlain(p.amount),
      ]),
      theme: 'striped',
      headStyles: { fillColor: [21, 128, 61] },
      styles: { fontSize: 9 },
    });
    nextY = (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? nextY + 30;
  }

  // Itemized Transactions
  if (payload.expenses.length > 0) {
    doc.addPage();
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text('Itemized Transactions', 14, 16);
    autoTable(doc, {
      startY: 20,
      head: [['Date', 'Shop', 'Category', 'Method', 'Amount', 'Notes']],
      body: payload.expenses.map((e) => [
        formatDateDDMMYYYY(e.date),
        e.shopName,
        e.categoryName,
        e.paymentMethod,
        formatINRPlain(e.amount),
        e.description || '-',
      ]),
      theme: 'striped',
      headStyles: { fillColor: [21, 128, 61] },
      styles: { fontSize: 8 },
    });
  }

  doc.save(`myspend-report-${formatDateDDMMYYYY(getTodayISO())}.pdf`);
}
