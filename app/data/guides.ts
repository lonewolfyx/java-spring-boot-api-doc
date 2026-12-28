import { Rocket, Cable, ShieldCheck, Database, Activity, FlaskConical, SlidersHorizontal, TriangleAlert } from '@lucide/vue'

export const guides = [
  {
    id: 'startup', icon: Rocket, title: '启动一个 Spring Boot 应用',
    intro: '从主类开始，了解启动过程和初始化回调。',
    steps: ['将启动类放在根包，使用 @SpringBootApplication 启用自动配置和组件扫描。', '从 main 调用 SpringApplication.run，把命令行参数传入上下文。', '有初始化任务时，注册 ApplicationRunner 读取解析后的参数。'],
    ids: ['springbootapplication', 'springapplication.run', 'applicationrunner', 'commandlinerunner'],
  },
  {
    id: 'rest', icon: Cable, title: '构建 RESTful API',
    intro: '用 Spring MVC 定义资源路径、读取参数并返回 JSON。',
    steps: ['引入 Web MVC 支持，在控制器类上声明 @RestController 和资源公共路径。', '使用 @GetMapping 读取单条记录，@PathVariable 提取资源标识。', '创建资源使用 @PostMapping 和 @RequestBody 接收 JSON，并返回 201 状态码。'],
    ids: ['restcontroller', 'requestmapping', 'getmapping', 'postmapping', 'pathvariable', 'requestparam', 'requestbody'],
  },
  {
    id: 'validation', icon: ShieldCheck, title: '请求参数校验与异常处理',
    intro: '校验请求体，并为调用方提供一致的错误响应。',
    steps: ['加入 spring-boot-starter-validation，在请求 DTO 的字段上添加 @NotBlank 等约束。', '在 @RequestBody 参数前添加 jakarta.validation.Valid。默认校验失败返回 400。', '在 @RestControllerAdvice 中通过 @ExceptionHandler 处理 MethodArgumentNotValidException，统一返回字段错误。'],
    ids: ['requestbody', 'validated', 'restcontrolleradvice', 'exceptionhandler'],
  },
  {
    id: 'transactions', icon: Database, title: '数据库访问与事务管理',
    intro: '让多次写入在同一个事务内提交或回滚。',
    steps: ['配置数据源并引入 JDBC 或 JPA 支持，确认容器中有对应的事务管理器。', '将同一业务操作的写入集中在服务层的公共方法上，添加 @Transactional。', '从其他 Bean 调用服务以经过事务代理。用一次失败写入验证回滚行为。'],
    ids: ['transactional', 'configurationproperties', 'springboottest'],
  },
  {
    id: 'actuator', icon: Activity, title: '应用健康检查与监控',
    intro: '通过 Actuator 检查服务状态、指标和路由。',
    steps: ['引入 spring-boot-starter-actuator，启动 Web 应用。', '访问 /actuator/health，检查 status。启用组件详情前先配置访问权限。', '在管理网络中按需暴露 metrics，先查询指标名称，再用指标名称和 tag 获取数据。'],
    ids: ['get-health', 'get-info', 'get-metrics', 'get-metrics-name', 'get-mappings'],
  },
  {
    id: 'testing', icon: FlaskConical, title: '编写控制器和集成测试',
    intro: '根据测试范围选择上下文，替换外部依赖。',
    steps: ['路由和序列化测试使用 @WebMvcTest，并明确指定控制器。', '使用 @MockitoBean 替换依赖，通过 MockMvc 发起请求并验证响应。', '验证完整上下文时切换为 @SpringBootTest，按需使用随机端口。'],
    ids: ['webmvctest', 'mockitobean', 'springboottest'],
  },
  {
    id: 'configuration', icon: SlidersHorizontal, title: '外部配置与多环境切换',
    intro: '按环境组织应用属性和组件。',
    steps: ['在 application.yaml 设置公共配置，在 application-dev.yaml 覆盖本地属性。', '使用 @ConfigurationProperties 将相同前缀的属性绑定到对象并注册。', '通过 spring.profiles.active=dev 激活开发配置，使用 @Profile 选择环境专用组件。'],
    ids: ['configurationproperties', 'profile', 'bean'],
  },
  {
    id: 'upgrade', icon: TriangleAlert, title: '从 Spring Boot 3.5 升级到 4.0',
    intro: '逐项检查测试、配置和 JSON 转换相关变化。',
    steps: ['先升级到 3.5.x，定位依赖的弃用项，优先处理标记为 4.0 移除的 API。', '用 @MockitoBean 和 @MockitoSpyBean 替换旧测试注解，更新 MVC 测试包路径。', '升级到 4.0 后核对环境处理器的包路径、Jackson 3 转换行为，运行应用和集成测试。'],
    ids: ['mockbean', 'spybean', 'webmvctest', 'environmentpostprocessor', 'jsoncomponent'],
  },
]
