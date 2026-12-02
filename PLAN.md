# SONOFF Device Hub — 项目设计规划与功能架构

> 修订版 v0.5 · 2026-12-02 · MVP 1.0 scope confirmed
> 
> 本文替代原《HA Device Hub — Marketplace 项目规划》。产品名称、双仓库及远程索引布局按最新讨论修订；技术接口、发布资格及实现细节仍须验证。

## 0. 文档优先级与当前阶段

PLAN 定义产品目标；[ADR](docs/decisions/README.md) 记录技术决策状态，[Architecture Review](docs/architecture/review.md) 记录评审修订，[PoC 实施计划](docs/poc/implementation-plan.md) 与 [P0-B 开发契约](docs/poc/p0-b-development-contract.md) 定义阶段边界，AGENTS 约束执行。research 为历史证据，不是实施指令。冲突时以用户明确决定及当前阶段契约为准；未批准的 RFC 不作为生产承诺。

当前：B-local 已正式签收；B-market.1 BM01–BM03 已报告 PASS 并经所有者审核通过（[报告](docs/poc/b-market.1-readiness-report.md)），原始证据未独立复核。BM04 等待品牌及发布授权，BM05–08 未执行。C1 未启动。优先 B-market.2，或经明确接受分发风险后授权只读 C1。MVP 1.0 范围已确认，详见 [范围决策](docs/architecture/mvp-scope.md)；本次不授权实施或发布。

## 1. 产品定位

SONOFF Device Hub 是面向 Home Assistant 的设备扩展管理应用（Custom Integration），目标是通过 Home Assistant Marketplace 正式分发，使用户可以搜索、安装并更新应用。安装完成后，用户在 HA 内发现适配自身设备的扩展，进行安装、更新、卸载及高级配置。

**英文简介：** A Home Assistant integration for discovering, installing, and managing device extensions.

产品以 SONOFF 设备生态为长期维护重点，但核心代码、扩展协议、安装器、设备匹配和界面均保持品牌中立。品牌是产品定位，不是代码限制。第三方可支持任意品牌或通用功能。应用不替代 ZHA、Zigbee2MQTT 或 HA Marketplace，也不要求设备通过厂商云端工作。

### 1.1 核心原则

- Device-centric：围绕设备发现、能力和功能组织扩展。
- Vendor-agnostic：不在核心应用中硬编码 SONOFF 型号、协议或专用 UI。
- Local-first：设备数据、认证及安装记录保留在本地；远程目录仅用于扩展发现与分发。
- Data-driven：设备、品牌、扩展类型与匹配规则由版本化元数据提供；新增已支持类型的扩展不需要修改应用。
- Independent release：应用、扩展及目录分别更新；不要求新增扩展时发布应用。
- Open ecosystem：第三方保留源码、发布和维护权限；目录集中管理。
- 安全与可恢复性优先；不承诺无条件热加载、自动修复或固件回滚。

### 1.2 产品分发与运行关系

```mermaid
flowchart TB
    M[Home Assistant Marketplace] -->|安装和更新应用| A[SONOFF Device Hub]
    subgraph HA[用户的 Home Assistant]
        A --> U[设备扩展管理界面]
        A --> Z[ZHA Adapter]
        A --> Q[Zigbee2MQTT Adapter]
        A --> H[HA Blueprint / Frontend Adapter]
        A --> L[本地安装状态与缓存]
    end
    A -->|运行时刷新| R[远程 Registry]
    R --> S[SONOFF Extensions]
    R --> C[Community Extensions]
    S -. 固定版本安装包 .-> A
    C -. 原作者发布的安装包 .-> A
```

Marketplace 是应用的外部分发入口；Device Hub 是安装后的设备扩展管理界面。两者的收录和更新流程分离。正式上架是目标而非已经实现的状态。

## 2. 双仓库设计

初期在个人 GitHub 账号验证完整流程，暂不创建独立 Registry 仓库或 Organization。

| 仓库 | 职责 | 更新方式 |
|---|---|---|
| [sonoff-device-hub](https://github.com/viys/sonoff-device-hub) | HA 应用、前后端、通用安装器、Registry 客户端、SDK、权威 Schema | HA Marketplace 对应的应用版本发布 |
| [sonoff-device-hub-extensions](https://github.com/viys/sonoff-device-hub-extensions) | SONOFF 扩展源码、构建产物、设备元数据、Registry 及社区收录 | 扩展独立版本；目录独立刷新 |
| 第三方独立仓库 | 作者自己的扩展、文档、测试、发行包 | 作者自行发布；Registry 记录来源 |

### 2.1 仓库简介

- `sonoff-device-hub`: A Home Assistant integration for discovering, installing, and managing device extensions.
- `sonoff-device-hub-extensions`: SONOFF device extensions and the community extension registry for SONOFF Device Hub.

### 2.2 职责与数据流

```mermaid
flowchart LR
    subgraph APP[sonoff-device-hub]
      UI[Frontend] --> API[Backend API]
      API --> RC[Registry Client]
      API --> IM[Install Manager]
      API --> AD[Adapters]
      SC[Schema / SDK]
    end
    subgraph EXT[sonoff-device-hub-extensions]
      R[registry/] 
      E[extensions/] --> CI[Build and validation]
      CI --> P[Release artifacts]
      CI --> R
    end
    SC -. 固定版本规范 .-> CI
    RC -->|读取索引| R
    IM -->|下载指定产物| P
    T[第三方仓库] -->|收录 PR| R
    IM -->|下载原作者产物| T
```

Registry 客户端在应用中，Registry 数据在 Extensions 仓库中，不能混淆。核心应用不内置持续变化的完整扩展索引。Registry 不托管社区源码，也不执行安装逻辑。

### 2.3 应用仓库建议结构

```text
sonoff-device-hub/
├── custom_components/sonoff_device_hub/
│   ├── __init__.py
│   ├── manifest.json
│   ├── config_flow.py
│   ├── websocket.py
│   ├── registry/          # 远程索引客户端、缓存
│   ├── storage.py         # 本地安装状态
│   ├── installers/        # 按类型安装、更新、卸载
│   ├── adapters/          # HA / ZHA / Z2M 通用适配
│   ├── security/
│   ├── translations/
│   └── frontend/         # 随应用分发的构建产物
├── frontend/src/          # TypeScript 源码
├── schemas/               # 扩展协议权威定义
├── sdk/                   # 模板及校验工具
├── tests/
├── scripts/
├── docs/
├── .github/workflows/
├── hacs.json              # 以目标 Marketplace 规范核实为准
├── README.md
└── LICENSE
```

### 2.4 Extensions 仓库建议结构

```text
sonoff-device-hub-extensions/
├── registry/
│   ├── publishers/
│   ├── first-party/       # 平台维护条目，不代表厂商授权
│   ├── community/         # 社区条目，仅元数据
│   ├── revocations/
│   ├── devices.json      # 可选派生导出，初期不使用
│   └── index.json        # CI 生成的扩展索引
├── devices/              # 设备描述及扩展关联，不复制源码
│   ├── tp-wgzba/device.json
│   ├── snzb-03p/device.json
│   ├── snzb-02dr2/device.json
│   └── zbl/device.json
├── extensions/
│   ├── zha-quirks/
│   ├── z2m-converters/
│   ├── blueprints/
│   ├── panels/
│   ├── cards/
│   ├── presets/
│   ├── tools/
│   └── device-packs/
├── shared/               # 公共协议、组件、类型
├── schemas/              # 固定版本的权威 Schema 副本或引用
├── scripts/              # 构建、校验、索引生成
├── tests/
├── docs/
├── .github/workflows/
├── README.md
└── LICENSE
```

设备优先是用户体验原则，不要求每个设备目录重复维护代码。扩展以类型和独立 ID 组织，多设备通过元数据关联同一扩展。公共代码在构建时打包；产物安装后不依赖整个源码仓库。上述目录是建议布局，设备示例不代表已验证支持。

### 2.5 旧项目迁移与未来演进

现有 `viys/home-assistant-blueprints` 保留原有用户链接及维护策略。选取已验证的蓝图及其他扩展，确认许可证和发布权限后迁移至新 Extensions 仓库；Device Hub 的默认运行时目录不依赖旧仓库。迁移时保留来源、版本及兼容性记录，避免破坏既有自动化。

验证后可将两个仓库迁入合适的 Organization，组织名称、权限及是否保留仓库全名待确认。只有当社区审核、权限或发布需要独立治理时，才拆分 Registry；保持目录协议及来源 URL 可配置，以降低迁移成本。

## 3. 功能架构

```mermaid
flowchart TB
    UI[Device Hub UI] --> API[Authenticated WebSocket / HA API]
    API --> D[Device Discovery and Matching]
    API --> R[Registry Client and Cache]
    API --> L[Lifecycle Manager]
    API --> ST[Local Storage]
    L --> V[Compatibility / Dependency / Integrity]
    V --> I[Typed Installers]
    I --> B[Blueprint]
    I --> Z[ZHA Quirk]
    I --> P[Panel / Card]
    I --> Q[Z2M Converter]
    I --> X[Presets / Tools / Firmware]
    D --> A[HA Device Registry and Integration Adapters]
    I --> A
```

| 模块 | 职责 |
|---|---|
| Device Discovery | 获取 HA 设备和实体元数据；识别集成、制造商、型号及能力 |
| Compatibility Engine | 匹配设备、HA/Hub/集成版本、固件范围、依赖及冲突；未知信息明确显示 |
| Registry Client | 获取、校验、缓存、刷新远程目录；合并用户自定义来源 |
| Lifecycle Manager | 生成安装计划，协调备份、事务、安装、验证、更新、卸载、恢复 |
| Typed Installers | 按扩展类型执行受限操作，不接受任意安装命令 |
| Integration Adapters | 封装 HA、ZHA、Z2M 的接口差异，不将厂商协议硬编码进应用 |
| Local Storage | 安装版本、来源、文件所有权、依赖、待重启状态、日志和配置 |
| Frontend | 设备列表、发现、详情、安装计划、更新、风险提示、配置 |
| SDK / Schema | 扩展开发模板、版本化协议、验证工具及示例 |

## 4. 扩展功能规划

MVP 1.0 仅交付 Blueprint Manager、ZHA Quirk Manager、Device Panels（首个 ZBL 周计划），及必要的 Registry、Discovery、匹配、UI、生命周期与安全基础能力。其他类型、完整 SDK、公共社区接入、自定义来源只保留长期规划，不提前建目录或开发。政策限制不得通过绕过实现；若阻塞核心功能，提交所有者决策。

| 类型 | ID | 主要价值 | 阶段 |
|---|---|---|---|
| ZHA Quirks | `zha_quirk` | 提前支持设备、修复设备行为 | MVP |
| HA Blueprints | `blueprint` | 导入自动化及脚本模板 | MVP |
| Device Panels | `panel` | 周计划及复杂设备配置 | MVP |
| Z2M External Converters | `z2m_converter` | 外部设备支持 | P1 |
| Dashboard Cards | `card` | 可视化与控制 | P1 |
| Device Packs | `device_pack` | 聚合兼容扩展并生成安装计划 | P1 |
| Configuration Presets | `preset` | 可复用参数模板 | P2 |
| Device Tools | `tool` | ZCL、TLV、诊断及受控写入 | P2 |
| Firmware Center | `firmware` | 授权 OTA 资源发现及更新 | P2，独立验证 |

Device Pack 是依赖集合，不是额外运行环境。Quirk 安装不承诺热加载；固件不承诺降级；高级设备功能由扩展实现。

## 5. Registry 与独立更新机制

建议默认索引地址（规划路径，尚未发布）：

```text
https://raw.githubusercontent.com/viys/sonoff-device-hub-extensions/master/registry/index.json
```

P0-C1 后，应用启动、用户进入页面时按缓存有效期、定时刷新（建议初始 24 小时）及手动刷新时获取索引。支持 ETag/条件请求、超时、退避、本地最后有效缓存；离线时标记目录更新时间。解析或签名/完整性校验失败时保留最后有效索引，不用损坏内容替换缓存。刷新仅发现更新，不默认执行代码更新。C2 新安装或更新前需在线重新验证目录和撤回状态；失败时只允许浏览及受控本地恢复，生产信任策略另行评审。

```mermaid
sequenceDiagram
    participant Dev as Extension Developer
    participant CI as Extensions CI
    participant R as Registry
    participant H as Device Hub
    participant U as User
    Dev->>CI: 提交扩展变更
    CI->>CI: 校验、测试、构建固定版本产物
    CI->>R: 产物可获取后更新索引
    H->>R: 条件请求刷新目录
    R-->>H: 版本、兼容性、来源、哈希
    H->>U: 展示对应扩展更新
    U->>H: 确认更新
    H->>H: 下载校验、备份、安装、验证
```

| 变化 | 应用是否需要发布新版 |
|---|---|
| 增加设备、扩展条目、社区收录 | 否（现有协议及类型支持时） |
| 蓝图、Quirk、Panel 等扩展独立升级 | 否 |
| 扩展撤回、介绍、兼容范围修订 | 否 |
| 应用界面、API、安装器修复 | 是 |
| 新增不支持的扩展类型或不兼容协议 | 通常是 |

目录使用独立 Schema 版本及生成时间。扩展采用独立 SemVer，应用自身亦独立版本化。可按扩展打 Tag，例如 `weekly-schedule/v1.0.0`，索引必须明确指向该扩展的版本化产物，而非仓库的最新 Release。索引不应引用尚未发布的文件。

## 6. 第三方扩展生态

```mermaid
flowchart LR
    D[作者独立仓库] --> P[固定版本及 Manifest]
    P --> PR[向 extensions/registry/community 提交 PR]
    PR --> V[自动校验及人工审核]
    V -->|通过| R[公开索引]
    R --> H[Device Hub 发现]
    P -. 用户手动添加 .-> H
    H --> I[从原作者下载、校验、安装]
```

| 来源 | 维护者 | 展示及信任边界 |
|---|---|---|
| Platform-maintained | 平台维护者 | 默认目录，明确维护来源；无授权不标官方 |
| Community | 原作者 | 审核收录后展示；收录不等于安全认证 |
| Custom repository | 用户指定作者 | 手动添加，明确未经目录审核；权限及风险提示 |

初期仅发布 SONOFF 扩展，但协议允许任意品牌；社区接入分阶段开放。开发者保留 Stars、Issues、PR、Releases 和源码所有权。社区审核只处理索引条目，不把第三方源码并入 Extensions 仓库。发布者命名空间验证、目录审核和代码安全审核应分别记录。

## 7. 扩展协议（Manifest v1 RFC）

ID 采用 `<publisher>.<extension>`；发布者命名空间需验证所有权。以 [Registry Protocol RFC](docs/architecture/registry-protocol.md) 为唯一候选线协议，应用仓库持有权威 Schema，扩展仓库消费固定版本。原 v0.2 Panel Manifest 示例已撤下，避免与目录中 extensions/releases 分离的结构冲突。源文件格式与生成目录区分；P0-C1 仅验证蓝图元数据子集，其他类型及 SDK 在对应阶段定义。

版本固定 URL 不天然不可变；可信索引的 SHA-256 不等于签名或代码安全认证。通用扩展必须明确声明 universal scope。设备包为依赖集合，不要求安装产物。未知兼容性不允许安装；撤回版本不允许重新安装。

## 8. 安装生命周期

```mermaid
flowchart TD
    A[发现扩展] --> B[兼容性与依赖检查]
    B --> C[展示来源、风险及安装计划]
    C --> D[管理员确认]
    D --> E[下载、完整性校验及暂存]
    E --> F[备份及冲突检查]
    F --> G[按类型执行安装或更新]
    G --> H[重载或提示重启]
    H --> I[生效验证]
    I -->|成功| J[记录安装版本及所有权]
    I -->|失败| K[恢复旧版本或人工处理]
```

使用类型白名单、依赖图及循环检测；只管理应用拥有的文件和资源，不覆盖未知来源文件。不删除仍被自动化或其他扩展使用的资源。事务日志在重启后恢复待验证状态。卸载应用时预先告知独立扩展的保留或清理策略；不能无提示清除用户配置。

## 9. 产品界面规划

### 9.1 用户使用路径

```mermaid
flowchart LR
    A[HA Marketplace 搜索 SONOFF Device Hub] --> B[下载安装应用]
    B --> C[完成 HA Integration 配置]
    C --> D[打开 Device Hub]
    D --> E[发现设备及扩展]
    E --> F[查看兼容性及风险]
    F --> G[安装并使用扩展]
```

以上为目标体验，具体配置、侧边栏注册和重启行为以实际 HA 测试为准。

### 9.2 主界面（长期概念示意）

MVP 默认 My Devices（候选），仅展示实际实现的 Blueprints、ZHA Quirks、Device Panels；以下长期概念中的其他入口、社区、自定义源及 Beta 功能不属于 MVP。C1 不展示不可执行的安装按钮。

```text
┌──────────────────────────────────────────────────────────────┐
│ Home Assistant │ SONOFF Device Hub                            │
├────────────────┬─────────────────────────────────────────────┤
│ Overview       │ Search extensions, devices, brands...       │
│ Device Hub     │ Discover | My Devices | Installed | Updates │
│ Settings       │                                             │
│                │ Recommended for your devices                │
│                │ [TP-WGZBA] [SNZB-03P] [SNZB-02DR2]          │
│                │                                             │
│                │ [Quirks] [Blueprints] [Panels] [Converters]  │
│                │ [Cards] [Tools] [Presets] [Firmware]         │
└────────────────┴─────────────────────────────────────────────┘
```

- Discover：搜索设备、品牌、发布者、类型；兼容性及来源筛选；品牌分类动态生成。
- My Devices：基于 HA Device Registry 推荐对应扩展；显示匹配依据和未知状态。
- Installed / Updates：区分应用版本和扩展版本；变更日志、依赖、待重启、失败恢复。
- Settings：目录源、缓存更新时间、Stable/Beta、自定义仓库及安全公告。
- 设备详情：聚合驱动、蓝图、面板、文档、设备包；可单独安装或预览组合计划。
- 扩展详情：展示发布者、来源、许可、版本、兼容性、维护状态及风险。

### 9.3 设备专用功能面板

MVP 仅 ZBL 周计划，以下其他示例仅规划。先审查已有源码、授权与协议；读取可能激活计划组，须按写操作明确确认，保存后读回验证。组数与节点数来自现有 UI，不能视为已验证协议限制。

| 示例 | 预期交互 |
|---|---|
| ZBL 周计划 | 多组计划、七日时间轴、节点编辑、批量复制、保存后读回验证 |
| TP-WGZBA 远程温度源 | 选择温湿度源、显示绑定和联动状态；按协议版本展示能力 |
| ZCL Explorer | Endpoint / Cluster / Attribute 浏览及受控读写 |
| 配置模板 | 预览差异、备份、应用及验证 |
| OTA 管理 | 授权固件版本、兼容性、更新进度及风险 |

界面属于规划，不代表设备已支持；ZBL 的计划组数和节点数不可直接套用到其他温控设备。扩展面板不直接依赖核心内部 DOM 或品牌专用逻辑。

## 10. 技术实现与接口验证

| 层级 | 建议技术 |
|---|---|
| HA 后端 | Python Custom Integration、Config Flow、WebSocket API、Storage Helper |
| 前端 | TypeScript、Lit、Vite、单 npm package（B-local 已签收的验证方案；workspace 延后） |
| 协议 | JSON Schema、版本化 Manifest、生成式 Registry |
| 分发 | GitHub Releases、Raw 或 Pages、固定版本及内容哈希 |
| 测试 | pytest、Vitest、Playwright、HA/ZHA/Z2M 版本矩阵 |
| CI | GitHub Actions，按路径触发构建、发布与索引校验 |

核心前端及扩展前端独立构建；复用 HA 主题、本地认证、多语言。通用适配器对外提供版本化接口，品牌协议由扩展实现。

| 类型 | 拟采用机制 | 必须验证 |
|---|---|---|
| Blueprint | HA 蓝图导入/保存机制 | 输入兼容、自动化引用、更新及删除 |
| Quirk | 已配置的 custom quirks 目录 | 目录配置、加载顺序、重启、已配对设备、官方驱动冲突 |
| Panel/Card | HA 面板注册、Lovelace 资源机制 | 权限、缓存、卸载、移动端、YAML 模式 |
| Z2M Converter | Z2M 外部 Converter 接口 | 独立实例认证、版本、加载开关、重载行为 |
| Firmware | 既有 OTA 能力 | 权限、硬件及版本匹配、中断恢复和不可逆操作 |

不将上述机制视为已验证 API。应针对目标 HA/ZHA/Z2M 版本检查上游源码与文档，并在隔离测试实例中复现。

## 11. 安全、版本与治理

- 管理员权限在后端验证；安装、更新、卸载及高风险写入需确认。
- Python 和 JavaScript 扩展可执行高权限代码；Manifest 权限描述不构成沙箱。明确用户信任边界。
- SHA-256 与可信索引绑定；哈希不证明代码安全。评估索引签名、撤回和密钥管理。
- 防止路径穿越、符号链接逃逸、压缩包炸弹、不可信 URL/重定向及 SSRF；限制大小、超时、来源和下载范围。
- 原子写入、事务日志、备份、冲突检测、失败恢复；扩展回滚不等于固件回滚。
- Stable/Beta 分离；可执行扩展不默认自动更新；风险版本支持撤回和提示。
- Registry PR 使用最小权限 CI，不允许高权限工作流执行未审核第三方代码；生成索引与审核条目分离。
- 建立 LICENSE、CONTRIBUTING、SECURITY、CODEOWNERS；迁移内容前核对授权及第三方许可证。
- 不假设 GitHub 托管或 CI 有无限免费配额。
- 同仓库内 Registry 与扩展源代码使用独立目录、路径触发规则和审核流程；如需真正独立维护权限再拆仓。

## 12. Marketplace 上架与技术调研

目标是让用户在 HA Marketplace 中直接搜索 SONOFF Device Hub。首先调研目标版本实际已收录的 Custom Integration（前三轮已记录固定目录快照；参见 [research](docs/research/README.md)，不等于实时 UI 或安装验证），逐项记录其实际仓库结构、配置流程、面板注册、构建产物、发布、CI 和许可。

### 12.1 建议验证流程

1. 核实目标 HA 版本 Marketplace 的正式目录、收录标准、自定义链接安装和更新机制。
2. 向维护者确认二级扩展管理器，尤其是下载可执行 Python/JavaScript 的收录资格与安全要求。
3. 构建最小 Custom Integration，包含有效 manifest、配置流程及可访问前端。
4. 验证自定义链接安装、升级、卸载、重启和侧边栏注册。
5. 核实并实现适用的仓库元数据、品牌资源、自动化检查与 GitHub Release 规范。
6. 实际通过远程目录及固定版本安装包验证扩展独立发布。
7. 达到目标目录要求后提交收录申请，完成审核和搜索可见性验证。

不将 `hacs/default` 的提交路径或任何 Marketplace 收录方式视为已确认规则；需以目标版本官方文档及维护者答复为准。即使正式收录存在限制，也不应绕过审核或安全政策。

## 13. 开发路线与验收

以 [MVP 范围及验收](docs/architecture/mvp-scope.md) 与 [分阶段实施](docs/poc/implementation-plan.md) 为准。每阶段独立授权。

| 阶段 | 交付物 | 验收标准 |
|---|---|---|
| P0-A 应用调研与评审 | 已收录应用源码分析、风险与架构文档 | 资料评审完成；资格及运行验证保留为独立门槛 |
| P0-B B-local（已签收） | 最小应用、配置流程、前端、只读状态 API | 报告 B01–B05 PASS；所有者签收 |
| B-market.1（已审核） | 发布规范、元数据、候选安装包 | BM01–BM03 本地准备，无公开发布 |
| B-market.2（未执行） | Marketplace 自定义链接分发 | BM04–BM08 安装、升级、卸载；另行批准发布 |
| P0-C1 Registry & Discovery | 蓝图元数据子集、测试目录及匹配 | 不更新应用发现新版；离线和无效目录恢复 |
| P0-C2 Blueprint Installer | 先单一测试蓝图，再选一个授权真实蓝图 | 单目标导入、更新、回滚、卸载及自动化引用验证；另行授权 |
| P0-C3 ZHA Quirk Manager | 一个真实适配驱动的安装、更新、验证 | 已配对设备、冲突、重启及恢复验证；独立授权 |
| P0-C4 Device Panels | ZBL 周计划面板 | 源码/协议审查、实际设备读写与读回验证；独立授权 |
| MVP 1.0 | Blueprint、Quirk、ZBL Panel 三项集成 | 三项真实功能、独立更新、安全及分发验收；其他功能不实施 |
| P1（仅规划） | 第三方接入、SDK、自定义仓库、Z2M、Cards、Device Packs | 独立仓库发布、收录、安装、更新及撤回流程可验证 |
| P2（仅规划） | Presets、Tools、Firmware | 协议、安全、兼容和故障专项验收 |
| Publication | 正式收录申请 | 通过适用审核，用户能搜索及安装；不预先承诺审核结果 |

上架资格应尽早确认，不必等全部 P2 功能完成才申请；具体提交时机由 MVP 稳定性与审核规则决定。

### 13.1 第一批参考扩展

- 远程温度源蓝图：将经过验证的内容迁移到 Extensions 仓库，验证自动化引用和更新。
- ZHA Quirk：选择一个现有 SONOFF 设备，验证加载、重启、与官方驱动冲突及迁移。
- ZBL Weekly Schedule：复用现有界面设计和读回验证思路，验证面板 API。
- 第三方示例：先用现有仓库的隔离测试元数据模拟，后续如需独立测试仓库须另行批准，再验证发布、收录、安装、更新和撤回，不强制初期开放公共提交。

### 13.2 测试清单

- [ ] 应用自定义链接安装、更新、卸载、HA 重启恢复。
- [ ] 远程索引更新后，原应用版本能发现新扩展。
- [ ] 网络离线、索引损坏、超时、缓存过期、撤回处理。
- [ ] 扩展安装、升级、降级（可行时）、卸载、失败回滚。
- [ ] 哈希错误、路径穿越、依赖冲突、非管理员请求。
- [ ] 蓝图输入变化、已引用自动化、Quirk 官方版本替换。
- [ ] 跨品牌模拟扩展，无需修改核心代码即可发现和匹配。
- [ ] 三类维护扩展的来源、撤回及独立发布；公共社区接入仅后续规划。
- [ ] 桌面和移动端、主题、多语言、设备不存在及未知版本。

## 14. 已确定与待决策事项

| 项目 | 状态 |
|---|---|
| 产品名称 SONOFF Device Hub | 当前规划名称；品牌使用授权待确认 |
| 双仓库及 Registry 位于 Extensions | 当前确定的架构方案 |
| 核心代码品牌中立 | 已确定原则 |
| 默认生态 SONOFF，第三方不限品牌 | 已确定方向 |
| 旧蓝图迁入新仓库，不作为运行时依赖 | 已确定方向；迁移清单待定 |
| Integration domain `sonoff_device_hub` | 建议，首次正式发布前确认 |
| Registry URL、Schema、目录细节 | RFC，需 PoC |
| 最低 HA/ZHA/Z2M 版本、官方收录规则 | 待验证 |
| Quirk 加载、面板 API、权限和隔离 | 待验证 |
| 许可证、品牌及固件发布权限 | 待确认 |
| 非 GitHub 第三方来源及目录签名策略 | 待决策 |
| Organization 名称及 Registry 后续拆分 | 规模扩大后评估 |

## 15. 参考入口

以下为后续技术调研入口，不代表本文已对最新上架政策或 API 做实时验证：

- [Home Assistant Core](https://github.com/home-assistant/core)
- [Home Assistant Frontend](https://github.com/home-assistant/frontend)
- [HA Developer Documentation](https://developers.home-assistant.io/)
- [HACS Integration](https://github.com/hacs/integration)
- [HACS 收录目录](https://github.com/hacs/default)
- [ZHA Device Handlers](https://github.com/zigpy/zha-device-handlers)
- [Zigbee2MQTT](https://www.zigbee2mqtt.io/)
- [现有 Home Assistant Blueprints](https://github.com/viys/home-assistant-blueprints)

---

**最终目标：用户只安装一个 SONOFF Device Hub 应用；应用与扩展独立演进，远程 Registry 动态刷新，核心不限制品牌，SONOFF 生态持续维护，第三方开发者独立发布。**
