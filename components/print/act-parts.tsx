import Image from "next/image";
import type { ReactNode } from "react";
import { BrandMark } from "@/components/layout/brand-mark";
import { cn } from "@/lib/utils";
import eigroupLogo from "@/public/brand/eigroup-logo.svg";

// The parts every printed act shares (handover acts, the repair act), so they
// all read as one set of papers.

// An A4 sheet on screen; on paper, the page margins of globals.css.
export function ActPaper({ children }: { children: ReactNode }) {
  return (
    <article className="mx-auto mb-10 flex min-h-[297mm] w-[210mm] flex-col gap-8 bg-white p-[15mm] text-[10.5pt] text-neutral-900 shadow-sm print:m-0 print:min-h-0 print:w-auto print:p-0 print:shadow-none">
      {children}
    </article>
  );
}

// The group's logo and the system's in the top corners, the act's title and
// date between them. The side columns are as wide as each other, so the
// title stays centered on the page.
export function ActHeader({ title, date }: { title: string; date: string }) {
  return (
    <header className="grid grid-cols-[1fr_auto_1fr] items-center gap-6">
      <Image
        src={eigroupLogo}
        alt="EIGroup"
        loading="eager"
        className="h-15 w-auto justify-self-start"
      />
      <div className="text-center">
        <h1 className="text-[18pt] font-semibold">{title}</h1>
        <p className="text-neutral-600">{date}</p>
      </div>
      <BrandMark size="md" className="justify-self-end" />
    </header>
  );
}

// One label and value of the act's details, inside a <dl>.
export function ActDetail({
  label,
  value,
}: {
  label: string;
  value: string | null;
}) {
  return (
    <>
      <dt className="text-neutral-600">{label}</dt>
      <dd className="font-medium">{value ?? "—"}</dd>
    </>
  );
}

// A cell of an act's table: ruled, so it reads on paper.
export const actCellClassName =
  "border border-neutral-400 px-2 py-1.5 align-top";

export function ActHeaderCell({ children }: { children: ReactNode }) {
  return <th className={cn(actCellClassName, "font-semibold")}>{children}</th>;
}

export type ActSide = {
  // e.g. "IT department" or "Service company".
  role: string;
  // Left out when it is written by hand, e.g. the service's representative.
  name?: string;
};

// The two sides at the foot of the act, pushed to the bottom of the page.
export function ActSignatures({
  giver,
  receiver,
}: {
  giver: ActSide;
  receiver: ActSide;
}) {
  return (
    <section className="mt-auto grid grid-cols-2 gap-12 pt-6">
      <Signature label="Handed over by" side={giver} />
      <Signature label="Received by" side={receiver} />
    </section>
  );
}

// Name printed, signature and date written by hand; a name not known yet is
// written by hand too.
function Signature({ label, side }: { label: string; side: ActSide }) {
  return (
    <div className="flex break-inside-avoid flex-col gap-1">
      <p className="font-semibold">{label}</p>
      <p className="text-neutral-600">{side.role}</p>
      {side.name ? (
        <p className="font-medium">{side.name}</p>
      ) : (
        <ActLine label="Name" />
      )}
      <ActLine label="Signature" />
      <ActLine label="Date" />
    </div>
  );
}

// A labeled line to write on by hand.
export function ActLine({ label }: { label?: string }) {
  return (
    <div className="mt-6 flex items-end gap-2">
      {label && <span className="text-neutral-600">{label}</span>}
      <span className="flex-1 border-b border-neutral-500" />
    </div>
  );
}
