import React, { useState } from 'react';
import { Minus, Plus, Trash2, X } from 'lucide-react';
import { StudentMonthlyBillingSummary } from '../types';
import { formatMonthLabel, formatVND } from '../utils/format';

const QUICK_ADD_PRESETS = [
  { amount: 30000, label: '+30k Photo tài liệu', note: 'Tiền photo tài liệu' },
  { amount: 50000, label: '+50k Sách bài tập', note: 'Tiền sách / giáo trình' },
  { amount: 100000, label: '+100k Phụ thu tài liệu', note: 'Tiền tài liệu khóa học' },
];

const QUICK_DISCOUNT_PRESETS = [
  { amount: 50000, label: '-50k Giảm học phí', note: 'Cô hỗ trợ giảm học phí' },
  { amount: 100000, label: '-100k Ưu đãi anh chị em', note: 'Ưu đãi anh chị em học cùng' },
  { amount: 150000, label: '-150k Học bổng / Hỗ trợ', note: 'Ưu đãi học phí' },
];

export const AdjustmentModal: React.FC<{
  summary: StudentMonthlyBillingSummary;
  onSave: (amount: number, note?: string) => void;
  onClose: () => void;
}> = ({ summary, onSave, onClose }) => {
  const initialIsDiscount = summary.adjustmentAmount < 0;
  const [mode, setMode] = useState<'add' | 'discount'>(
    initialIsDiscount ? 'discount' : 'add'
  );
  const [rawAmount, setRawAmount] = useState<string>(
    summary.adjustmentAmount !== 0 ? String(Math.abs(summary.adjustmentAmount)) : ''
  );
  const [note, setNote] = useState<string>(summary.adjustmentNote || '');

  const numericAbs = Math.max(0, Math.round(Number(rawAmount) || 0));
  const signedAmount = mode === 'discount' ? -numericAbs : numericAbs;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(signedAmount, note);
    onClose();
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-2xl max-w-md w-full p-5 sm:p-6 shadow-2xl space-y-4"
      >
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h3 className="text-lg font-extrabold text-slate-900">
              Cộng tiền sách / Giảm học phí
            </h3>
            <p className="text-sm text-slate-500">
              {summary.student.fullName} • {formatMonthLabel(summary.month)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* 2 nút to rõ chọn Cộng hay Giảm (không cần gõ dấu trừ) */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setMode('add')}
              className={`py-3 px-3 rounded-xl border-2 text-sm font-bold flex items-center justify-center gap-1.5 transition ${
                mode === 'add'
                  ? 'border-indigo-600 bg-indigo-50 text-indigo-800'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Plus className="w-4 h-4" />
              Cộng tiền sách/phụ thu
            </button>
            <button
              type="button"
              onClick={() => setMode('discount')}
              className={`py-3 px-3 rounded-xl border-2 text-sm font-bold flex items-center justify-center gap-1.5 transition ${
                mode === 'discount'
                  ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Minus className="w-4 h-4" />
              Giảm trừ / Ưu đãi
            </button>
          </div>

          {/* Gợi ý bấm 1 chạm */}
          <div>
            <div className="text-xs font-semibold text-slate-500 mb-1.5">
              Bấm chọn nhanh (không cần gõ):
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(mode === 'add' ? QUICK_ADD_PRESETS : QUICK_DISCOUNT_PRESETS).map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => {
                    setRawAmount(String(p.amount));
                    setNote(p.note);
                  }}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold border border-slate-200 bg-slate-50 hover:bg-indigo-50 hover:border-indigo-300 text-slate-700 transition"
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-sm font-bold text-slate-700 mb-1">
              Số tiền {mode === 'add' ? 'cộng thêm' : 'giảm bớt'} (VNĐ)
            </label>
            <input
              type="number"
              min={0}
              step={1000}
              value={rawAmount}
              onChange={(e) => setRawAmount(e.target.value)}
              placeholder="Ví dụ: 50000"
              className="w-full px-4 py-3 border border-slate-300 rounded-xl text-lg font-extrabold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            {numericAbs > 0 && (
              <div
                className={`text-sm font-bold mt-1 ${
                  mode === 'add' ? 'text-indigo-700' : 'text-emerald-700'
                }`}
              >
                {mode === 'add' ? 'Cộng thêm: +' : 'Giảm trừ: -'}
                {formatVND(numericAbs)}
              </div>
            )}
          </div>

          <div>
            <label className="block text-sm font-bold text-slate-700 mb-1">
              Lý do ghi trên phiếu báo phụ huynh
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={
                mode === 'add'
                  ? 'VD: Tiền photo đề & sách bài tập'
                  : 'VD: Giảm học phí 2 anh em ruột'
              }
              className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
            {summary.adjustmentAmount !== 0 ? (
              <button
                type="button"
                onClick={() => {
                  onSave(0, '');
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-bold text-rose-600 hover:bg-rose-50"
              >
                <Trash2 className="w-4 h-4" />
                Xoá khoản này
              </button>
            ) : (
              <div />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-600 text-sm font-semibold"
              >
                Huỷ
              </button>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold shadow-sm"
              >
                Lưu lại
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
