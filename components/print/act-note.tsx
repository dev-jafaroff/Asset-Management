"use client";

import { useState } from "react";
import { ActLine } from "@/components/print/act-parts";

const NOTE_LINES = 4;

// A note on the act, typed on screen before printing and printed as typed.
// Left empty, the paper gets lines to write on by hand instead. Kept only on
// this page: the act itself is not saved.
export function ActNote({ placeholder }: { placeholder: string }) {
  const [note, setNote] = useState("");

  return (
    <section className="flex break-inside-avoid flex-col gap-1">
      <h2 className="font-semibold">Note</h2>
      <textarea
        aria-label="Note"
        value={note}
        onChange={(event) => setNote(event.target.value)}
        placeholder={placeholder}
        rows={NOTE_LINES}
        className="w-full resize-y rounded-sm border border-dashed border-neutral-400 bg-transparent p-2 outline-none placeholder:text-neutral-400 focus:border-solid focus:border-neutral-600 print:hidden"
      />
      {note.trim() ? (
        <p className="hidden whitespace-pre-wrap print:block">{note.trim()}</p>
      ) : (
        <div aria-hidden className="hidden print:block">
          {Array.from({ length: NOTE_LINES }, (_, index) => (
            <ActLine key={index} />
          ))}
        </div>
      )}
    </section>
  );
}
