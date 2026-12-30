import { Download } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";

type ExportButtonProps = {
  href: string;
  // An empty list would download an empty file, so the button turns off.
  disabled?: boolean;
};

// Downloads a list as it is shown: `href` is the list's export route with
// the list's params (tab, search, filters).
export function ExportButton({ href, disabled = false }: ExportButtonProps) {
  const t = useTranslations("Export");
  if (disabled) {
    return (
      <Button variant="outline" size="sm" disabled title={t("emptyHint")}>
        <Download aria-hidden />
        {t("label")}
      </Button>
    );
  }
  return (
    <Button
      variant="outline"
      size="sm"
      nativeButton={false}
      // A plain link: the browser downloads the file and stays on the page.
      render={<a href={href} download title={t("hint")} />}
    >
      <Download aria-hidden />
      {t("label")}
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
  const t = useTranslations("Export");
  return (
    <form method="post" action={action} className="contents">
      {ids.map((id) => (
        <input key={id} type="hidden" name={field} value={id} />
      ))}
      <Button
        type="submit"
        variant="outline"
        size="sm"
        title={t("selectedHint")}
      >
        <Download aria-hidden />
        {t("selected")}
      </Button>
    </form>
  );
}
