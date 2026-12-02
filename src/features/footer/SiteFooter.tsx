import { Label } from "@/components/ui/Label";
import { site } from "@/lib/site";

export function SiteFooter() {
  return (
    <footer className="border-t border-hairline">
      <div className="container-page flex flex-col gap-4 py-10 sm:flex-row sm:items-center sm:justify-between">
        <Label tone="muted">{site.name}</Label>
        <Label>51.6° N · Low Earth orbit</Label>
        <Label>A fictional company · © 2031</Label>
      </div>
    </footer>
  );
}
