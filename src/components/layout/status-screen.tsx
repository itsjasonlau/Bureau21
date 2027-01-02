import type { ReactNode } from "react";
import { Paper } from "@/components/ui/paper";

interface StatusScreenProps {
  /** Printed top left of the notice, such as "Notice 404". */
  form: string;
  title: string;
  children: ReactNode;
  actions?: ReactNode;
}

/** Full-page notice shared by the error, not-found and loading screens. */
export function StatusScreen({ form, title, children, actions }: StatusScreenProps) {
  return (
    <main className="flex min-h-screen items-center justify-center px-3 py-10">
      <Paper form={form} subject="Bureau 21" className="w-full max-w-md">
        <h1 className="text-[22px] font-semibold leading-tight">{title}</h1>
        <div className="mt-2 space-y-2 text-[16px] leading-relaxed">{children}</div>
        {actions ? <div className="mt-5 flex flex-wrap gap-2">{actions}</div> : null}
      </Paper>
    </main>
  );
}
