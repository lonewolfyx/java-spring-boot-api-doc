export async function checkoutFiles() {
  const storage = useStorage('assets:server')
  const keys = await storage.getKeys('checkout:')
  const files: Record<string, string> = {}
  const allowed = /^(CheckoutCheck\.java|pom\.xml|compose\.yaml|Dockerfile|verify\.sh|deploy\/[\w.-]+\.(sql|conf|Dockerfile)|(orders|gateway|inventory|infra)\/(pom\.xml|src\/main\/.+\.(java|sql|properties|conf)))$/

  for (const key of keys) {
    const path = key.slice('checkout:'.length).replaceAll(':', '/')
    if (!allowed.test(path) && path !== 'infra/src/main/resources/META-INF/services/org.apache.seata.config.ExtConfigurationProvider') continue
    const bytes = await storage.getItemRaw<Buffer>(key)
    if (!bytes) throw createError({ statusCode: 500, statusMessage: 'Missing example file' })
    files[path] = Buffer.from(bytes).toString('utf8')
  }
  if (!files['pom.xml']) throw createError({ statusCode: 500, statusMessage: 'Missing example project' })
  return files
}
