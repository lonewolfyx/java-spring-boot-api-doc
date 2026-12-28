import { strToU8, zipSync } from 'fflate'

export default defineEventHandler(async (event) => {
  const files: Record<string, Uint8Array> = {}
  for (const [name, content] of Object.entries(await checkoutFiles())) {
    files['checkout/' + name] = strToU8(content)
  }
  setHeader(event, 'Content-Type', 'application/zip')
  setHeader(event, 'Content-Disposition', 'attachment; filename="checkout.zip"')
  return Buffer.from(zipSync(files))
})
