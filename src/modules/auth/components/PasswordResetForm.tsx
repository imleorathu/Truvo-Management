"use client";

import { useState } from "react";
import { ArrowRight } from "lucide-react";

type PasswordResetFormProps = {
  loading: boolean;
  onSubmit: (email: string) => Promise<void>;
  onBack: () => void;
};

export function PasswordResetForm({
  loading,
  onSubmit,
  onBack,
}: PasswordResetFormProps) {
  const [email, setEmail] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    await onSubmit(email);
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label className="mb-1.5 block text-[13px] text-neutral-600">Email</label>
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="h-10 w-full rounded-[8px] border border-[#DEDEDA] bg-white px-3 text-[14px] text-[#080808] outline-none transition-colors focus:border-[#080808]"
          placeholder="name@truvo.agency"
        />
      </div>

      <button
        type="submit"
        disabled={loading}
        className="apple-press flex h-11 w-full items-center justify-center gap-2 rounded-[8px] bg-brand px-4 text-[14px] font-medium text-[#080808] shadow-[inset_0_1px_0_rgba(255,255,255,0.16)] hover:bg-brand-hover disabled:opacity-50"
      >
        {loading ? "Sending link" : "Send reset link"}
        <ArrowRight size={16} strokeWidth={1.5} />
      </button>

      <div className="pt-1 text-center">
        <button
          type="button"
          onClick={onBack}
          className="text-[13px] text-neutral-500 hover:text-[#080808]"
        >
          Back to sign in
        </button>
      </div>
    </form>
  );
}
