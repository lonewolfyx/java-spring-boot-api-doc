import { sca, boot, type Chapter } from './types'

export const reliability: Chapter[] = [
  {
    id: 'consistency', title: '本地事务、可靠投递与库存防超卖',
    goal: '逐个分析进程可能中断的位置，让重复请求和消息丢失都能通过持久状态恢复。',
    sections: [
      {
        title: '将订单和待办任务一起提交',
        text: 'Orders.submit 在同一个 TransactionTemplate 中写两张表。purchase 是用户可见事实，dispatch 是尚未完成的投递意图。插入第二张表失败会触发整个事务回滚。调度器只读取已提交记录，因此远程调用可以在事务之外进行。',
        code: `insert into purchase(id, quantity, state) values (?, ?, 'PENDING');
insert into dispatch(order_id) values (?);`,
        lang: '订单库 · 同一事务',
        note: '进程在提交前崩溃时客户端可用原键重试。提交后、返回响应前中断时，唯一约束把重试导向已存在的订单。',
      },
      {
        title: '由库存库决定能否预占',
        text: 'Inventory.reserve 先用订单号插入 reservation，再使用带数量条件的单条 UPDATE。受影响行数为 1 才确认。数量不足则写入 REJECTED。预占记录的终态和库存更新一起提交，即使之后补货，旧订单重放仍返回原来的拒绝结论。',
        code: `update stock set available = available - ?
where sku = 'BOOK' and available >= ?;`,
        lang: '库存库 · 两个参数绑定同一正整数',
        note: '如果库存事务成功后响应丢失，调度器会再次提交。库存端捕获唯一键冲突后读取已提交的结果并比较数量。若数量不同应隔离异常任务，由人工核查请求来源。',
      },
      {
        title: '把处理结果和任务清理原子化',
        text: 'Dispatcher 每 500 毫秒取最多 16 个到期任务。在收到明确结果后，同一订单事务将 PENDING 推进到终态并删除任务。stack 模式下，Broker 确认发送后最多再等 60 秒重投。调用或发送异常时延迟 1、2、4、8、16 秒，再按 16 秒间隔继续尝试。实验使用单工作线程，方便观察断点。',
        code: `select p.id, p.state, d.attempts, d.due_at
from purchase p left join dispatch d on d.order_id = p.id
where (p.state = 'PENDING' and d.order_id is null)
   or (p.state <> 'PENDING' and d.order_id is not null);`,
        lang: '订单库 · 等待 AT 事务结束后巡检',
        note: '结果应为空。持久化 4xx、无效响应等永久错误在生产中转人工队列，瞬时错误采用带抖动的有界重试。多副本发布前增加任务租约与锁版本，领取时短事务加锁，远程调用后校验持有者再提交。',
      },
      {
        title: '迁移到生产关系数据库',
        text: '每个写服务使用独立 schema 和最小权限账户。选择例如 PostgreSQL，加入运行时驱动、Flyway 及相应数据库支持模块。将建表、约束和 due_at 索引放进 db/migration/V1__init.sql，移除演示种子数据并设置 spring.sql.init.mode=never。按副本总数计算连接池上限，给迁移和运维预留连接。',
        note: '在目标数据库重跑唯一键冲突、时间类型、锁等待和并发扣减测试。历史订单迁移按主键分批，保留校验和与同步游标。',
      },
    ],
    checks: ['能指出每次数据库提交的边界，并说明提交后断电怎样恢复。', '重复预占返回同一结果，巡检查询没有孤立记录。'],
    sources: [['Spring Boot SQL 数据访问', boot + 'reference/data/sql.html'], ['Flyway 数据库迁移', boot + 'how-to/data-initialization.html']],
  },
  {
    id: 'recovery', title: '故障演练与订单对账',
    goal: '主动制造不可达、重复投递和库存不足，判断故障恢复后业务状态是否正确。',
    sections: [
      {
        title: '让库存服务短暂停机',
        text: '以下步骤针对手动启动的 HTTP 模式。完整容器模式请按 RocketMQ 章节运行 bash verify.sh --outage。确认库存至少还有 1 本，记录当前库存。只在实验环境的 inventory 终端按 Ctrl+C。保持 orders、gateway 运行，若启用 Nacos 也保留其运行。提交新的请求并查看订单。',
        code: `curl -i http://127.0.0.1:19100/api/orders \\
  -H 'Content-Type: application/json' \\
  -H 'Idempotency-Key: outage-001' -d '{"quantity":1}'
curl http://127.0.0.1:19100/api/orders/outage-001`,
        note: '预期网关仍返回 202，订单为 PENDING，orders 日志出现 retryInSeconds。若直接返回 5xx，检查网关能否找到 orders、订单库是否可写。',
      },
      {
        title: '恢复库存并验证最终结果',
        text: '按原 Profile 在原目录重启 inventory，等待重新注册和下一次任务投递。再次查询下列两个 URL。确认订单变成 CONFIRMED 且库存只减 1。若一直处于 PENDING，先检查发现列表与服务名，再查看订单日志最近一次异常和下次投递时间。',
        code: `curl http://127.0.0.1:19100/api/orders/outage-001
curl http://127.0.0.1:19102/stock`,
      },
      {
        title: '模拟丢失回执和业务拒绝',
        text: '对已经确认的 outage-001 直接重放内部预占，模拟订单服务未收到回执。最后提交一个超过可用量的新单，检查拒绝结果在重试后保持稳定。',
        code: `curl -X POST 'http://127.0.0.1:19102/reservations/outage-001?quantity=1'
curl -i http://127.0.0.1:19100/api/orders \\
  -H 'Content-Type: application/json' \\
  -H 'Idempotency-Key: shortage-001' -d '{"quantity":999}'
curl http://127.0.0.1:19100/api/orders/shortage-001
curl http://127.0.0.1:19102/stock`,
        note: '两轮都不应再扣减库存。对单 SKU 实验，起始 10 = 当前库存 + 所有已确认订单的 quantity 之和。对账时等待待办清空，按订单号逐条比较，避免汇总相等掩盖错单。',
      },
      {
        title: '规定修复权限和操作记录',
        text: '线上用两个服务的只读导出按统一截止时间对账，留出在途宽限期。库存已确认而订单待定时，复用原键重取结果。订单已确认却缺失库存记录时冻结履约并人工核实。修复单记录订单号、原状态、目标状态、依据、操作者和二次复核结果。',
      },
    ],
    checks: ['停机时可以查询处理中订单，恢复后只扣一次。', '超过库存的订单明确拒绝，重试后总库存仍然守恒。'],
    sources: [['Actuator 健康检查与端点', boot + 'reference/actuator/endpoints.html']],
  },
  {
    id: 'sentinel', title: 'Sentinel 下单限流与故障隔离',
    sourceFile: 'OrderLimit.java',
    goal: '在写入数据库前按资源限制下单请求，让用户在高峰期仍能查询已受理的订单。',
    sections: [
      {
        title: '启用客户端和控制台',
        text: '按 Docker Compose 章节启动全套服务。orders/pom.xml 使用 com.alibaba.csp:sentinel-transport-simple-http，版本由 Alibaba BOM 管理。deploy/sentinel.Dockerfile 下载并校验 1.8.9 控制台。orders 用 JVM 参数上报心跳，控制台在容器网络回连 8719。',
        code: `ORDER_QPS: "5"
JAVA_TOOL_OPTIONS: >-
  -Dproject.name=orders
  -Dcsp.sentinel.dashboard.server=sentinel:8080
  -Dcsp.sentinel.api.port=8719`,
        lang: 'compose.yaml · orders 环境变量节选',
        note: '打开 http://127.0.0.1:28858，实验版默认用户和密码均为 sentinel。先发一次下单请求，等待心跳，再查看 orders 的簇点链路与实时监控。资源由代码建立，启动时无需手工新增规则。',
      },
      {
        title: '在 MVC 拦截器中定义资源',
        text: 'OrderLimit 只在 stack 模式启用。两个 POST 路径 /orders 和 /orders/atomic 共用 order.create，单实例阈值为每秒 5 次。GET 直接放行。把 Entry 放在当前请求中，在 afterCompletion 调用 exit，避免多个线程共用同一个入口。',
        code: `FlowRule rule = new FlowRule(RESOURCE);
rule.setGrade(RuleConstant.FLOW_GRADE_QPS);
rule.setCount(qps);
FlowRuleManager.loadRules(List.of(rule));

// preHandle 中先排除 GET，再申请令牌
try {
    request.setAttribute(RESOURCE, SphU.entry(RESOURCE));
    return true;
} catch (BlockException blocked) {
    response.setStatus(429);
    response.setHeader("Retry-After", "1");
    response.setContentType("application/json");
    response.getWriter().write("{\\"error\\":\\"order.create limited\\"}");
    return false;
}`,
        lang: 'OrderLimit.java · 规则与拦截逻辑',
        note: '被限流时控制器尚未执行，数据库中不会因此产生新任务。客户端等待后用原幂等键重试。要调整阈值，修改 compose.yaml 中的 ORDER_QPS，再执行 docker compose up -d --wait orders。',
      },
      {
        title: '用同一订单重放 16 次',
        text: '先记录库存，再快速提交一组相同请求，避免压测消耗 16 份库存。等待首笔订单完成后核对 GET 和库存。若已有订单使用了此键，请改用新键。',
        code: `url=http://127.0.0.1:19100/api/orders
curl -sS http://127.0.0.1:19102/stock
for i in {1..16}; do
  curl -sS -o /dev/null -w '%{http_code}\\n' "$url" \\
    -H 'Idempotency-Key: flow-001' \\
    -H 'Content-Type: application/json' -d '{"quantity":1}'
done
curl -i "$url/flow-001"
docker compose exec -T orders curl -sS 'http://localhost:8719/getRules?type=flow'
docker compose logs orders | grep 'SENTINEL BLOCK' | tail -3`,
        note: '实测默认规则 count=5.0。自动验收对已确认订单连发 16 次，其中 11 次返回 429 和 Retry-After: 1，另外 5 次返回 202。GET 仍返回 CONFIRMED，库存没有再次减少。次数会随采样窗口和机器速度变化。',
      },
      {
        title: '生产扩展 · 持久化规则与隔离慢依赖',
        text: '演示只开启本地流控，重启后会按环境变量重建规则。准备多副本时，先压测延迟拐点并考虑流量偏斜。要接入动态规则，可引入同版本的 sentinel-datasource-nacos，用 NacosDataSource 订阅 CHECKOUT_LAB 下的 orders-flow，将解析出的 List<FlowRule> 注册到 FlowRuleManager，替换启动时的静态加载。',
        code: `[{"resource":"order.create","limitApp":"default","grade":1,
  "count":5,"strategy":0,"controlBehavior":0}]`,
        lang: '可选 · Nacos 流控规则 JSON',
        note: '对同步库存调用另建资源，结合有界并发和慢调用熔断。可先验证 10 秒内至少 20 次、超过 500 毫秒的比例高于 50% 时熔断 10 秒。按真实压测调整，观察半开探测与积压恢复，库存不足按业务结果处理。',
      },
    ],
    checks: ['客户端规则中可以找到 order.create 和阈值 5。', '突发下单可复现 429，查询可用，同键重放只扣一次库存。'],
    sources: [['Sentinel 快速开始', 'https://sentinelguard.io/zh-cn/docs/quick-start.html'], ['Sentinel 控制台', 'https://sentinelguard.io/zh-cn/docs/dashboard.html'], ['SCA 动态数据源', sca + 'user-guide/sentinel/advanced-guide/']],
  },
  {
    id: 'rocketmq', title: '用 RocketMQ 解耦投递与回执',
    sourceFile: 'CheckoutMessages.java',
    goal: '用两条消息连接下单和预占，停掉库存服务后观察积压，再按订单号和消息 ID 核对恢复结果。',
    sections: [
      {
        title: '启动 Broker 并创建主题',
        text: '完整 Compose 环境使用 apache/rocketmq:5.3.3。namesrv 提供路由，broker 挂载 deploy/broker.conf 和 mq-data。配置 brokerIP1=broker，保证网络内的客户端能访问返回的地址。关闭自动建主题，启用同步刷盘。一次性任务 topics 为每个主题创建两条读队列和两条写队列。',
        code: `docker compose logs topics
docker compose exec -T broker sh mqadmin topicList -n namesrv:9876 | grep checkout`,
        note: '确认有 checkout-reserve-v1 和 checkout-result-v1。若 topics 失败，核对 namesrv:9876、broker:10911 和 Broker 日志中 store 目录的写权限。单 Broker 仍有单点风险。',
      },
      {
        title: '配置 Java 客户端与消息契约',
        text: 'infra/pom.xml 引入 rocketmq-client，StackInfrastructure 为两个服务各创建一个 DefaultMQProducer。MQ_NAMESERVER 指向 namesrv:9876。CheckoutMessages 把 Event 编码成 JSON，以 BOOK 为 Tag，orderId 为消息键。每个主题有独立的消费组，第一次消费从最早可用位置开始。',
        code: `orders → checkout-reserve-v1 → inventory-reserver-v1
{"orderId":"mq-001","quantity":1,"state":"PENDING"}

inventory → checkout-result-v1 → orders-result-v1
{"orderId":"mq-001","quantity":1,"state":"CONFIRMED"}`,
        lang: '请求和结果 · 也可返回 REJECTED',
        note: '请求与结果是两条独立消息，消息 ID 不同。同一条消息的 SEND 和 ACK 使用相同 ID。跨主题追踪使用 orderId，重发时也按订单号去重。',
      },
      {
        title: '从订单事务投递请求',
        text: 'Orders.submit 在同一事务保存 purchase 和 dispatch，返回 202。Dispatcher 每 500 毫秒扫描到期记录，stack 配置将 Delivery 切到 OrderMessages。收到 SEND_OK 后订单仍为 PENDING，待办推迟 60 秒。若没有库存回执，到期后重新投递。发送异常时按 1、2、4、8、16 秒退避。',
        code: `return (id, quantity) -> {
    CheckoutMessages.send(producer, CheckoutMessages.RESERVE,
        new Event(id, quantity, "PENDING"));
    return "PENDING";
};`,
        lang: 'OrderMessages.java · messageDelivery',
      },
      {
        title: '库存提交后发送回执',
        text: 'ReservationConsumer 调用 Inventory.reserve。库存事务用订单号唯一键防重，并以 available >= quantity 为扣减条件。与 AT 路径共用库存行，所以在本地提交前检查全局锁。发送回执成功后才确认请求消息，如果发送失败，监听器返回 RECONSUME_LATER，重投会读出已提交的预占结果。',
        code: `RootContext.bindGlobalLockFlag();
try {
    result = inventory.reserve(event.orderId(), event.quantity());
} finally {
    RootContext.unbindGlobalLockFlag();
}
CheckoutMessages.send(producer, CheckoutMessages.RESULT,
    new Event(event.orderId(), event.quantity(), result));`,
        lang: 'ReservationConsumer.java',
        note: '订单服务收到结果后调用 Dispatcher.complete，检查订单号、数量和目标状态，在一个事务中更新 PENDING 并删除 dispatch。相同终态的重复回执可以确认，数量不匹配或终态冲突会触发重试。',
      },
      {
        title: '沿订单号核对两次发送与两次消费',
        text: '在全套服务就绪后提交订单。查询可能先返回 PENDING，稍后重复查询，检查订单终态和库存。再发一次同键同数量请求，确认库存只减少 1。',
        code: `url=http://127.0.0.1:19100/api/orders
curl -i "$url" -H 'Idempotency-Key: mq-001' \\
  -H 'Content-Type: application/json' -d '{"quantity":1}'
curl -sS "$url/mq-001"
curl -sS http://127.0.0.1:19102/stock
docker compose logs orders inventory | grep 'order=mq-001 '
docker compose exec -T mysql env MYSQL_PWD=orders-local mysql -uorders orders \\
  -e "select * from dispatch where order_id='mq-001'"`,
        note: '实测首次下单从 PENDING 变为 CONFIRMED，库存由 10 变为 9。每个主题各有匹配的 SEND 与 ACK，待办查询为空。若库存不足，最终状态应为 REJECTED。',
      },
      {
        title: '复现库存离线与恢复',
        text: '在独立、空闲的实验环境运行完整验收。脚本先测 Seata，再停止 inventory、重复提交同一订单并等待 Broker 收到消息。核对 PENDING 后重启 inventory，最多轮询 90 秒，再比对两个主题的消息 ID、库存库记录与订单待办。',
        code: 'bash verify.sh --outage',
        note: '实测 inventory 离线时 Broker 已接收消息，恢复后订单确认且只扣一次。若一直待定，按订单号检查 MQ SEND、MQ ACK、MQ RETRY 和消费组积压，区分发送失败、尚未消费和回执处理失败。',
      },
      {
        title: '生产扩展 · 多副本和死信处置',
        text: '示例针对每笔订单一次预占。需要多类事件时，在事务内保存稳定的 event_id、版本、主题和完整载荷，多副本用带过期时间的任务租约抢占。消费者以消费组和 event_id 联合去重，记录保留期覆盖重放窗口。监控待办年龄、重试率和死信。修复异常后沿用原事件 ID 小批回放并对账。',
      },
    ],
    checks: ['按订单号找到两组 SEND 和 ACK，回执到达后待办已清理。', '库存离线时订单为 PENDING，恢复后同键订单只扣一次。'],
    sources: [['RocketMQ Docker 部署', 'https://rocketmq.apache.org/zh/docs/quickStart/02quickstartWithDocker/'], ['PushConsumer 消费', 'https://rocketmq.apache.org/zh/docs/4.x/consumer/02push/'], ['消费重试与死信', 'https://rocketmq.apache.org/zh/docs/featureBehavior/10consumerretrypolicy/']],
  },
  {
    id: 'seata', title: 'Seata AT 跨库提交与回滚',
    sourceFile: 'AtomicOrders.java',
    goal: '为短时间内必须共同成功的订单和预占增加同步入口，按 XID 检查两个数据库的事务分支。',
    sections: [
      {
        title: '划清同步事务边界',
        text: '按 Docker Compose 章节启动完整环境。保留普通下单的消息流程，为短事务单独开放 POST /api/orders/atomic。这个入口同步调用库存，直接返回提交或回滚结果，不写 dispatch。请使用新的订单键，避免把两个实验的订单混在一起。',
        code: `gateway → orders  开启全局事务，写入 PENDING
          orders → inventory  携带 XID，写预占和库存
          orders  确认后再写 CONFIRMED，请求全局提交
          异常、缺货或故障注入 → 请求全局回滚`,
        lang: 'AT 调用顺序',
        note: 'Seata 通过 undo_log 和全局锁处理数据库分支。第一阶段本地事务已经提交，普通查询可能看到过渡状态。外部通知、支付等不可回滚副作用应延后处理或单独补偿。',
      },
      {
        title: '部署协调器并初始化两个业务库',
        text: 'compose.yaml 使用 apache/seata-server:2.5.0，事务协调器 TC 在 seata:8091 监听，实验使用 file 存储。MySQL 中 orders 和 inventory 各有独立账号。deploy/init.sql 在两个库创建带 (xid, branch_id) 唯一键的 undo_log。业务表由各服务的 schema.sql 建立，参与写入的表均有主键。',
        code: `docker compose exec -T mysql env MYSQL_PWD=orders-local mysql -uorders orders -e 'show tables'
docker compose exec -T mysql env MYSQL_PWD=inventory-local mysql -uinventory inventory -e 'show tables'
docker compose logs seata | grep 'RM register success' | tail -4`,
        note: 'orders 应包含 purchase、dispatch、undo_log，inventory 应包含 reservation、stock、undo_log。若缺少表，检查首次初始化日志与当前数据卷。生产环境需要高可用协调器和持久化方案。',
      },
      {
        title: '配置事务组与数据源代理',
        text: 'infra 引入 org.apache.seata:seata-all:2.5.0。registry.conf 将注册类型和配置类型设为 file。FileSettings 通过 META-INF/services 使用原始文件配置。file.conf 把事务组映射到 default，协调器地址使用 Compose 服务名。Nacos 继续负责业务发现。',
        code: `service {
  vgroupMapping.checkout_tx_group = "default"
  default.grouplist = "seata:8091"
}
client {
  undo.logSerialization = "jackson"
}`,
        lang: 'infra/src/main/resources/file.conf',
      },
      {
        title: '把 JDBC 事务交给 Seata',
        text: '两个业务启动类导入 StackInfrastructure。stack 模式建立 Hikari 连接池，初始化事务管理器 TM 与资源管理器 RM，将 DataSourceProxy 标为 @Primary。JdbcClient 和 TransactionTemplate 通过同一代理提交本地分支。避免再对同一个数据源套用自动代理。',
        code: `TMClient.init(service, "checkout_tx_group");
RMClient.init(service, "checkout_tx_group");
return new DataSourceProxy(pool);`,
        lang: 'StackInfrastructure.java · dataSource',
      },
      {
        title: '启动全局事务并透传 XID',
        text: 'AtomicOrders.place 在入口创建全局事务，超时 20 秒。先用本地事务插入订单，再用带 @LoadBalanced 的 RestClient 同步调用 inventory。stack 模式下读取超时设为 8 秒，避免首次初始化分支时触发本地模式的 800 毫秒限制。',
        code: `var global = GlobalTransactionContext.getCurrentOrCreate();
global.begin(20000, "checkout-atomic");
String xid = global.getXid();
// 在订单库提交 PENDING 分支后调用库存
decision = inventory.post()
    .uri("http://inventory/atomic-reservations/{id}?quantity={qty}",
         id, request.quantity())
    .header(RootContext.KEY_XID, xid).retrieve().body(String.class);`,
        lang: 'AtomicOrders.java · 入口节选',
        note: '正常路径在另一个本地事务把订单改为 CONFIRMED，然后调用 global.commit()。业务拒绝、注入故障或分支异常时调用 global.rollback()。若协调器通信失败，按 XID 核查最终状态，避免直接换新键下单。',
      },
      {
        title: '让库存分支加入同一事务',
        text: 'AtomicReservations 读取 @RequestHeader(RootContext.KEY_XID)，在执行 Inventory.reserve 前绑定上下文。预占记录和库存条件更新在同一个本地事务中提交。无论是否抛异常，都要解绑线程上下文。生产网关应过滤外部传入的事务头，限制内部调用来源。',
        code: `RootContext.bind(xid);
try {
    String state = inventory.reserve(id, quantity);
    log.info("AT INVENTORY order={} xid={} state={}", id, xid, state);
    return state;
} finally {
    RootContext.unbind();
}`,
        lang: 'AtomicReservations.java',
      },
      {
        title: '故意在预占成功后回滚',
        text: '库存至少为 1 时先记录当前值。添加实验专用的 X-Lab-Rollback 请求头，在两个分支均写入后要求回滚。HTTP 409 的响应包含 ROLLED_BACK 和本次 xid。把响应中的值填入下面变量，核对分支日志、两库记录和库存。',
        code: `url=http://127.0.0.1:19100/api/orders
curl -sS http://127.0.0.1:19102/stock
curl -i "$url/atomic" -H 'Idempotency-Key: rollback-001' \\
  -H 'Content-Type: application/json' -H 'X-Lab-Rollback: true' -d '{"quantity":1}'
curl -i "$url/rollback-001"
curl -sS http://127.0.0.1:19102/stock
xid='替换为本次响应中的 xid'
docker compose logs orders inventory seata | grep -F "$xid"
docker compose exec -T mysql env MYSQL_PWD=orders-local mysql -uorders orders \\
  -e "select count(*) from purchase where id='rollback-001'"
docker compose exec -T mysql env MYSQL_PWD=inventory-local mysql -uinventory inventory \\
  -e "select count(*) from reservation where order_id='rollback-001'"`,
        note: '实测库存服务先记录 CONFIRMED，TC 随后写出两条 Rollback branch transaction successfully 和一条全局回滚成功日志。订单查询返回 404，两条 SQL 都为 0，库存恢复到请求前。上线前移除故障注入入口。',
      },
      {
        title: '验证正常提交和异步清理',
        text: '换新订单键，去掉故障注入头。响应应为 200、CONFIRMED 和新 XID。查询订单和库存，并在几秒后检查两个库的回滚日志。脚本 bash verify.sh 会顺序完成强制回滚和正常提交。',
        code: `url=http://127.0.0.1:19100/api/orders
curl -i "$url/atomic" -H 'Idempotency-Key: at-001' \\
  -H 'Content-Type: application/json' -d '{"quantity":1}'
curl -sS "$url/at-001"
curl -sS http://127.0.0.1:19102/stock
docker compose logs orders inventory | grep 'order=at-001 '
for db in orders inventory; do
  docker compose exec -T mysql env MYSQL_PWD="$db-local" mysql -u"$db" "$db" \\
    -e 'select count(*) from undo_log'
done`,
        note: '实测提交后两库都为 CONFIRMED，库存只减 1。订单插入、库存预占、订单确认分别注册分支，空闲时两个 undo_log 都清理为 0。重复提交相同原子订单键会返回 409，可按原键查询结果。',
      },
      {
        title: '对比缺货时的两个结果',
        text: '用两个新键分别申请 999 本书，查看同一次缺货在两种契约下如何处理。普通下单先受理，保留可查询的拒绝记录。原子下单立即回滚，允许后续重新尝试。',
        code: `url=http://127.0.0.1:19100/api/orders
curl -i "$url/atomic" -H 'Idempotency-Key: short-at-001' \\
  -H 'Content-Type: application/json' -d '{"quantity":999}'
curl -i "$url" -H 'Idempotency-Key: short-mq-001' \\
  -H 'Content-Type: application/json' -d '{"quantity":999}'
# 等待库存回执后查询
curl -i "$url/short-mq-001"
curl -i "$url/short-at-001"
curl -sS http://127.0.0.1:19102/stock`,
        note: '实测从库存 6 开始。AT 返回 409 和 ROLLED_BACK，订单库与预占表均无此单。MQ 返回 202，随后查到 REJECTED。两个请求结束后库存仍为 6。',
      },
      {
        title: '生产扩展 · TCC 和业务补偿',
        text: '下载包实现 AT。需要长时间冻结库存时，可以单独设计 TCC。遇到第三方支付或人工审核，先定义状态机和业务补偿。Try 创建唯一冻结记录并从可用量转入冻结量。Confirm 只消费仍处于冻结状态的记录，Cancel 只释放已冻结数量。按事务和分支标识去重。Cancel 先到时留下取消标记，迟到的 Try 必须识别该标记。',
        code: `初始       + Try       → HELD       可用 - n，冻结 + n
HELD       + Confirm   → CONFIRMED  冻结 - n，已售 + n
HELD       + Cancel    → CANCELLED  冻结 - n，可用 + n
无记录     + Cancel    → CANCELLED  记录空回滚
CANCELLED  + Try       → 拒绝       防止悬挂
CONFIRMED  + Cancel    → 人工核查或独立逆向业务`,
        lang: '状态转换',
        note: '重复的 Confirm 或 Cancel 返回已完成结果。超时取消与确认并发时用条件更新争抢终态。晚到的支付成功通知进入退款或人工处理流程，提供独立操作凭证。',
      },
    ],
    checks: ['回滚 XID 对应两个成功回滚的分支，两库记录消失且库存还原。', '提交后订单和预占都为 CONFIRMED，库存只扣一次。'],
    sources: [['Seata 事务 API', 'https://seata.apache.org/zh-cn/docs/user/api/'], ['Seata Docker 部署', 'https://seata.apache.org/zh-cn/docs/ops/deploy-by-docker/'], ['Seata AT 模式', 'https://seata.apache.org/zh-cn/docs/dev/mode/at-mode/'], ['Seata TCC 模式', 'https://seata.apache.org/zh-cn/docs/dev/mode/tcc-mode/']],
  },
]
