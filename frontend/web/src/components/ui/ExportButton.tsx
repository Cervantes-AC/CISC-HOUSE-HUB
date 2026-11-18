import { Download } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { downloadCsv, toCsv, type CsvColumn } from "@/lib/csv";

interface ExportButtonProps<T> {
  filename: string;
  columns: ReadonlyArray<CsvColumn<T>>;
  rows: readonly T[];
  /** Visible text; defaults to "Export". */
  label?: string;
  /** Lets a screen keep the control out of a printed sheet (`print:hidden`). */
  className?: string;
}

/**
 * Serialises the rows currently on screen to a CSV download.
 *
 * It deliberately exports the loaded page rather than re-querying: the file then
 * matches what the reader is looking at, and the label on the surrounding table
 * already states which slice that is.
 */
export function ExportButton<T>({
  filename,
  columns,
  rows,
  label = "Export",
  className,
}: ExportButtonProps<T>) {
  return (
    <Button
      variant="secondary"
      size="sm"
      disabled={rows.length === 0}
      onClick={() => downloadCsv(filename, toCsv(rows, columns))}
      className={className}
    >
      <Download className="h-3.5 w-3.5" aria-hidden="true" />
      {label}
    </Button>
  );
}
