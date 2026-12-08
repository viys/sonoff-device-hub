# B-market.1 发布准备报告

> 历史验证记录。下文已退役的脚本可在 Hub 提交 `3a0c0bc0aee52b050d001bde15e86af805cc1add` 和 Extensions 提交 `20ce1170305f27301f5d0d31a48a28cc0b90e201` 中查阅。复现需使用报告对应的固件、镜像与应用版本。现行测试见 [测试说明](../../tests/README.md)。

2026-12-02（Asia/Shanghai）。**BM01–BM03 PASS，公开发布 BLOCKED，BM04–BM08 NOT RUN。**

应用仓库 `origin` 为 `https://github.com/viys/sonoff-device-hub.git`。从干净的工作区执行 `git fetch origin`、`git switch poc/p0-b-local` 和 `git pull --ff-only`，确认基线为 `3eff07ec2ac959d0bbd72e741bb8628554f90cee`。B-local 签收仍有效。工作范围依据 [B-market 开发合同](b-market-development-contract.md)。

## 验收结果

| 项目 | 结果 | 证据 |
| --- | --- | --- |
| BM01 规范核对 | PASS | 核对官方指南和 HA 2026.11.0 源码中的自定义链接、GitHub 认证、仓库与 ref、Release 选择、ZIP 写入和安全检查。当前官方稳定 Feed 默认指向 2026.11.3，回归继续使用合同固定的 2026.11.0。品牌和后续可执行扩展政策待确认。 |
| BM02 发布元数据 | PASS | 新增根目录 `hacs.json`，启用 ZIP 并指定文件名，候选发布门槛设为 HA 2026.11.0。Manifest 增加现有 Issues 链接，保留 domain、config flow、英文翻译及中性面板图标。GitHub 仓库公开、有说明、README、Issues 和 Apache-2.0 许可证。 |
| BM03 打包和回归 | PASS | 锁文件安装、类型检查、lint、Chrome 前端测试、Vite 构建和 Python 检查通过。两版候选重复打包哈希一致，通过固定 HA 源码中的 ZIP 与已安装 manifest 检查，并用于独立 HA 的 B-local 生命周期回归。 |
| BM04 公开测试发布 | BLOCKED | 等待所有者确认项目名称及品牌公开使用权、候选提交、两份资产摘要、发布渠道及公开可见性。 |
| BM05–BM08 原生分发验证 | NOT RUN | 等待 B-market.2 单独授权。 |
| 目录收录与可执行扩展管理资格 | NOT RUN | 两项独立于自定义链接验证。当前仓库缺少 topics，HACS action、hassfest、目录品牌检查和正式收录均未执行。 |

BM01 的访问日期、官方条款、固定 Core 提交、源码路径和限制汇总在 [Marketplace 来源核对](../research/b-market.1-marketplace.md)。当前原生 ZIP 安装器会把资产直接解压到集成目录。两个候选都将 manifest 放在 ZIP 根目录。原 B-local 的 `custom_components/<domain>/` 外层包装在固定源码的已安装 manifest 检查中被拒绝。

## 候选与发布映射

| 候选版本 | 本地候选提交 | 拟议 tag | Release 资产名称 | ZIP SHA-256 |
| --- | --- | --- | --- | --- |
| 0.1.0 | `0a60954ee10e34c45ad7ba664fe6a3e9f1d6a1e3` | `0.1.0` | `sonoff_device_hub.zip` | `29c82c390a8dd99064c83258fa68855c0876325d083e67239d5ed3754d4f9ff5` |
| 0.1.1 | `36d4fa273439b5ebb7e6349a751b4b9fe52e82fc` | `0.1.1` | `sonoff_device_hub.zip` | `5d65f6367045ed3683b925aff5239805e96a456d07143035f562de56959da468` |

每个 ZIP 为 16,484 字节，含 10 个文件。根目录包含 `manifest.json`、`LICENSE` 和五个 Python 模块，另有 `translations/en.json`、`frontend/panel.js` 与 `frontend/THIRD_PARTY_LICENSES.md`。根 `hacs.json` 属于发布 tag 对应的 Git 仓库树。打包脚本通过文件白名单排除依赖目录、测试、凭证、HA 配置及 sourcemap，并在源 manifest 版本与拟议 tag 不匹配时拒绝打包。项目许可为 Apache-2.0，内置 Lit、lit-element、lit-html 和 @lit/reactive-element 均携带 BSD-3-Clause 许可。

两个 ZIP 仅 manifest 版本不同。前端模块 SHA-256 均为 `0e14502e54d5d293a7ddedf8f6dd47bc84c76ef44a6cfcac7de47d0158eb37c5`。升级后缓存 URL 中的版本改变，Chrome 读到了新状态版本，对应 HTTP 响应字节与候选一致。候选沿用同一业务代码。

**B-market.2 拟议发布顺序** 在单独授权后，从两个已审核提交依次发布普通、公开的 GitHub Release，先用 Marketplace 安装 0.1.0，再提供 0.1.1 验证更新的发现和安装。两份资产同名，下载 URL 由 tag 区分。版本命名通过 `git check-ref-format` 和固定 Core 的 `is_valid_ref`。调研时远端未发现对应 tag 或 Release。2026.11.0 的自定义仓库选择逻辑会读取所选 ref 的仓库内容与 `hacs.json`，草稿 Release 被过滤。若把启用 `zip_release` 的配置先推入默认分支而没有对应 Release，安装可能找不到资产。保留当前 `master`，待审核时确认发布 ref 与用户可见渠道。实际 GitHub OAuth、下载和更新由 BM05–07 验证。

## 回归环境与结果

- HA Container `2026.11.0`，Linux/amd64，镜像 `docker.io/homeassistant/home-assistant@sha256:c6c1ca9931036bf3a2c4cc088d8db25dfea3b33935a5ecc83c40349462e2f69e`。容器 Python 3.14.10。独立回归容器和配置卷 `sonoff-hub-bmarket1-20261202` 仅绑定 `127.0.0.1:18124`，验证后已清理。
- Windows 构建使用 Python 3.14.0、Node.js 24.13.0、npm 11.6.2，沿用现有锁文件。Chrome 158.0.8127.88。
- P0-B 回归通过首次配置、顺序及并发重复阻止、管理员面板与状态 DTO、普通用户 `unauthorized`、多余字段 `invalid_format`、两次重载、移除与重加、缺少 JS、面板注册后故障回滚、两版重启升级以及卸载持久化、命令与面板消失和无关文件哈希核对。前端独立测试覆盖断线、过期响应和键盘重试。
- 原生 ZIP 检查在无网络容器中调用固定版 Marketplace 解析器、大小和路径校验、已安装 manifest 校验。HA 生命周期回归从候选 ZIP 解压后手动复制到独立实例，原生 Add from link 安装与 Marketplace 卸载留待 B-market.2。

## 复现要点

从候选表对应的提交取源码，可在各自的 Git worktree 中执行下列命令。将 `$v` 设为该 worktree 的 manifest 版本。原始 ZIP 摘要对应此次 Windows 签出的实际输入字节与工具版本。两个候选在同一环境各重复构建并核对 SHA-256。

```powershell
Push-Location frontend
npm.cmd ci --offline --no-audit --no-fund
npm.cmd run typecheck
npm.cmd run lint
npm.cmd run build
npm.cmd test
Pop-Location
python -m compileall -q scripts custom_components
node --check tests/ha/hub-installation.mjs
git diff --check
python scripts/package_marketplace.py $v --output build/b-market.1
python -m zipfile -l "build/b-market.1/$v/sonoff_device_hub.zip"
Get-FileHash "build/b-market.1/$v/sonoff_device_hub.zip"
```

把两个版本目录放在同一个 `build/b-market.1` 下。固定源码校验的反例为原 B-local 0.1.0 ZIP。

```powershell
$root = (Resolve-Path build/b-market.1).Path
$image = 'docker.io/homeassistant/home-assistant@sha256:c6c1ca9931036bf3a2c4cc088d8db25dfea3b33935a5ecc83c40349462e2f69e'
Copy-Item hacs.json,tests/legacy/marketplace_release_candidate_checks.py $root
Copy-Item build/p0-b/sonoff-device-hub-0.1.0-local.zip "$root/b-local-wrapper.zip"
docker run --rm --network none --pull never --mount "type=bind,source=$root,target=/evidence,readonly" --entrypoint python $image /evidence/marketplace_package.py

foreach ($v in '0.1.0','0.1.1') {
  Expand-Archive -LiteralPath "$root/$v/sonoff_device_hub.zip" -DestinationPath "$root/package-$v/custom_components/sonoff_device_hub"
}
$name = 'sonoff-hub-bmarket1-20261202'
"frontend:`nconfig:`n" | Set-Content -Encoding utf8 "$root/configuration.yaml"
docker create --name $name --label sonoff.hub.phase=b-market.1 --pull never --mount "source=$name,target=/config" --publish 127.0.0.1:18124:8123 $image
docker cp "$root/configuration.yaml" "${name}:/config/configuration.yaml"
docker cp "$root/package-0.1.0/custom_components" "${name}:/config/"
docker start $name
$env:HUB_TEST_PHASE = 'b-market.1'
node tests/ha/hub-installation.mjs
docker logs $name
```

## 附件与停止点

- [本地候选 0.1.0](../../build/b-market.1/0.1.0/sonoff_device_hub.zip)、[本地候选 0.1.1](../../build/b-market.1/0.1.1/sonoff_device_hub.zip)
- [前端命令日志](../../build/b-market.1/frontend-checks.log)、[固定 Marketplace 校验日志](../../build/b-market.1/marketplace-package-checks.log)、[HA 回归日志](../../build/b-market.1/ha-local.log)、[容器原始日志](../../build/b-market.1/docker-regression.log)
- [0.1.0 截图](../../build/b-market.1/panel-0.1.0.png)、[0.1.1 截图](../../build/b-market.1/panel-0.1.1.png)、[验收证据 ZIP](../../build/b-market.1/sonoff-device-hub-b-market.1-evidence.zip)

目前停在 BM03。B-market.2 需要对品牌和名称权利、版本与 tag、候选提交、资产及 SHA-256、公开可见性和原生验证环境的明确授权。应用分支仅有本地提交，原有 HA、Extensions、远端分支及 Releases 未修改，C1 未启动。
