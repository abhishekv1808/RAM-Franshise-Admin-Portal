import Link from "next/link";
import { ArrowLeft, Building2 } from "lucide-react";

import { CreateFranchiseForm } from "@/components/dashboard/CreateFranchiseForm";

export const metadata = { title: "Add Franchise · RAM Admin" };

export default function NewFranchisePage() {
  return (
    <div className="mx-auto w-full max-w-[1200px] px-6 py-7 lg:px-8">
      <Link
        href="/dashboard/franchises"
        className="inline-flex items-center gap-1.5 text-[13px] font-medium text-muted-foreground/70 transition-colors hover:text-brand-navy"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to franchises
      </Link>

      <div className="mb-6 mt-4 flex items-start gap-4">
        <span className="hidden h-12 w-12 shrink-0 items-center justify-center rounded-[var(--radius-icon)] bg-gradient-to-br from-brand-navy/10 to-brand-navy/[0.03] text-brand-navy ring-1 ring-brand-navy/[0.06] sm:flex">
          <Building2 className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <h1 className="font-heading text-2xl font-bold tracking-tight text-brand-navy">
            Add Franchise
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground/70">
            Define the territory and its commission, then create the admin account. The admin
            signs in with the email and password you set here — no email invite is sent.
          </p>
        </div>
      </div>

      <CreateFranchiseForm />
    </div>
  );
}
