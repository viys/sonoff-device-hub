# P0-B（B-local）实施报告

> 历史验证记录。下文已退役的脚本可在 Hub 提交 `3a0c0bc0aee52b050d001bde15e86af805cc1add` 和 Extensions 提交 `20ce1170305f27301f5d0d31a48a28cc0b90e201` 中查阅。复现需使用报告对应的固件、镜像与应用版本。现行测试见 [测试说明](../../tests/README.md)。

- **验证日期** 2026-12-02（Asia/Shanghai）
- **应用仓库本地评审分支** `poc/p0-b-local`
- **实施提交** `1a0b419fc7158f45c9448ab350ca24f639a4cdc7`
- **文档基线** 应用 `f89ed0a91e25fd2e100a9fac85a77fe279106658`，Extensions `32ddf47513b9e9146ebd64edc476e72b31df6d43`

## 实施范围

- B01 通过 HA 原生用户配置流程创建无选项的单一条目。使用 HA unique ID 机制约束并发创建，面板归当前加载条目所有。
- B02 注册一个 SONOFF Device Hub 管理员面板。面板复用 HA 登录连接和主题变量，显示应用版本、就绪状态和连接或请求错误，提供可用键盘操作的重试按钮。
- `sonoff_device_hub/get_status` 严格接收 HA 的 `id` 与 `type`。后端检查管理员权限，并在每次调用时读取当前加载条目的版本。返回实验 API v1、manifest 中的应用版本、`ready` 和 `["status"]`。
- B03 使用带锁文件的单一 npm package 构建。源码与可复制安装的集成目录分开。安装包携带项目 Apache-2.0 许可和 Vite 生成的前端依赖许可。
- B04 面板随条目卸载。静态路由只映射 `frontend/panel.js`，URL 由应用版本与实际模块 SHA-256 组成。路由和 WebSocket 命令在 HA 进程内复用。条目失效后，命令仅产生错误响应。
- 本轮交付边界为 B-local。Marketplace 自定义链接（B-market）**NOT RUN，待单独授权**。C1 等待评审。生产 HA、Extensions 仓库、远端分支和 Releases 均未操作。

## 固定环境

| 项目 | 实际值 |
| --- | --- |
| HA 运行时 | Home Assistant Container 2026.11.0，WebSocket 握手确认；HA Frontend 20261028.4 |
| 镜像 | `docker.io/homeassistant/home-assistant@sha256:c6c1ca9931036bf3a2c4cc088d8db25dfea3b33935a5ecc83c40349462e2f69e`，linux/amd64 |
| 上游 Core | `home-assistant/core` 标签 `2026.11.0`，提交 `74cf5a49c63ed8d4d87717844bf14f79c28c9cea`，Apache-2.0 |
| 容器与隔离 | Docker Desktop 4.96.3，Engine 29.9.2，独立配置卷 `sonoff-hub-p0b-20261202`，仅绑定 `127.0.0.1:18123`，随机临时测试凭证 |
| 运行及构建工具 | Python 3.14.10（容器内），Node.js 24.13.0，npm 11.6.2，PowerShell 7.6.9 |
| 锁定依赖 | Lit 3.3.3，TypeScript 5.9.3，Vite 8.4.1，Oxlint 1.96.0，Playwright 1.65.2，@types/node 24.19.4 |
| 浏览器 | Chrome 158.0.8127.88，Playwright headless |

现有 HA Compose 引用 `stable`，本机缓存实际为 2026.11.1。GHCR 下载指定版本发生 Docker DNS 错误，随后从 Docker Hub 取得并固定 2026.11.0。所有验收场景均使用该固定镜像。此版本是 PoC 验证点，最低兼容版本待后续验证。

## 验收矩阵

**B-local PASS。** B01–B04 的合同必测项已全部通过。B05 已记录可复现命令与本地证据。

| 合同项目 | 结果 | 证据 |
| --- | --- | --- |
| B01 首次配置与重复配置 | PASS | 干净卷首次 `create_entry`，顺序重复返回 `already_configured`，并发重加只创建一个条目。 |
| B02 管理员、普通用户与报文校验 | PASS | Chrome 登录后渲染 `0.1.0 / ready`。同一隔离实例的普通用户直接调用返回 `unauthorized`，面板列表也无该项。管理员多传字段返回 `invalid_format`。前端独立测试覆盖错误、键盘重试、断线及过期响应。 |
| B03 安装依赖、检查、构建及打包 | PASS | `npm ci`、类型检查、lint、前端测试 1/1、Vite build、Python compileall 和 ZIP 完整性检查通过。重建的 0.1.0 JS 与验证包字节一致。 |
| B04 重载与重加 | PASS | 同一 WebSocket 上完成两次重载，只有一个管理面板，静态资源连续返回正确模块。删除后为 `not_ready`，重加换成新条目并恢复 `ready`。 |
| B04 缺资源 | PASS | 启动时临时移走 JS，条目进入 `setup_error`，日志提示重建并重装，面板无残留，模块返回 404，状态为 `not_ready`。 |
| B04 部分初始化失败 | PASS | 测试副本在 HA 已注册面板后抛异常，错误堆栈与条目错误可见。面板被清理，状态为 `not_ready`，只留下提供打包 JS 的进程级静态路由。恢复干净文件并重启后重新就绪。 |
| B04 手工升级与重启 | PASS | 停止容器后替换 0.1.1 样本的变更文件并启动。同一 Chrome 上下文显示新版本与 `Installed version` 标记，实测浏览器响应、文件内容和新 URL SHA-256 相符。断线时面板显示重连。 |
| B04 手工卸载 | PASS | 删除条目并等待 HA 写盘，停止容器后只移除集成目录。重启后条目为空，面板消失，原命令返回 `unknown_command`，模块 404。配置 YAML 和无关标记文件的 SHA-256 都保持一致。 |
| B05 报告与证据 | PASS | 本报告、实现提交、两份 ZIP、前端与完整 HA 日志、两张面板截图。 |
| B-market | NOT RUN | Marketplace 安装、升级和收录资格另行审核。 |

## 实际 API 行为与架构核对

- HA Core 对类型专用字典 schema 有跳过验证的快速路径。采用 HA 的 `probatio.All(Schema(...))` 保留字段验证，实测多余字段返回 `invalid_format`。管理员检查使用 `websocket_api.require_admin`，实测返回 `unauthorized`。参见 [Core WebSocket decorators](https://github.com/home-assistant/core/blob/74cf5a49c63ed8d4d87717844bf14f79c28c9cea/homeassistant/components/websocket_api/decorators.py)。
- `panel_custom.async_register_panel` 把面板交给 HA 前端注册表。应用在添加前检查路径归属，故障时用 `frontend.async_remove_panel` 清理。已登记的单文件 HTTP 路由仍可按原规则提供打包 JS。面板可见性与后端授权分别验证。参见 [Core panel_custom](https://github.com/home-assistant/core/blob/74cf5a49c63ed8d4d87717844bf14f79c28c9cea/homeassistant/components/panel_custom/__init__.py)、[Core frontend](https://github.com/home-assistant/core/blob/74cf5a49c63ed8d4d87717844bf14f79c28c9cea/homeassistant/components/frontend/__init__.py)、[Core HTTP](https://github.com/home-assistant/core/blob/74cf5a49c63ed8d4d87717844bf14f79c28c9cea/homeassistant/components/http/__init__.py)。
- HA HTTP 已可用时，条目可能仍在启动中。测试在重启后按状态命令等待集成就绪。另一次卸载试跑中，在 DELETE 后立即停止 Docker，HA 未完成配置条目的延迟写入，旧条目在重启后出现。最终脚本在隔离卷中只读确认 HA 已保存删除，再停止容器。对本地手工卸载，先在 HA 删除条目，等待 HA 保存，再停止、移除集成目录并重启。参见 [Core config_entries](https://github.com/home-assistant/core/blob/74cf5a49c63ed8d4d87717844bf14f79c28c9cea/homeassistant/config_entries.py)。
- 本轮使用 HA 上游 API，未复制上游构件源码。面板使用 HA 自带的中性信息图标。构建产物中四个 Lit 相关包均为 BSD-3-Clause，许可原文见 [THIRD_PARTY_LICENSES.md](../../custom_components/sonoff_device_hub/frontend/THIRD_PARTY_LICENSES.md)。开发与测试工具的包元数据显示 Vite、Oxlint、@types/node 为 MIT，TypeScript、Playwright 为 Apache-2.0。
- 实现与开发合同的核心架构一致。验证范围为固定 HA/Chrome 和本地安装生命周期。跨版本兼容性及无需重启的 Python 升级均为 **NOT RUN**。

## 复现命令与证据

在应用仓库根目录运行。以下命令使用 PowerShell、已安装的 Chrome 和可访问的 Linux Docker Engine。准备步骤使用新卷，`18123` 和容器/卷名称需空闲。先完成 npm 安装再运行测试，避免 `npm ci` 清理 node_modules 时测试进程正在加载 Playwright。

```powershell
Push-Location frontend
npm.cmd install --package-lock-only --ignore-scripts --no-audit --no-fund  # 首次生成锁文件
npm.cmd ci --no-audit --no-fund                                         # 后续直接按锁文件安装
npm.cmd run typecheck
npm.cmd run lint
npm.cmd run build
npm.cmd test
Pop-Location
python -m compileall -q custom_components
node --check tests/ha/hub-installation.mjs
git diff --check
```

本地重建另以 `npm.cmd ci --offline --no-audit --no-fund` 验证并比对模块 SHA-256。生成验收样本时只复制列出的运行时文件和许可。

```powershell
New-Item -ItemType Directory -Force build/p0-b | Out-Null
$root = (Resolve-Path build/p0-b).Path
$src = 'custom_components/sonoff_device_hub'
$files = '__init__.py','config_flow.py','const.py','manifest.json','panel.py','websocket.py',
  'translations/en.json','frontend/panel.js','frontend/THIRD_PARTY_LICENSES.md'
foreach ($v in '0.1.0','0.1.1') {
  $dest = "$root/package-$v/custom_components/sonoff_device_hub"
  New-Item -ItemType Directory -Force "$dest/frontend","$dest/translations" | Out-Null
  foreach ($f in $files) { Copy-Item -LiteralPath "$src/$f" -Destination "$dest/$f" }
  Copy-Item LICENSE "$root/package-$v/LICENSE"
}
$dest = "$root/package-0.1.1/custom_components/sonoff_device_hub"
$stage = "$root/frontend-upgrade"
New-Item -ItemType Directory -Force "$stage/src" | Out-Null
Copy-Item frontend/package.json,frontend/package-lock.json,frontend/tsconfig.json,frontend/vite.config.ts "$stage/"
(Get-Content -Raw -Encoding utf8 frontend/src/panel.ts).Replace('Application version','Installed version') |
  Set-Content -Encoding utf8 "$stage/src/panel.ts"
(Get-Content -Raw "$dest/manifest.json").Replace('"0.1.0"','"0.1.1"') |
  Set-Content -Encoding utf8 "$dest/manifest.json"
Push-Location $stage
npm.cmd ci --offline --no-audit --no-fund
npm.cmd run build -- --outDir "$dest/frontend"
Pop-Location
foreach ($v in '0.1.0','0.1.1') {
  $zip = "$root/sonoff-device-hub-$v-local.zip"
  Compress-Archive -Path "$root/package-$v/*" -DestinationPath $zip -Force
  python -m zipfile -l $zip
  python -m zipfile -t $zip
  Get-FileHash $zip
}
```

两份 ZIP 各含 10 个文件。压缩包内为 `custom_components/sonoff_device_hub/` 的 Python、manifest、翻译、模块和第三方许可，以及根目录 `LICENSE`。未打包依赖目录、TS 源码、source map、测试和 HA 配置。0.1.1 仅用于这次升级验收。

| 样本 | ZIP SHA-256 | 模块 SHA-256 |
| --- | --- | --- |
| 0.1.0 | `ded3fa42598fed85ddcc92039b776174c7e29aec8cf688b0e86d96007410403c` | `0e14502e54d5d293a7ddedf8f6dd47bc84c76ef44a6cfcac7de47d0158eb37c5` |
| 0.1.1 | `e95a495d08c43db14d44c747c28fa7c0a6257685a2b8d619553b8e8fbff2d290` | `f8e12cc0c4c6634002c0e9cce24f2c634ea3929d4b25b0867f08d71cb2b90bad` |

```powershell
docker pull docker.io/homeassistant/home-assistant:2026.11.0
$image = 'docker.io/homeassistant/home-assistant@sha256:c6c1ca9931036bf3a2c4cc088d8db25dfea3b33935a5ecc83c40349462e2f69e'
$name = 'sonoff-hub-p0b-20261202'
docker image inspect $image
"frontend:`nconfig:`n" | Set-Content -Encoding utf8 "$root/configuration.yaml"
docker create --name $name --label sonoff.hub.phase=p0-b-local --pull never `
  --mount "source=$name,target=/config" --publish 127.0.0.1:18123:8123 $image
docker cp "$root/configuration.yaml" "${name}:/config/configuration.yaml"
docker cp "$root/package-0.1.0/custom_components" "${name}:/config/"
docker start $name
docker exec $name python --version
node tests/ha/hub-installation.mjs 2>&1 | Tee-Object -FilePath "$root/ha-local.log"
docker logs $name 2>&1 | Set-Content -Encoding utf8 "$root/docker-final.log"
```

- [前端命令日志](../../build/p0-b/frontend-checks.log)、[最终 HA 验收日志](../../build/p0-b/ha-local.log)、[容器日志](../../build/p0-b/docker-final.log)
- [0.1.0 面板截图](../../build/p0-b/panel-0.1.0.png)、[0.1.1 升级后截图](../../build/p0-b/panel-0.1.1.png)
- [0.1.0 本地安装包](../../build/p0-b/sonoff-device-hub-0.1.0-local.zip)、[0.1.1 升级样本](../../build/p0-b/sonoff-device-hub-0.1.1-local.zip)

日志、截图和 ZIP 保留在本机忽略目录 `build/p0-b`。验收后已清理专用容器和临时配置卷，保留固定镜像用于复验。B-local 停在本报告等待评审。
