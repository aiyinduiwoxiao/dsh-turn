/*
 * DSH Turn / index.js
 * Copyright (C) 2026 刘俊彦（字镇朴）
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * 本文件是 DSH Turn 的一部分。
 * DSH Turn 是自由软件：你可以再分发之和/或依照自由软件基金会发布的
 * GNU Affero 通用公共许可证修改之，无论是版本 3 许可证，还是（按你的决定）
 * 任何以后版本。
 *
 * 发布 DSH Turn 是希望它能有用，但是并无保障；甚至连可销售和符合某个
 * 特定目的都不保证。请参看 GNU Affero 通用公共许可证，了解详情。
 *
 * 你应该随程序获得一份 GNU Affero 通用公共许可证的复本。如果没有，请看
 * LICENSE 或 <https://www.gnu.org/licenses/>。
 *
 * 正式许可证文本以 LICENSE 中的英文 GNU AGPL 为准。
 */
/**
 * Host half: this plugin is intentionally browser-only.
 *
 * The Web client module system scans every enabled Loader entry for a package
 * that declares `dsh.client`, so this empty entry is the mount point that
 * makes lib/client.js part of the page's boot graph. All behaviour lives in
 * the browser half; no Host service, tool, or model-facing surface is added.
 */
export function apply() {}
