import { sca, boot, cloud, type Chapter } from './types'

export const foundation: Chapter[] = [
  {
    id: 'boundary', title: '从业务流程划分服务',
    goal: '用户点击购买两本书。即使库存服务短暂离线，订单仍能被查询，恢复后同一笔订单最多扣减两本。',
    sections: [
      {
        title: '先约定什么叫成功',
        text: '产品、开发和运维先确认两个时间点。第一个是系统已受理，有持久化订单号。第二个是库存已确认，才可以继续支付。本案例在第二个时间点结束。订单查询展示处理中、已确认、库存不足三种结果。超时只表示调用方暂时不知道结果。',
        code: `POST /api/orders  →  202 + Location
                         ↓
                      PENDING
                       ↙   ↘
              CONFIRMED     REJECTED
                可继续支付     库存不足`,
        lang: '订单状态',
        note: '如果结账必须立即成功或失败，先和业务方协商预占库存与超时释放规则。异步受理会改变页面提示和客服流程。',
      },
      {
        title: '沿着数据所有权切分',
        text: '入口 gateway 负责路由，orders 接受请求并管理订单状态，inventory 是库存数量和预占记录的唯一写入方。订单团队通过预约接口取得结果，无需访问库存表。前端只连网关，库存接口留在内部网络。',
        code: `gateway    :19100   /api/orders/**  →  lb://orders
orders     :19101   purchase + dispatch
                         ↓  POST /reservations/{id}
inventory  :19102   stock + reservation`,
        lang: '服务边界',
        note: '若一个团队维护所有功能、发布节奏相同、数据库事务覆盖完整流程，先在单体内建立这三个模块。需要独立扩容、隔离故障或分开交付时再拆进程。',
      },
      {
        title: '为已有单体安排切换',
        text: '先把散落的库存 SQL 收口到一个接口。建立新库，全量复制后追平增量，按 SKU 比较可用量和预占单。只读影子请求用于核对结果。切换写入时短暂停写、追平最后一批、记录水位，再按固定 SKU 分组放量。同一个 SKU 在任意时刻只允许一个写入方。',
        note: '回切前暂停新写入，把新系统已确认的预占回放到原系统并对账。直接把写流量切回旧库会重新卖出已经扣掉的库存。',
      },
      {
        title: '定义验收指标与负责人',
        text: '示例目标为每秒受理 100 单、受理接口 P95 小于 200 毫秒、正常情况下 99% 的订单在 5 秒内终态化。订单团队跟踪积压年龄，库存团队跟踪超卖和重复扣减，平台团队负责入口和注册中心。以上是压测起点，容量需要用业务数据测量。',
      },
    ],
    checks: ['能按订单号说清每张表的唯一写入方。', '产品接受异步状态，团队已经明确切换、回切和数据核对负责人。'],
    sources: [['SCA 单体应用迁移实践', sca + 'best-practice/spring-boot-to-spring-cloud/'], ['SCA 综合示例', sca + 'best-practice/integrated-example/']],
  },
  {
    id: 'versions', title: '选择版本与建立 Maven 工程',
    sourceFile: 'pom.xml',
    goal: '确定可复现的依赖组合，生成能够独立启动的 gateway、orders 和 inventory 三个 JAR。',
    sections: [
      {
        title: '把三个版本一起锁定',
        text: 'Spring Cloud Alibaba 的 2025.0.x 对应 Spring Cloud 2025.0.x 和 Boot 3.5.x，2025.1.x 对应 Cloud 2025.1.x 和 Boot 4.0.x。示例选用第二条线。SCA 官方矩阵列出的是版本组合基线，下载工程在同一版本线中锁定了以下补丁。',
        code: `工程             Spring Boot   Spring Cloud   Spring Cloud Alibaba
本章工程          4.0.10        2025.1.3       2025.1.0.0
Boot 3 官方基线   3.5.0         2025.0.0       2025.0.0.0`,
        lang: '版本选择',
        note: '下载包与实测使用 Boot 4。移植到 Boot 3 时同步切换父版本和两个 BOM，用 spring-boot-starter-web 替换 starter-webmvc。另需适配 infra 中的 Jackson 3 依赖、ObjectMapper 包名和异常处理，再做完整回归。',
      },
      {
        title: '准备工具并选择起点',
        text: '准备 JDK 17 或 21、Maven 3.9+、curl 和解压工具。以下命令使用 Bash 或 zsh。先比较 java 与 Maven 显示的运行时。工程使用 Java 17 语言级别。首次构建需要能访问 Maven 仓库。可以直接解压示例，也可以按下一节从空目录搭建。',
        code: `java -version
mvn -version
unzip checkout.zip
cd checkout
mvn -B clean verify`,
        note: '后续命令均以 checkout 为工作目录。若 Maven 报 release version 17 not supported，检查 mvn -version 的 Java 路径并在当前终端选择正确的 JDK。',
      },
      {
        title: '从空目录创建父子模块',
        text: '手动搭建时，从一个空的工作目录执行以下命令。本章末尾可逐个选择并复制源文件。先保存根 pom.xml，在 modules 中依次注册 infra、inventory、orders、gateway，保存四个子 pom.xml。子工程通过 parent 指向根工程，artifactId 与目录一致。',
        code: `mkdir checkout
cd checkout
for service in infra inventory orders gateway
do
  mkdir -p "$service/src/main/java/dev/springdocs/$service"
  mkdir -p "$service/src/main/resources"
done
mkdir -p infra/src/main/resources/META-INF/services deploy`,
        note: '把每个 Application 类放到对应服务的包根目录。启动类负责扫描同包业务组件，OrdersApplication 额外使用 @EnableScheduling 驱动投递任务。',
      },
      {
        title: '按依赖顺序实现三个进程',
        text: '先复制 infra 的 Java 类、两个 conf 文件和 META-INF/services 中的配置提供者声明。infra 是普通依赖库。随后复制 inventory 和 orders 下的 src 目录，包括启动类、数据库脚本和各自的消息、事务入口。最后保存 gateway 的启动类与路由配置。业务模块都引用 infra，彼此不依赖对方的 JAR。',
        code: `mvn -pl inventory -am package
mvn -pl orders -am package
mvn -pl gateway -am package
mvn clean verify`,
        note: '把 Compose 配置 compose.yaml、Dockerfile、deploy 目录和 verify.sh 放到工程根目录，供完整容器实验使用。根目录的 CheckoutCheck.java 专门验证宿主机运行的三个进程。',
      },
      {
        title: '逐个核对依赖职责',
        text: '父 POM 使用 spring-boot-starter-parent 统一构建，在 dependencyManagement 依次导入 spring-cloud-dependencies 与 spring-cloud-alibaba-dependencies。公用依赖只有 Actuator 和 Nacos Discovery。WebFlux 网关单独部署，业务模块使用 MVC、JDBC，默认连接 H2，stack 模式通过 infra 接入 MySQL、Seata 与 RocketMQ。每个远程调用方显式依赖 LoadBalancer。',
        code: `mvn -pl orders -am dependency:tree -Dincludes='com.alibaba.cloud:*,org.springframework.cloud:*,org.apache.seata:*,org.apache.rocketmq:*,com.alibaba.csp:*'
mvn -pl gateway help:effective-pom -Doutput=target/effective-pom.xml
ls gateway/target/*.jar orders/target/*.jar inventory/target/*.jar`,
        note: '父工程和四个子模块都应显示 SUCCESS。遇到 NoSuchMethodError 时从有效 POM 和依赖树定位实际加载版本，移除手动覆盖的传递依赖，保留兼容性检查。',
      },
    ],
    checks: ['三个 JAR 均已产出，版本与父 POM 对得上。', '网关依赖保持响应式，订单和库存模块可以独立发布。'],
    sources: [['SCA 版本发布说明', sca + 'overview/version-explain/'], ['Spring Boot 系统要求', boot + 'system-requirements.html']],
  },
  {
    id: 'local', title: '本地启动与第一笔订单',
    goal: '先用静态服务列表验证业务和网关，再切换到服务注册。初次运行会创建两份 H2 文件和 10 本书的库存。',
    sections: [
      {
        title: '分别启动三个进程',
        text: '打开三个终端，每个终端都进入同一份 checkout 目录，每行分别在一个终端执行。先启动库存和订单，最后启动网关。看到 Started 后再发请求。默认仅监听本机回环地址。',
        code: `java -jar inventory/target/inventory-1.0.0.jar
java -jar orders/target/orders-1.0.0.jar
java -jar gateway/target/gateway-1.0.0.jar`,
        note: '端口被占用时，同时修改各服务的 server.port 和调用方静态实例 URI。若报数据库文件锁冲突，先确认相同服务是否已经在另一个终端运行。',
      },
      {
        title: '确认初始状态',
        text: '第四个终端用于发请求。依次检查服务就绪状态，最后读取库存。第二次启动会保留已扣减的库存，建议记录本轮开始值。',
        code: `curl -i http://127.0.0.1:19102/actuator/health/readiness
curl -i http://127.0.0.1:19101/actuator/health/readiness
curl -i http://127.0.0.1:19100/actuator/health/readiness
curl http://127.0.0.1:19102/stock`,
      },
      {
        title: '通过网关下单',
        text: '本地教学场景以 Idempotency-Key 同时充当订单号。网关去掉 /api，订单服务把订单与投递任务写进同一事务，再返回 202。记录 Location 响应头，按这个地址读取最终结果。',
        code: `curl -i http://127.0.0.1:19100/api/orders \\
  -H 'Content-Type: application/json' \\
  -H 'Idempotency-Key: demo-001' \\
  -d '{"quantity":2}'

curl http://127.0.0.1:19100/api/orders/demo-001
curl http://127.0.0.1:19102/stock`,
        note: '第一次查询可能得到 PENDING。稍后再次读取，应得到 CONFIRMED 和库存 8。同一请求重放不会再减库存。若要创建新订单，需要新的幂等键。',
      },
      {
        title: '核对每个落盘位置',
        text: 'orders 的 schema.sql 初始化 purchase 和 dispatch，inventory 负责 stock 和 reservation。文件保存在进程工作目录下的 data 中。用 Ctrl+C 逐个停止应用，重启后查询 demo-001 验证持久化。需要全新起点时，在新目录解压另一份工程。',
      },
      {
        title: '自动验收整条链路',
        text: '先用 Ctrl+C 停止手动启动的三个服务，确保 19100 至 19102 可用。运行随包提供的 JDK 单文件程序，它会启动三个独立进程，测试 20 次同键并发、参数冲突、无效输入、停机恢复和剩余库存争抢。程序退出时会停止自己启动的服务。',
        code: 'java CheckoutCheck.java',
        note: '看到三行 PASS 表示验收通过。数据库与日志保存在程序首行打印的临时目录。若后续继续手工测试，请按本章开头的命令重新启动服务。',
      },
    ],
    checks: ['首次受理返回 202，Location 能查到同一订单。', '重放和重启后库存均保持首次扣减后的数值。'],
    sources: [['Spring Boot 数据库初始化', boot + 'how-to/data-initialization.html'], ['Spring Cloud 静态服务发现', cloud + 'commons/reference/spring-cloud-commons/common-abstractions.html']],
  },
  {
    id: 'contract', title: '约定接口与实现幂等写入',
    goal: '在客户端丢失响应、同键请求并发或调用参数发生变化时，仍能解释每一次写入的结果。',
    sections: [
      {
        title: '明确调用方的重试约定',
        text: 'POST /api/orders 接收 JSON 形式的正整数 quantity。幂等键为 1 至 60 个字母、数字、短横线或下划线。客户端在一次购买意图开始时生成键，连接中断后继续复用，用户明确再次购买才生成新键。',
        code: `首次请求       demo-001   quantity=2     → 202，Location 指向订单
原样重放       demo-001   quantity=2     → 202，返回同一订单
请求体冲突     demo-001   quantity=3     → 409
非法参数       demo-002   quantity=0     → 400
库存不足       demo-003   quantity=999   → 202，最终状态 REJECTED
查询未知订单   GET /api/orders/missing  → 404`,
        lang: '契约用例',
      },
      {
        title: '依靠数据库决定并发胜者',
        text: '阅读 orders 模块的 Orders.submit。purchase.id 是主键。第一次请求在同一事务中写入 purchase 与 dispatch。第二个写入者命中唯一约束，等待事务边界退出并回滚后再读取原订单，比较数量决定重放或冲突。',
        code: `curl -i http://127.0.0.1:19100/api/orders \\
  -H 'Content-Type: application/json' \\
  -H 'Idempotency-Key: demo-001' \\
  -d '{"quantity":3}'`,
        note: '先完成上一章再发冲突请求。若出现第二张订单，检查键是否被客户端或代理重新生成，以及唯一约束是否已在目标数据库执行。',
      },
      {
        title: '把示例契约扩展到多用户',
        text: '生产接口用服务端生成的 orderId 作为资源标识，单独在 tenantId、subjectId、operation、idempotencyKey 上建唯一约束。记录规范化后的 SKU、数量、币种和价格版本等字段。原键不同参数返回冲突，查询时始终校验租户和资源所有权。',
        note: '在 OpenAPI 中写明 API 版本、必填头、响应模型、错误码、重试窗口和幂等记录保留时间。新字段先做成可选，读写双方发布完成后再收紧校验。',
      },
    ],
    checks: ['同键同参数产生一笔订单，不同参数返回 409。', '终态业务拒绝、调用超时和参数错误有各自的处理方式。'],
    sources: [['Spring MVC 请求体', 'https://docs.spring.io/spring-framework/reference/web/webmvc/mvc-controller/ann-methods/requestbody.html'], ['JDBC 数据访问', boot + 'reference/data/sql.html']],
  },
]
