# P0-C2 至 P0-C4 实施记录

> 历史验证记录。下文已退役的脚本可在 Hub 提交 `3a0c0bc0aee52b050d001bde15e86af805cc1add` 和 Extensions 提交 `20ce1170305f27301f5d0d31a48a28cc0b90e201` 中查阅。复现需使用报告对应的固件、镜像与应用版本。现行测试见 [测试说明](../../tests/README.md)。

已收到继续实施 C2–C4、完成后统一审核和签收的授权。按 C06–C10、Q01–Q05、P01–P05 的依赖顺序推进。C1 已验证的本地改动和证据保留。当前交付限两个仓库的本地改动和独立 HA 验证。

## C2 蓝图

| 工作项 | 当前证据 |
| --- | --- |
| C06 规划及产物验证 | 隔离 HA 和单元测试通过。计划绑定管理员、目标、目录修订和产物。批准后在线重新验证。拒绝离线、陈旧计划、非管理员、摘要不匹配、异常来源和不安全 YAML。 |
| C07 写入与原生可见性 | 隔离 HA 通过。浏览器明确确认后写入固定名称空间，HA 原生蓝图列表可见。外部改动按当前摘要判断所有权。 |
| C08 更新和恢复 | PASS 隔离 HA。正常更新和恢复后，停用的测试自动化保持同一实体和引用。新增必填输入的版本在写入前被拒绝，现存文件摘要和引用保持原样。 |
| C09 失败注入 | PASS 隔离 HA 和单元测试。在事务日志落盘后分别于文件写入前和写入后强制停止容器。每次重启都保留待恢复事务，待管理员确认后恢复原摘要及自动化引用。重复审批返回同一个已恢复结果。单元测试另外覆盖日志保存失败、未知文件及并发审批。 |
| C10 卸载 | 隔离 HA 通过。停用但仍引用的自动化会阻止卸载。移除引用后，即使目录已无该条目且源不可用，Installed 界面仍可卸载受管文件。 |

12 项 C2 单元测试覆盖文件、来源限制、权限、审批、哈希和故障恢复。11 项 C1 后端回归及前端类型检查、Lint、构建和 Chrome 测试通过。隔离 HA 容器使用固定镜像并绑定 `127.0.0.1:18128`，完成后移除该容器和一次性配置卷。C2 本地测试 ZIP SHA-256 为 `e7842935dfeea54fbac0b66df74555b9101eff9aad2849bf88443e3457e3032a`。[C2 单元测试](../../build/p0-c2/lifecycle-tests.log) · [隔离 HA 验证](../../build/p0-c2/ha-c2.log) · [安装审批截图](../../build/p0-c2/review-blueprint-install.png) · [前端检查](../../build/p0-c2/frontend-checks.log)

HA Core 2026.11.1 原生蓝图模型由 `components/blueprint/models.py` 提供，验证器和 reload 服务位于 `components/automation/{config,helpers,services}.py`。原生 `async_add_blueprint` 直接写目标，更新时调用自动化重载，具体实现见固定 Core 提交。Hub 使用原生校验、缓存和重载接口，另外验证受管文件路径、原子写入和恢复。未使用本地特权凭证或模拟 WebSocket 连接。[HA 源码](https://github.com/home-assistant/core/tree/d8a0dc698c8946b44e455d904000db563cfbf1ba/homeassistant/components) · [HA 蓝图发布说明](https://contributors.home-assistant.io/marketplace/guides/blueprints/)

故障注入由 `pwsh -File tests/ha/run-blueprint-recovery.ps1` 重现。测试绑定 `127.0.0.1:18131`；两次停止均使用一次性配置卷，验证后已移除容器和卷。[故障恢复及必填输入日志](../../build/p0-c2/ha-c2-crash.log)

真实蓝图候选为 `remote_temperature_link_trv_zbl.yaml`。用户已确认 SONOFF 再分发授权，许可条款或授权依据待补录。两版原始 Git blob 已固定供本地迁移验证。YAML 记录的作者为 Sonoff。原路径从 `a4072ac` 引入，最新固定提交之前最后一次修改为 `b30cca8`。[候选原件](https://github.com/viys/home-assistant-blueprints/blob/3b8936749029c89c3cad58dc9f9952f307a8fc18/automation/sonoff/remote_temperature_link_trv_zbl.yaml)

| 本地测试版本 | 原始提交 | 字节 | SHA-256 |
| --- | --- | ---: | --- |
| 1.0.0 | `940847f63b0db01cd196f69f63503e973d5b5fe4` | 9455 | `5f6adfee8baf64a1619a5d1ad73eccf50c832671ea42409a0cb18f845a812363` |
| 1.1.0 | `3b8936749029c89c3cad58dc9f9952f307a8fc18` | 9138 | `cbb19036f6ba92d3e1098a1b4290b16df4abd422c44ff4297dd61f47d055211e` |

真实蓝图本地迁移验证 PASS。独立 HA 2026.11.1 在 `127.0.0.1:18132` 从固定的 Hub ZIP 启动。Hub 安装第一版，升级到第二版并恢复。原路径 `sonoff/remote_temperature_link_trv_zbl.yaml` 的文件摘要始终等于旧版。原路径和 Hub 受管路径各有一条禁用自动化，升级和恢复均保留实体及配置文件，且两条自动化均未触发。可用 `pwsh -File tests/ha/run-blueprint-recovery.ps1 -RealBlueprint` 重现。脚本要求将表中的原始 Git blob 按顺序保存到 `build/p0-c2/real-blueprint/v1.yaml` 和 `v2.yaml`，并在启动前核对摘要。用户已确认再分发获授权，正式发布时使用的许可证或授权依据待补充。[真实蓝图迁移日志](../../build/p0-c2/ha-c2-migration.log) · [崩溃恢复和新增必填输入日志](../../build/p0-c2/ha-c2-crash.log)

## C3 Quirk 和 C4 周计划

当前可见的周计划参考集成 `3jam3/sonoff-trv-schedule`（`095aaac8540179fa5486764c3e928f1de7e86f63`）的应用代码为 MIT。其附带 Quirk 在 README 中单列作者条款，匹配 `SONOFF / TRV-ZBT`。参考 README 明确记录，选择另一个计划组来读取也会激活该组。目标项目使用 `TRV-ZBL`，旧蓝图也以这个原始 ZHA model 匹配。需要独立核对 ZBL 的权威协议、签名及固件范围。当前仅做源码和政策核对。[参考 README](https://github.com/3jam3/sonoff-trv-schedule/blob/095aaac8540179fa5486764c3e928f1de7e86f63/README.md) · [参考 Quirk 匹配](https://github.com/3jam3/sonoff-trv-schedule/blob/095aaac8540179fa5486764c3e928f1de7e86f63/quirks/TRV-ZBT.py)

工作区外的 ZBL 固件源码 `fwsn_snzbtrv_zbl_tlsr8258`（`cf7a80e8372ee18c097fee1d6efc70524aeb910b`）已经定位。当前构建常量为 `FILE_VERSION=0x00001006`，仍需与实际设备版本核对。`trv_app/trv_command.c` 和 `trv_app/trv_schedule.c` 的当前读取路径按指定组返回，可以读取非活动组。写入只接受当前活动组，写非活动组前如需切换须明确批准。固件的三组、七天、每日最多十二段已有源码依据。找到仓库内 `docs/第三方脚本/trv_zbl.py` 的 ZHA 候选，匹配 `SONOFF / TRV-ZBL`，脚本头部未声明再分发许可证。另有旧蓝图独立使用的 ZBL 型号及公开 Zigbee2MQTT 实现佐证，不能代替真实 ZHA 测试。[Zigbee2MQTT ZBL 合入记录](https://github.com/Koenkk/zigbee-herdsman-converters/pull/13281) · [ZBL 公开参考编辑器](https://github.com/ifi-smarthome/trv-schedule-card)

C3 另有可独立评估的 Apache-2.0 候选 `SNZB-03PR2`，位于本机 `viys/zha-device-handlers` 快照 `b7b4624ccd0a33ac65696a853495c3f38a741f38` 的 `zhaquirks/sonoff/snzb03pr2.py`。已核对同一提交的 `LICENSE.md`，并重新计算 1601 字节 Git blob 的 SHA-256，结果为 `0844b50d361528cbf83a522cd3e381bfe5b2ad5e029b9d52884daa1f6db69bbd`。候选匹配 `SONOFF / SNZB-03PR2`，替换端点私有集群 `0xFC11`，暴露检测间隔与照度补偿设置。固定镜像的内置注册表对无端点的合成型号查询返回空，候选引用的旧 Zigpy 导入仍可解析，但会触发弃用提示。候选脚本未执行。运行时冲突检查仍需实际设备的原始端点、缓存 OTA 版本及测试实例现有 Quirk 配置。

固定的 HA 2026.11.1 容器实际包含 `zha==2.4.3`、`zha-quirks==2.4.1`、`zigpy==2.4.1`。历史调研中的 ZHA 2.4.2 属于 HA 2026.11.0。C3/C4 的兼容基线以实测版本为准。

| 工作项 | 验收状态 | 当前证据 |
| --- | --- | --- |
| Q01 来源、固件及签名 | PASS 源码和基线。NOT RUN 真机签名 | 确认候选源码和许可证、固定 ZHA 版本、摘要及缓存 OTA 固件检查。真实设备原始端点和最终可分发选型待确认。 |
| Q02 文件和冲突 | PASS 隔离 HA | Hub 显示选定设备、操作、版本和 SHA-256，管理员明确确认后才写入。审批绑定原管理员、当前受审产物和设备。只使用运营者已配置的 ZHA 路径，保护内置及用户文件，HA Store 先记账。ABI 不匹配和同版本更新均被拒绝。 |
| Q03 加载与兼容 | PASS 隔离 HA。NOT RUN 真机 | 重启前保持待验证。重启后检查原生 ZHA 解析器实际应用的来源及集群。真实设备的实体和自动化兼容待验证。 |
| Q04 更新、卸载和恢复 | PASS 合成设备 | 13 项 C3 离线测试通过。真实 Hub 配置项、HA Store 和原生 ZHA 加载器跨五次重启验证安装、更新、回滚、再次更新和卸载。两版集群及卸载后的原始拓扑均核对通过。 |
| Q05 实施证据 | PASS 本地报告。NOT RUN 正式分发 | 汇总浏览器审批、普通用户权限、管理员之间的隔离、文件事务及原生解析器证据。正式产物来源和分发准入待确认。 |
| P01 设备协议 | PASS 固定源码。NOT RUN 真机固件核对 | 固定源码与工作副本一致。`0x13` 按组返回七天，分包间隔 500 ms，多组排队可能沿用首请求事务序号。传输层还核验设备、端点、Profile、Cluster、命令和组号。 |
| P02 安装、更新、打开和卸载 | PASS 本地 ZIP。BLOCKED 正式可执行产物准入 | 独立 HA 的 Hub 单侧栏通过。包外摘要覆盖完整 ZIP；编辑器只接收绑定到选定设备的三个 v1 操作。普通用户接口拒绝通过，卸载撤销审批并撤下旧资源。 |
| P03 读取与编辑 | PASS 合成设备。NOT RUN 真机 | 读取非活动组无写入。浏览器测试通过复制、编辑、丢弃、设备切换及 375/1280 像素布局和深浅主题。 |
| P04 保存与读回 | PASS 合成设备。NOT RUN 真机 | 显式批准后切组、串行写入并重新完整读回。离线测试覆盖超时、部分失败、审批过期和读回不一致。 |
| P05 综合验收 | PASS 隔离 HA。NOT RUN 真机 | 同一 Hub 版本下验证前端热更新，以及重启后明确挂载变更后的 Python 后端。旧资源和审批均失效。真实配对设备待单独授权和验收。 |

[C3 原生加载、预检与事务日志](../../build/p0-c3/lifecycle-tests.log) · [C3 隔离 HA 重启验证](../../build/p0-c3/ha-c3.log) · [C4 Zigpy、协议与 HA 权限日志](../../build/p0-c4/zha-transport-tests.log) · [C4 浏览器及 Hub 回归](../../build/p0-c4/panel-browser-tests.log) · [C4 手机视口截图](../../build/p0-c4/panel-mobile.png)

在应用仓库执行 `pwsh -File tests/ha/run-quirk-restart.ps1` 可重现 C3 Hub 测试。固定镜像使用独立配置卷和 `127.0.0.1:18130`，测试完成后清理临时容器和配置卷。测试组件只提供受审合成产物和设备查找。安装、验证和回滚都经过 Hub 的管理员接口、实际 HA Store 和原生 ZHA 解析。[Hub 审批页](../../build/p0-c3/ha-hub-quirk-review.png) · [Hub 浏览器回归](../../build/p0-c3/hub-browser-regression.log)

在应用仓库执行 `pwsh -File tests/ha/run-managed-zbl-panel.ps1` 可重现 C4 单侧栏测试。使用固定的 HA 2026.11.1 镜像、独立配置卷和 `127.0.0.1:18129`，设备为合成数据。测试宿主为两版前端准备独立摘要，校验失败时拒绝挂载。早期独立 HA 路由在浏览器仍停在该页时卸载，曾触发读取 `_panel_custom` 的异常。现在编辑器挂在 Hub 内，原页面收到扩展卸载事件后直接回到 My Devices，浏览器地址保持不变。[Hub 接入测试日志](../../build/p0-c4/ha-c4-hub.log) · [Hub 手机确认页](../../build/p0-c4/ha-hub-mobile.png) · [Hub 桌面深色界面](../../build/p0-c4/ha-hub-dark-desktop.png) · [早期独立路由测试日志](../../build/p0-c4/ha-c4.log)

Hub 接入后，前端类型检查、Lint 和构建通过。C4 的 13 项离线测试及 3 项 Chrome 测试通过。C1/C2 共 23 项离线回归通过。[C1/C2 回归日志](../../build/p0-c4/hub-c1-c2-regression.log)

### C4 本地独立版本包

三个 ZIP 均包含完整的 Python、JavaScript、Apache-2.0 许可证，以及记录版本和逐文件 SHA-256 的 `panel-manifest.json`。测试宿主从 ZIP 外的 `fixture-pins.json` 取得包摘要，在导入 Python 前核验整个 ZIP、文件白名单和规范化清单。异常测试覆盖篡改、错版、路径越界、重复文件名、符号链接、压缩条目和清单变更。包内声明仅供测试。本地重建的 ZIP 字节一致。

| 测试包 | 字节 | SHA-256 |
| --- | ---: | --- |
| [0.1.0](../../build/p0-c4/candidate-packages/sonoff-zbl-schedule-fixture-0.1.0.zip) | 69396 | `dc9d3895763186e7cded3d046daa605f955eff34944c40be9e6ee2cd5e6bac52` |
| [0.1.1](../../build/p0-c4/candidate-packages/sonoff-zbl-schedule-fixture-0.1.1.zip) | 69412 | `0728bf6dfc877bd7bc84104661227a58fd2d7f963b5b946cc457683132975319` |
| [0.1.2](../../build/p0-c4/candidate-packages/sonoff-zbl-schedule-fixture-0.1.2.zip) | 69442 | `c0088218e783e6d769be7204cd4928e4f8f330bff99a836ed643fd25ff40532d` |

独立 HA 在导入前拒绝篡改 Python 的包，在激活前拒绝错版包。0.1.0 到 0.1.1 的更新只替换前端，已保存的模拟日程可读回。0.1.2 含 Python 测试标记，旧后端运行时拒绝热替换并保持可用。重启后 Hub 未自动挂载扩展，显式选择 0.1.2 才加载新版 Python，旧审批失效，Hub ZIP 和前端主模块均保持相同，挂载和读取没有设备写入。此流程使用测试宿主，正式产物安装和真机兼容仍需单独验收。[包摘要](../../build/p0-c4/candidate-packages/fixture-pins.json) · [16 项离线测试](../../build/p0-c4/panel-package-tests.log) · [独立 HA 包验证](../../build/p0-c4/ha-c4-package.log)

C2 崩溃恢复、C2 真实蓝图迁移、C3 Quirk 和 C4 周计划均用同一个本地 Hub 0.1.1 构建完成复测，其 ZIP SHA-256 为 `51c265a5e79765dcaf07c12fa98d40636696444bd72f073382bf70b9bf8e12c0`。这是本地开发快照，原 B-market 发布产物保持原版本内容。[本地 Hub ZIP](../../build/p0-c3/hub-under-test/0.1.1/sonoff_device_hub.zip) · [C3 包内运行验证](../../build/p0-c3/ha-c3.log)

C4 后续复测发现，如果浏览器首次查询时同一摘要的面板已经重新挂载，旧编辑器会保留草稿并仍能发起读取。Hub 现在为每次挂载生成独立标识，浏览器据此撤销旧编辑器的操作权限并丢弃草稿，同时复用原脚本。浏览器回归覆盖开着编辑器时直接收到同摘要的新挂载，独立 HA 回归确认同一 ZIP 的两次挂载返回不同标识。此轮 C4 本地 Hub ZIP 的 SHA-256 为 `51c265a5e79765dcaf07c12fa98d40636696444bd72f073382bf70b9bf8e12c0`。4 项浏览器和 36 项 C1–C3 离线回归通过。[复现日志](../../build/p0-c4/same-revision-before.log) · [浏览器回归](../../build/p0-c4/panel-browser-tests.log) · [独立 HA 复测](../../build/p0-c4/ha-c4-package.log) · [C1–C3 回归](../../build/p0-c4/hub-c1-c3-remount-regression.log)

固定镜像中 `zha/quirks.py` 的 `QUIRK_REGISTRY_ENTRY_ATTR` 绑定在经过应用的 zigpy 设备上。事务验证同时读取 `DEVICE_REGISTRY.match_entry` 的匹配来源和设备实际应用来源，并检查被替换的文件确实不再存在。`zigpy/application.py` 和 `zigpy/appdb.py` 在应用 Quirk 前保存 `original_signature`。用变换后的端点比较指纹会把新增集群误判为设备变化，回归已复现并修复。固件检查仍只读原始 OTA 集群对应的本地缓存。进程退出发生在文件写入和最终记账之间时，状态保留为待恢复。若新文件的归属无法确认，回滚拒绝删除它。

在固定镜像的 `zigpy/application.py` 中，`ControllerApplication.packet_received` 在设备解析 ZCL 命令前发送 `handle_message` 事件。C4 用它读取私有回复，不要求修改现有 Quirk。七天读取用同一个事务序号，Zigpy 单回复等待器不适用。保存仍以新的完整读回为成功条件。事务序号是八位值，长时间滞留的同组回复在序号回绕后无法仅用线上的字段区分。真实环境的网络时序仍需验收。

HA 的当前 Marketplace 公开文档确认蓝图使用原生链接导入，Marketplace 的集成发布说明未给出二级 Python/JS 执行或安装的项目准入结论。C3/C4 的可执行扩展信任和分发政策仍需确认。没有执行外部代码、操作硬件、发布目录或写入现有 HA 实例。[Marketplace 范围](https://contributors.home-assistant.io/marketplace/) · [集成发布说明](https://contributors.home-assistant.io/marketplace/guides/integrations/)

## 0.1.2 验收预发布

应用提交 `a5c4999e62ce2d517c1f0f22b859891111e38cab` 已发布到 GitHub。ZIP 的 SHA-256 为 `1984258106bd2d9cbad4d77d335b891be0cbbe15415e947bdcb65ddd1ef21edb`。GitHub 上传后的文件与本地包逐字节一致，在独立 HA 中以该包通过 C4 验证。[预发布](https://github.com/viys/sonoff-device-hub/releases/tag/0.1.2) · [扩展验收分支](https://github.com/viys/sonoff-device-hub-extensions/tree/poc/p0-c2-c4)

用户指定的本地 HA 2026.11.1 通过 Marketplace 显式安装 0.1.2。安装目录的 27 个包内文件逐字节核对通过。重启后，既有配置项的管理员侧栏和 Hub WebSocket 返回 0.1.2。该实例当前没有已验证的目录，未挂载 C3 Quirk 或 C4 面板。真实蓝图和可执行扩展仍处于各自的分发与验收流程。[本地安装日志](../../build/c2-c4-preview/test-ha-install.log) · [重启验证日志](../../build/c2-c4-preview/test-ha-verify.log)

## 指定测试 HA 真机验收

| 范围 | 结果 | 证据 |
| --- | --- | --- |
| C2 蓝图 | PASS | TRV-ZBL 远程温度蓝图通过 Hub 安装 1.0.0、升级至 1.1.0、恢复至 1.0.0。每步核对原始文件摘要和 HA 原生蓝图列表，三个操作均为零引用。 |
| Q01–Q03 真实 Quirk | PASS，使用本地适配器 | SNZB-03PR2 的 OTA 缓存固件为 `0x00001001`，原始端点指纹已核对。旧脚本移出 ZHA 加载目录后，Hub 将审核过的候选写入实际 `zha_quirks` 目录。重启后以原生注册表的选中来源和设备的生效来源复核。 |
| Q04 真实 Quirk 卸载 | PASS | Hub 删除受管文件，重启后的原生 ZHA 确认候选已卸载，Hub 再次允许安装。用户确认验收通过。版本替换和回滚由独立模拟测试覆盖。 |
| P01 设备记录预检 | 已核对历史记录 | HA 中残留一条 TRV-ZBL 设备记录，历史端点 1 包含 SONOFF 私有簇 `0xFC11`，OTA 缓存记录为 `0x00001006`。用户确认当前没有 TRV-ZBL 实物可供验证。 |
| P03–P05 真实设备读写 | 用户确认按通过处理。本次实测为 NOT RUN | 现场没有 TRV-ZBL。先前根据旧记录发出的两个只读请求未收到设备应答，协调器记录 `ZIGBEE_DELIVERY_FAILED`。没有进入七天计划读取，也没有发起组激活或写入。 |

HA 2026.11.1 的 ZHA 代理使用 `proxy.device.device`。Hub 和周计划扩展此前访问的是 `proxy.device.zigpy_device`。真机 Quirk 验收用本地适配器调用正确的接口。应用和扩展源码现已分别修正，并在固定 HA 镜像中通过 C1–C4 共 46 项后端回归。公开的 0.1.2 安装包维持原摘要。

修复版应用和周计划 ZIP 已在独立 HA 2026.11.1 实例重新通过 C4 浏览器回归。覆盖管理员登录、深浅主题、桌面和移动布局、读取、模拟设备的显式组激活及保存读回、卸载、前端独立更新、拒绝热替换 Python 后端，以及重启后由管理员显式挂载新后端。

联合评审取证时，指定测试 HA 的原生蓝图列表显示 TRV-ZBL 蓝图 1.1.0，文件摘要与审核候选一致。SNZB-03PR2 的受管 Quirk 处于未安装状态，原生 ZHA 没有选择或应用该候选。侧栏周计划面板挂载的是模拟设备。

随后核对本地修复包与公开 0.1.2 的 ZIP，只有 Hub 的 `quirk_ha.py` 内容变化。该文件已部署到指定测试 HA，并移除了临时复制的观察器。重启后，SNZB-03PR2 通过实际 Hub 观察器的安装预检。蓝图生命周期日志显示其在重启前已成功卸载，重启后的 HA 原生列表也确认该蓝图已移除。C4 模拟面板已重新挂载。

2026-12-03，用户确认 C4 真机项按通过处理，解除联合评审的设备阻塞。C4 实测证据仍以模拟设备回归为准。这一确认适用于本轮验收，正式目录收录和扩展公开分发仍是独立事项。

[真机安装日志](../../build/c2-c4-preview/physical-quirk-install-retry.log) · [C1–C4 后端回归](../../build/c2-c4-preview/native-zha-regression.log) · [修复版周计划本地测试包摘要](../../build/c2-c4-preview/native-zha-fix/panels/fixture-pins.json) · [C4 浏览器回归](../../build/c2-c4-preview/native-zha-fix/ha-c4-package.log) · [真实周计划读取](../../build/c2-c4-preview/physical-zbl-read.log) · [脱敏协调器回调](../../build/c2-c4-preview/physical-zbl-delivery-evidence.log)
