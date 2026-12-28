import { boot, k8s, type Chapter } from './types'

export const delivery: Chapter[] = [
  {
    id: 'observability', title: '日志、指标与跨服务追踪',
    goal: '从一个订单号找到请求轨迹、投递次数和最终结果，在用户投诉前发现积压。',
    sections: [
      {
        title: '区分系统健康和业务健康',
        text: '下载工程只公开 health。生产扩展引入 io.micrometer:micrometer-registry-prometheus，在受保护的管理网络开放抓取。网关监测请求量、错误率与 P95，订单服务监测接受量、终态量和待办年龄，库存监测冲突与库存下限。',
        code: `management.endpoints.web.exposure.include=health,prometheus
management.endpoint.health.probes.enabled=true
management.metrics.distribution.percentiles-histogram.http.server.requests=true
management.metrics.tags.application=\${spring.application.name}`,
        lang: 'application.properties',
        note: '使用枚举类型的结果做指标标签，订单号、用户号和异常全文只进入受控日志。库存不足和服务错误分开统计。',
      },
      {
        title: '把待办年龄暴露为业务指标',
        text: '在订单表增加带默认值的 created_at 列。由独立定时任务周期查询最早的待定订单创建时间，计算到当前的秒数，无积压时设置为零。通过 MeterRegistry 注册 Gauge，采集任务失败应记录采集时间和错误。',
        code: `select min(created_at) from purchase where state = 'PENDING';

-- 告警规则使用下方的 PromQL，指标由应用自行注册
-- max(checkout_pending_oldest_seconds) > 60`,
        lang: '查询与指标约定',
        note: '示例条件持续 5 分钟后通知订单值班人，并附看板与排障手册链接。多个副本查询同一份待办使用 max，避免重复相加。',
      },
      {
        title: '连接同步与异步链路',
        text: 'Boot 4 可引入 spring-boot-starter-opentelemetry，配置 OTLP 接收端。HTTP 客户端要应用 Spring Boot 自动配置的 RestClient 定制器，示例手工创建的 Builder 需增加观测配置。写入 dispatch 时保存允许的追踪上下文，任务领取后开启新 Span 并关联原请求。',
        code: `{
  "service": "orders",
  "operation": "inventory.reserve",
  "orderId": "demo-001",
  "attempt": 2,
  "durationMs": 43,
  "outcome": "CONFIRMED"
}`,
        lang: '结构化日志字段示例',
        note: '让日志框架补充 traceId 和 spanId。发生网络超时时，先看入口和工作线程的 Trace，再按业务 ID 查库存已提交记录。采样追踪之外保留完整业务审计。',
      },
    ],
    checks: ['可用订单号从受理日志定位到最后一次库存结果。', '停库存服务时待办年龄告警可触发，恢复后自动解除。'],
    sources: [['Actuator 指标', boot + 'reference/actuator/metrics.html'], ['Micrometer Tracing', boot + 'reference/actuator/tracing.html']],
  },
  {
    id: 'verification', title: '自动化测试与容量评估',
    goal: '用端到端断言保护库存不变量，再量出单实例容量、允许的积压和故障后的恢复时间。',
    sections: [
      {
        title: '把验证拆成四个层次',
        text: '单元测试覆盖状态转移与重试分类。MVC 切片验证头、请求体和 400、409。使用 Testcontainers 与真实生产数据库验证并发约束、事务回滚和迁移脚本。最后启动网关与两个业务实例运行端到端测试，固定地址和 Nacos 各跑一次。',
        note: '将依赖容器的 readiness 纳入等待条件。每次使用独立数据库和测试键，断言最终状态采用有截止时间的轮询，超时输出最后一次响应和各服务日志。',
      },
      {
        title: '复现并发重放',
        text: '在未启用 stack 的全新实验数据上启动三项服务，以下脚本使用同一请求键并发提交 20 次。观察状态码分布，随后查询订单集合和库存。测试时避免同时运行其他写入场景。',
        code: `seq 1 20 | xargs -P 5 -I{} curl -sS -o /dev/null -w '%{http_code}\\n' \\
  http://127.0.0.1:19100/api/orders \\
  -H 'Content-Type: application/json' \\
  -H 'Idempotency-Key: replay-check' -d '{"quantity":1}'

curl http://127.0.0.1:19100/api/orders/replay-check
curl http://127.0.0.1:19100/api/orders
curl http://127.0.0.1:19102/stock`,
        note: 'HTTP 模式期望 20 次受理、1 笔订单、库存由 10 到 9。Compose 模式会触发 Sentinel，请用 bash verify.sh --outage 验证限流、跨库回滚和消息恢复。再用不同订单号争抢最后一件，核对只有一个 CONFIRMED，其余均为 REJECTED。',
      },
      {
        title: '按最慢环节核算吞吐',
        text: '示例单线程每轮最多 16 条，轮末停 0.5 秒。若平均一次远程处理需要 30 毫秒，满批约 16 ÷ (0.5 + 16 × 0.03) ≈ 16 单每秒。这个演示配置达不到前文 100 单每秒的示例目标。先实现多工作线程租约和下游限流再测扩容效果。',
        code: `积压量 ≈ 故障期间每秒受理量 × 停机秒数
恢复用时 ≈ 积压量 ÷ (恢复后每秒处理量 − 每秒新增量)
例：100 单/秒 × 60 秒 = 6,000 单
恢复处理 150 单/秒，新增 100 单/秒，需要约 120 秒追平`,
        lang: '容量估算',
        note: '处理能力小于等于新增流量时，积压不会下降。按阶梯提高负载并保持稳态，记录资源利用率、连接池等待、GC、请求 P99 和终态延迟，在阈值附近重复三次。',
      },
    ],
    checks: ['并发重放、边界库存、数据库回滚和故障恢复可重复验证。', '已经得到实测持续吞吐和恢复时间，能说明头部瓶颈与扩容上限。'],
    sources: [['Spring Boot Testcontainers', boot + 'reference/testing/testcontainers.html'], ['Spring Boot 应用测试', boot + 'reference/testing/spring-boot-applications.html']],
  },
  {
    id: 'pipeline', title: '建立持续集成和镜像交付流程',
    goal: '从一个代码提交产出三个可追溯镜像，把数据库版本、配置和回滚目标放入同一份发布记录。',
    sections: [
      {
        title: '建立合并前检查',
        text: '为分支配置 Maven 校验、单元测试、真实数据库集成测试、OpenAPI 兼容性检查和依赖扫描。将 JUnit 报告、依赖树和构建环境归档。下载项目的 verify 执行编译打包，前一章的业务断言需要单独纳入流水线。',
        code: `mvn -B -ntp clean verify
mvn -B -ntp -pl orders dependency:tree -DoutputFile=target/dependencies.txt`,
      },
      {
        title: '用同一个提交生成三个镜像',
        text: '在已登录的构建环境设置 REGISTRY 为授权镜像仓库前缀，使用不可变提交号生成版本。先在测试环境验证镜像，再把相同摘要晋级到生产。下列脚本在 checkout 根目录执行，构建镜像需要可用的容器运行时。',
        code: `set -eu
: "\${REGISTRY:?请先设置镜像仓库前缀}"
REVISION=$(git rev-parse --short=12 HEAD)
for service in inventory orders gateway
do
  image="$REGISTRY/$service:$REVISION"
  mvn -B -pl "$service" spring-boot:build-image \\
    -Dspring-boot.build-image.imageName="$image"
  docker image inspect "$image" --format '{{.Id}}'
done`,
        note: '完成镜像启动测试、软件物料清单归档、漏洞审查和签名后由发布任务推送。写入发布记录的 digest 应取自仓库，镜像本地 ID 和仓库清单摘要有不同用途。',
      },
      {
        title: '让数据库先兼容新旧应用',
        text: '按扩展、迁移、收缩三个阶段发布。先增加允许空值的新列和索引，旧版本仍然能读写。再回填并核对数据，逐步让应用切换到新列。等回滚窗口结束后，才下线旧列及兼容逻辑。数据库迁移由单独任务执行，失败立即停止放量。',
        code: `release       订单服务发布记录
commit        Git 提交号
images        gateway / orders / inventory 的仓库摘要
database      两套 schema 迁移前后版本与回填水位
configuration Nacos 配置版本、规则版本与密钥引用
rollback      上一稳定镜像、兼容配置及回退负责人`,
        lang: '发布清单模板',
      },
    ],
    checks: ['能从任一运行中的镜像追溯到提交、测试报告和配置版本。', '旧版服务通过新数据库结构上的读写与回滚测试。'],
    sources: [['Cloud Native Buildpacks', boot + 'reference/packaging/container-images/cloud-native-buildpacks.html'], ['数据库迁移', boot + 'how-to/data-initialization.html']],
  },
  {
    id: 'kubernetes', title: '部署到 Kubernetes 与健康探针',
    goal: '将本机实验迁移到多副本运行环境，明确通信、存储、调度和下线顺序。',
    sections: [
      {
        title: '先满足多副本前提',
        text: '先完成外部数据库迁移、任务租约、密钥管理、鉴权和集群内寻址。移除 127.0.0.1 的监听及注册地址，禁用演示静态列表。使用生产 Nacos 时配置可到达的服务端地址、分组和命名空间，注册实际 Pod IP，确保网关可访问它。对每条调用链明确唯一服务发现来源。',
        note: '为三个模块分别建立 Deployment、ServiceAccount 和 ClusterIP Service。入口只路由到 gateway，网络策略限制 gateway 到 orders、orders 到 inventory，以及必要的 DNS、注册、监控和数据库访问。镜像和配置应先在预发布命名空间验证。',
      },
      {
        title: '让探针反映真实生命周期',
        text: '把以下片段合并到 orders Deployment 的 Pod 模板。orders-runtime 由部署平台注入外部数据源、配置和注册参数。镜像地址是占位值，替换为流水线输出的仓库摘要。示例资源值需按压测调优。',
        code: `spec:
  replicas: 2
  strategy:
    rollingUpdate: {maxUnavailable: 0, maxSurge: 1}
  template:
    spec:
      terminationGracePeriodSeconds: 45
      containers:
        - name: orders
          image: registry.example.com/store/orders:release
          ports:
            - {name: http, containerPort: 19101}
          envFrom:
            - secretRef: {name: orders-runtime}
          env:
            - {name: SERVER_ADDRESS, value: "0.0.0.0"}
            - {name: SPRING_PROFILES_ACTIVE, value: "nacos,prod"}
            - {name: SPRING_SQL_INIT_MODE, value: "never"}
          resources:
            requests: {cpu: 250m, memory: 512Mi}
            limits: {memory: 1Gi}
          startupProbe:
            httpGet: {path: /actuator/health/liveness, port: http}
            failureThreshold: 30
            periodSeconds: 5
          readinessProbe:
            httpGet: {path: /actuator/health/readiness, port: http}
            periodSeconds: 5
          livenessProbe:
            httpGet: {path: /actuator/health/liveness, port: http}
            periodSeconds: 10`,
        lang: 'Deployment · 局部配置',
        note: '存活探针用于判断进程是否需要重启，避免把共享数据库或下游故障加入 liveness。就绪探针决定实例能否接流量。直接通过 Nacos 选实例的客户端还需验证摘流和注销。',
      },
      {
        title: '演练优雅下线与滚动升级',
        text: '设置应用优雅停机时间小于 Pod 终止宽限期。下线前停止领取新任务，切换到拒绝新流量状态，完成注册中心摘流并等待客户端缓存收敛。让已领取任务完成，剩余租约过期后由其他副本接手。启动时先验证迁移、依赖和注册，再开放入口。',
        code: `kubectl -n checkout-staging get deploy,pods,svc
kubectl -n checkout-staging rollout status deployment/orders --timeout=180s
kubectl -n checkout-staging logs deployment/orders --tail=80`,
        note: '按库存、订单、网关顺序部署。确认 Pod 跨节点分布、单副本故障可容忍、滚动升级期间仍能下单。HPA 应结合积压年龄和连接池容量设置上限。',
      },
    ],
    checks: ['每个 Pod 可独立就绪和退出，外部访问只经过网关。', '删除一个预发布副本后其余服务继续工作，既有预占不会重复。'],
    sources: [['Kubernetes 探针', k8s + 'tasks/configure-pod-container/configure-liveness-readiness-startup-probes/'], ['Deployment', k8s + 'concepts/workloads/controllers/deployment/'], ['Spring Boot 优雅停机', boot + 'reference/web/graceful-shutdown.html']],
  },
  {
    id: 'rollout', title: '灰度发布、回滚与数据修复',
    goal: '让放量决策依赖订单终态与库存正确性，明确发生故障后先停什么、回退什么、核对什么。',
    sections: [
      {
        title: '建立稳定版与候选版',
        text: '在预发布验证迁移和新旧版本互调。生产发布先保留稳定版实例，候选版使用独立部署标识。按照固定租户或订单键分组，用网关或流量控制器将一组请求路由到候选版。跨服务的灰度标识在入口生成，异步任务也要持久化同一标识。',
        note: '普通 Deployment 滚动更新按副本替换，精确流量比例需要额外路由能力。候选版工作线程领取任务时要限定所属分组。',
      },
      {
        title: '定义放量与中止条件',
        text: '先在内部租户跑创建、重放、查询和拒绝四个用例。再按下列示例放量。每一阶段都要有足够样本，按相近订单类型对照稳定版。任何重复扣减、跨租户可见或对账差异直接停止放量。',
        code: `内部租户 → 5% → 25% → 50% → 100%
每阶段至少观察 15 分钟并累计 1,000 个完成订单
暂停示例：5xx 增加 0.5 个百分点，或 P95 超过基线 1.3 倍
暂停示例：最老待办超过 60 秒且连续 5 分钟仍增长`,
        lang: '示例发布门槛',
      },
      {
        title: '按影响范围回退',
        text: '先把新请求切回稳定版，暂停异常消费者的领取，保全日志和待办水位。核对上版是否能读当前数据，再恢复上版配置、规则和镜像。下面演示普通 Deployment 有可用历史版本时在预发布环境的回退。独立灰度部署先把权重归零。',
        code: `kubectl -n checkout-staging rollout history deployment/orders
kubectl -n checkout-staging rollout undo deployment/orders
kubectl -n checkout-staging rollout status deployment/orders --timeout=180s`,
        note: 'Deployment 回退只恢复工作负载模板。Nacos 配置、数据库、消息消费位置和业务副作用分别按发布记录处理。保留兼容字段，让已创建的订单由可识别其协议的消费者继续处理。',
      },
      {
        title: '核对回滚结果',
        text: '以切流时间为边界导出订单、投递、预占和消息回执。逐笔匹配订单号、数量、终态和时间。先恢复新订单，再限速补处理积压。通过对账后记录受影响用户、修复清单、最终库存和补偿结果，关闭临时路由。',
      },
    ],
    checks: ['已在预发布环境验证回退动作和历史版本兼容性。', '切换期间产生的每一笔订单有最终结果，库存无差额。'],
    sources: [['Kubernetes 发布与回滚', k8s + 'concepts/workloads/controllers/deployment/']],
  },
  {
    id: 'operations', title: '上线验收、值班与灾备恢复',
    goal: '把交付结果交给值班团队，让接手人能够发现异常、定位问题、恢复服务并核对数据。',
    sections: [
      {
        title: '按症状定位第一处异常',
        text: '值班先确定影响时间、租户、请求类型和最近变更。以一个真实脱敏订单为起点，依次检查网关、订单数据、任务与库存预占。先用只读操作确认事实，再决定是否需要摘流或回退。',
        code: `网关 404      检查 Path 和 StripPrefix，核对实际下游路径
网关 503      核对分组、健康实例、注册地址和网络连通性
订单长期待定    查 dispatch、线程池、熔断和 inventory 日志
订单重复扣减    暂停相关写入，核对唯一键和预占明细
发布后全部失败  对照镜像摘要、配置历史、密钥轮换和迁移水位
单副本频繁重启  查上次退出原因、内存限制、GC 和存活探针`,
        lang: '值班排障顺序',
      },
      {
        title: '设计可验证的备份恢复',
        text: '业务团队签署可接受的数据丢失窗口 RPO 和恢复耗时 RTO。数据库使用全量备份及日志归档，保留可定位的时间点。同步归档配置、部署清单、消息主题参数与恢复所需凭据的访问流程。按季度在隔离环境恢复订单库和库存库到同一业务截止点。',
        note: '示例目标为 RPO 5 分钟、RTO 30 分钟。灾备演练先关闭外发和真实支付，校验主键、订单总数、库存守恒，再从保留水位重放事件，记录实际耗时和差异后决定是否开放写入。',
      },
      {
        title: '完成交接与持续改进',
        text: '交接包需要架构边界图、服务负责人、接口协议、配置及密钥引用、发布摘要、看板、告警路由、回退与对账脚本和灾备报告。由未参与开发的值班同学按文档独立跑一遍停机恢复，把失败步骤改成自动校验。',
        code: `发布负责人    记录版本、灰度指标和停止条件
订单负责人    验证受理、终态耗时、待办清零与修复记录
库存负责人    核对可用量、冻结量、重复扣减和差异单
平台负责人    验证容量、权限、告警、备份与恢复耗时
值班负责人    记录升级路径、响应时限与下次演练日期`,
        lang: '交付记录',
        note: '上线后观察至少一个完整业务高峰。复盘故障发现到恢复的时间线，给每个改进项分配负责人、到期时间和验证用例。',
      },
    ],
    checks: ['演练记录包含实际 RPO、RTO、受影响订单和结果校验。', '值班团队可以独立定位故障、恢复服务、完成对账并关闭告警。'],
    sources: [['Kubernetes 应用排障', k8s + 'tasks/debug/debug-application/'], ['Spring Boot 运维端点', boot + 'reference/actuator/endpoints.html']],
  },
]
