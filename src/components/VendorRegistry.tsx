"use client";

import { useState, type FormEvent } from "react";
import type { VendorRow } from "@/lib/types";
import { formatTimestamp } from "@/lib/format";

interface VendorRegistryProps {
  vendors: VendorRow[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onCreateVendor: (input: {
    name: string;
    official_bank: string;
    official_account_number: string;
    official_account_name: string;
    official_domain: string;
    verified_phone: string;
  }) => Promise<{ ok: boolean; error?: string }>;
}

export function VendorRegistry({
  vendors,
  loading,
  error,
  onRetry,
  onCreateVendor,
}: VendorRegistryProps) {
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [bank, setBank] = useState("BCA");
  const [accountNumber, setAccountNumber] = useState("");
  const [accountName, setAccountName] = useState("");
  const [domain, setDomain] = useState("");
  const [phone, setPhone] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (
      !name.trim() ||
      !bank.trim() ||
      !accountNumber.trim() ||
      !accountName.trim() ||
      !domain.trim() ||
      !phone.trim()
    ) {
      setFormError("All vendor fields are required.");
      return;
    }

    setFormError(null);
    setSubmitting(true);
    try {
      const res = await onCreateVendor({
        name: name.trim(),
        official_bank: bank.trim(),
        official_account_number: accountNumber.trim(),
        official_account_name: accountName.trim(),
        official_domain: domain.trim(),
        verified_phone: phone.trim(),
      });
      if (res.ok) {
        setName("");
        setBank("BCA");
        setAccountNumber("");
        setAccountName("");
        setDomain("");
        setPhone("");
        setShowForm(false);
      } else {
        setFormError(res.error ?? "Failed to add vendor.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="rounded-2xl border border-[#E4E8E6] bg-white shadow-[0_1px_2px_rgba(15,23,20,0.04)] overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E8E6] px-6 py-4">
        <div>
          <h2 className="text-base font-semibold tracking-tight text-[#111816]">
            Official Vendor Registry
          </h2>
          <p className="mt-0.5 text-xs text-[#4A5752]">
            Verified supplier bank accounts and domains used as the ground truth
            during investigations.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowForm((prev) => !prev)}
          className="min-h-10 rounded-xl bg-[#0F3D2E] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#16523E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F3D2E] cursor-pointer"
        >
          {showForm ? "Cancel" : "Add Official Vendor"}
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="border-b border-[#E4E8E6] bg-[#F7F9F8] px-6 py-4 space-y-3"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label
                htmlFor="vendor-name"
                className="block text-[11px] font-medium uppercase tracking-[0.06em] text-[#64706B] mb-1"
              >
                Vendor Name
              </label>
              <input
                id="vendor-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="PT Kopi Nusantara Sejati"
                className="w-full min-h-10 rounded-xl border border-[#E4E8E6] bg-white px-3 py-2 text-xs text-[#111816] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F3D2E]"
              />
            </div>

            <div>
              <label
                htmlFor="vendor-bank"
                className="block text-[11px] font-medium uppercase tracking-[0.06em] text-[#64706B] mb-1"
              >
                Official Bank
              </label>
              <input
                id="vendor-bank"
                type="text"
                value={bank}
                onChange={(e) => setBank(e.target.value)}
                placeholder="BCA"
                className="w-full min-h-10 rounded-xl border border-[#E4E8E6] bg-white px-3 py-2 text-xs text-[#111816] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F3D2E]"
              />
            </div>

            <div>
              <label
                htmlFor="vendor-account"
                className="block text-[11px] font-medium uppercase tracking-[0.06em] text-[#64706B] mb-1"
              >
                Official Account Number
              </label>
              <input
                id="vendor-account"
                type="text"
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value)}
                placeholder="521-044-8821"
                className="w-full min-h-10 rounded-xl border border-[#E4E8E6] bg-white px-3 py-2 font-mono text-xs text-[#111816] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F3D2E]"
              />
            </div>

            <div>
              <label
                htmlFor="vendor-holder"
                className="block text-[11px] font-medium uppercase tracking-[0.06em] text-[#64706B] mb-1"
              >
                Official Account Holder
              </label>
              <input
                id="vendor-holder"
                type="text"
                value={accountName}
                onChange={(e) => setAccountName(e.target.value)}
                placeholder="PT Kopi Nusantara Sejati"
                className="w-full min-h-10 rounded-xl border border-[#E4E8E6] bg-white px-3 py-2 text-xs text-[#111816] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F3D2E]"
              />
            </div>

            <div>
              <label
                htmlFor="vendor-domain"
                className="block text-[11px] font-medium uppercase tracking-[0.06em] text-[#64706B] mb-1"
              >
                Official Domain
              </label>
              <input
                id="vendor-domain"
                type="text"
                value={domain}
                onChange={(e) => setDomain(e.target.value)}
                placeholder="kopinusantara.co.id"
                className="w-full min-h-10 rounded-xl border border-[#E4E8E6] bg-white px-3 py-2 font-mono text-xs text-[#111816] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F3D2E]"
              />
            </div>

            <div>
              <label
                htmlFor="vendor-phone"
                className="block text-[11px] font-medium uppercase tracking-[0.06em] text-[#64706B] mb-1"
              >
                Verified Phone
              </label>
              <input
                id="vendor-phone"
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+62-811-2233-4455"
                className="w-full min-h-10 rounded-xl border border-[#E4E8E6] bg-white px-3 py-2 font-mono text-xs text-[#111816] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F3D2E]"
              />
            </div>
          </div>

          {formError && (
            <p
              role="alert"
              className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs text-[#991B1B]"
            >
              {formError}
            </p>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="min-h-10 rounded-xl bg-[#0F3D2E] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#16523E] disabled:opacity-50 cursor-pointer"
            >
              {submitting ? "Saving..." : "Save Official Vendor"}
            </button>
          </div>
        </form>
      )}

      {error && (
        <div className="m-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-xs text-[#991B1B]">
          <span>{error}</span>
          <button
            type="button"
            onClick={onRetry}
            className="min-h-10 rounded-xl border border-[#FECACA] bg-white px-3 py-1 font-medium hover:bg-[#FEE2E2] cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="p-6 space-y-3">
          {[1, 2].map((row) => (
            <div
              key={row}
              className="h-11 w-full rounded-xl bg-[#F2F4F3] animate-pulse"
            />
          ))}
        </div>
      ) : vendors.length === 0 ? (
        <div className="px-6 py-12 text-center">
          <p className="text-sm font-medium text-[#111816]">
            No official vendors registered
          </p>
          <p className="mt-1 text-xs text-[#4A5752]">
            Run <code className="font-mono">supabase/seed.sql</code> or add an
            official vendor above to enable bank account verification.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[740px] text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-[#E4E8E6] bg-[#F7F9F8] text-[11px] font-medium uppercase tracking-[0.06em] text-[#64706B]">
                <th className="px-6 py-3">Vendor Name</th>
                <th className="px-4 py-3">Official Account</th>
                <th className="px-4 py-3">Account Holder</th>
                <th className="px-4 py-3">Official Domain</th>
                <th className="px-4 py-3">Verified Phone</th>
                <th className="px-6 py-3">Added</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E8E6]">
              {vendors.map((v) => (
                <tr
                  key={v.id}
                  className="hover:bg-[#F7F9F8] transition-colors"
                >
                  <td className="px-6 py-4 font-semibold text-[#111816]">
                    {v.name}
                  </td>
                  <td className="px-4 py-4 font-mono text-[#111816] tabular-nums">
                    {v.official_bank} {v.official_account_number}
                  </td>
                  <td className="px-4 py-4 text-[#4A5752]">
                    {v.official_account_name}
                  </td>
                  <td className="px-4 py-4 font-mono text-[#4A5752]">
                    {v.official_domain}
                  </td>
                  <td className="px-4 py-4 font-mono text-[#4A5752] tabular-nums">
                    {v.verified_phone}
                  </td>
                  <td className="px-6 py-4 text-[#64706B] tabular-nums whitespace-nowrap">
                    {formatTimestamp(v.created_at)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
