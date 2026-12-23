# DSH Turn

作者：刘俊彦（字镇朴）  
版权所有 (C) 2026 刘俊彦（字镇朴）  
许可：GNU Affero General Public License v3.0 或更高版本（AGPL-3.0-or-later），完整条款见 [LICENSE](LICENSE)。

仓库：<https://gitee.com/ljyzp/dsh-turn> · <https://github.com/aiyinduiwoxiao/dsh-turn>

> **尚未发布到 npm**：在 DSH「插件」→「添加插件」里直接填包名 `dsh-turn` 会安装失败，
> 请使用下方「安装与发布状态」里的 Gitee 地址安装。

按住鼠标右键再推滚轮，按“对话轮”前进/后退；默认“半步”会在每轮正文开头也停一次。左键按住约 0.5 秒（或单击后稍等）还会在会话右侧显示可点击的轮次目录。
上栏同时提供一个“目标电梯”：显示当前/目标轮和目标标题，支持输入或悬浮滚轮设定目标，并直接跳到已加载或未加载的轮次。

这是给 DeepSeek Harness Web 客户端用的一个浏览器端插件（Host 侧只是一个空挂载点），
不改 DSH 核心，也没有构建步骤：`lib/client.js` 就是最终产物。
除了轮次手势，它还负责 `?session=` 会话深链接和 `?dsh-turn=` 轮次定位。

## 安装与发布状态

**尚未发布到 npm**：本项目目前没有发布到 npm，所以在插件管理器的「添加插件」里直接输入包名 `dsh-turn` 会安装失败。npm 已不再允许新配置 Authenticator App（TOTP），2FA 只支持 WebAuthn 安全密钥或通行密钥；这对没有硬件密钥、使用 Linux 或旧设备的用户存在使用门槛，相关社区讨论见 [feedback on announced plan to kill TOTP](https://github.com/orgs/community/discussions/174505) 和 [Why is npm getting rid of TOTP as 2FA authentication method?](https://github.com/orgs/community/discussions/178148)，规则见 [About two-factor authentication](https://docs.npmjs.com/about-two-factor-authentication)。npm 也计划在 2027 年 1 月停用可绕过 2FA 的直接发布 token。因此先通过 Gitee 直接分发，等有合适且低门槛的发布方式后再考虑 npm。

主仓库：[Gitee dsh-turn](https://gitee.com/ljyzp/dsh-turn)

在 DSH Web 中安装：左侧「插件」→「添加插件」，填入：

```text
git+https://gitee.com/ljyzp/dsh-turn.git#master
```

安装后启用插件即可。如果希望插件页把新版本识别为可更新，请改用固定到 40 位 commit 的地址（`git+https://gitee.com/ljyzp/dsh-turn.git#<完整 commit>`）；后续可以通过自定义插件索引分发带版本号的新 commit。

开发环境也可以用 `link:` 方式把本包加入 `~/.dsh/profiles/web/package.json` 的依赖与 `dsh.profile.bundles`，再在插件页启用。

## 操作

| 操作 | 行为 |
| --- | --- |
| 普通滚轮 | 保持原生像素滚动，不受影响 |
| 按住右键 + 滚轮向下 | 跳到下一步：默认依次经过轮次起点、该轮正文开头、下一轮起点 |
| 按住右键 + 滚轮向上 | 跳到上一步（反向经过正文开头和轮次起点） |
| 按住右键 + 滚轮期间 | 不弹出右键菜单（需要菜单时用 Ctrl+右键） |
| 目录标题栏“半步” | 开关正文开头的停靠：开启时一轮两步，关闭后一轮一步；保存在浏览器本地 |
| 已在第一轮继续向上 | 滚到会话顶部 |
| 已在最后一轮继续向下 | 滚到会话底部 |
| 单击会话区，等约 0.5 秒 | 打开右侧轮次目录 |
| 按住左键或中键约 0.5 秒 | 打开右侧轮次目录 |
| 首次向上滚动 | 也会直接带出右侧轮次目录 |
| 目录中单击某一轮 | 跳到该轮；目录保持打开 |
| Esc / 点击目录外 / 约 3.2 秒无操作 | 关闭目录 |
| 向上滚动到距顶部约 1.6 屏，滚动停稳后 | 自动点击一次“加载更早”，提前补一页历史 |
| 会话仍在流式输出 | 暂停自动补页；回合结束后恢复 |
| 悬停上栏“目标”数字 + 滚轮 | 目标 ±1，停约 250ms 后前往 |
| 单击上栏目标数字 | 选中编辑；Enter 或失焦后前往，Esc 取消 |
| 目标轮次尚未加载 | 优先驱动右侧轨道的“加载并跳转”，必要时逐页兜底 |
| 左键或中键 + 滚轮 | 不切换轮次，保持原生滚动 |

右键 + 滚轮触发手势时，插件会阻止浏览器右键菜单和 DSH 的文字交互菜单弹出。会话区内按下右键即进入手势准备：在按下右键就触发菜单的平台上，普通右键菜单也会被手势占用；需要右键菜单时按住 Ctrl 再右键（或使用键盘菜单键）。会话区之外的普通右键不受影响。

默认开启的“半步”把每轮分成两个停靠点：轮次起点（有用户/steering 输入时停在该输入行）和
**正文开头**（该轮最后一条可见助手回复，即 `data-chat-flow-kind="assistant-step"` 且
`data-chat-group-part="response"` 的行开头）。没有可见回复的轮次只有轮次起点；
落在正文开头时 HUD 显示“第 N 轮 · 正文”。目录、上栏目标电梯和外部 `goto` 仍定位到
轮次起点，半步只影响按住右键的滚轮手势。切换选项会立即让下一次滚轮重新收集停靠点。
选项保存在浏览器 `localStorage` 的 `dsh-turn:halfStep`（`1` 开 / `0` 关），默认开启。

按住右键滚动时，会话区右侧会短暂显示 `第 N 轮`（会话内绝对轮次号）；目录打开时 HUD 让位给目录。
所有跳转（手势、目录、目标电梯、外部 API）都是**直接设置 `scrollTop`**，不做 smooth 滚动；
未加载目标先由 DSH 加载，落地后同样直接到达，和 DSH 自带右侧轮次选择器的观感一致。
滚轮增量同时兼容 Chrome 的像素模式、Firefox 的行模式（`DOM_DELTA_LINE`）和触控板的小增量。

目录显示在“内容宽度调整线”右侧，宽度随窗口自适应；窗口较窄时使用紧凑样式，标题仍可读但会截断。
高度上限对齐到用户输入框上方并留 8px，不再固定 520px；轮次多时目录内部滚动，不会压住输入区。
目录中的当前轮会随滚动高亮，并自动滚到可见位置。目录的触发面覆盖工具行/按钮等非输入区域，
鼠标停在按钮上向上滚也能带出目录；**按住右键 + 滚轮的手势也可以从工具行/按钮起手**，
只有输入区和宽度调整手柄被排除。

目录可以连续点击多轮：窗口的 capture `blur` 也会收到按钮等子元素失焦，旧逻辑误把
“第一行按钮失焦”当成窗口失焦而关闭目录；现在只处理 `event.target === window`。行点击
同时使用事件委托和 pointerup 坐标兜底，行被重渲染替换也不会丢第二下。

真实浏览器里 pointer/wheel 的 `event.target` 可能是盖在会话上的全局覆盖层；插件会用
`document.elementsFromPoint(event.clientX, event.clientY)` 穿透覆盖层，按指针位置找到真正的
`[data-conversation-scroll]`。右侧边栏/多个会话同时存在时也不会拿错卷轴。

历史分页也做了提前量：距顶部约 1.6 屏、且滚动停稳约 180ms（或触发 `scrollend`）时，
自动点一次“加载更早”，每次只加载一页并冷却约 900ms。冷却后如果仍停在阈值内，会主动
再检查一次并继续补页，最多连续 3 页（`OLDER_FOLLOWUP_LIMIT`），避免快速滚到顶部后因为
没有新的 scroll 事件而卡住；离开阈值后计数重置。空闲会话中，按住右键的手势期间也会在滚动停稳后补页；
如果 DSH 在加载时重渲染卷轴节点，下一次滚轮会重新绑定到当前卷轴，同一次按住不会中断。
流式回合中不自动补页（见下一段）。页面打开时如果会话恢复在靠近顶部的位置，也会在约 1.2 秒后补一页。
加载或流式内容导致 DOM 变动时，手势会丢弃缓存的轮次锚点并重新收集，避免滚到已卸载的旧行。

**活动会话为什么暂停自动补页**：DSH 的 `loadEarlier` 会调用 `beginPaging()` / `pauseFollowing()`，
流式回合仍在提交内容时，`contentCommitted()` / `preserve()` 会反复把第一个 paging 锚点拉回原位。
如果在流式输出期间自动加载更早历史，`scrollTop` 会被这个锚点钉死，滚轮上下都不动。
插件用 running 行（`[class*="_running"]`）或“停止生成”按钮识别流式回合，期间不自动补页；
回合结束后下一次滚动/目录打开会恢复自动补页。

**同一次按住加载后为什么能继续**：DSH 在 scroller 的 capture 阶段监听 wheel/pointerdown，
收到后调用 `stopPreserving()` 释放 paging 锚点。插件只 `preventDefault()` 阻止原生像素滚动，
**不调用 `stopPropagation()`**，让 DSH 仍然收到 reader intent；如果截断事件，加载后的锚点会一直
把 scrollTop 拉回去，同一次按住就会上下都锁死。

## 上栏目标电梯

上栏“对话 / 轨迹 / 工具统计”右侧会显示当前轮 / 目标轮和目标标题。标题在框内右侧，
字号比原来更大；目标未加载时先显示 `第 N 轮`，加载落地后自动补成轮次标题（标题来源
仍是右侧对话目录/已加载轮次）。

- **目标输入**：单击数字进入选中/编辑，Enter 或失焦后前往，Esc 还原；失焦有约 150ms 缓冲。
- **悬浮滚轮**：指针停在目标数字上直接滚轮，不按左键；一格一轮，停约 250ms 后前往。
- **直达**：已加载目标直接设置到该轮，不做平滑滚动；未加载目标优先点击 DSH 右侧轨道中对应的
  “加载并跳转到第 N 轮”mark，让 DSH 自己按需加载并落地；轨道不可用时逐页兜底（最多 20 页）。
- **视觉**：上栏是带方向箭头、进度条的目标面板；目标与当前相差 ≥10 轮时出现火箭标记，
  跳转中箭头/进度条有轻微动画，且尊重 `prefers-reduced-motion`。

## 外部跳转接口

插件负责两件事：`?session=<id>` 打开会话，`?dsh-turn=N` 定位轮次；只到“轮”，不到 step/工具。
当前会话变化时会把 `?session=` 同步回地址栏；其他查询参数（包括 `dsh-turn`、`dsh-seq`）保留。

```js
// 1) 直接调用
window.__DSH_TURN__.goto(5);

// 2) CustomEvent（同页面脚本 / 开发者工具）
window.dispatchEvent(new CustomEvent("dsh-turn:goto", {
  detail: { turn: 5 }
}));

// 3) 同源页面或 opener 发送 postMessage
window.postMessage({ type: "dsh-turn:goto", turn: 5 }, location.origin);
```

- URL 参数：`?session=<id>&dsh-turn=5`，先等会话切过去，再等卷轴出现并跳轮；
- 可选 `&dsh-seq=240`：先让目标会话 `loadThrough(240)` 精确加载，再跳轮，避免旧轮被迫加载整段历史；
- 也支持 `#dsh-turn=5`；`?session=` 只会从查询参数读取；
- 状态：有 `?session=` 时，`window.__DSH_TURN_SESSION__` 暴露 `{ target, current, ready, at }`；
- 状态事件：`dsh-turn:state`，`detail = { turn, currentTurn, status, at }`，`status` 为 `requested` / `arrived`；
- `window.__DSH_TURN__.currentTurn()` 返回当前阅读轮，`targetTurn()` 返回目标轮，`jumping()` 返回是否在跳转中；
- `window.__DSH_TURN__.halfStep()` 返回半步开关，`setHalfStep(true/false)` 修改并持久化它；
- `postMessage` 只接受同一窗口、同源或 `window.opener` 发来的消息，其他来源忽略；
- 地址栏同步只写 `session`，不会删除 `dsh-turn`、`dsh-seq` 或其他查询参数。
- **兼容旧名称**：`window.__DSH_JUMP__`、`window.__DSH_JUMP_SESSION__`、`window.__DSH_JUMP_DEBUG__` 仍作为上方对应对象的别名暴露；事件与 `postMessage` 同时接受 `dsh-jump:goto`，状态事件也同时派发 `dsh-jump:state`。新代码请使用 `__DSH_TURN__*` 与 `dsh-turn:*`。内部 CSS 类名和 data 属性已改为 `dsh-turn-*` / `data-dsh-turn-*`，如需沿用旧选择器请同步更新。

## 加载期间的滚动

“加载更早”进行中，浏览器/DSH 可能把这段时间的滚轮输入先缓冲，等历史内容提交后再一起应用；
表现可能像加载完成后自动跳到新载入的某一轮。等“加载中”结束再滚就不会有这种合并感；
如果只是快速继续上滚，通常不会注意到。插件不会重放或伪造这些输入，只是在阈值处自动点一次
“加载更早”；输入缓冲和加载后的锚点补偿属于浏览器/DSH 行为。

如果加载后直接落到顶部、没有经过“接近”阈值的滚动过程，插件会在冷却结束后主动补一次检查，
所以不会因为缺少 scroll 事件而停在按钮前；连续最多自动补 3 页。

按住右键开始滚动后，插件会清空已有选区并临时禁用会话区文字选择（`data-dsh-turn-gesture`），
松开右键即恢复；左键普通拖动选择文本不会触发目录（移动超过 8px 会取消点击计时）。

## 右侧轨道

右侧原有的轮次导航轨道默认**保留**；只有目录展开时临时隐藏，目录关闭后立即恢复。
原生竖向滚动条不受影响。旧版里让它消失的原因是永久生效的
`nav[aria-label="轮次导航"] { display:none !important; }`，这条规则已经移除。

## 为什么需要插件

“按住右键 + 滚轮”和“延迟打开目录”都是交互逻辑，纯 CSS 做不到；DSH Web 也没有内置的“自定义 JS”入口。
实现方式有两种：

1. 浏览器用户脚本（Tampermonkey 等）——不用装 DSH 插件，但只对装了脚本管理器的浏览器生效；
2. DSH 客户端插件——跟随 profile，所有浏览器打开 Web UI 都能用，也能被插件管理器启停。

本目录是第 2 种：

- `lib/index.js`：Host 侧空入口，只负责让 `dsh.client` 出现在模块图里；
- `lib/client.js`：浏览器侧手势、半步停靠、HUD、轮次目录、选区处理，以及目录展开时让位轨道的 CSS；
- 外部接口：`window.__DSH_TURN__`、`dsh-turn:goto` 事件、`postMessage`、`?dsh-turn=`；
- `cordis.patch.yml`：作为 bundle 被 profile 引用时插入 Host 入口。

## 现在的形式

- **形态**：一个 DSH Web 客户端插件（Host 侧空入口 + 浏览器 bundle），没有构建步骤，
  `lib/client.js` 就是最终产物。
- **装载**：profile 的 `link:` 依赖 + `dsh.profile.bundles`，Web 插件页可启停；
  改动通过 HMR 生效，刷新页面加载最新 bundle。
- **不碰核心**：不注册 Host 服务/工具/模型可见能力，只在浏览器里监听事件、注入少量 CSS 和节点。
- **浏览器侧组件**：
  - 轮次手势：按住右键 + 滚轮，兼容像素/行模式，维护轮次锚点；
  - 半步停靠：默认在每轮正文开头多停一次，目录标题栏可开关并持久化；
  - 右侧轮次目录：首次上滚/单击/按住打开，当前轮高亮，点击跳转；
  多行连续点击，窗口 blur 与子元素 blur 已区分；
- 上栏目标电梯：当前/目标/标题、输入编辑、悬浮滚轮、DSH 轨道直达；
  - HUD：显示绝对轮次号；
  - 右侧轨道：默认恢复显示，目录展开时临时隐藏；
  - 选区拦截：手势期间清空并临时禁用文字选择；
  - 历史提前加载：距顶部 1.6 屏、180ms/`scrollend`、900ms 冷却，流式回合暂停；
  - 覆盖层/多卷轴解析，以及加载重渲染后的卷轴重绑定；
  - 有界调试缓冲 `window.__DSH_TURN_DEBUG__`。
- **可调常量**：都在 `lib/client.js` 顶部（阈值、延迟、冷却、HUD 时长等）。

## 已知边界

- **目录仍只列已加载轮次**：目录和手势按 DOM 中已存在的 `[data-chat-turn]` 行工作；尚未载入的
  更早历史仍通过对话顶部的“加载更早”进入。上栏目标不在此限：未加载目标会优先驱动右侧轨道
  的“加载并跳转”，必要时逐页兜底（最多 20 页）。
- **未加载目标的标题**：轨道/已加载轮次还没提供标题时先显示 `第 N 轮`，加载落地后自动补标题。
- **目标直达依赖轨道内部结构**：优先匹配 `nav[aria-label="轮次导航"]` 里的虚拟 mark 和 aria 文案；
  DSH 改动轨道结构时会退回逐页加载。上栏目标条依赖 `.wSkVaW_header` 的几个类名，布局改版需同步。
- **当前轮**按视口阅读线计算；同时存在多个会话卷轴时，选最近操作/可见的那个。
- **依赖 DSH 的稳定 DOM 标记**：`[data-conversation-scroll]`、`[data-chat-turn]`、
  `data-chat-flow-kind`，以及右侧宽度调整线的 `[data-side="right"]`。这些标记变化时需要同步更新插件。
- **轨道/目录的 aria-label**：目前匹配中文“轮次导航”和英文“Turn navigation”；新增语言时需要补选择器。
- **只有一个本地选项**：滚轮“半步”开关保存在浏览器 `localStorage` 的 `dsh-turn:halfStep`
  （默认开启，也可用目录标题栏按钮或 `window.__DSH_TURN__.setHalfStep()` 切换）；延迟、阈值、
  是否自动隐藏目录仍写在 `lib/client.js` 顶部。目录、目标电梯和外部跳转始终落到轮次起点。

## 活动会话观察

在正在流式输出的活动会话里实测：按住右键上滚会离开尾部，DSH 的跟随逻辑停止下拉；
新内容继续增长时阅读位置保持在目标轮，目录的当前轮高亮也保持正确。松开后目录约 3.2 秒淡出，轨道恢复。

## 诊断

插件保留最近 200 条 pointerdown / wheel / step / load / disarm 事件到
`window.__DSH_TURN_DEBUG__`，只含元素 tag/class 和 scrollTop/轮次，不含消息内容。
如果真实 Firefox 里仍复现，刷新后重试一次，在 DevTools Console 执行
`copy(JSON.stringify(window.__DSH_TURN_DEBUG__))`，把结果发回来即可定位问题。

## 许可证

Copyright (C) 2026 刘俊彦（字镇朴）

本项目以 GNU Affero General Public License v3.0 或更高版本（`AGPL-3.0-or-later`）发布，完整条款见 [LICENSE](LICENSE)。

本项目是面向 DeepSeek Harness（DSH）的独立插件，与 DeepSeek 官方无关；DSH 以 MIT 许可证发布，相关声明见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。
