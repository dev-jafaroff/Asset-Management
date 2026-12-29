import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";

const EXPORT_HINT = "Download as an Excel file";
const EXPORT_EMPTY_HINT = "Nothing to export";
const EXPORT_SELECTED_HINT = "Download the selected rows as an Excel file";

type ExportButtonProps = {
  href: string;
  // An empty list would download an empty file, so the button turns off.
  disabled?: boolean;
};

// Downloads a list as it is shown: `href` is the list's export route with
// the list's params (tab, search, filters).
export function ExportButton({ href, disabled = false }: ExportButtonProps) {
  if (disabled) {
    return (
      <Button variant="outline" size="sm" disabled title={EXPORT_EMPTY_HINT}>
        <Download aria-hidden />
        Export
      </Button>
    );
  }
  return (
    <Button
      variant="outline"
      size="sm"
      nativeButton={false}
      // A plain link: the browser downloads the file and stays on the page.
      render={<a href={href} download title={EXPORT_HINT} />}
    >
      <Download aria-hidden />
      Export
    </Button>
  );
}

type ExportSelectedButtonProps = {
  // The export route, which takes the ids as a form.
  action: string;
  // Form field the ids go in, once per row.
  field: string;
  ids: number[];
};

// Downloads the selected rows. They are posted as a form, since a long
// selection would not fit in a link.
export function ExportSelectedButton({
  action,
  field,
  ids,
}: ExportSelectedButtonProps) {
  return (
    <form method="post" action={action} className="contents">
      {ids.map((id) => (
        <input key={id} type="hidden" name={field} value={id} />
      ))}
      <Button
        type="submit"
        variant="outline"
        size="sm"
        title={EXPORT_SELECTED_HINT}
      >
        <Download aria-hidden />
        Export selected
      </Button>
    </form>
  );
}
