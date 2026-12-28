type Operation = [method: 'GET' | 'POST' | 'DELETE', path: string, description: string, response: string, example?: string, body?: string]

const conditions: Record<string, string> = {
  auditevents: '需要 AuditEventRepository。',
  flyway: '需要 Flyway 实例。',
  liquibase: '需要 Liquibase 实例。',
  httpexchanges: '需要 HttpExchangeRepository。',
  integrationgraph: '需要 Spring Integration。',
  prometheus: '需要 micrometer-registry-prometheus。',
  quartz: '需要 Quartz Scheduler。',
  logfile: '设置 logging.file.name 或 logging.file.path 并写入日志文件。',
  sessions: '需要 Servlet 应用和 Spring Session 的索引会话仓库。',
  startup: '需要将 ApplicationStartup 设为 BufferingApplicationStartup。',
  shutdown: '默认禁用。仅在隔离环境中显式允许写入后使用，请求会关闭应用。',
  heapdump: '转储可能包含敏感数据，仅限授权管理员下载。',
  sbom: '需要可用的软件物料清单。',
}

const operations: Operation[] = [
  ['GET', 'health', '查看应用健康状态', '{ "status": "UP" }'],
  ['GET', 'health/{component}', '查询指定健康组件', '{ "status": "UP" }', 'health/db'],
  ['GET', 'health/{component}/{instance}', '检查嵌套健康组件', '{ "status": "UP" }', 'health/broker/us1'],
  ['GET', 'info', '读取应用构建和版本信息', '{ "build": { "version": "1.0.0" } }'],
  ['GET', 'metrics', '列出可用的监控指标', '{ "names": ["jvm.memory.used", "process.uptime"] }'],
  ['GET', 'metrics/{name}', '按名称查询指标，可用 tag 筛选', '{ "name": "jvm.memory.used", "measurements": [{ "statistic": "VALUE", "value": 512 }] }', 'metrics/jvm.memory.used?tag=area:heap'],
  ['GET', 'mappings', '查看应用中的请求映射', '{ "contexts": { "application": { "mappings": {} } } }'],
  ['GET', 'env', '查看环境和属性来源', '{ "activeProfiles": ["dev"], "propertySources": [] }'],
  ['GET', 'env/{property}', '查看单个环境属性的来源', '{ "property": { "source": "systemProperties", "value": "******" } }', 'env/server.port'],
  ['GET', 'beans', '查看容器中的 Bean 及依赖', '{ "contexts": { "application": { "beans": {} } } }'],
  ['GET', 'auditevents', '按用户、时间或类型查询审计事件', '{ "events": [] }', 'auditevents?principal=alice'],
  ['GET', 'caches', '列出缓存管理器和缓存', '{ "cacheManagers": {} }'],
  ['GET', 'caches/{cache}', '按名称查询缓存', '{ "name": "books", "cacheManager": "cacheManager" }', 'caches/books'],
  ['DELETE', 'caches/{cache}', '清空指定缓存，可用 cacheManager 消除歧义', '204 No Content', 'caches/books'],
  ['DELETE', 'caches', '清空所有缓存', '204 No Content'],
  ['GET', 'conditions', '检查自动配置的条件匹配结果', '{ "contexts": { "application": { "positiveMatches": {} } } }'],
  ['GET', 'configprops', '查看配置属性的绑定结果', '{ "contexts": { "application": { "beans": {} } } }'],
  ['GET', 'configprops/{prefix}', '按前缀查询配置绑定', '{ "contexts": { "application": { "beans": {} } } }', 'configprops/server'],
  ['GET', 'flyway', '查看 Flyway 数据库迁移记录', '{ "contexts": { "application": { "flywayBeans": {} } } }'],
  ['GET', 'liquibase', '查看 Liquibase 变更记录', '{ "contexts": { "application": { "liquibaseBeans": {} } } }'],
  ['GET', 'heapdump', '下载 JVM 堆转储文件', '200 OK · application/octet-stream'],
  ['GET', 'httpexchanges', '查询近期 HTTP 交换记录', '{ "exchanges": [] }'],
  ['GET', 'integrationgraph', '获取 Spring Integration 组件关系图', '{ "nodes": [], "links": [] }'],
  ['POST', 'integrationgraph', '重新构建集成关系图', '204 No Content'],
  ['GET', 'logfile', '读取应用日志，可使用 Range 请求头', 'INFO  Application started'],
  ['GET', 'loggers', '列出日志框架的记录器与级别', '{ "levels": ["INFO", "DEBUG"], "loggers": {} }'],
  ['GET', 'loggers/{name}', '查询记录器或日志组的级别', '{ "configuredLevel": "INFO", "effectiveLevel": "INFO" }', 'loggers/ROOT'],
  ['POST', 'loggers/{name}', '修改记录器或日志组的级别', '204 No Content', 'loggers/com.example', '{"configuredLevel":"DEBUG"}'],
  ['GET', 'prometheus', '导出 Prometheus 格式的监控指标', 'jvm_threads_live_threads 16'],
  ['GET', 'quartz', '列出 Quartz 作业组和触发器组', '{ "jobs": { "groups": [] }, "triggers": { "groups": [] } }'],
  ['GET', 'quartz/jobs', '列出 Quartz 作业', '{ "groups": {} }'],
  ['GET', 'quartz/triggers', '列出 Quartz 触发器', '{ "groups": {} }'],
  ['GET', 'quartz/jobs/{group}', '查询分组中的作业', '{ "group": "demo", "jobs": {} }', 'quartz/jobs/demo'],
  ['GET', 'quartz/triggers/{group}', '查询分组中的触发器', '{ "group": "demo", "triggers": {} }', 'quartz/triggers/demo'],
  ['GET', 'quartz/jobs/{group}/{job}', '查询作业详情', '{ "group": "demo", "name": "refresh" }', 'quartz/jobs/demo/refresh'],
  ['POST', 'quartz/jobs/{group}/{job}', '立即执行指定作业', '{ "group": "demo", "name": "refresh" }', 'quartz/jobs/demo/refresh', '{"state":"running"}'],
  ['GET', 'quartz/triggers/{group}/{trigger}', '查询触发器详情', '{ "group": "demo", "name": "daily" }', 'quartz/triggers/demo/daily'],
  ['GET', 'sbom', '列出可用的软件物料清单', '{ "ids": ["application"] }'],
  ['GET', 'sbom/{id}', '下载指定软件物料清单', '{ "bomFormat": "CycloneDX" }', 'sbom/application'],
  ['GET', 'scheduledtasks', '列出当前应用的定时任务', '{ "cron": [], "fixedDelay": [], "fixedRate": [] }'],
  ['GET', 'sessions', '按 username 查询用户会话', '{ "sessions": [] }', 'sessions?username=alice'],
  ['GET', 'sessions/{id}', '按 ID 查询会话', '{ "id": "abc" }', 'sessions/abc'],
  ['DELETE', 'sessions/{id}', '使指定会话失效', '204 No Content', 'sessions/abc'],
  ['POST', 'shutdown', '关闭应用上下文', '{ "message": "Shutting down, bye..." }'],
  ['GET', 'startup', '查看启动步骤快照', '{ "timeline": { "events": [] } }'],
  ['POST', 'startup', '获取并清空已记录的启动步骤', '{ "timeline": { "events": [] } }'],
  ['GET', 'threaddump', '获取 JVM 线程转储', '{ "threads": [] }'],
]

export const endpoints = operations.map(([method, path, description, response, example, body]) => {
  const endpoint = path.split('/')[0]!
  const exposure = endpoint === 'health'
    ? '默认通过 HTTP 暴露 health。组件详情取决于 show-details、show-components 和当前用户权限。'
    : '在 management.endpoints.web.exposure.include 中包含 ' + endpoint + '，并确认端点访问级别和当前用户权限。'
  const data = body ? ` -H 'Content-Type: application/json' -d '${body}'` : ''
  const output = endpoint === 'heapdump' ? ' -o heapdump.bin' : ' -i'
  return {
    id: method.toLowerCase() + '-' + path.replaceAll('/', '-').replace(/[{}]/g, ''),
    name: method + ' /actuator/' + path,
    description,
    endpoint,
    article: {
      overview: description + '。引入 spring-boot-starter-actuator，并使用 Web 应用提供管理端点。' + (conditions[endpoint] || ''),
      code: `curl${output} -X ${method} 'http://localhost:8080/actuator/${example || path}'${data}`,
      note: exposure + (method === 'GET' ? '' : ' 写操作可能需要 CSRF 令牌。'),
      response,
    },
  }
})
