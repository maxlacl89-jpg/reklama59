import type { ExcelRequest, ExcelResponse } from './metal-excel'
import { makeWorkbook, readImport } from './metal-workbook'

self.onmessage = async ({ data }: MessageEvent<ExcelRequest>) => {
  try {
    const response: ExcelResponse = 'rows' in data
      ? { bytes: await makeWorkbook(data.rows, data.lists) }
      : await readImport(data.bytes)
    self.postMessage(response)
  } catch (error) {
    self.postMessage({ error: error instanceof Error ? error.message : 'Не удалось обработать файл Excel.' })
  }
}
