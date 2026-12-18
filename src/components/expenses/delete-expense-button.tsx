"use client";

import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { deleteExpense } from "@/lib/actions/expenses";

export function DeleteExpenseButton({ id }: { id: string }) {
  const router = useRouter();
  async function remove() {
    if (!confirm("Delete this expense?")) return;
    await deleteExpense(id);
    router.refresh();
  }
  return (
    <button onClick={remove} className="text-red-500 hover:text-red-700">
      <Trash2 className="h-4 w-4" />
    </button>
  );
}