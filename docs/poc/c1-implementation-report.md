# SONOFF Device Hub P0-C1 实施报告

> 历史验证记录。下文已退役的脚本可在 Hub 提交 `3a0c0bc0aee52b050d001bde15e86af805cc1add` 和 Extensions 提交 `20ce1170305f27301f5d0d31a48a28cc0b90e201` 中查阅。复现需使用报告对应的固件、镜像与应用版本。现行测试见 [测试说明](../../tests/README.md)。

依据 [C1 开发合同](c1-development-contract.md)、[Registry Schema](../architecture/c1-registry-schema.md)、[C1 界面和 API](../architecture/c1-ui.md) 与 [诊断规范](../architecture/diagnostics.md)，实现 SONOFF 设备只读发现、蓝图元数据浏览和 Hub 诊断。应用与扩展仍分别维护，目录刷新和扩展版本发现独立于应用发布。C1 产品界面仅提供英文，通过同一份类型化文案表读取 HA locale，未支持的 locale 回退到英文。

## 基线和产物

| 项目 | 固定值 |
| --- | --- |
| 应用 `poc/p0-b-local` 同步基线 | `ecd4596d717afefae93e86a9d9c4880dd15f3a1c` |
| Extensions `master` 同步基线 | `9686e6ed1367b1d2071536c180445a17dfeea3af` |
| 应用 Schema 本地提交 | `cdeaeed276c4125b504178405a2843289dab415f` |
| Schema SHA-256 | `3532c395260f88ecdc91ec18cc16650e8250c37bea9947c0aea9604d4d0e71f8` |
| Validator SHA-256（LF） | `1a0edc36a974d75a5c604bf6137c363b4fd11f3fb3d71c947c36f266152257b1` |
| HA Core 源码和镜像 | [HA 2026.11.1 核对记录](../research/c1-ha-2026.11.1.md) |
| 应用前端 `panel.js` SHA-256 | `445e7053a66e23335da621de44979c7f601d924603069703d6618721a807967d` |
| C1 本地测试 ZIP SHA-256 | `0d97bc2c74c06cc1075e1bc9494ef604fa0c6a7f4e96b398591aba9a488b0dbf` |

两个仓库均从干净的工作区执行 Fetch 和 Fast-forward 同步，并验证指定提交为本地历史的祖先。Schema 已创建本地提交，供 Extensions 固定实际提交和摘要。其余 C1 改动保留在两个本地工作区，等待审核。

## 实施内容

- **C01 / E01–E02** — 应用持有 Draft 2020-12 Schema、运行时副本和语义校验。Extensions 生成测试专用目录快照，使用同一应用提交和校验器。快照含两个合成型号匹配条件、与 SONOFF 无关的反例、稳定自动化蓝图元数据及撤销条目。
- **C02** — 应用访问固定目录地址，限制请求时长、响应大小和结构。ETag 支持 304，响应通过校验后才原子写入缓存。拒绝降版本、同修订异内容和已见版本的摘要变化。启动和管理员手动刷新共用单一执行中的请求，浏览时按 24 小时有效期显示状态。
- **C03** — 从 HA 注册表读取当前启用的 ZHA 配置项所属设备。匹配使用原始厂商、`model` 或 `model_id` 证据，区分兼容、不兼容和未知。读取时重新计算视图，分页游标随目录修订或相关设备记录变化而失效。
- **C04 / E04** — 蓝图可用版本按 HA、Hub 版本约束和撤销记录独立选择。模拟 v2 保留历史摘要并将可用版本从 1.0.0 提升到 1.1.0。扩展目录只有测试数据，应用浏览过程不把本地设备记录发送到目录源。
- **C05** — My Devices 和 Blueprints 提供搜索、详情、匹配原因、目录状态和手动刷新。诊断接入 HA 原生日志与集成诊断。HA 原生下载会附加环境和其他集成信息，因此 Hub 的下载按钮通过 HA 认证的管理员端点，仅导出 Hub 允许公开的状态、计数和事件。环形缓冲为 200 条、128 KiB，产品导出上限 256 KiB。诊断事件随配置项卸载或重启清空。

## 验证方式

- Git 检查使用 `git status --short --branch`、`git fetch origin`、`git pull --ff-only` 和 `git merge-base --is-ancestor <指定提交> HEAD`。
- 在固定 HA 镜像中以 `--network none` 和只读工作区运行 `python /workspace/sonoff-device-hub-extensions/tests/fixtures/registry/generate.py --check`、`python /workspace/sonoff-device-hub-extensions/tests/fixtures/registry/verify.py --application /workspace/sonoff-device-hub` 和 `python /workspace/sonoff-device-hub/tests/legacy/catalog_snapshot_checks.py`。Python 入口的 `PYTHONPATH` 为 `/workspace/sonoff-device-hub`。[Python 与固定夹具日志](../../build/p0-c1/python-checks.log)
- 从应用的 `frontend` 目录运行 `npm.cmd run typecheck`、`npm.cmd run lint`、`npm.cmd run build` 和 `npm.cmd test`。[前端检查日志](../../build/p0-c1/frontend-checks.log)
- 从应用根目录运行 `python scripts/package_marketplace.py 0.1.1 --output build/p0-c1/package`，验证 ZIP 清单、许可证、CRC、归档字节和 SHA-256。把 ZIP 解压到一次性容器配置卷的 `custom_components/sonoff_device_hub`，单独添加 `tests/ha/fixtures/catalog_discovery_fixture` 与 v1、v2、malformed 测试目录文件。[打包日志](../../build/p0-c1/package.log) · [本地 ZIP 摘要](../../build/p0-c1/package/0.1.1/SHA256SUMS.txt)
- 独立 HA 使用容器和命名卷 `sonoff-hub-c1-20261202`，端口绑定到 `127.0.0.1:18127`。测试配置启用 `frontend`、`config`、`c1_fixture` 和 Hub INFO 级原生日志。测试脚本 `node tests/ha/catalog-discovery.mjs` 创建一次性测试用户，经真实 HA WebSocket、HTTP 和 Chrome 操作。合成集成供给固定快照和 HA 注册表记录。[HA 测试记录](../../build/p0-c1/ha-c1.log)

## 验证中发现的接口差异

- HA 默认的 WebSocket 参数校验会把被拒绝的字段值带进核心日志。Hub 保留 HA 原生信封校验和管理员鉴权，在鉴权后执行严格的命令字段校验，用固定文本报告错误。HA 自身仍独立管理认证、安全及其他集成日志，Hub 导出只包括本集成允许公开的字段。
- HA 会把抛出的配置项错误连同堆栈写入日志。已知面板故障改用固定错误信息和明确的失败状态，保留原有的注册回滚和重新加载行为。
- 最早一轮测试中，合成数据源比应用配置项晚就绪，触发一次固定目录地址的只读请求。测试脚本增加合成适配器就绪检查后，再初始化 Hub 配置项。

## 验收矩阵

| 项目 | 结果 | 证据 |
| --- | --- | --- |
| C01 / E01–E03 Schema 和合成夹具 | PASS | 固定提交、两个摘要、确定性生成及八个目录输入核对通过。拒绝重复键、重复 ID、悬空引用、未知字段、无效版本/摘要/URL、超深和过大输入。 |
| C02 HTTP、缓存和并发 | PASS | 单元测试覆盖 ETag、304 无缓存恢复、超时、离线重新加载磁盘缓存、写失败保留旧版本、并发合并、冷却、卸载、24 小时有效期、回滚及同修订异内容。独立 HA 以坏目录和两次离线配置项重载验证 v2 保留。 |
| C03 设备发现和匹配 | PASS | 独立 HA 注册表的两个模拟型号命中，一条缺证据为未知，排除无关厂商、停用和组记录。投影单元测试另验证缺少物理 Zigbee 证据的记录被排除。改名和移除使旧分页游标失效。 |
| C04 / E04 独立扩展版本发现 | PASS | 同一应用构建读取 revision 1 和 2，新可用扩展版本为 1.1.0，旧版撤销后不参与选择。应用状态测试拒绝已见版本摘要变更。 |
| C05 前端和主题 | PASS | Chrome 验证英文、设备和蓝图搜索、详情、键盘操作、深浅主题、桌面及 360px。前端测试覆盖空设备、空目录、无缓存、错误后重试、断线恢复及不支持的 locale 回退。 |
| C05 管理员、隐私和日志 | PASS | 六个 WS 命令和两个 HTTP 诊断入口拒绝非管理员。离线导出的 Hub JSON 为 1,829 字节。测试注入标记未出现在导出、拒绝响应或 HA 容器日志中。单元测试覆盖环形缓冲条数、大小和淘汰。 |
| C05 B-local 生命周期回归 | PASS | 配置项单实例、WebSocket 状态、重载、卸载和重加，含前端文件缺失及面板部分注册后的回滚。 |
| 实际设备及真实型号兼容性 | NOT RUN | 独立 C1 实例仅有合成数据，真实设备读取需要对指定实例的单独只读授权及所有者审核。 |
| Registry 后台定时刷新 | NOT RUN | C1 交付启动刷新及管理员手动刷新。 |
| 生产目录和 Marketplace 定时版本发现 | NOT RUN | 本轮验收使用本地合成目录，生产发布和 Marketplace 后台发现属于不同阶段。 |

## 验收证据

- [桌面浅色 My Devices](../../build/p0-c1/my-devices-light.png) · [360px 深色 Blueprints](../../build/p0-c1/blueprints-dark-360.png)
- [Hub 脱敏诊断 JSON](../../build/p0-c1/diagnostics-example.json) · [HA 测试记录](../../build/p0-c1/ha-c1.log) · [Hub 原生日志](../../build/p0-c1/hub-native.log) · [实测应用构建摘要](../../build/p0-c1/verified-build.sha256)
- [前端检查](../../build/p0-c1/frontend-checks.log) · [Python 和夹具验证](../../build/p0-c1/python-checks.log) · [本地测试 ZIP](../../build/p0-c1/package/0.1.1/sonoff_device_hub.zip)

最终结果为 8 项目录输入校验、11 项 Python 单元测试、前端类型检查、Lint、构建、Chrome 前端测试及独立 HA 验收全部通过。证据保留在应用工作区的 `build/p0-c1/`，一次性测试容器及其配置卷已移除。C1 测试包沿用应用现有版本号 0.1.1，SHA-256 单独记录。当前停在 C1，等待审核和签收。没有推送、合并、打标签、发布或启动 C2–C4。
