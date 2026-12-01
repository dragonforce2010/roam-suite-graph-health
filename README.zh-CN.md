> **Superseded by [Roam Suite: Graph Doctor](https://github.com/dragonforce2010/roam-suite-graph-doctor)** — a health score and preview-and-undo fixes. This v0.1 extension is no longer developed.
>
> **已由 [Roam Suite: Graph Doctor](https://github.com/dragonforce2010/roam-suite-graph-doctor) 取代**，本 v0.1 扩展不再维护。

# Roam Suite: Graph Health

**[Roam Research](https://roamresearch.com) 图谱的只读体检：找出失效的块引用、指向已不存在页面的链接，以及仍被引用的空页面。移植自一个 Logseq 插件。**

![Graph Health：扫描结果](docs/media/hero.webp)

**▶ 在 YouTube 观看 2 分 40 秒演示视频**（本扩展从 1:55 开始）：[https://youtu.be/ux15_PK0hUc?t=115](https://youtu.be/ux15_PK0hUc?t=115)

[![Roam Suite 演示视频](docs/media/video-thumbnail.webp)](https://youtu.be/ux15_PK0hUc?t=115)

[English](README.md)

## 亮点

- **发现悄悄坏掉的地方。** 源块已删除的 `((块引用))`、指向不存在页面的引用、被引用但没有内容的页面。
- **从不修改图谱。** 只读、报告并链接到源头，不创建、不删除、不合并——修不修由你决定。
- **理解 Roam。** 忽略代码块和行内代码；只被当作 `#标签` 使用的页面（标签本来就是空的）、属性页（`Status::`）和 Roam 自带页面（`TODO`、`DONE`、`embed`、`query` 等）都不会报告；可跳过日记页。
- **可分享的报告。** 结果可下载为 JSON。
- **中英文界面。**

## 安装

1. 在 Roam 左侧栏打开 **Roam Depot**。
2. 搜索 **Roam Suite: Graph Health**，点击 **Install**。
3. 按 `Cmd/Ctrl + P`，运行 **[Roam Suite] Graph health: read-only scan**（图谱体检：只读扫描）。

## 使用

![扫描、筛选并打开结果](docs/media/scan.gif)

1. 打开 **图谱体检：只读扫描**。
2. 可选：在 **忽略页面** 中每行写一个要跳过的页面——精确标题，或以 `*` 结尾的前缀（如 `Archive/*`）。勾选 **忽略日记页** 跳过日记，勾选 **包含孤立候选** 同时列出完全没有链接的页面。
3. 点击 **开始扫描**。大图谱会显示进度，**取消** 随时停止。
4. 用 **结果类型** 筛选。每条结果都有说明，并链接到需要处理的块或页面。
5. **下载 JSON 报告** 保存结果。

| 结果类型 | 含义 |
| --- | --- |
| 失效块引用 | `((uid))` 指向的块已不存在（或你无权查看） |
| 未找到页面 | 引用的标题没有对应页面 |
| 空被引页面 | 被别处 `[[链接]]` 的页面没有非空块——也可能是有意的索引页 |
| 孤立候选 | 没有任何进出链接的页面——不一定是错，只是值得看看 |

## 写入了什么

不写入任何内容。报告是下载文件；设置（忽略规则）保存在扩展自己的设置里。

## 致谢

改编自 JUDESTRAHM 的 [logseq-link-health](https://github.com/JUDESTRAHM/logseq-link-health)（MIT，声明见 `licenses/`）。设计参考了 [logseq-graph-analysis](https://github.com/trashhalo/logseq-graph-analysis) 和 [logseq-plugin-orphan-cleaner](https://github.com/geirsagberg/logseq-plugin-orphan-cleaner) 的思路，未使用其代码。

**Roam Suite** 系列：[Navigation](https://github.com/dragonforce2010/roam-suite-navigation) · [Knowledge](https://github.com/dragonforce2010/roam-suite-knowledge) · [Tasks](https://github.com/dragonforce2010/roam-suite-tasks) · [Metrics](https://github.com/dragonforce2010/roam-suite-metrics) · [Graph Health](https://github.com/dragonforce2010/roam-suite-graph-health) · [Audio](https://github.com/dragonforce2010/roam-suite-audio)

## 从源码构建

Roam Depot 会运行仓库根目录的 `build.sh`，从 `source/` 构建 `extension.js`（未压缩）。本地复现：

```bash
./build.sh
shasum -a 256 extension.js   # 与 build.json 中的 sha256 一致
```
