# 抖音运营工作台 · dsh-yuanmu-douyin-workbench

一个 [DeepSeek Harness（DSH）](https://github.com/deepseek-ai) 插件：在侧边栏加一个「抖音运营」面板，基于本机的 [`douyin-open-cli`](https://lf-aihub.douyinpic.com/obj/developer/douyin-open-cli/douyin-open-cli-installation-guide.md) 和 [huashu-douyin-kit](https://github.com/alchaincyf/huashu-douyin-kit) skill，把抖音开放平台的只读数据和 AI 会话任务装进 GUI。

![icon](icon.svg)

## 功能

- **扫码登录**：面板内生成登录二维码 → 扫完点「检查登录」，与终端 `douyin-open-cli auth login` 共享同一登录态。
- **我的作品**：最近 30 条的赞 / 评 / 藏 / 享四项互动与汇总；每条可看「文稿」（口播逐字稿）、发起「单条复盘」。
- **我的收藏**：最近 30 条，带作者与互动数据。
- **百宝箱**：作品复盘、拆解爆款、关键词热点、对标账号、今日抖音、发布助手。点卡片自动开一个「抖音·XX」会话并下发任务提示词，交给 huashu-douyin-kit 执行，完成后自动跳转到该会话。
- **网页补位（内置）**：CLI 被抖音收回了搜索/评论/他人作品能力，本插件自带补位层——用本机 Edge/Chrome（独立配置目录，不影响日常浏览器）通过 CDP 注入 huashu-douyin-kit 的 `douyin_web.js`，在你的登录态里执行搜索 / 作品详情+高赞评论 / 主页作品。首次点「打开抖音网页登录」扫码一次即可。
- **热点搜索**：输入关键词，直接拉近 7/30 天按赞排序的真实结果（赞/评/藏/享），保存为 JSON；一键「交给 AI 聚类成简报」或对单条「拆解」，会话拿到的是真实数据文件而不是自己去搜。

## 安装

### 前置依赖

1. 安装 [抖音开放 CLI](https://lf-aihub.douyinpic.com/obj/developer/douyin-open-cli/douyin-open-cli-installation-guide.md)（Windows 用 `install.ps1`），并在终端 `douyin-open-cli auth login` 扫码登录一次（之后可在面板内重新登录）。
2. 安装 [huashu-douyin-kit](https://github.com/alchaincyf/huashu-douyin-kit) skill 到 `~/.agents/skills/`（百宝箱会话靠它干活）。

### 安装插件

在 DSH 的会话里说：

```text
把 https://github.com/yuanmu8/dsh-yuanmu-douyin-workbench 克隆下来，用 plugin_manager install_bundle 安装 <克隆目录>
```

或手动：克隆本仓库，然后在 DSH 的 **Plugins → Add plugin** 选择克隆目录。

**没装 douyin-open-cli 也没关系**：打开侧边栏「抖音运营」面板，会看到「一键安装 douyin-open-cli」按钮。点击后插件执行官方安装指南中的同一安装命令（SHA256 校验、事务式安装、写入用户 PATH），完成后自动重新探测，直接进入扫码登录。也可按[官方指南](https://lf-aihub.douyinpic.com/obj/developer/douyin-open-cli/douyin-open-cli-installation-guide.md)手动安装。

### 配置

在插件的 patch 中可改：

| 字段 | 默认 | 说明 |
|---|---|---|
| `workDir` | `~/.dsh-yuanmu/douyin-workbench`（自动创建） | 百宝箱会话的工作目录；网页补位的浏览器配置在 `browser-profile/`、抓取数据在 `douyin-web/`；配置的路径在本机不存在时自动回退到默认值 |
| `cliPath` | `%LOCALAPPDATA%\douyin-open-cli\bin\douyin-open-cli.exe`，回退 PATH | `douyin-open-cli` 可执行文件路径 |
| `browserPath` | 自动查找 Edge / Chrome | 网页补位用的浏览器可执行文件路径 |

## 限制与边界

- **只读**：插件不调用任何抖音写接口；不发布、不评论、不点赞。「发布助手」停在投稿前一步等确认。
- CLI 目前只开放「自己的作品、自己作品的文稿、收藏夹」，没有播放量、完播率、涨粉。
- 拆解 / 热点 / 对标 / 今日抖音需要会话具备浏览器能力（网页补位）或火山方舟 key（视频理解），由会话里的 skill 判断并提示，缺什么会直说。
- 拆解他人作品仅供学习分析，不做批量下载、搬运或二次发布。

## 目录结构

```text
dsh-yuanmu-douyin-workbench/
├── package.json        # DSH bundle + client 清单
├── cordis.patch.yml    # 插件行声明与默认配置
├── index.js            # Host 侧：webServer 路由 + CLI 封装 + 会话编排 + 网页补位取数
├── lib/web.js          # 零依赖 CDP 客户端：启动 Edge/Chrome、注入 douyin_web.js、执行 __dyk.*
├── client.js           # Client 侧：侧边栏面板 React 组件（无 JSX，纯 createElement）
├── locale/             # zh / en 显示元数据
├── docs/DETAIL.md      # 插件详情页
├── icon.svg            # 原创图标
└── smoke.mjs           # Host 侧冒烟测试（node smoke.mjs）
```

## License

MIT
