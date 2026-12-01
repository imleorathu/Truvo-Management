"use client";

import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui";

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
        <label htmlFor="reset-email" className="mb-1.5 block text-[13px] text-neutral-600">
          Email
        </label>
        <input
          id="reset-email"
          type="email"
          required
          disabled={loading}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="h-10 w-full rounded-[8px] border border-[#DEDEDA] bg-white px-3 text-[14px] text-[#080808] outline-none transition-colors focus:border-[#080808] focus-visible:ring-2 focus-visible:ring-[#080808]/20 disabled:opacity-60"
          placeholder="name@truvo.agency"
        />
      </div>

      <Button
        type="submit"
        size="lg"
        loading={loading}
        loadingText="Sending link..."
        className="w-full"
      >
        Send reset link
        <ArrowRight size={16} strokeWidth={1.5} />
      </Button>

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
