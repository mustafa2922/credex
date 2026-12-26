import { randomUUID } from 'crypto'
import { BrowserWindow } from 'electron'
import { existsSync, unlinkSync, writeFileSync } from 'fs'
import { basename, join } from 'path'
import { uniqueFilePath } from '../core/folders'
import type { ExportInvoicePdfResult } from '../shared/settings'
import { tempDir } from './paths'

export async function saveHtmlPdf(
  html: string,
  dir: string,
  desiredBasename: string,
  tempPrefix: string,
  options?: { footerTemplate?: string }
): Promise<ExportInvoicePdfResult> {
  const htmlPath = join(tempDir(), `${tempPrefix}-${randomUUID()}.html`)
  const win = new BrowserWindow({
    show: false,
    width: 794,
    height: 1123,
    autoHideMenuBar: true,
    skipTaskbar: true,
    webPreferences: {
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false
    }
  })

  try {
    writeFileSync(htmlPath, html, 'utf8')
    await win.loadFile(htmlPath)
    const pdf = await win.webContents.printToPDF({
      pageSize: 'A4',
      printBackground: true,
      preferCSSPageSize: true,
      displayHeaderFooter: Boolean(options?.footerTemplate),
      headerTemplate: options?.footerTemplate ? '<div></div>' : undefined,
      footerTemplate: options?.footerTemplate
    })
    const filePath = uniqueFilePath(dir, desiredBasename, existsSync)
    try {
      writeFileSync(filePath, pdf)
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error)
      throw new Error(`Could not save PDF to:\n${filePath}\n\n${reason}`, { cause: error })
    }
    return { saved: true, filename: basename(filePath), filePath }
  } finally {
    if (!win.isDestroyed()) win.destroy()
    try {
      unlinkSync(htmlPath)
    } catch {
      // The temp file may not have been created.
    }
  }
}
