# SONOFF Device Hub 开发指南

Hub 负责 Home Assistant 集成、管理面板、设备匹配、目录读取和扩展生命周期。Extensions 负责设备匹配数据、蓝图、Quirk 来源和 Dashboard 卡片。先根据修改内容确定仓库，再使用同一套目录在隔离的 Home Assistant 中联调。 [Extensions 贡献指南](https://github.com/viys/sonoff-device-hub-extensions/blob/master/docs/CONTRIBUTING.zh-CN.md)

## 本地构建

除跨仓联调中标明的步骤外，以下命令均从 Hub 仓库根目录执行。前端使用 **Node.js 24** 和 npm，本地打包使用 Python。Python 单元测试需要能导入 Home Assistant 及 ZHA 依赖的环境。浏览器测试使用已安装的 Google Chrome。 [前端脚本](../frontend/package.json) · [测试入口](../tests/README.md)

### 构建管理面板

```sh
npm --prefix frontend ci
npm --prefix frontend run typecheck
npm --prefix frontend run lint
npm --prefix frontend run build
```

前端入口是 [`frontend/src/panel.ts`](../frontend/src/panel.ts)。Vite 把 `panel.js` 和 `THIRD_PARTY_LICENSES.md` 写到 `custom_components/sonoff_device_hub/frontend/`。修改 TypeScript 后重新构建，再运行浏览器测试或打包。 [Vite 配置](../frontend/vite.config.ts)

### 构建本地 ZIP

```sh
python tools/package/package_local.py
```

脚本构建面板，从 [`manifest.json`](../custom_components/sonoff_device_hub/manifest.json) 读取版本，并在 `dist/<version>/` 写出 `sonoff_device_hub.zip` 和 `SHA256SUMS.txt`。缺少前端依赖目录时脚本会执行 `npm ci`。若锁文件有变更，先手动执行上面的依赖安装命令。

将 ZIP 内容解压到隔离 HA 配置目录下的 `custom_components/sonoff_device_hub/`，确认其中包含 `manifest.json` 和 `frontend/panel.js`。重启 HA，添加 **SONOFF Device Hub** 集成，再用管理员账户打开侧边栏面板。若面板加载失败，优先核对 HA 日志和实际安装目录中的构建文件。 [打包脚本](../tools/package/package_local.py) · [安装说明](README.zh-CN.md)

## 运行测试

| 测试 | 运行方式和覆盖范围 |
| --- | --- |
| 前端静态检查 | `npm --prefix frontend run typecheck` 和 `npm --prefix frontend run lint`，分别检查类型和 lint。 |
| 面板浏览器测试 | 构建后运行 `npm --prefix frontend test`。通过 Chrome 和模拟 HA 响应验证设备列表、目录来源和面板操作。 |
| Python 单元测试 | 在有 HA 和 ZHA 依赖的环境中运行 `python -B -m unittest discover -s tests`。覆盖目录刷新与缓存、设备匹配、Blueprint、Quirk、Dashboard 卡片和诊断。 |
| Quirk 隔离 HA 验收 | 运行 `pwsh -File tests/ha/run-quirk-restart.ps1`。需要 PowerShell、Chrome、可用的 Docker 和脚本指定的本地 HA 镜像。脚本在本机端口 `18130` 启动测试容器，覆盖 Quirk 跨 HA 重启的流程。 |
| Dashboard 隔离 HA 验收 | 脚本入口为 `pwsh -File tests/ha/run-dashboard-cards.ps1 -Mode storage` 和 `-Mode yaml`。当前脚本仍读取 Extensions 的旧路径 `dashboard/upstream/trv-schedule-card.json` 与 `devices/trv-zbl.json`，这两个文件已从当前目录结构移除。两种模式都需等测试夹具迁移后再作为验收入口。 |

Python 测试数据和断言主要在 [`tests/support/`](../tests/support) 与 [`tests/unit/`](../tests/unit)，隔离 HA 脚本和测试夹具在 [`tests/ha/`](../tests/ha)。面板模拟测试、隔离 HA 验收和真机试用应分别记录结果。

## 跨仓目录联调

### 确定要修改的文件

- 修改设备型号、匹配条件或扩展引用时，从 Extensions 的目录源文件入手。默认匹配规则中，ZHA 使用设备注册表里的 `model`，Zigbee2MQTT 使用 MQTT 设备的 `model_id`。
- 修改目录结构或校验时，以 Hub 的 [`catalog.schema.json`](../custom_components/sonoff_device_hub/catalog/catalog.schema.json) 和 [`catalog_contract.py`](../custom_components/sonoff_device_hub/catalog/catalog_contract.py) 为准，同步到 Extensions 的 `tools/catalog/`。两仓使用同一份 schema 1 契约。Extensions 的检查 workflow 在 Linux 上逐字节比较这两个文件，Windows 本地比较时注意工作树换行符。
- 修改匹配结果或界面展示时，先用 Hub 的 [schema 1 测试样例](../tests/support/catalog_sample.py) 核对解析和投影，再用 Extensions 实际生成的目录联调。

### 从 Extensions 生成候选目录

在 **Extensions 仓库根目录**运行以下命令，将 `OWNER/REPO` 替换为目录要引用的 Extensions 仓库。修改目录源文件后，重新生成候选目录。

```sh
python -m pip install PyYAML jsonschema
python tools/catalog/generate_catalog.py --repository OWNER/REPO --ref master --output build/catalog.json
python -B -m unittest discover -s tools/catalog/tests
```

本地生成读取当前工作树，检查设备与扩展引用，并用 `--repository` 和 `--ref` 组成蓝图和自有卡片的地址。离线目录中的第三方卡片会保留条目，下载地址和版本留空。只改本地文件时可以预览匹配。需要联调实际导入或下载时，把参数换成 HA 可访问的测试仓库及 ref，并确认目录中的实际扩展地址可访问。

### 在隔离 HA 中核对

1. 在 Hub 菜单选择 **More actions → Catalog source → Paste JSON**，粘贴 `build/catalog.json`，点击 **Validate and save**。需要跟踪可访问的测试目录时，选 **Custom URL**，填入公开 HTTPS 地址。其域名应能从 HA 解析到公网地址。
2. 在 **Supported** 核对型号和目录扩展，在 **My Devices** 核对测试设备的实际匹配。可用 TP-WGZBA 的 ZHA 周计划卡与 TRV-ZBL 的 Zigbee2MQTT 周计划卡检查接入方式的过滤。第三方卡片在离线候选中可见时，安装仍依赖可用的下载资产。
3. 有可访问的测试资产且需要验证安装时，重新进入 **Catalog source**，勾选 **Allow installation from this source** 后保存。新来源先以预览方式保存，更换 URL 或粘贴内容后需要重新确认。按扩展类型核对蓝图导入、Quirk 状态或卡片资源注册。
4. 用 **Refresh catalog** 检查当前远程目录。对于 **Paste JSON**，重新粘贴候选内容来更新。若远程刷新失败，核对 Hub 是否保留该来源最后一次验证通过的目录。联调结束后，在 **Catalog source** 选回 **Official** 即可恢复默认来源。

用户侧按钮及错误提示见[使用指南](user-guide.md)。

## 发布和回滚

1. 在功能分支更新 `manifest.json` 的版本，通过 PR 以 Squash 方式合入 `dev`。等待 `dev` 上的 `package` 检查通过，确认要发布的提交。
2. 获得发版批准后，在该提交上创建并推送与版本对应的稳定标签（格式为 `vX.Y.Z`）。普通分支推送、PR 和手动运行工作流只检查和打包。
3. [Package integration](../.github/workflows/package.yml) 检查标签指向的提交属于 `dev` 历史、版本匹配且从 `master` 到该提交之间没有合并提交。打包通过后，工作流校验 ZIP、重新核对标签和分支，再将 `master` 快进到同一提交，最后上传 ZIP 和 SHA256SUMS.txt 到 GitHub Release。

如果检查期间 `master` 有变化，先核对新基线，再重新运行整个工作流。如果快进成功但上传失败，确认标签和 `master` 仍指向同一提交后可重试。需要回滚代码时，在 `dev` 通过 PR 撤销变更并发布新版本，保留原标签和分支历史。
