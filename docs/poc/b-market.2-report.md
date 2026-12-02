# B-market.2 实施报告

2026-12-02（Asia/Shanghai）。**BM04–BM08 PASS，项目所有者已于 2026-12-02 正式签收。** 本次验证使用原生 Marketplace 自定义链接分发。验证依据为 [B-market 开发合同](b-market-development-contract.md) 和 [B-market.1 发布准备报告](b-market.1-readiness-report.md)。正式目录收录与后续可执行扩展管理政策仍是独立事项。

## Git 与产品范围

- 应用 `poc/p0-b-local` 从 `ecc7061` 快进到 `1bfefe94888331e32fc718a58c37a2575f05148a`。Extensions `master` 快进到 `2109d5023463a9b957886630cdc0b611f930685f`。两个工作区均从干净状态执行 `git fetch origin`、`git pull --ff-only` 和 `git merge-base --is-ancestor <required-commit> HEAD`。
- PLAN v0.6、ADR-010、ADR-011 和 MVP Scope 确认 SONOFF 专用定位及双仓库结构。MVP 1.0 只包括 Blueprint Manager、ZHA Quirk Manager、Device Panels，首个面板为 ZBL 周计划。其他功能保留规划，本轮未实施。
- 发布使用审核报告指定的历史候选提交。两个候选 ZIP 复核了原始 SHA-256 并通过 `python -m zipfile -t`。最新规划提交与审核报告提交之间，候选业务文件、构建和 Marketplace 元数据没有变化。

## BM04 公开测试 Release

| 版本及 Release | Tag 指向的已审核提交 | 资产 | 本地与 GitHub 下载 SHA-256 |
| --- | --- | --- | --- |
| [0.1.0](https://github.com/viys/sonoff-device-hub/releases/tag/0.1.0) | `0a60954ee10e34c45ad7ba664fe6a3e9f1d6a1e3` | `sonoff_device_hub.zip` | `29c82c390a8dd99064c83258fa68855c0876325d083e67239d5ed3754d4f9ff5` |
| [0.1.1](https://github.com/viys/sonoff-device-hub/releases/tag/0.1.1) | `36d4fa273439b5ebb7e6349a751b4b9fe52e82fc` | `sonoff_device_hub.zip` | `5d65f6367045ed3683b925aff5239805e96a456d07143035f562de56959da468` |

使用 `gh release create <tag> <approved-zip> --repo viys/sonoff-device-hub --target <exact-commit> --title <test-title> --notes-file <notes> --latest`。每次发布前检查 Tag 不存在、候选提交在已审核分支上、源 manifest 版本与标签一致、ZIP 摘要匹配。发布后用 `gh release view` 核对普通公开 Release 及唯一资产，用 `git ls-remote --tags origin refs/tags/<tag> refs/tags/<tag>^{}` 核对 Tag 目标，用 `gh release download <tag> --pattern sonoff_device_hub.zip` 重新下载并比对摘要。0.1.0 于 16:48:00（北京时间）公开。BM05 通过后，0.1.1 于 17:07:54 公开。未覆盖已有 Release 或 Tag。

## 测试环境

所有原生安装、升级、重启与卸载操作在项目所有者明确指定的既有测试实例执行。Compose 项目 `home-assistant`，容器 `homeassistant`，地址 `http://localhost:8123`。实际 HA Container 为 `2026.11.1`，镜像为 `ghcr.io/home-assistant/home-assistant@sha256:6785d1eca68747a524c156faae1b139ed415c07357386ae6fe17291986e59e82`。原 B-local 和 B-market.1 的 `2026.11.0` 验证来自其各自报告。B-market.2 在 2026.11.1、干净的 Device Hub 初始状态执行；既有 HA 配置与账号已经存在。已创建的 18125 临时实例没有用于分发验证。

初始检查确认 Device Hub 配置条目数为 0、集成目录不存在、原生 Marketplace 已加载。使用既有 HA 管理员会话，项目所有者在 GitHub 官方设备登录页完成授权。验收文件不包含账户凭证、设备码、OAuth Token 或 HA 配置内容。

## 验收矩阵

| 用例 | 结果 | 观察 |
| --- | --- | --- |
| BM04 发布与校验 | PASS | 两个普通公开测试 Release 均指向指定提交。GitHub 下载 ZIP 摘要与审核记录对应。 |
| BM05 Add from link、原生安装与配置 | PASS | 在 Marketplace 输入 GitHub 仓库链接。设备授权后出现 0.1.0。点击原生 Install 后自动进入配置流程并创建条目。界面和 API 均显示 0.1.0 / ready。安装目录内 10 个文件全部与 0.1.0 GitHub ZIP 字节一致。 |
| BM05 权限和重载回归 | PASS | 管理员状态 DTO、单条目、单面板、逐字节模块校验通过。重复流程 `already_configured`，额外字段 `invalid_format`，临时普通用户直接调用为 `unauthorized` 且面板不可见。两次重载分别复验通过。 |
| BM06 发现和安装更新 | PASS | 发布 0.1.1 后点击原生 **Refresh information**，页面显示 `0.1.0 installed, 0.1.1 available`。通过更新实体的 **Update** 安装。安装目录 10 个文件与 0.1.1 GitHub ZIP 字节一致。 |
| BM06 重启与生效 | PASS | Marketplace 显示 **Restart required**。经原生入口执行完整 HA 重启，重新打开面板显示 0.1.1 / ready。状态 DTO 和配置条目检查通过，模块缓存键由 `0.1.0-` 变为 `0.1.1-`。两版 JS 内容相同且响应摘要匹配。 |
| BM07 原生卸载及重启 | PASS | Marketplace 检测到集成正在使用，提供 **Delete and uninstall**。完成后显示 **Not installed**。确认条目删除已持久化，然后额外重启测试容器验证进程态。条目为 0，集成文件和侧边栏不存在，`get_status` 返回 `unknown_command`，模块 404。`configuration.yaml` 在测试前、卸载后及重启后摘要一致。 |
| BM08 证据与交付 | PASS | 本报告、远端 Release 元数据、公开下载的两个 ZIP、运行和逐文件验证日志、五张原生 UI 截图及校验清单。 |

自动探测中一次 WebSocket 等待超时，两次重载拆出后均通过。升级后的首次自动探测跨越 HA 重启窗口收到 `ECONNRESET`，在 UI 恢复后重试通过。保留初次尝试和通过日志。

卸载后的第一次 HTTP 就绪检查在测试容器重启中返回空响应，随后以 HTTP 200、WebSocket 和磁盘三项复验通过。Marketplace 详情读的是测试 Tag 上的历史 README，仍显示当时的项目说明和发行状态，并使用缺少品牌图标的占位显示。这与最新分支上的 v0.6 文档不同，属于固定候选的已观察限制。两份已审核资产与 Tag 未被重建或重指。

## 验证限制

版本发现通过 Marketplace 的 **Refresh information** 手动刷新验证。**后台定时版本发现 NOT RUN**，本次验收未测量定时触发、更新通知延迟或未手动刷新的版本可见性。

## 证据与复验入口

原始验收包保留在本地 `build/b-market.2/sonoff-device-hub-b-market.2-evidence.zip`。ZIP SHA-256 为 `4e95c975e4663c66d77a308cc57ffcc98861fd45f0b6d4fa97a46864e1bf547c`，包内 26 个文件已按 `SHA256SUMS.txt` 复核。仓库提交仅包含本报告。

- `release-0.1.0.log`、`release-0.1.1.log` 与对应 JSON 保存 Release、Tag、摘要和发布时间。
- `installed-0.1.0.log`、`installed-0.1.1.log` 来自 `python build/b-market.2/verify-install.py <version>`。脚本经 `docker exec homeassistant python -c ...` 读取集成目录逐文件 SHA-256，忽略解释器生成的 `__pycache__`。
- `runtime-0.1.0.log`、`runtime-reload-0.1.0.log`、`runtime-0.1.1.log` 和 `runtime-removed.log` 来自 HA 原生登录、配置和 WebSocket API 脚本 `check-ha.mjs`、`retry-reload.mjs`。临时普通用户通过 HA API 创建及删除，运行凭证仅由环境变量交给脚本。原生安装、更新、配置流程和卸载由 Edge 的 Marketplace UI 执行。
- `removal-disk.log` 保存卸载后及重启后验证。用 `python build/b-market.2/verify-install.py removed` 核对 HA 持久化条目、目录和未涉及的 `configuration.yaml`。最后的测试重启使用 `docker restart --timeout 30 homeassistant`。
- `panel-0.1.0.jpg`、`update-available.jpg`、`restart-required.jpg`、`panel-0.1.1.jpg`、`uninstalled.jpg` 为原生 UI 截图。验收 ZIP 同时包含两份从 GitHub 实际下载的资产和 `SHA256SUMS.txt`。

当前测试实例保留 Marketplace 自定义仓库记录，Device Hub 已卸载。两个公开测试 Release 保留。未更改业务功能、合并默认分支、修改 Extensions 内容或申请目录收录。B-market.2 已正式签收，停在 BM08。C1 尚未启动，等待 C1 开发合同及正式实施授权。
