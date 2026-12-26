import ExcelJS from 'exceljs';

export type SpreadsheetColumn<T> = {
  header: string;
  value: (row: T) => string | number | null | undefined;
};

export async function buildXlsxBuffer<T>(
  rows: T[],
  columns: SpreadsheetColumn<T>[],
  sheetName = 'Export',
) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Khelgaon';
  const worksheet = workbook.addWorksheet(sheetName);

  worksheet.addRow(columns.map((column) => column.header));
  const headerRow = worksheet.getRow(1);
  headerRow.font = { bold: true };

  for (const row of rows) {
    worksheet.addRow(
      columns.map((column) => {
        const value = column.value(row);
        return value ?? '';
      }),
    );
  }

  worksheet.columns = columns.map((column) => ({
    width: Math.min(Math.max(column.header.length + 2, 12), 40),
  }));

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}

export const XLSX_MIME_TYPE =
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';