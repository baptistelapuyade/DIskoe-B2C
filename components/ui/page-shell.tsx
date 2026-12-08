import type { ReactNode } from "react";

// The frame of the profile picker of "New event": a context line and a 32 px
// title on the 48 px axis of header and footer (layout rule V1). There is no
// Figma frame for this screen.
export function PageShell({
  context,
  title,
  children,
}: {
  context: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <main className="mx-auto w-full max-w-[1128px] px-6 py-8 md:px-12">
      <header className="flex flex-col gap-4">
        <p className="text-sm leading-5 font-medium">{context}</p>
        <h1 className="text-[32px] leading-[38px] font-bold tracking-[-0.8px]">
          {title}
        </h1>
      </header>
      {children}
    </main>
  );
}
