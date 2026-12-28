import type { Article } from '#shared/reference'

export interface Entry extends Article {
  name: string
  path: string
  module: string
  description: string
  framework?: boolean
  path4?: string
}

const web = 'org.springframework.web.bind.annotation.'
const context = 'org.springframework.context.annotation.'
const mock = 'org.springframework.test.context.bean.override.mockito.'
const boot = 'org.springframework.boot.'

export const articles: Entry[] = [
  {
    name: '@SpringBootApplication', path: boot + 'autoconfigure.SpringBootApplication',
    module: '应用启动', description: '声明 Spring Boot 应用的启动类',
    overview: '在应用主类上组合配置、自动配置和组件扫描。默认从主类所在包向下查找组件，通常把主类放在项目根包。',
    fields: [
      ['scanBasePackages', 'String[]', '空数组', '指定组件扫描包'],
      ['scanBasePackageClasses', 'Class<?>[]', '空数组', '以标记类所在包为扫描起点'],
      ['exclude', 'Class<?>[]', '空数组', '排除指定的自动配置类'],
      ['excludeName', 'String[]', '空数组', '用全限定类名排除自动配置'],
      ['proxyBeanMethods', 'boolean', 'true', '代理配置类中的 Bean 方法'],
      ['nameGenerator', 'Class', 'BeanNameGenerator.class', '配置组件名称生成器'],
    ],
    code: `@SpringBootApplication
public class StoreApplication {
    public static void main(String[] args) {
        SpringApplication.run(StoreApplication.class, args);
    }
}`,
    note: 'scanBasePackages 只影响组件扫描。实体和 Spring Data 仓库分别由对应的扫描机制管理。',
  },
  {
    name: '@RestController', path: web + 'RestController', framework: true,
    module: 'Web 与 REST', description: '定义返回响应体的 REST 控制器',
    overview: '在类上组合 @Controller 与 @ResponseBody。处理方法的返回值交给消息转换器写入 HTTP 响应体，常用于构建 JSON 接口。',
    fields: [['value', 'String', '空字符串', '为控制器 Bean 建议一个名称']],
    code: `@RestController
@RequestMapping("/api/books")
class BookController {
    @GetMapping("/{id}")
    Book find(@PathVariable("id") long id) {
        return new Book(id, "Spring in Action");
    }

    record Book(long id, String title) {}
}`,
    note: '使用 @RequestMapping 设置公共路径和媒体类型。value 属性表示 Bean 名称。',
  },
  {
    name: '@RequestMapping', path: web + 'RequestMapping', framework: true,
    module: 'Web 与 REST', description: '将 HTTP 请求映射到处理方法',
    overview: '可用于控制器类和处理方法。类级路径会与方法级路径组合，其他匹配条件包括请求方法、参数和媒体类型。',
    fields: [
      ['value / path', 'String[]', '空数组', '互为别名，指定匹配路径'],
      ['method', 'RequestMethod[]', '空数组', '默认允许所有请求方法'],
      ['params / headers', 'String[]', '空数组', '匹配参数或请求头'],
      ['consumes / produces', 'String[]', '空数组', '指定请求或响应的媒体类型'],
      ['name', 'String', '空字符串', '映射名称'],
      ['version', 'String', '空字符串', '仅 Framework 7，可指定 API 版本'],
    ],
    code: `@RestController
@RequestMapping("/api")
class StatusController {
    @RequestMapping(path = "/status", method = RequestMethod.GET)
    String status() {
        return "OK";
    }
}`,
  },
  {
    name: '@Transactional', path: 'org.springframework.transaction.annotation.Transactional', framework: true,
    module: '数据访问', description: '声明方法或类的事务边界',
    overview: '由 Spring 事务管理器按传播行为、隔离级别和回滚规则管理事务。通常将注解放在业务服务的公共方法上。',
    fields: [
      ['propagation', 'Propagation', 'REQUIRED', '加入现有事务，或新建事务'],
      ['isolation', 'Isolation', 'DEFAULT', '使用底层资源的默认隔离级别'],
      ['readOnly', 'boolean', 'false', '向事务系统提供只读提示'],
      ['rollbackFor', 'Class[]', '空数组', '指定额外触发回滚的异常类型'],
      ['timeout', 'int', '-1', '超时时间，单位为秒'],
    ],
    code: `@Service
class OrderService {
    @Transactional(rollbackFor = Exception.class)
    public void placeOrder() throws Exception {
        reserveStock();
        saveOrder();
    }
    // 省略库存和订单存储实现
}`,
    note: '默认代理模式下，同一对象内部直接调用方法会绕过代理。默认对 RuntimeException 和 Error 回滚。',
  },
  {
    name: 'SpringApplication.run()', path: boot + 'SpringApplication#run(java.lang.Class,java.lang.String...)',
    module: '应用启动', description: '启动应用并创建 Spring 应用上下文',
    overview: '从 main 方法调用静态入口。Spring Boot 准备环境、创建并刷新应用上下文，随后调用已注册的 Runner。',
    fields: [
      ['primarySource', 'Class<?>', '必填', '主配置类，通常带有 @SpringBootApplication'],
      ['args', 'String...', '可省略', '传入命令行参数'],
      ['返回值', 'ConfigurableApplicationContext', '—', '已启动的应用上下文'],
    ],
    code: `public static void main(String[] args) {
    var context = SpringApplication.run(StoreApplication.class, args);
    System.out.println(context.getId());
}`,
  },
  {
    name: '@RequestBody', path: web + 'RequestBody', framework: true,
    module: 'Web 与 REST', description: '将 HTTP 请求体绑定到方法参数',
    overview: '用于处理方法的参数。Spring MVC 根据 Content-Type 和参数类型选择消息转换器，把请求体读取为 Java 对象。配合 @Valid 可执行参数校验。',
    fields: [['required', 'boolean', 'true', '缺少请求体时抛出异常，设为 false 时允许空值']],
    code: `record CreateUser(@NotBlank String name) {}

@PostMapping("/users")
@ResponseStatus(HttpStatus.CREATED)
void create(@Valid @RequestBody CreateUser request) {
    userService.create(request.name());
}`,
    note: '校验需要 Bean Validation 实现，例如 spring-boot-starter-validation。默认校验失败时 Spring MVC 返回 HTTP 400。',
  },
  {
    name: '@GetMapping', path: web + 'GetMapping', framework: true,
    module: 'Web 与 REST', description: '映射 HTTP GET 请求',
    overview: '在控制器方法上组合 @RequestMapping 和 RequestMethod.GET，适合查询单个资源或列表。',
    fields: [['path / value', 'String[]', '空数组', '匹配相对路径'], ['produces', 'String[]', '空数组', '声明响应媒体类型']],
    code: `@GetMapping("/books/{id}")
Book get(@PathVariable("id") long id) {
    return catalog.find(id);
}`,
  },
  {
    name: '@PostMapping', path: web + 'PostMapping', framework: true,
    module: 'Web 与 REST', description: '映射 HTTP POST 请求',
    overview: '在方法上限定 HTTP POST。常配合 @RequestBody 接收 JSON，并通过 @ResponseStatus 声明创建成功后的状态码。',
    fields: [['path / value', 'String[]', '空数组', '匹配相对路径'], ['consumes', 'String[]', '空数组', '限制请求媒体类型']],
    code: `@PostMapping(path = "/books", consumes = "application/json")
@ResponseStatus(HttpStatus.CREATED)
Book add(@RequestBody Book book) {
    return catalog.save(book);
}`,
  },
  {
    name: '@RequestParam', path: web + 'RequestParam', framework: true,
    module: 'Web 与 REST', description: '读取查询参数或表单字段',
    overview: '把请求参数绑定到方法形参，并按目标类型执行转换。常用于分页、排序和过滤。',
    fields: [['name / value', 'String', '空字符串', '请求参数名'], ['required', 'boolean', 'true', '是否必须传入'], ['defaultValue', 'String', '未设置', '缺少或为空时的默认值，同时使参数可选']],
    code: `@GetMapping("/books")
List<Book> list(@RequestParam(name = "page", defaultValue = "1") int page) {
    return catalog.page(page);
}`,
  },
  {
    name: '@PathVariable', path: web + 'PathVariable', framework: true,
    module: 'Web 与 REST', description: '提取 URI 模板中的路径变量',
    overview: '使用路径模板中的占位符为参数赋值。显式写出变量名可避免对编译器参数名信息的依赖。',
    fields: [['name / value', 'String', '空字符串', '模板中的变量名'], ['required', 'boolean', 'true', '是否要求该变量存在']],
    code: `@GetMapping("/items/{sku}")
Item item(@PathVariable("sku") String sku) {
    return inventory.find(sku);
}`,
  },
  {
    name: '@Validated', path: 'org.springframework.validation.annotation.Validated', framework: true,
    module: '参数校验', description: '启用方法校验或指定校验分组',
    overview: '在服务类型上声明方法校验，或在 MVC 参数上选择需要执行的校验分组。需要可用的校验提供者。',
    fields: [['value', 'Class<?>[]', '空数组', '要使用的校验分组']],
    code: `@Validated
@Service
class Inventory {
    public void reserve(@Positive int count) {
        // 扣减库存
    }
}`,
  },
  {
    name: '@RestControllerAdvice', path: web + 'RestControllerAdvice', framework: true,
    module: 'Web 与 REST', description: '集中处理 REST 接口异常',
    overview: '组合 @ControllerAdvice 和 @ResponseBody。可以为一组控制器统一配置异常处理和返回格式。',
    fields: [['basePackages', 'String[]', '空数组', '限制生效的控制器包'], ['assignableTypes', 'Class<?>[]', '空数组', '限制控制器类型']],
    code: `@RestControllerAdvice
class ApiErrors {
    @ExceptionHandler(IllegalArgumentException.class)
    ProblemDetail badInput(IllegalArgumentException ex) {
        return ProblemDetail.forStatusAndDetail(
            HttpStatus.BAD_REQUEST, ex.getMessage());
    }
}`,
  },
  {
    name: '@ExceptionHandler', path: web + 'ExceptionHandler', framework: true,
    module: 'Web 与 REST', description: '指定异常处理方法',
    overview: '在控制器或全局通知类中捕获指定异常，可从方法形参推断异常类型。',
    fields: [['value / exception', 'Class[]', '空数组', '要处理的异常类型'], ['produces', 'String[]', '空数组', '处理方法可生成的媒体类型']],
    code: `@ExceptionHandler(IllegalArgumentException.class)
@ResponseStatus(HttpStatus.BAD_REQUEST)
String handleInvalidInput() {
    return "参数不正确";
}`,
  },
  {
    name: '@ConfigurationProperties', path: boot + 'context.properties.ConfigurationProperties',
    module: '外部配置', description: '将外部配置绑定到类型安全的对象',
    overview: '将共同前缀下的配置项绑定到 Java 类型或 @Bean 方法返回的对象。通过 @ConfigurationPropertiesScan 扫描或 @EnableConfigurationProperties 注册。',
    fields: [['prefix / value', 'String', '空字符串', '配置项前缀'], ['ignoreInvalidFields', 'boolean', 'false', '忽略无法转换的配置'], ['ignoreUnknownFields', 'boolean', 'true', '忽略未知配置']],
    code: `@ConfigurationProperties(prefix = "app.mail")
public record MailProperties(String host, int port) {}`,
    note: '例如 app.mail.host 和 app.mail.port 分别绑定到 host 和 port。',
  },
  {
    name: '@Profile', path: context + 'Profile', framework: true,
    module: '外部配置', description: '按环境选择需要注册的组件',
    overview: '用于组件、配置类或 @Bean 方法。使用 spring.profiles.active 选择激活的环境。',
    fields: [['value', 'String[]', '必填', '环境名或逻辑表达式，任一匹配即可生效']],
    code: `@Configuration
@Profile("dev")
class LocalConfiguration {}`,
  },
  {
    name: '@Bean', path: context + 'Bean', framework: true,
    module: '容器配置', description: '把方法的返回对象注册到容器',
    overview: '在配置类中声明对象的创建逻辑。通过方法参数引入依赖，容器负责管理实例生命周期。',
    fields: [['name / value', 'String[]', '空数组', '默认使用方法名'], ['initMethod', 'String', '空字符串', '初始化回调方法名']],
    code: `@Configuration
class TimeConfiguration {
    @Bean
    Clock clock() {
        return Clock.systemUTC();
    }
}`,
  },
  {
    name: 'ApplicationRunner', path: boot + 'ApplicationRunner',
    module: '应用启动', description: '在启动阶段读取解析后的命令行参数',
    overview: '把接口实现注册为 Bean。上下文刷新后、SpringApplication.run 返回前，框架调用 run 方法，可用 @Order 控制顺序。',
    fields: [['run(ApplicationArguments args)', 'void', '回调', '读取选项和非选项参数，可抛出 Exception']],
    code: `@Bean
ApplicationRunner printMode() {
    return args -> System.out.println(args.getOptionValues("mode"));
}`,
  },
  {
    name: 'CommandLineRunner', path: boot + 'CommandLineRunner',
    module: '应用启动', description: '在启动阶段处理原始命令行参数',
    overview: '实现 run(String... args) 并注册到容器，应用启动完成前执行。适合需要自行解析参数的初始化任务。',
    fields: [['run(String... args)', 'void', '回调', '接收未经解析的命令行参数']],
    code: `@Bean
CommandLineRunner printArgs() {
    return args -> System.out.println(Arrays.toString(args));
}`,
  },
  {
    name: '@SpringBootTest', path: boot + 'test.context.SpringBootTest',
    module: '应用测试', description: '加载 Spring Boot 上下文执行集成测试',
    overview: '用于测试类。默认创建模拟 Web 环境，也可随机分配端口并启动嵌入式服务器。',
    fields: [['webEnvironment', 'WebEnvironment', 'MOCK', '选择测试环境'], ['classes', 'Class<?>[]', '空数组', '指定配置源'], ['properties', 'String[]', '空数组', '覆盖测试属性']],
    code: `@SpringBootTest
class StoreApplicationTests {
    @Test
    void contextLoads() {}
}`,
  },
  {
    name: '@WebMvcTest', path: boot + 'test.autoconfigure.web.servlet.WebMvcTest',
    path4: boot + 'webmvc.test.autoconfigure.WebMvcTest',
    module: '应用测试', description: '仅加载 MVC 测试所需的组件',
    overview: '测试控制器的路由、序列化和参数校验。使用 MockMvc 发起模拟请求，并用 @MockitoBean 提供控制器依赖。',
    fields: [['controllers / value', 'Class<?>[]', '空数组', '指定待测控制器'], ['properties', 'String[]', '空数组', '覆盖环境属性']],
    code: `@WebMvcTest(BookController.class)
class BookControllerTests {
    @Autowired MockMvc mvc;
    @MockitoBean Catalog catalog;
}`,
    note: '4.0 使用 org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest，可通过 spring-boot-starter-webmvc-test 引入。',
  },
  ...['Mock', 'Spy'].map((mode): Entry => {
    const spy = mode === 'Spy'
    const next = spy ? 'MockitoSpyBean' : 'MockitoBean'
    return {
      name: '@' + mode + 'Bean', path: boot + 'test.mock.mockito.' + mode + 'Bean',
      module: '应用测试', description: spy ? '在测试中包装真实 Bean' : '在测试中模拟 Spring Bean',
      overview: '在测试上下文中使用 Mockito ' + (spy ? '包装真实对象，保留其实际行为。' : '创建或替换依赖对象。') + '从 3.4.0 起弃用，4.0 已移除。',
      fields: [['name', 'String', '空字符串', '指定目标 Bean 的名称'], ['classes', 'Class<?>[]', '空数组', '指定目标类型']],
      code: '@SpringBootTest\nclass StoreTests {\n    @' + mode + 'Bean\n    Catalog catalog;\n}',
      migration: '测试类字段改用 Spring Framework 的 @' + next + '。旧注解若位于 @Configuration 中，请将替换声明移到测试类。' + (spy ? '目标 Bean 必须存在且唯一。' : '在类型上声明时使用 types 指定类型。'),
    }
  }),
  ...['MockitoBean', 'MockitoSpyBean'].map((name): Entry => ({
    name: '@' + name, path: mock + name, framework: true,
    module: '应用测试', description: name === 'MockitoBean' ? '在测试上下文中模拟依赖' : '在测试上下文中监视现有 Bean',
    overview: '由 Spring Framework 测试上下文提供。字段级声明会从字段推断类型，多个候选对象可用 @Qualifier 或 name 限定。',
    fields: [['name', 'String', '空字符串', '指定 Bean 名称'], ['types', 'Class<?>[]', '空数组', '类型级声明指定 Bean 类型']],
    code: '@SpringBootTest\nclass StoreTests {\n    @' + name + '\n    Catalog catalog;\n}',
  })),
  {
    name: '@ControllerEndpoint', path: boot + 'actuate.endpoint.web.annotation.ControllerEndpoint',
    module: '运维与监控', description: '使用控制器定义 Actuator 端点',
    overview: '通过 MVC 或 WebFlux 控制器方式声明管理端点。自 3.3.0 起弃用，在 4.0 的弃用清单中仍然可见。',
    fields: [['id', 'String', '空字符串', '端点标识']],
    code: `@Component
@ControllerEndpoint(id = "build")
class BuildEndpoint {
    @GetMapping
    @ResponseBody
    String version() { return "1.0"; }
}`,
    migration: '使用 @Endpoint 或仅通过 Web 提供的 @WebEndpoint。把读取方法的 @GetMapping 换成 @ReadOperation。',
  },
  {
    name: 'EnvironmentPostProcessor', path: boot + 'env.EnvironmentPostProcessor',
    module: '外部配置', description: '在上下文刷新前定制应用环境',
    overview: '在应用上下文刷新前修改 Environment 的属性源，通常通过 META-INF/spring.factories 注册。',
    fields: [['postProcessEnvironment', 'void', '回调', '接收 ConfigurableEnvironment 和 SpringApplication']],
    code: `class Defaults implements EnvironmentPostProcessor {
    public void postProcessEnvironment(
            ConfigurableEnvironment env, SpringApplication app) {
        env.setDefaultProfiles("dev");
    }
}`,
    migration: '4.0 起旧包名弃用，计划在 4.2.0 移除。改用 org.springframework.boot.EnvironmentPostProcessor，同步更新 spring.factories 的接口键名。',
  },
  {
    name: '@JsonComponent', path: boot + 'jackson.JsonComponent', path4: boot + 'jackson2.JsonComponent',
    module: 'JSON 序列化', description: '将 Jackson 2 序列化器注册到容器',
    overview: '将 JSON 序列化器或反序列化器作为 Spring Bean 注册。4.0 的兼容支持位于 jackson2 包中。',
    code: `@JsonComponent
class IdSerializer extends JsonSerializer<OrderId> {
    @Override
    public void serialize(OrderId id, JsonGenerator gen,
                          SerializerProvider provider) throws IOException {
        gen.writeString(id.toString());
    }
}`,
    migration: '在 4.0 中迁移到 Jackson 3，使用 org.springframework.boot.jackson.JacksonComponent 和 Jackson 3 的序列化类型。',
  },
]
