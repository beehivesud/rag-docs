// @types/pdf-parse dichiara solo il modulo principale; noi importiamo il subpath
// interno per evitare il debug-path di index.js. Questa dichiarazione copre il subpath.
declare module 'pdf-parse/lib/pdf-parse.js' {
  interface PdfParseResult {
    text: string
    numpages: number
    numrender: number
    info: unknown
    metadata: unknown
    version: string
  }
  function pdfParse(data: Buffer | Uint8Array): Promise<PdfParseResult>
  export default pdfParse
}
