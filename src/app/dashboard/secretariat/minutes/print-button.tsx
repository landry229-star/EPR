"use client";

export function PrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="rounded-lg bg-green-800 px-4 py-2 text-sm font-bold text-white print:hidden"
    >
      Imprimer ou enregistrer en PDF
    </button>
  );
}
