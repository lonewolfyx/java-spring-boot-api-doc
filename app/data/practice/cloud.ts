import { sca, cloud, type Chapter } from './types'

export const services: Chapter[] = [
  {
    id: 'discovery', title: 'Nacos 注册与服务发现',
    goal: '让三个进程通过服务名相互发现。保留本地静态模式，便于区分注册问题和业务问题。',
    sections: [
      {
        title: '准备隔离的注册中心',
        text: '本章单独验证服务发现。若运行全套容器，可直接观察注册结果。若要在宿主机手动切换到 nacos，先在 checkout 目录执行 docker compose down，并停止已启动的 Java 进程。只拉起 nacos 容器，启动脚本会生成本机实验令牌。',
        code: `docker compose -p checkout-nacos up -d --wait nacos
docker compose -p checkout-nacos logs --tail=30 nacos`,
        note: '等待 Nacos Server 和 Console 启动完成。宿主机 28848 对应服务端 8848，29848 对应 gRPC 9848，控制台在 http://127.0.0.1:29080。首次使用按控制台提示初始化管理员。',
      },
      {
        title: '切换三个服务的实例来源',
        text: '仍然每个终端启动一个进程。application.properties 中的 !nacos 配置段只在静态模式加载。激活 nacos 后，Discovery Starter 使用应用名注册，三个服务共用 CHECKOUT_LAB 分组。库存与订单应先完成 register finished。',
        code: `java -jar inventory/target/inventory-1.0.0.jar --spring.profiles.active=nacos
java -jar orders/target/orders-1.0.0.jar --spring.profiles.active=nacos
java -jar gateway/target/gateway-1.0.0.jar --spring.profiles.active=nacos`,
        note: '示例在宿主机运行 Java，因此注册 IP 为 127.0.0.1。跨主机部署要移除固定 IP，使用调用方可路由的地址。生产注册中心使用独立命名空间、鉴权、网络隔离和高可用部署。',
      },
      {
        title: '验证注册、发现和真实请求',
        text: '在控制台确认三个服务的组、端口和健康状态，使用新的幂等键再下单。若网关返回 503，先用 19101 直连订单健康接口，再对照调用方与提供方的 namespace ID、group 和 service。可登录控制台却注册失败时优先检查 gRPC 映射。',
        code: `curl -i http://127.0.0.1:19100/api/orders \\
  -H 'Content-Type: application/json' \\
  -H 'Idempotency-Key: discovery-001' -d '{"quantity":1}'
curl http://127.0.0.1:19100/api/orders/discovery-001`,
      },
      {
        title: '复测动态发现下的故障恢复',
        text: '保留 Nacos 容器运行，先停止手动启动的三个 Java 进程。使用同一验收程序并传入 nacos。它会为本轮测试分配单独的注册分组、独立数据目录，并在测试中重启库存服务。程序结束后重新启动手动服务再继续后续章节。',
        code: 'java CheckoutCheck.java nacos',
        note: '若默认模式通过但 Nacos 模式失败，对照程序输出的目录检查 gateway.log、orders.log 和 inventory.log 的注册分组、gRPC 连接及注销记录。',
      },
      {
        title: '结束实验与恢复静态模式',
        text: '保留服务继续后续验证。结束时先停网关，再停业务进程，观察注销日志。回到启动 Compose 的终端执行下列命令。重新使用第三章的命令即可回到静态模式。',
        code: 'docker compose -p checkout-nacos down',
        note: '实验容器没有配置外部持久化。若继续配置中心实验，请先导出需要保留的配置。',
      },
    ],
    checks: ['在 Nacos 中能找到三个健康实例且端口正确。', '新订单可通过服务名完成库存扣减，静态地址未参与该配置。'],
    sources: [['SCA Nacos 快速开始', sca + 'user-guide/nacos/quick-start/'], ['Nacos Docker 快速开始', 'https://nacos.io/docs/latest/quickstart/quick-start-docker/']],
  },
  {
    id: 'routing', title: '网关路由与服务间调用',
    goal: '沿一笔订单核对外部 URL、网关转发路径、客户端超时和内部调用边界。',
    sections: [
      {
        title: '固定外部入口',
        text: '在 gateway 的 application.properties 中核对下方路由。Path 匹配订单集合和单笔订单，StripPrefix 去掉第一段，LoadBalancer 选择 orders 实例。默认只映射订单资源，避免向外暴露内部扣库存能力。',
        code: `spring.cloud.gateway.server.webflux.routes[0].id=checkout
spring.cloud.gateway.server.webflux.routes[0].uri=lb://orders
spring.cloud.gateway.server.webflux.routes[0].predicates[0]=Path=/api/orders,/api/orders/**
spring.cloud.gateway.server.webflux.routes[0].filters[0]=StripPrefix=1`,
        lang: 'gateway · application.properties',
        note: '网关的路由表和服务注册表职责不同。404 先查路由谓词和转发路径，503 先查服务名和健康实例。避免在 WebFlux 事件循环中执行阻塞式 JDBC。',
      },
      {
        title: '让 HTTP 客户端按服务名寻址',
        text: '打开 orders 的 Dispatcher.java。InventoryClient 提供带 @LoadBalanced 的 RestClient.Builder，默认模式由 httpDelivery 使用 http://inventory 作为逻辑地址，连接超时 400 毫秒、读取超时 800 毫秒。stack 模式下异步任务改走 MQ，同步 AT 调用的读取超时为 8 秒，给首次分支注册留出时间。',
        code: `return (id, quantity) -> client.post()
    .uri("http://inventory/reservations/{id}?quantity={qty}",
         id, quantity)
    .retrieve()
    .body(String.class);`,
        lang: 'Java',
        note: '连接和读取限时分别约束不同阶段，端到端还要计入排队、实例选择与调用开销。后台工作线程承担重试，网关不要再为这个写请求叠加自动重试。',
      },
      {
        title: '检查入口是否越权转发',
        text: '第一条请求应命中订单查询，第二条应得到 404。生产环境再增加按方法的路由约束、请求体大小上限和受信代理配置，网关只透传约定的身份、追踪及业务请求头。',
        code: `curl -i http://127.0.0.1:19100/api/orders
curl -i http://127.0.0.1:19100/api/stock`,
      },
    ],
    checks: ['外部只能路由到已声明资源。', '连接和读取超时有明确配置，写请求只在指定的一层重试。'],
    sources: [['Gateway WebFlux 配置', cloud + 'gateway/reference/spring-cloud-gateway-server-webflux/configuration-properties.html'], ['Spring Cloud LoadBalancer', cloud + 'commons/reference/spring-cloud-commons/common-abstractions.html']],
  },
  {
    id: 'configuration', title: '配置中心与可回滚的参数变更',
    goal: '在 orders 上扩展 Nacos Config，用一个可观测的批量上限演示发布、校验、刷新和回滚。',
    sections: [
      {
        title: '按变更风险拆分配置',
        text: '在实验 Nacos 的 public 命名空间创建 Group 为 CHECKOUT_LAB、Data ID 为 orders.yaml 的 YAML 配置，内容为 checkout.batch-size: 8。服务发现与配置中心分开授权。数据库密码和消息凭据从密钥系统挂载，避免进入配置历史和日志。',
        code: `<dependency>
  <groupId>com.alibaba.cloud</groupId>
  <artifactId>spring-cloud-starter-alibaba-nacos-config</artifactId>
</dependency>`,
        lang: 'orders/pom.xml · dependencies',
      },
      {
        title: '把配置作为显式启动输入',
        text: '在 orders 的 application.properties 中加入以下配置段，以 nacos,config 两个 Profile 运行。若希望保留原来的独立演示，建议在单独的 Maven Profile 中加入上面的 starter，仅在构建配置版时启用。SCA 2025.1 使用 spring.config.import，旧 bootstrap 文件和 shared-configs 应迁移。',
        code: `#---
spring.config.activate.on-profile=config
spring.cloud.nacos.config.server-addr=127.0.0.1:28848
spring.config.import=nacos:orders.yaml?group=CHECKOUT_LAB&refreshEnabled=true`,
        lang: 'application.properties',
        note: '关键配置在缺失时应阻止发布。对非关键参数可使用 optional:nacos: 前缀并提供明确默认值。实际发布前验证首次拉取失败与运行中断连两种场景。',
      },
      {
        title: '让参数真正影响工作线程',
        text: '在 orders 包增加下面的独立配置类，将 BatchSettings 注入 Dispatcher。把 SQL 中的 limit 16 改成 limit ?，在 query(Task.class) 前调用 param(settings.size())。记录每轮实际领取数与上限。数值越界时使用约定的安全区间。',
        code: `@org.springframework.stereotype.Component
@org.springframework.cloud.context.config.annotation.RefreshScope
class BatchSettings {
    @org.springframework.beans.factory.annotation.Value("\${checkout.batch-size:16}")
    private int configured;

    int size() {
        return Math.max(1, Math.min(64, configured));
    }
}`,
        lang: 'Java',
        note: '重新构建 orders，启动时传入 --spring.profiles.active=nacos,config。准备超过 8 条待处理任务，把值从 8 调为 4，核对后续领取数。控制台回滚到上版，确认上限恢复。连接池、数据源和协议变更使用滚动发布。',
      },
    ],
    checks: ['能从运行日志确认发布与回滚均生效。', '配置、密钥、应用构建版本分别有审计记录和回退方式。'],
    sources: [['Nacos Config 接入方式', sca + 'user-guide/nacos/advanced-guide/'], ['Nacos 配置导入与迁移', sca + 'user-guide/nacos/quick-start/']],
  },
  {
    id: 'identity', title: '用户身份、服务身份与访问控制',
    goal: '把只监听本机的单用户实验扩展成可验证身份、可隔离租户的调用链。',
    sections: [
      {
        title: '确定每一跳的身份',
        text: '入口通过 OIDC 身份提供方签发的访问令牌识别调用者。网关校验签发者、有效期和受众，删除客户端伪造的内部身份头。订单服务再次验证令牌，从可信声明读取租户和主体。后台投递任务单独申请带 inventory.reserve 权限的服务令牌，配合工作负载证书或受控网络。',
        note: '演示包仅用于单机实验。对外开放前先接入身份提供方、HTTPS 和业务授权。凭据由运行环境注入，日志中只记录授权结论和脱敏后的主体标识。',
      },
      {
        title: '在订单端配置 OAuth2 资源服务器',
        text: '为业务模块引入 Boot 4 的 spring-boot-starter-security-oauth2-resource-server，设置身份提供方的 issuer 与本 API 受众。使用 Spring Security 的 JWT 解码和密钥轮换能力。以下示例中的环境变量需要由部署平台提供。',
        code: `spring.security.oauth2.resourceserver.jwt.issuer-uri=\${ORDER_ISSUER}
spring.security.oauth2.resourceserver.jwt.audiences[0]=orders-api`,
        lang: 'application.properties',
      },
      {
        title: '把操作权限和数据归属同时落到代码',
        text: '在 Servlet 模块启用 @EnableMethodSecurity。创建、列表、单笔查询分别检查作用域。对每条 SQL 都使用来自认证上下文的租户和主体限定资源。服务端代码需给 purchase 增加这些列及索引，再替换演示中的按 ID 查询。',
        code: `@PreAuthorize("hasAuthority('SCOPE_orders.read')")
@GetMapping("/{id}")
Order find(@AuthenticationPrincipal Jwt jwt, @PathVariable String id) {
    return repository.findOwned(jwt.getClaimAsString("tenant_id"),
                                jwt.getSubject(), id)
        .orElseThrow(() -> new ResponseStatusException(NOT_FOUND));
}`,
        lang: 'Java · 授权片段',
        note: 'JWT 必须携带有效租户标识，缺失时拒绝访问。WebFlux 网关使用响应式安全链。服务内也要限制 Actuator 访问，并按认证方式验证 CSRF 策略。',
      },
    ],
    checks: ['缺少令牌返回 401，已登录但权限不足返回 403，跨租户查询得不到目标数据。', '库存写入只接受订单工作负载，轮换密钥后仍可完成请求。'],
    sources: [['Spring Security JWT 资源服务器', 'https://docs.spring.io/spring-security/reference/servlet/oauth2/resource-server/jwt.html'], ['Kubernetes 网络策略', 'https://kubernetes.io/zh-cn/docs/concepts/services-networking/network-policies/']],
  },
]
