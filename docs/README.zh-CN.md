# SONOFF Device Hub

[English](../README.md) · 简体中文

SONOFF Device Hub 是一个 Home Assistant 集成，帮助你为通过 ZHA 或 Zigbee2MQTT 接入的 SONOFF 设备查找适用的自动化蓝图、ZHA Quirk 和 Dashboard 卡片。在 **My Devices** 查看已匹配的本地设备，在 **Supported** 浏览当前目录中的型号。

## 使用要求

- Home Assistant **2026.11.0** 或更新版本，最低版本见 [`hacs.json`](../hacs.json)。
- 使用 Home Assistant 管理员账户打开和管理 Hub。
- 请先通过 ZHA 或 Zigbee2MQTT 将设备接入 Home Assistant。型号和接入方式匹配当前目录后，设备会出现在 **My Devices**。

## 使用 ZIP 手动安装

1. 打开 GitHub Releases，选择要安装的版本，在 **Assets** 中下载 `sonoff_device_hub.zip`。 [GitHub Releases](https://github.com/viys/sonoff-device-hub/releases)
2. 将 ZIP 内容解压到 Home Assistant 配置目录下的 `custom_components/sonoff_device_hub/`，确认集成清单位于 `custom_components/sonoff_device_hub/manifest.json`。
3. 重启 Home Assistant，进入 **设置 → 设备与服务 → 添加集成**，搜索并添加 **SONOFF Device Hub**。
4. 从侧边栏打开 **SONOFF Device Hub**。

### 其他分发渠道

| 渠道 | 验证状态 |
| --- | --- |
| HACS | 仓库已有 ZIP 元数据，HACS 安装流程和默认目录收录状态尚未验证。 |
| Marketplace | **Add from link** 安装流程和官方目录上架状态尚未验证。 |

## 使用 Hub

- [使用指南](user-guide.md) · 查找设备、管理扩展、切换目录来源和下载诊断。
- [SONOFF Device Hub Extensions](https://github.com/viys/sonoff-device-hub-extensions) · 设备目录和扩展来源。

## 开发和发布流程

本地构建、测试和 Extensions 目录联调见[开发指南](development.md)，各类测试入口见[测试索引](../tests/README.md)。正式发版、干净安装验收和回滚流程将在 workflow 定稿后补充。

## 许可证

[Apache License 2.0](../LICENSE)。
