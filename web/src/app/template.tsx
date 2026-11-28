import { InkWipe } from "@/components/InkWipe";

/** Every top-level navigation lifts a sheet of ink off the new page. */
export default function Template({ children }: { children: React.ReactNode }) {
  return (
    <>
      <InkWipe />
      <div className="page-enter">{children}</div>
    </>
  );
}
