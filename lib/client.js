/*
 * DSH Turn / client.js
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
window.__ModuleLoader__.load({
  id: "dsh-turn",
  factory: (require) => {
    var module = { exports: {} };
    var exports = module.exports;

    const STYLE_ID = "dsh-turn/styles";
    const TOC_CLASS = "dsh-turn-toc";
    const TARGET_CLASS = "dsh-turn-target";
    const TARGET_HOVER_GO_MS = 250;  // 悬浮滚轮停下多久后前往
    const TARGET_BLUR_GO_MS = 150;   // 输入失焦后前往的缓冲
    const STEP_THRESHOLD = 42;       // 像素模式下的一格滚轮
    const GESTURE_IDLE_MS = 700;     // 连续手势内保留游标
    const TOC_DELAY_MS = 500;        // 按住左键多久后显示目录
    const TOC_IDLE_MS = 3200;        // 目录无操作后淡出
    const TOC_MOVE_CANCEL_PX = 8;    // 按住后移动超过此距离视为拖选，不弹目录
    const OLDER_PREFETCH_VIEWPORTS = 1.6; // 距顶部多少屏时提前加载更早历史
    const OLDER_LOADING_MS = 900;    // 一次加载后的冷却，避免连点
    const OLDER_FOLLOWUP_LIMIT = 3;  // 停在同一位置时最多自动连补几页
    const HALF_STEP_STORAGE_KEY = "dsh-turn:halfStep"; // 滚轮是否在每轮正文开头也停一次
    const SKIM_STORAGE_KEY = "dsh-turn:skim"; // 滚轮是否在正文内逐页速览
    const SKIM_OVERLAP_STORAGE_KEY = "dsh-turn:skimOverlap"; // 正文逐页速览时保留上一页末尾的行数
    const SKIM_OVERLAP_MAX = 99;
    const PAGE_TOP_GAP = 12;         // 翻页落点相对正文/行顶部的留白，与半步一致
    const BODY_MEDIA_SELECTOR = "img, video, iframe, canvas, embed, object, math, hr, svg";

    // 右侧轮次轨道默认保留；只在目录展开时临时让位。
    const CSS = `
      body[data-dsh-turn-toc] nav[aria-label="轮次导航"],
      body[data-dsh-turn-toc] nav[aria-label="Turn navigation"] {
        visibility: hidden !important;
        pointer-events: none !important;
      }

      .dsh-turn-toc {
        position: fixed;
        z-index: 2147482500;
        display: flex;
        flex-direction: column;
        box-sizing: border-box;
        padding: 6px;
        border: 0.5px solid var(--dsw-alias-border-l2, rgba(255, 255, 255, 0.12));
        border-radius: var(--dsw-radius-lg, 12px);
        background: color-mix(in srgb, var(--dsw-alias-bg-layer-1, #1b1b1f) 92%, transparent);
        box-shadow: var(--dsw-elevation-panel, 0 8px 28px rgba(0, 0, 0, 0.36));
        backdrop-filter: blur(10px);
        color: var(--dsw-alias-label-secondary, #c9c9cf);
        font-family: var(--dsw-font-family, system-ui, -apple-system, "Segoe UI", sans-serif);
        font-size: var(--dsh-content-font-size, 14px);
        line-height: 1.4;
        opacity: 0;
        transform: translateX(-6px);
        pointer-events: none;
        overflow: hidden;
        transition: opacity 0.12s ease, transform 0.12s ease;
      }

      .dsh-turn-toc[data-visible] {
        opacity: 1;
        transform: translateX(0);
        pointer-events: auto;
      }

      .dsh-turn-toc-controls {
        display: flex;
        flex: none;
        flex-direction: row;
        flex-wrap: nowrap;
        align-items: center;
        gap: 4px;
        min-width: 0;
        padding: 2px 6px 6px;
        user-select: none;
      }

      .dsh-turn-toc-toggles {
        display: inline-flex;
        flex: none;
        align-items: center;
        gap: 4px;
      }

      .dsh-turn-toc-option {
        box-sizing: border-box;
        flex: none;
        margin: 0;
        padding: 0 3px;
        border: 0.5px solid var(--dsw-alias-border-l2, rgba(255, 255, 255, 0.12));
        border-radius: 999px;
        background: transparent;
        color: var(--dsw-alias-label-caption, #77777f);
        font: inherit;
        font-size: var(--dsh-content-font-size, 14px);
        line-height: 1.4;
        cursor: pointer;
      }

      .dsh-turn-toc-option:hover {
        border-color: var(--dsw-alias-border-l1, rgba(255, 255, 255, 0.2));
        background: var(--dsw-alias-interactive-bg-hover, rgba(255, 255, 255, 0.06));
        color: var(--dsw-alias-label-primary, #f2f2f4);
      }

      .dsh-turn-toc-option[aria-pressed="true"] {
        border-color: color-mix(in srgb, var(--dsw-alias-state-business-primary, #4f7cff) 55%, transparent);
        background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #4f7cff) 14%, transparent);
        color: var(--dsw-alias-state-business-primary, #4f7cff);
      }

      .dsh-turn-toc-option:focus-visible {
        outline: 2px solid var(--dsw-alias-state-business-primary, #4f7cff);
        outline-offset: 1px;
      }

      .dsh-turn-toc-overlap {
        display: inline-flex;
        flex: none;
        align-items: center;
        gap: 2px;
        color: var(--dsw-alias-label-caption, #77777f);
        font-size: var(--dsh-content-font-size, 14px);
        line-height: 1.4;
        white-space: nowrap;
        cursor: pointer;
      }

      .dsh-turn-toc-overlap input {
        box-sizing: border-box;
        width: 3.2ch;
        height: 1.7em;
        margin: 0;
        padding: 0 2px;
        border: 0.5px solid var(--dsw-alias-border-l2, rgba(255, 255, 255, 0.12));
        border-radius: 4px;
        outline: none;
        background: transparent;
        color: var(--dsw-alias-label-secondary, #c9c9cf);
        font: inherit;
        font-size: var(--dsh-content-font-size, 14px);
        line-height: 1.4;
        text-align: center;
        font-variant-numeric: tabular-nums;
        appearance: textfield;
        -moz-appearance: textfield;
      }

      .dsh-turn-toc-overlap input::-webkit-inner-spin-button,
      .dsh-turn-toc-overlap input::-webkit-outer-spin-button {
        margin: 0;
        -webkit-appearance: none;
      }

      .dsh-turn-toc-overlap input:focus-visible {
        outline: 2px solid var(--dsw-alias-state-business-primary, #4f7cff);
        outline-offset: 1px;
      }

      .dsh-turn-toc[data-controls^="tight"] {
        padding: 6px 4px;
      }

      .dsh-turn-toc[data-controls^="tight"] .dsh-turn-toc-controls {
        gap: 1px;
        padding: 2px 2px 6px;
      }

      .dsh-turn-toc[data-controls^="tight"] .dsh-turn-toc-toggles {
        gap: 1px;
      }

      .dsh-turn-toc[data-controls^="tight"] .dsh-turn-toc-option {
        padding: 0 1px;
      }

      .dsh-turn-toc[data-controls^="tight"] .dsh-turn-toc-overlap {
        gap: 1px;
      }

      .dsh-turn-toc[data-controls^="tight"] .dsh-turn-toc-overlap input {
        width: 2.8ch;
      }

      .dsh-turn-toc[data-controls="tight-no-label"] .dsh-turn-toc-overlap-text,
      .dsh-turn-toc[data-controls="tight-input-only"] .dsh-turn-toc-overlap-text,
      .dsh-turn-toc[data-controls="tight-input-only"] .dsh-turn-toc-overlap-unit {
        display: none;
      }

      .dsh-turn-toc[data-controls="wrap"] .dsh-turn-toc-controls {
        flex-wrap: wrap;
        row-gap: 4px;
      }

      .dsh-turn-toc-list {
        display: flex;
        flex: 1 1 auto;
        flex-direction: column;
        gap: 1px;
        min-height: 0;
        overflow-y: auto;
        overscroll-behavior: contain;
        scrollbar-width: thin;
      }

      .dsh-turn-toc-row {
        box-sizing: border-box;
        display: flex;
        align-items: flex-start;
        gap: 6px;
        width: 100%;
        min-height: 26px;
        margin: 0;
        padding: 4px 6px;
        border: 0;
        border-radius: 6px;
        background: transparent;
        color: var(--dsw-alias-label-secondary, #c9c9cf);
        text-align: left;
        font: inherit;
        font-size: var(--dsh-content-font-size, 14px);
        line-height: 1.4;
        cursor: pointer;
        user-select: none;
      }

      .dsh-turn-toc-row:hover {
        background: var(--dsw-alias-interactive-bg-hover, rgba(255, 255, 255, 0.06));
        color: var(--dsw-alias-label-primary, #f2f2f4);
      }

      .dsh-turn-toc-row[data-active] {
        background: var(--dsw-alias-interactive-bg-active, rgba(79, 124, 255, 0.14));
        background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #4f7cff) 14%, transparent);
        color: var(--dsw-alias-label-primary, #f2f2f4);
      }

      .dsh-turn-toc-num {
        flex: none;
        min-width: 18px;
        color: var(--dsw-alias-label-caption, #77777f);
        font-family: var(--ds-font-family-code, ui-monospace, monospace);
        font-size: var(--dsh-content-font-size, 14px);
        line-height: 1.4;
        font-variant-numeric: tabular-nums;
        text-align: right;
      }

      .dsh-turn-toc-row[data-active] .dsh-turn-toc-num {
        color: var(--dsw-alias-state-business-primary, #4f7cff);
      }

      .dsh-turn-toc-title {
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .dsh-turn-toc-empty {
        padding: 8px 6px;
        color: var(--dsw-alias-label-tertiary, #9a9aa2);
        font-size: var(--dsh-content-font-size, 14px);
        line-height: 1.4;
      }

      .dsh-turn-toc[data-compact] .dsh-turn-toc-row {
        gap: 4px;
        padding: 4px;
      }

      body[data-dsh-turn-toc] .dsh-turn-toc-row:focus-visible {
        outline: 1px solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary, #4f7cff));
        outline-offset: -1px;
      }

      [data-dsh-turn-gesture] {
        user-select: none !important;
        -webkit-user-select: none !important;
      }

      [data-dsh-turn-gesture] ::selection {
        background: transparent;
      }

      @media (prefers-reduced-motion: reduce) {
        .dsh-turn-toc,
        .dsh-turn-target,
        .dsh-turn-target-shaft > i {
          transition: none;
        }
        .dsh-turn-target[data-jumping] .dsh-turn-target-dir,
        .dsh-turn-target[data-jumping] .dsh-turn-target-shaft > i {
          animation: none;
        }
      }

      
      .dsh-turn-target {
        position: fixed;
        z-index: 2147482600;
        display: block;
        box-sizing: border-box;
        height: 36px;
        padding: 0 16px 0 0;
        border: 0;
        border-radius: 0;
        background: transparent;
        box-shadow: none;
        backdrop-filter: none;
        color: var(--dsw-alias-label-secondary, #c9c9cf);
        font-family: var(--dsw-font-family, system-ui, -apple-system, "Segoe UI", sans-serif);
        font-variant-numeric: tabular-nums;
        opacity: 0;
        transform: translateY(-4px);
        pointer-events: none;
        overflow: visible;
        transition: opacity 0.16s ease, transform 0.16s ease, width 0.16s ease;
      }

      .dsh-turn-target[data-visible] {
        opacity: 1;
        transform: translateY(0);
        pointer-events: none;
      }

      .dsh-turn-target[data-visible] .dsh-turn-target-main {
        pointer-events: auto;
      }

      .dsh-turn-target-main {
        position: absolute;
        top: 0;
        right: calc(100% + var(--jump-main-gap, 14px));
        display: flex;
        align-items: baseline;
        gap: 7px;
        min-width: 0;
        white-space: nowrap;
      }

      .dsh-turn-target-current,
      .dsh-turn-target-target {
        display: inline-flex;
        align-items: baseline;
        gap: 4px;
        min-width: 0;
      }

      .dsh-turn-target-num {
        color: var(--dsw-alias-label-primary, #f0f0f2);
        font-size: var(--jump-number-size, 32px);
        font-weight: 650;
        line-height: 1;
        letter-spacing: -0.03em;
      }

      .dsh-turn-target-slash {
        color: var(--dsw-alias-label-caption, #77777f);
        font-size: var(--jump-slash-size, 26px);
        line-height: 1;
      }

      .dsh-turn-target-input {
        box-sizing: border-box;
        width: 3.1ch;
        min-width: 2.1ch;
        height: calc(var(--jump-number-size, 32px) + 2px);
        margin: 0;
        padding: 0 1px 1px;
        border: 0;
        border-bottom: 1px solid transparent;
        border-radius: 3px;
        outline: none;
        background: transparent;
        color: var(--dsw-alias-label-primary, #f0f0f2);
        font: inherit;
        font-size: var(--jump-number-size, 32px);
        font-weight: 650;
        line-height: 1;
        letter-spacing: -0.03em;
        text-align: center;
        font-variant-numeric: tabular-nums;
        cursor: text;
      }

      .dsh-turn-target-input:hover {
        border-bottom-color: var(--dsw-alias-border-l2, rgba(255, 255, 255, 0.18));
      }

      .dsh-turn-target-input:focus {
        border-bottom-color: var(--dsw-alias-state-business-primary, #4f7cff);
        background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #4f7cff) 10%, transparent);
      }

      .dsh-turn-target[data-editing] .dsh-turn-target-input {
        border-bottom-color: var(--dsw-alias-state-business-primary, #4f7cff);
      }

      .dsh-turn-target-dir {
        color: var(--dsw-alias-state-business-primary, #7aa2ff);
        font-size: var(--jump-dir-size, 18px);
        line-height: 1;
        opacity: 0.9;
      }

      .dsh-turn-target-dir:empty {
        display: none;
      }

      .dsh-turn-target[data-jumping] .dsh-turn-target-dir {
        animation: dsh-turn-target-pulse 0.7s ease-in-out infinite alternate;
      }

      @keyframes dsh-turn-target-pulse {
        from { transform: translateY(0); opacity: 0.55; }
        to { transform: translateY(-2px); opacity: 1; }
      }

      .dsh-turn-target-meta {
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        justify-content: center;
        gap: 1px;
        width: 100%;
        height: 100%;
        min-width: 0;
        overflow: hidden;
        white-space: normal;
      }

      .dsh-turn-target-title {
        width: 100%;
        min-width: 0;
        overflow: hidden;
        color: var(--dsw-alias-label-primary, #e6e6ea);
        display: -webkit-box;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 2;
        font-size: var(--jump-title-size, 30px);
        font-weight: 560;
        line-height: var(--jump-title-line, 32px);
        max-height: var(--jump-title-max, 64px);
        white-space: normal;
        text-align: left;
        text-overflow: ellipsis;
      }

      .dsh-turn-target-status {
        max-width: 100%;
        overflow: hidden;
        color: var(--dsw-alias-label-caption, #77777f);
        font-size: var(--dsh-content-font-size, 14px);
        line-height: 1.2;
        text-overflow: ellipsis;
      }

      .dsh-turn-target-status:empty {
        display: none;
      }

      .dsh-turn-target-status[data-busy] {
        color: var(--dsw-alias-state-business-primary, #7aa2ff);
      }

      .dsh-turn-target-shaft {
        display: none;
        position: absolute;
        left: 14px;
        right: 14px;
        bottom: 3px;
        height: 1.5px;
        overflow: hidden;
        border-radius: 2px;
        background: var(--dsw-alias-border-l2, rgba(255, 255, 255, 0.10));
      }

      .dsh-turn-target-shaft > i {
        display: block;
        width: var(--target-progress, 0%);
        height: 100%;
        border-radius: inherit;
        background: linear-gradient(90deg, transparent, var(--dsw-alias-state-business-primary, #7aa2ff));
        transition: width 0.25s ease;
      }

      .dsh-turn-target[data-compact] {
        height: 32px;
        padding: 0 12px 0 0;
      }

      .dsh-turn-target[data-compact] .dsh-turn-target-num,
      .dsh-turn-target[data-compact] .dsh-turn-target-input {
        width: 2.6ch;
      }

      .dsh-turn-target[data-compact] .dsh-turn-target-title {
        /* 字号由 placeTargetBar 按 header 高度动态设置 */
      }

      .dsh-turn-target[data-compact] .dsh-turn-target-status {
        display: none;
      }

      .dsh-turn-target[data-rocket] .dsh-turn-target-dir {
        font-size: var(--jump-dir-size, 18px);
      }

      .dsh-turn-target[data-rocket] .dsh-turn-target-dir::after {
        content: " 🚀";
        font-size: 0.7em;
        opacity: 0.85;
      }

      .dsh-turn-target[data-jumping] {
        border-color: color-mix(in srgb, var(--dsw-alias-state-business-primary, #4f7cff) 45%, transparent);
      }

      .dsh-turn-target[data-jumping] .dsh-turn-target-shaft > i {
        animation: dsh-turn-target-scan 1.1s ease-in-out infinite;
      }

      @keyframes dsh-turn-target-scan {
        0% { opacity: 0.35; transform: translateX(-18%); }
        50% { opacity: 1; transform: translateX(0); }
        100% { opacity: 0.35; transform: translateX(18%); }
      }

      @media (max-width: 720px) {
        .dsh-turn-target-status { display: none; }
        .dsh-turn-target { height: 36px; }
      }

    `;

    // 轮次手势不能抢按钮/链接/输入框的滚轮；目录的触发面则可以更宽，
    // 只要不是输入区或宽度调整手柄。
    const IGNORE_TARGET = [
      "[data-composer-seat]",
      "[data-composer-card]",
      "[data-composer-input]",
      "[data-input-scroll]",
      "textarea",
      "input",
      "select",
      "[contenteditable='']",
      "[contenteditable='true']",
      "[contenteditable='plaintext-only']",
      "button",
      "a[href]",
      "[role='button']",
      "[role='menuitem']",
      "[role='tab']",
      "[data-side]"
    ].join(",");

    const TOC_IGNORE_TARGET = [
      "[data-composer-seat]",
      "[data-composer-card]",
      "[data-composer-input]",
      "[data-input-scroll]",
      "textarea",
      "input",
      "select",
      "[contenteditable='']",
      "[contenteditable='true']",
      "[contenteditable='plaintext-only']",
      "[data-side]"
    ].join(",");

    function isChinese() {
      const language = String(
        document.documentElement.lang || navigator.language || ""
      ).toLowerCase();
      return language.startsWith("zh");
    }

    function isElement(value) {
      return value instanceof Element;
    }

    function conversationScrollport(target) {
      if (!isElement(target)) return null;
      return target.closest("[data-conversation-scroll]");
    }

    /**
     * 真实的 wheel/pointer target 可能是盖在会话上的全局 overlay；
     * 用 elementsFromPoint 穿透它，找到指针下方真正的会话卷轴。
     * 有右侧边栏/多个会话时也能选中正确的那个，而不是 document 里的第一个。
     */
    function visibleConversationScrollport() {
      for (const scrollport of document.querySelectorAll("[data-conversation-scroll]")) {
        if (!scrollport.isConnected) continue;
        const rect = scrollport.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) return scrollport;
      }
      return null;
    }

    function conversationAtPoint(x, y) {
      if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
      for (const element of document.elementsFromPoint(x, y)) {
        const scrollport = element.closest?.("[data-conversation-scroll]");
        if (scrollport !== null && scrollport !== undefined) return scrollport;
      }
      return null;
    }

    function isIgnoredTarget(target) {
      if (!isElement(target)) return true;
      return target.closest(IGNORE_TARGET) !== null;
    }

    function isTocIgnoredTarget(target) {
      if (!isElement(target)) return true;
      return target.closest(TOC_IGNORE_TARGET) !== null;
    }

    function turnTitle(element) {
      const raw = (element.innerText || "").replace(/\s+/g, " ").trim();
      if (raw === "") return "";
      return raw.replace(/\s*\b\d{1,2}:\d{2}\b\s*$/, "").trim();
    }

    function readHalfStepSetting() {
      try {
        const stored = window.localStorage.getItem(HALF_STEP_STORAGE_KEY);
        if (stored === "0" || stored === "false") return false;
        if (stored === "1" || stored === "true") return true;
      } catch (error) {}
      return true;
    }

    function writeHalfStepSetting(value) {
      try {
        window.localStorage.setItem(HALF_STEP_STORAGE_KEY, value ? "1" : "0");
      } catch (error) {}
    }

    function readSkimSetting() {
      try {
        const stored = window.localStorage.getItem(SKIM_STORAGE_KEY);
        if (stored === "0" || stored === "false") return false;
        if (stored === "1" || stored === "true") return true;
      } catch (error) {}
      return true;
    }

    function writeSkimSetting(value) {
      try {
        window.localStorage.setItem(SKIM_STORAGE_KEY, value ? "1" : "0");
      } catch (error) {}
    }

    function clampSkimOverlap(value) {
      const number = Number(value);
      if (!Number.isFinite(number)) return 0;
      return Math.max(0, Math.min(SKIM_OVERLAP_MAX, Math.round(number)));
    }

    function readSkimOverlapSetting() {
      try {
        const stored = window.localStorage.getItem(SKIM_OVERLAP_STORAGE_KEY);
        if (stored !== null) return clampSkimOverlap(stored);
      } catch (error) {}
      return 0;
    }

    function writeSkimOverlapSetting(value) {
      try {
        window.localStorage.setItem(SKIM_OVERLAP_STORAGE_KEY, String(value));
      } catch (error) {}
    }

    /**
     * 收集当前已加载的轮次锚点。优先用每轮的人类输入行作为落点和标题；
     * 只有过程行的轮次退化为该轮第一个可见行。未加载的历史轮次不在
     * DOM 里，因此不在目录和手势的覆盖范围内。
     */
    function collectTurns(scrollport) {
      const byTurn = new Map();
      const rows = scrollport.querySelectorAll("[data-chat-turn]");
      for (const element of rows) {
        const turn = Number(element.getAttribute("data-chat-turn"));
        if (!Number.isInteger(turn) || turn < 0) continue;
        if (element.closest("[hidden]")) continue;
        if (element.getClientRects().length === 0) continue;
        const kind = element.getAttribute("data-chat-flow-kind");
        const preferred = kind === "user" || kind === "steering";
        const title = preferred ? turnTitle(element) : "";
        const isBody = kind === "assistant-step"
          && element.getAttribute("data-chat-group-part") === "response";
        const previous = byTurn.get(turn);
        if (previous === undefined) {
          byTurn.set(turn, {
            turn,
            element,
            preferred,
            title,
            body: isBody ? element : null
          });
        } else {
          if (isBody) previous.body = element;
          if (!previous.preferred && preferred) {
            previous.element = element;
            previous.preferred = true;
            previous.title = title;
          } else if (preferred && title !== "" && previous.title === "") {
            previous.title = title;
          }
        }
      }
      return [...byTurn.values()].sort((left, right) => left.turn - right.turn);
    }

    /** 停靠点：轮次起点；半步或速览开启时还包括该轮最终回复正文的开头。 */
    function buildSteps(turns, halfStep, skim) {
      const steps = [];
      for (const turn of turns) {
        steps.push({ turn: turn.turn, element: turn.element, kind: "turn" });
        if (
          (halfStep || skim)
          && turn.body !== null
          && turn.body !== turn.element
          && turn.body.isConnected
        ) {
          steps.push({ turn: turn.turn, element: turn.body, kind: "body" });
        }
      }
      return steps;
    }

    function readingIndex(scrollport, turns) {
      if (turns.length === 0) return -1;
      if (scrollport.scrollTop + scrollport.clientHeight >= scrollport.scrollHeight - 2) {
        return turns.length - 1;
      }
      const viewport = scrollport.getBoundingClientRect();
      const line = viewport.top
        + Math.min(Math.max(scrollport.clientHeight * 0.34, 72), 260);
      let index = -1;
      for (let position = 0; position < turns.length; position += 1) {
        const top = turns[position].element.getBoundingClientRect().top;
        if (top <= line + 1) index = position;
        else break;
      }
      return index;
    }

    function topOfElement(scrollport, element) {
      const viewport = scrollport.getBoundingClientRect();
      const rect = element.getBoundingClientRect();
      return scrollport.scrollTop + rect.top - viewport.top;
    }

    /**
     * 把 wheel 的 delta 统一成像素。Firefox 的鼠标滚轮常报
     * DOM_DELTA_LINE（每格约 3 行），直接拿 deltaY 当像素会让
     * 阈值永远达不到。行模式下把“一行”折算成一个阈值，保证
     * 一格滚轮（无论浏览器报 1 行还是 3 行）都能触发一次。
     */
    function wheelDeltaPixels(event, scrollport) {
      const value = event.deltaY !== 0 ? event.deltaY : event.deltaX;
      if (value === 0) return 0;
      if (event.deltaMode === 1) return value * STEP_THRESHOLD;
      if (event.deltaMode === 2) return value * scrollport.clientHeight;
      return value;
    }

    function scrollToAnchor(scrollport, anchors, index, edge) {
      let top;
      if (edge === "top") {
        top = 0;
      } else if (edge === "bottom") {
        top = scrollport.scrollHeight;
      } else {
        top = topOfElement(scrollport, anchors[index].element) - 12;
      }
      const maximum = Math.max(0, scrollport.scrollHeight - scrollport.clientHeight);
      // 直接抵达：设置 scrollTop，不触发 smooth 滚动，和 DSH 右侧轮次选择器一致。
      scrollport.scrollTop = Math.max(0, Math.min(maximum, top));
    }

    /**
     * 采集正文里的可见“行”：文本节点按 Range.getClientRects 得到每个折行，
     * 图片、视频、分隔线等替换元素作为一个整体行。相同视觉行的行内片段
     * 合并后按纵向排序，供逐页速览不跳过、不劈开同一行。
     */
    function bodyLineInfo(scrollport, body) {
      const portRect = scrollport.getBoundingClientRect();
      const originTop = portRect.top - scrollport.scrollTop;
      const originLeft = portRect.left;
      const items = [];
      const addRect = (rect) => {
        if (rect === null || rect === undefined) return;
        if (rect.width < 0.5 || rect.height < 0.5) return;
        const top = rect.top - originTop;
        const bottom = rect.bottom - originTop;
        if (!Number.isFinite(top) || !Number.isFinite(bottom) || bottom <= top) return;
        items.push({ top, bottom, left: rect.left - originLeft });
      };

      const range = document.createRange();
      const walker = document.createTreeWalker(body, NodeFilter.SHOW_TEXT);
      let node = walker.nextNode();
      while (node !== null) {
        if ((node.nodeValue || "").trim() !== "") {
          const parent = node.parentElement;
          if (parent !== null && parent.closest("[hidden]") === null) {
            range.selectNodeContents(node);
            for (const rect of range.getClientRects()) addRect(rect);
          }
        }
        node = walker.nextNode();
      }
      if (typeof range.detach === "function") range.detach();

      for (const element of body.querySelectorAll(BODY_MEDIA_SELECTOR)) {
        if (element.closest("[hidden]") !== null) continue;
        const rect = element.getBoundingClientRect();
        if (element.tagName.toLowerCase() === "svg" && (rect.width < 48 || rect.height < 24)) {
          continue;
        }
        addRect(rect);
      }

      items.sort((left, right) => left.top - right.top || left.left - right.left);
      const lines = [];
      for (const item of items) {
        const last = lines[lines.length - 1];
        if (last !== undefined) {
          const lastHeight = last.bottom - last.top;
          const itemHeight = item.bottom - item.top;
          const minHeight = Math.min(lastHeight, itemHeight);
          const overlap = Math.min(last.bottom, item.bottom) - Math.max(last.top, item.top);
          const centerDistance = Math.abs((last.top + last.bottom) - (item.top + item.bottom)) / 2;
          if (centerDistance <= Math.max(2, minHeight * 0.35) || overlap >= minHeight * 0.7) {
            if (item.top < last.top) last.top = item.top;
            if (item.bottom > last.bottom) last.bottom = item.bottom;
            continue;
          }
        }
        lines.push({ top: item.top, bottom: item.bottom });
      }

      const bodyRect = body.getBoundingClientRect();
      return {
        lines,
        top: bodyRect.top - originTop,
        bottom: bodyRect.bottom - originTop
      };
    }

    /**
     * 计算一轮正文的逐页 scrollTop 链。每页从一行行首开始，下一页从上一页
     * 第一条未完整显示的行开始，因此所有行都会完整出现在某一页；叠加
     * overlapLines 时把上一页末尾再重复 N 个完整行。超高图片等无法按行
     * 推进的内容退化为整屏推进，仍然保证不跳过内容。
     */
    function computeBodyPageStarts(scrollport, body, overlapLines, viewportHeight) {
      const info = bodyLineInfo(scrollport, body);
      const lines = info.lines;
      const maximum = Math.max(0, scrollport.scrollHeight - scrollport.clientHeight);
      const height = Math.max(1, viewportHeight);
      const overlap = Math.max(0, Math.round(Number(overlapLines) || 0));
      const first = Math.max(0, Math.min(maximum, info.top - PAGE_TOP_GAP));
      const end = Math.max(
        info.bottom,
        lines.length > 0 ? lines[lines.length - 1].bottom : info.bottom
      );
      const lineHeights = lines
        .map((line) => line.bottom - line.top)
        .filter((value) => value > 0)
        .sort((left, right) => left - right);
      const lineHeight = lineHeights.length > 0
        ? lineHeights[Math.floor(lineHeights.length / 2)]
        : 18;
      const overlapPixels = overlap * lineHeight;
      const starts = [first];
      let top = first;
      let guard = 0;
      while (guard < 20000) {
        guard += 1;
        if (end <= top + height + 0.5) break;
        if (top >= maximum - 0.5) break;
        const pageBottom = top + height - 0.5;

        let low = 0;
        let high = lines.length;
        while (low < high) {
          const middle = (low + high) >> 1;
          if (lines[middle].bottom <= pageBottom) low = middle + 1;
          else high = middle;
        }
        const cut = low;

        let visibleLow = 0;
        let visibleHigh = lines.length;
        while (visibleLow < visibleHigh) {
          const middle = (visibleLow + visibleHigh) >> 1;
          if (lines[middle].bottom <= top + 0.5) visibleLow = middle + 1;
          else visibleHigh = middle;
        }
        const firstVisible = visibleLow;

        let nextTop;
        if (cut >= lines.length || cut <= firstVisible) {
          nextTop = top + Math.max(1, height - overlapPixels);
        } else {
          const nextIndex = Math.max(cut - overlap, firstVisible + 1);
          nextTop = lines[nextIndex].top - PAGE_TOP_GAP;
        }
        if (!Number.isFinite(nextTop)) break;
        nextTop = Math.max(nextTop, top + 1);
        if (nextTop > maximum) nextTop = maximum;
        if (nextTop <= top + 0.5) break;
        starts.push(nextTop);
        top = nextTop;
      }
      return starts;
    }

    /** 侧边“内容宽度调整线”；目录从左侧调整线左边开始。 */
    function findWidthHandle(scrollport, side) {
      const viewport = scrollport.getBoundingClientRect();
      let best = null;
      for (const element of document.querySelectorAll("[data-side='" + side + "']")) {
        const rect = element.getBoundingClientRect();
        if (rect.height < viewport.height * 0.5) continue;
        if (rect.right < viewport.left || rect.left > viewport.right) continue;
        if (rect.bottom < viewport.top || rect.top > viewport.bottom) continue;
        if (best === null) {
          best = element;
        } else {
          const bestLeft = best.getBoundingClientRect().left;
          if (side === "left" ? rect.left < bestLeft : rect.left > bestLeft) best = element;
        }
      }
      return best;
    }

    /**
     * 把 ?session=<id> 变成真正的会话切换，并把当前会话同步回地址栏。
     * 这是 dsh-turn 的“会话深链接”半边：没有 Host 服务，只依赖客户端 sessions。
     */
    function installSessionUrl(ctx) {
      if (!ctx || !ctx.sessions || !ctx.sessions.list) return;
      if (!ctx.uiWorkspace || !ctx.uiWorkspace.selection) return;
      const target = (() => {
        const raw = new URLSearchParams(window.location.search).get("session");
        return raw === null || raw === "" ? null : raw;
      })();
      const previous = window.__DSH_TURN_SESSION__;
      const previousLegacy = window.__DSH_JUMP_SESSION__;
      const sessionState = { target, current: null, ready: false, at: 0 };
      window.__DSH_TURN_SESSION__ = sessionState;
      window.__DSH_JUMP_SESSION__ = sessionState;
      let handled = target === null;

      ctx.effect(() => {
        let unsubscribeSessions;
        let unsubscribeSelection;
        let syncTimer = 0;
        let syncAttempts = 0;
        let openTimer = 0;
        let settleTimer = 0;
        let openAttempts = 0;
        let opening = false;

        const syncUrlNow = () => {
          if (sessionState.current === null) return;
          const url = new URL(window.location.href);
          url.searchParams.set("session", sessionState.current);
          const next = url.pathname + url.search + url.hash;
          const currentUrl = window.location.pathname + window.location.search + window.location.hash;
          if (next !== currentUrl) {
            window.history.replaceState(window.history.state, "", next);
          }
        };

        // DSH 自己也会写地址栏；同步晚一拍再补，避免被它的 replaceState 覆盖。
        const scheduleSync = () => {
          syncAttempts = 0;
          if (syncTimer !== 0) clearTimeout(syncTimer);
          const tick = () => {
            syncTimer = 0;
            syncUrlNow();
            syncAttempts += 1;
            if (syncAttempts < 3) syncTimer = window.setTimeout(tick, syncAttempts === 1 ? 50 : 250);
          };
          syncTimer = window.setTimeout(tick, 0);
        };

        const clearSettle = () => {
          if (settleTimer !== 0) clearTimeout(settleTimer);
          settleTimer = 0;
        };

        const scheduleSettle = () => {
          if (handled || settleTimer !== 0) return;
          settleTimer = window.setTimeout(() => {
            settleTimer = 0;
            if (ctx.uiWorkspace.selection.getSnapshot().sessionId === target) handled = true;
          }, 1200);
        };

        const scheduleOpen = (delay) => {
          if (handled || opening || openTimer !== 0) return;
          clearSettle();
          openTimer = window.setTimeout(() => {
            openTimer = 0;
            attemptOpen();
          }, delay);
        };

        const attemptOpen = () => {
          if (handled || opening) return;
          const selection = ctx.uiWorkspace.selection.getSnapshot();
          if (!selection.sessionId) {
            if (openAttempts < 8) scheduleOpen(250);
            return;
          }
          if (selection.sessionId === target) {
            scheduleSettle();
            return;
          }
          opening = true;
          openAttempts += 1;
          try {
            // DSH 0.2.1: 打开会话在 uiWorkspace，不在 sessions 服务上。
            ctx.uiWorkspace.openSession(target);
          } catch (error) {
            handled = true;
            console.error("[dsh-turn] failed to open session", target, error);
            return;
          } finally {
            opening = false;
          }
          if (ctx.uiWorkspace.selection.getSnapshot().sessionId === target) {
            scheduleSettle();
            return;
          }
          if (openAttempts < 8) scheduleOpen(300);
          else handled = true;
        };

        const reconcile = () => {
          const state = ctx.sessions.list.getSnapshot();
          if (!state || state.phase !== "ready") return;

          const selection = ctx.uiWorkspace.selection.getSnapshot();
          sessionState.current = selection.sessionId ?? null;
          sessionState.ready = true;
          sessionState.at = Date.now();
          if (!handled) {
            if (target === null) handled = true;
            else if (selection.sessionId === target) scheduleSettle();
            else scheduleOpen(0);
          }
          scheduleSync();
        };

        const onPopState = () => scheduleSync();
        window.addEventListener("popstate", onPopState);
        reconcile();
        unsubscribeSessions = ctx.sessions.list.subscribe(reconcile);
        unsubscribeSelection = ctx.uiWorkspace.selection.subscribe(reconcile);
        return () => {
          window.removeEventListener("popstate", onPopState);
          if (syncTimer !== 0) clearTimeout(syncTimer);
          if (openTimer !== 0) clearTimeout(openTimer);
          clearSettle();
          unsubscribeSessions?.();
          unsubscribeSelection?.();
          if (window.__DSH_TURN_SESSION__ === sessionState) {
            if (previous !== undefined) window.__DSH_TURN_SESSION__ = previous;
            else delete window.__DSH_TURN_SESSION__;
          }
          if (window.__DSH_JUMP_SESSION__ === sessionState) {
            if (previousLegacy !== undefined) window.__DSH_JUMP_SESSION__ = previousLegacy;
            else delete window.__DSH_JUMP_SESSION__;
          }
        };
      }, "dsh-turn: session URL");
    }

    function install(ctx) {
      const style = document.createElement("style");
      style.dataset.plugin = "dsh-turn";
      style.dataset.pluginCss = STYLE_ID;
      style.textContent = CSS;
      document.head.appendChild(style);

      let halfStep = readHalfStepSetting();
      let skim = readSkimSetting();
      let skimOverlap = readSkimOverlapSetting();

      const toc = document.createElement("div");
      toc.className = TOC_CLASS;
      toc.setAttribute("role", "navigation");
      toc.setAttribute("aria-label", isChinese() ? "对话目录" : "Turn directory");
      toc.setAttribute("aria-hidden", "true");

      const tocControls = document.createElement("div");
      tocControls.className = TOC_CLASS + "-controls";
      const tocToggles = document.createElement("span");
      tocToggles.className = TOC_CLASS + "-toggles";
      const tocOption = document.createElement("button");
      tocOption.type = "button";
      tocOption.className = TOC_CLASS + "-option";
      tocOption.textContent = isChinese() ? "半步" : "Half-step";
      tocOption.title = isChinese()
        ? "在轮次起点之外停靠正文开头（速览开启时正文页已包含开头）"
        : "Also stop at each answer start (Skim already includes it when on)";
      tocOption.setAttribute("aria-pressed", halfStep ? "true" : "false");
      tocOption.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        setHalfStep(!halfStep);
      });
      const tocSkimOption = document.createElement("button");
      tocSkimOption.type = "button";
      tocSkimOption.className = TOC_CLASS + "-option";
      tocSkimOption.textContent = isChinese() ? "速览" : "Skim";
      tocSkimOption.title = isChinese()
        ? "到达正文后逐页速览；开启时正文开头作为第一页（与半步独立）"
        : "Page through each answer; the answer start is page one when on (independent of Half-step)";
      tocSkimOption.setAttribute("aria-pressed", skim ? "true" : "false");
      tocSkimOption.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        setSkim(!skim);
      });
      tocToggles.append(tocOption, tocSkimOption);

      const tocOverlap = document.createElement("label");
      tocOverlap.className = TOC_CLASS + "-overlap";
      const tocOverlapText = document.createElement("span");
      tocOverlapText.className = TOC_CLASS + "-overlap-text";
      tocOverlapText.textContent = isChinese() ? "保留" : "overlap";
      const tocOverlapInput = document.createElement("input");
      tocOverlapInput.type = "number";
      tocOverlapInput.min = "0";
      tocOverlapInput.max = String(SKIM_OVERLAP_MAX);
      tocOverlapInput.step = "1";
      tocOverlapInput.inputMode = "numeric";
      tocOverlapInput.value = String(skimOverlap);
      tocOverlapInput.title = isChinese()
        ? "正文逐页速览时，下一页开头重复上一页末尾的行数（默认 0）"
        : "Lines repeated at the top of the next page while paging an answer (default 0)";
      tocOverlapInput.setAttribute(
        "aria-label",
        isChinese() ? "速览翻页保留行数" : "Paging overlap lines"
      );
      tocOverlapInput.addEventListener("wheel", (event) => event.preventDefault(), { passive: false });
      const tocOverlapUnit = document.createElement("span");
      tocOverlapUnit.className = TOC_CLASS + "-overlap-unit";
      tocOverlapUnit.textContent = isChinese() ? "行" : "lines";
      tocOverlap.append(tocOverlapText, tocOverlapInput, tocOverlapUnit);
      tocControls.append(tocToggles, tocOverlap);

      const tocList = document.createElement("div");
      tocList.className = TOC_CLASS + "-list";

      toc.append(tocControls, tocList);
      document.body.appendChild(toc);

      const targetBar = document.createElement("div");
      targetBar.className = TARGET_CLASS;
      targetBar.setAttribute("role", "group");
      targetBar.setAttribute("aria-label", isChinese() ? "轮次目标" : "Turn target");
      targetBar.setAttribute("aria-hidden", "true");

      const targetMain = document.createElement("div");
      targetMain.className = TARGET_CLASS + "-main";
      const targetCurrent = document.createElement("span");
      targetCurrent.className = TARGET_CLASS + "-current";
      const targetCurrentNum = document.createElement("b");
      targetCurrentNum.className = TARGET_CLASS + "-num";
      targetCurrentNum.textContent = "—";
      targetCurrent.append(targetCurrentNum);

      const targetSlash = document.createElement("span");
      targetSlash.className = TARGET_CLASS + "-slash";
      targetSlash.textContent = "/";

      const targetTarget = document.createElement("label");
      targetTarget.className = TARGET_CLASS + "-target";
      const targetInput = document.createElement("input");
      targetInput.className = TARGET_CLASS + "-input";
      targetInput.type = "text";
      targetInput.inputMode = "numeric";
      targetInput.autocomplete = "off";
      targetInput.spellcheck = false;
      targetInput.setAttribute("aria-label", isChinese() ? "目标轮数" : "Target turn");
      targetInput.value = "";
      targetTarget.append(targetInput);

      const targetDir = document.createElement("span");
      targetDir.className = TARGET_CLASS + "-dir";
      targetDir.setAttribute("aria-hidden", "true");
      targetMain.append(targetCurrent, targetSlash, targetTarget, targetDir);

      const targetMeta = document.createElement("div");
      targetMeta.className = TARGET_CLASS + "-meta";
      const targetTitle = document.createElement("span");
      targetTitle.className = TARGET_CLASS + "-title";
      const targetStatus = document.createElement("span");
      targetStatus.className = TARGET_CLASS + "-status";
      targetMeta.append(targetTitle, targetStatus);

      const targetShaft = document.createElement("div");
      targetShaft.className = TARGET_CLASS + "-shaft";
      const targetShaftFill = document.createElement("i");
      targetShaft.appendChild(targetShaftFill);

      targetBar.append(targetMain, targetMeta, targetShaft);
      document.body.appendChild(targetBar);

      let armed = false;
      let armedScrollport = null;
      let activePointerId = null;
      let suppressContextMenu = false;
      let accumulated = 0;
      let accumulatedAt = 0;
      let gesture = null;

      let selectionBlocked = false;
      let selectionScrollport = null;

      let tocVisible = false;
      let tocScrollport = null;
      let tocTurns = [];
      let tocSignature = "";
      let tocShowTimer = 0;
      let tocHideTimer = 0;
      let tocRaf = 0;
      let tocHover = false;
      let tocHold = null;
      let tocClickTimer = 0;
      let pointerDownInfo = null;
      let olderInitialTimer = 0;
      let olderCheckTimer = 0;
      let olderFollowupTimer = 0;
      let disposed = false;
      let olderCheckPort = null;
      let gestureObserver = null;
      let activePort = null;
      let targetTurn = null;
      let targetCommitted = null;
      let targetEditing = false;
      let targetFollow = true;
      let targetJumping = false;
      let initialTurnTimer = 0;
      let previousQuickTurnApi = null;
      let previousQuickTurnApiLegacy = null;
      let targetGoTimer = 0;
      let targetBlurTimer = 0;
      let targetRefreshRaf = 0;
      let targetJumpToken = 0;
      let targetPlaceTimer = 0;
      let targetWheelAccum = 0;
      let targetWheelAt = 0;
      const olderLoading = new WeakSet();
      const olderBurst = new WeakMap();

      // 真实浏览器里如果还出问题，可以用这段有界日志定位：
      // copy(JSON.stringify(window.__DSH_TURN_DEBUG__))
      const debugEvents = [];
      const debugStartedAt = Date.now();
      function targetTag(target) {
        if (!isElement(target)) return null;
        return target.tagName + "." + String(target.className).slice(0, 40);
      }
      function portTag(scrollport) {
        if (scrollport === null || scrollport === undefined) return null;
        if (!scrollport.dataset.quickTurnDebugId) {
          scrollport.dataset.quickTurnDebugId = Math.random().toString(36).slice(2, 8);
        }
        return scrollport.dataset.quickTurnDebugId;
      }
      function debug(kind, detail) {
        if (debugEvents.length >= 200) debugEvents.shift();
        debugEvents.push({ at: Math.round(performance.now()), kind, ...detail });
        const debugState = {
          version: "0.1.0",
          href: location.href,
          startedAt: debugStartedAt,
          events: debugEvents
        };
        window.__DSH_TURN_DEBUG__ = debugState;
        window.__DSH_JUMP_DEBUG__ = debugState;
      }

      const tocObserver = typeof ResizeObserver === "function"
        ? new ResizeObserver(() => {
            if (tocVisible && tocScrollport !== null) placeToc(tocScrollport);
          })
        : null;
      const tocMutations = typeof MutationObserver === "function"
        ? new MutationObserver(() => {
            if (tocVisible) scheduleTocRefresh();
          })
        : null;

      function cancelTocShow() {
        tocHold = null;
        if (tocShowTimer !== 0) {
          clearTimeout(tocShowTimer);
          tocShowTimer = 0;
        }
      }

      function cancelTocClickShow() {
        if (tocClickTimer !== 0) {
          clearTimeout(tocClickTimer);
          tocClickTimer = 0;
        }
      }

      /** “加载更早”按钮：优先按稳定类名找，找不到再按中英文文案兜底。 */
      function scheduleOlderCheck(scrollport) {
        if (disposed) return;
        if (olderCheckTimer !== 0) clearTimeout(olderCheckTimer);
        olderCheckPort = scrollport;
        olderCheckTimer = window.setTimeout(() => {
          olderCheckTimer = 0;
          const port = olderCheckPort;
          olderCheckPort = null;
          if (port === null || !port.isConnected) return;
          maybeLoadOlder(port);
        }, 180);
      }

      /**
       * 活动会话仍在流式输出时，DSH 的 paging preserve 会在每个内容提交时
       * 反复拉回同一个锚点；此时自动点“加载更早”会把滚动位置钉死。
       * 用 running 行或“停止生成”按钮判断，只在回合结束后自动补页。
       */
      function sessionIsRunning(scrollport) {
        if (scrollport.querySelector('[class*="_running"]') !== null) return true;
        return [...document.querySelectorAll("button")].some((button) => {
          const label = button.getAttribute("aria-label") || "";
          return /停止生成|停止|Stop generating/i.test(label);
        });
      }

      function findLoadOlderButton(scrollport) {
        const container = scrollport.querySelector('[class*="_older"]');
        const direct = container?.querySelector("button");
        if (direct !== undefined && direct.disabled === false && direct.getClientRects().length > 0) {
          return direct;
        }
        for (const candidate of scrollport.querySelectorAll("button")) {
          if (candidate.disabled) continue;
          const text = (candidate.innerText || "").trim();
          if (/^(加载更早|加载更多|Load older|Load earlier|Load more)$/i.test(text)) {
            return candidate;
          }
        }
        return null;
      }

      /**
       * 在距离顶部约 1.6 屏时提前点一次“加载更早”，避免用户滚到顶部才看到按钮。
       * 每次只加载一页并冷却，后续滚动才会继续加载，避免一次性拉完整段历史。
       */
      function maybeLoadOlder(scrollport) {
        if (disposed) return;
        if (sessionIsRunning(scrollport)) {
          debug("load-skip-running", {
            port: portTag(scrollport),
            top: Math.round(scrollport.scrollTop)
          });
          return;
        }
        if (scrollport.scrollTop > scrollport.clientHeight * OLDER_PREFETCH_VIEWPORTS) {
          return;
        }
        if (olderLoading.has(scrollport)) return;
        const button = findLoadOlderButton(scrollport);
        if (button === null) return;
        debug("load", {
          port: portTag(scrollport),
          top: Math.round(scrollport.scrollTop),
          rows: scrollport.querySelectorAll("[data-chat-turn]").length
        });
        olderLoading.add(scrollport);
        const burst = (olderBurst.get(scrollport) ?? 0) + 1;
        olderBurst.set(scrollport, burst);
        button.click();
        // 历史前插会改变轮次锚点，让下一次 wheel 重新收集。
        gesture = null;
        if (tocVisible) scheduleTocRefresh();
        if (olderFollowupTimer !== 0) clearTimeout(olderFollowupTimer);
        olderFollowupTimer = window.setTimeout(() => {
          olderFollowupTimer = 0;
          olderLoading.delete(scrollport);
          // 快速滚到顶部时可能没有“接近阈值”的后续 scroll 事件；冷却后
          // 主动重新评估一次，避免停在顶部却不再触发加载。限制连补页数。
          if (!disposed && burst < OLDER_FOLLOWUP_LIMIT && scrollport.isConnected) {
            scheduleOlderCheck(scrollport);
          }
        }, OLDER_LOADING_MS + 80);
      }

      /** 手势期间 DOM 一变动就丢弃缓存的轮次锚点，避免历史前插后滚到旧元素。 */
      function observeGesture(scrollport) {
        if (typeof MutationObserver !== "function") return;
        if (gestureObserver !== null) gestureObserver.disconnect();
        gestureObserver = new MutationObserver(() => {
          gesture = null;
        });
        gestureObserver.observe(scrollport, { childList: true, subtree: true });
      }

      function stopGestureObserver() {
        if (gestureObserver !== null) {
          gestureObserver.disconnect();
          gestureObserver = null;
        }
      }

      function scheduleTocShow(scrollport, event) {
        cancelTocShow();
        tocHold = {
          scrollport,
          x: event.clientX,
          y: event.clientY,
          pointerId: event.pointerId
        };
        tocShowTimer = window.setTimeout(() => {
          tocShowTimer = 0;
          const hold = tocHold;
          tocHold = null;
          if (
            hold !== null
            && pointerDownInfo !== null
            && pointerDownInfo.pointerId === hold.pointerId
          ) {
            showToc(hold.scrollport);
          }
        }, TOC_DELAY_MS);
      }

      function composerTopOf(scrollport, rect) {
        let top = null;
        const candidates = [...scrollport.querySelectorAll("[data-composer-seat]")];
        if (candidates.length === 0) {
          const outside = document.querySelector("[data-composer-seat]");
          if (outside !== null) candidates.push(outside);
        }
        for (const composer of candidates) {
          const composerRect = composer.getBoundingClientRect();
          if (composerRect.width === 0 || composerRect.height === 0) continue;
          if (composerRect.bottom < rect.top || composerRect.top > rect.bottom) continue;
          top = top === null ? composerRect.top : Math.min(top, composerRect.top);
        }
        return top;
      }

      function placeToc(scrollport) {
        const rect = scrollport.getBoundingClientRect();
        const sample = scrollport.querySelector("[data-chat-turn]");
        const handle = findWidthHandle(scrollport, "left");
        const contentLeft = sample !== null
          ? sample.getBoundingClientRect().left
          : handle !== null
            ? handle.getBoundingClientRect().right + 24
            : rect.left + 56;
        // 控制行第一行要容纳“半步 / 速览 / 保留 数字 行”；必要时贴到正文左缘前 4px。
        const right = contentLeft - 4;
        const boundary = Math.max(rect.left + 4, 4);
        let left = Math.round(boundary);
        let width = Math.round(right - left);
        if (width < 96) {
          width = Math.max(96, Math.min(180, right - rect.left - 16));
          left = Math.round(boundary);
        }
        const top = Math.max(8, rect.top + 12);
        const composerTop = composerTopOf(scrollport, rect);
        let bottom = Math.min(window.innerHeight - 12, rect.bottom - 12);
        if (composerTop !== null) bottom = Math.min(bottom, composerTop - 8);
        const maxHeight = Math.max(120, bottom - top);
        toc.style.left = left + "px";
        toc.style.width = Math.max(96, width) + "px";
        toc.style.top = top + "px";
        toc.style.maxHeight = maxHeight + "px";
        toc.toggleAttribute("data-compact", width < 150);
        fitTocControls();
      }

      /** 控制行保持一行：先收紧间距，再依次隐藏“保留”标签和“行”单位，最后才换行。 */
      function fitTocControls() {
        const states = ["", "tight", "tight-no-label", "tight-input-only", "wrap"];
        for (const state of states) {
          if (state === "") toc.removeAttribute("data-controls");
          else toc.dataset.controls = state;
          if (tocControls.scrollWidth <= tocControls.clientWidth + 1) return;
        }
      }

      function rebuildToc() {
        tocList.replaceChildren();
        if (tocTurns.length === 0) {
          const empty = document.createElement("div");
          empty.className = TOC_CLASS + "-empty";
          empty.textContent = isChinese() ? "暂无可显示的轮次" : "No turns yet";
          tocList.appendChild(empty);
          return;
        }
        const fragment = document.createDocumentFragment();
        for (const turn of tocTurns) {
          const fallback = isChinese()
            ? "第 " + turn.turn + " 轮"
            : "Turn " + turn.turn;
          const row = document.createElement("button");
          row.type = "button";
          row.className = TOC_CLASS + "-row";
          row.dataset.turn = String(turn.turn);
          row.title = turn.turn + ". " + (turn.title || fallback);
          const number = document.createElement("span");
          number.className = TOC_CLASS + "-num";
          number.textContent = String(turn.turn);
          const label = document.createElement("span");
          label.className = TOC_CLASS + "-title";
          label.textContent = turn.title || fallback;
          row.append(number, label);
          fragment.appendChild(row);
        }
        tocList.appendChild(fragment);
      }

      let lastTocActivationAt = 0;
      let lastTocActivationTurn = null;
      function activateTocRow(row) {
        if (!tocVisible || tocScrollport === null) return;
        const turn = Number(row.dataset.turn);
        if (!Number.isSafeInteger(turn)) return;
        const now = performance.now();
        if (now - lastTocActivationAt < 300 && lastTocActivationTurn === turn) return;
        const index = tocTurns.findIndex((candidate) => candidate.turn === turn);
        if (index < 0) return;
        lastTocActivationAt = now;
        lastTocActivationTurn = turn;
        // 点击后保持目录可继续操作；只有指针离开/按 Esc/空闲超时才关闭。
        tocHover = true;
        if (tocHideTimer !== 0) {
          clearTimeout(tocHideTimer);
          tocHideTimer = 0;
        }
        activePort = tocScrollport;
        targetFollow = true;
        scrollToAnchor(tocScrollport, tocTurns, index, null);
        scheduleTargetRefresh();
        scheduleTocRefresh();
      }

      // 行可能在滚动/重渲染中被替换；用事件委托 + pointerup 坐标兜底，
      // 避免“第一下能点、第二下 click 丢失”。
      tocList.addEventListener("click", (event) => {
        const row = event.target.closest?.("." + TOC_CLASS + "-row");
        if (row !== null && row !== undefined) activateTocRow(row);
      });
      tocList.addEventListener("pointerup", (event) => {
        if (event.button !== 0) return;
        const element = document.elementFromPoint(event.clientX, event.clientY);
        const row = element?.closest?.("." + TOC_CLASS + "-row");
        if (row !== null && row !== undefined && tocList.contains(row)) activateTocRow(row);
      });

      function refreshToc(force) {
        if (!tocVisible || tocScrollport === null) return;
        const turns = collectTurns(tocScrollport);
        const signature = turns
          .map((turn) => turn.turn + "\u0000" + turn.title)
          .join("\u0001");
        if (force === true || signature !== tocSignature) {
          tocTurns = turns;
          tocSignature = signature;
          rebuildToc();
        }
        const index = readingIndex(tocScrollport, tocTurns);
        const activeTurn = index >= 0 && tocTurns[index] !== undefined
          ? tocTurns[index].turn
          : null;
        for (const row of tocList.querySelectorAll("." + TOC_CLASS + "-row")) {
          const active = Number(row.dataset.turn) === activeTurn;
          row.toggleAttribute("data-active", active);
          if (active) row.setAttribute("aria-current", "true");
          else row.removeAttribute("aria-current");
        }
        if (activeTurn === null) return;
        const activeRow = tocList.querySelector(
          "." + TOC_CLASS + "-row[data-turn='" + activeTurn + "']"
        );
        if (activeRow === null) return;
        const listRect = tocList.getBoundingClientRect();
        const rowRect = activeRow.getBoundingClientRect();
        if (rowRect.top < listRect.top + 4) {
          tocList.scrollTop -= listRect.top + 4 - rowRect.top;
        } else if (rowRect.bottom > listRect.bottom - 4) {
          tocList.scrollTop += rowRect.bottom - listRect.bottom + 4;
        }
      }

      function scheduleTocRefresh() {
        if (tocRaf !== 0) return;
        tocRaf = requestAnimationFrame(() => {
          tocRaf = 0;
          refreshToc(false);
        });
      }

      function showToc(scrollport) {
        if (tocVisible && tocScrollport === scrollport) {
          placeToc(scrollport);
          refreshToc(true);
          return;
        }
        tocVisible = true;
        tocScrollport = scrollport;
        toc.setAttribute("aria-label", isChinese() ? "对话目录" : "Turn directory");
        toc.dataset.visible = "";
        toc.removeAttribute("aria-hidden");
        document.body.dataset.dshQuickTurnToc = "";
        placeToc(scrollport);
        refreshToc(true);
        scheduleOlderCheck(scrollport);
        if (tocObserver !== null) {
          tocObserver.disconnect();
          tocObserver.observe(scrollport);
        }
        if (tocMutations !== null) {
          tocMutations.disconnect();
          tocMutations.observe(scrollport, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: ["data-chat-turn"]
          });
        }
        scheduleTocHide();
      }

      function hideToc(reason = "manual") {
        if (!tocVisible) return;
        debug("toc-hide", { reason });
        tocVisible = false;
        tocScrollport = null;
        toc.removeAttribute("data-visible");
        toc.setAttribute("aria-hidden", "true");
        delete document.body.dataset.dshQuickTurnToc;
        if (tocHideTimer !== 0) {
          clearTimeout(tocHideTimer);
          tocHideTimer = 0;
        }
        if (tocObserver !== null) tocObserver.disconnect();
        if (tocMutations !== null) tocMutations.disconnect();
      }

      function scheduleTocHide() {
        if (tocHideTimer !== 0) {
          clearTimeout(tocHideTimer);
          tocHideTimer = 0;
        }
        if (!tocVisible || tocHover || armed) return;
        tocHideTimer = window.setTimeout(() => {
          tocHideTimer = 0;
          if (!tocHover && !armed) hideToc("idle");
        }, TOC_IDLE_MS);
      }


      function pickActivePort() {
        if (activePort !== null && activePort.isConnected) return activePort;
        let last = null;
        for (const scrollport of document.querySelectorAll("[data-conversation-scroll]")) {
          if (!scrollport.isConnected) continue;
          const rect = scrollport.getBoundingClientRect();
          if (rect.width > 0 && rect.height > 0) last = scrollport;
        }
        return last;
      }

      function currentTurnOf(scrollport) {
        if (scrollport === null) return null;
        const turns = collectTurns(scrollport);
        const index = readingIndex(scrollport, turns);
        return index >= 0 ? turns[index].turn : null;
      }

      function targetTitleOf(scrollport, turn) {
        if (scrollport === null || turn === null) return "";
        const item = collectTurns(scrollport).find((candidate) => candidate.turn === turn);
        return item === undefined ? "" : item.title;
      }

      function findRail() {
        return document.querySelector('nav[aria-label="轮次导航"]')
          || document.querySelector('nav[aria-label="Turn navigation"]');
      }

      function railTurnOf(mark) {
        if (mark === null || mark === undefined) return null;
        const match = /(\d+)/.exec(mark.getAttribute("aria-label") || "");
        return match === null ? null : Number(match[1]);
      }

      function findRailMark(turn) {
        const rail = findRail();
        if (rail === null) return null;
        for (const mark of rail.querySelectorAll("button[data-index]")) {
          if (railTurnOf(mark) === turn) return mark;
        }
        return null;
      }

      /** 把虚拟轨道滚到目标附近，让目标 mark 被渲染出来。 */
      function scrollRailToward(turn) {
        const rail = findRail();
        if (rail === null) return null;
        const scroller = rail.querySelector('[class*="_scroller"]') || rail.firstElementChild;
        if (scroller === null) return null;
        const marks = [...rail.querySelectorAll("button[data-index]")];
        let targetIndex = turn - 1;
        if (marks.length > 0) {
          const first = marks[0];
          const last = marks[marks.length - 1];
          const firstTurn = railTurnOf(first);
          const lastTurn = railTurnOf(last);
          const firstIndex = Number(first.dataset.index);
          const lastIndex = Number(last.dataset.index);
          if (
            firstTurn !== null && lastTurn !== null && lastTurn !== firstTurn
            && Number.isSafeInteger(firstIndex) && Number.isSafeInteger(lastIndex)
          ) {
            targetIndex = firstIndex
              + (turn - firstTurn) * ((lastIndex - firstIndex) / (lastTurn - firstTurn));
          }
        }
        scroller.scrollTop = Math.max(0, targetIndex * 10 - scroller.clientHeight / 2);
        scroller.dispatchEvent(new Event("scroll", { bubbles: true }));
        return scroller;
      }

      function settleLoadedTarget(turn, token) {
        const started = Date.now();
        const tick = () => {
          if (disposed || token !== targetJumpToken) return;
          const port = activePort !== null ? activePort : pickActivePort();
          if (port !== null) {
            const turns = collectTurns(port);
            const index = turns.findIndex((candidate) => candidate.turn === turn);
            if (index >= 0) {
              scrollToAnchor(port, turns, index, null);
              targetJumping = false;
              targetFollow = true;
              targetTurn = turn;
              targetInput.value = String(turn);
              updateTargetBar();
              announceQuickTurnState("arrived");
              return;
            }
          }
          if (Date.now() - started < 8000) window.setTimeout(tick, 120);
        };
        window.setTimeout(tick, 120);
      }

      function jumpToTurn(turn) {
        if (disposed) return;
        const port = pickActivePort();
        if (port === null) {
          setTargetStatus(isChinese() ? "没有会话" : "No conversation");
          return;
        }
        activePort = port;
        const turns = collectTurns(port);
        const index = turns.findIndex((candidate) => candidate.turn === turn);
        const token = ++targetJumpToken;
        targetJumping = true;
        targetFollow = false;
        targetCommitted = turn;
        targetTurn = turn;
        targetInput.value = String(turn);
        setTargetStatus(isChinese() ? "前往中…" : "Going…", true);
        updateTargetBar();
        window.setTimeout(() => {
          if (token !== targetJumpToken || !targetJumping) return;
          targetJumping = false;
          targetFollow = true;
          updateTargetBar();
        }, 8000);
        if (index >= 0) {
          debug("target-jump", { turn, mode: "loaded" });
          scrollToAnchor(port, turns, index, null);
          targetJumping = false;
          targetFollow = true;
          updateTargetBar();
          announceQuickTurnState("arrived");
          return;
        }
        debug("target-jump", { turn, mode: "rail" });
        const mark = findRailMark(turn);
        if (mark !== null) {
          mark.click();
          settleLoadedTarget(turn, token);
          window.setTimeout(() => {
            if (token === targetJumpToken) updateTargetBar();
          }, 700);
          return;
        }
        const scroller = scrollRailToward(turn);
        if (scroller !== null) {
          window.setTimeout(() => {
            if (token !== targetJumpToken) return;
            const rendered = findRailMark(turn);
            if (rendered !== null) {
              rendered.click();
              settleLoadedTarget(turn, token);
              window.setTimeout(() => {
                if (token === targetJumpToken) updateTargetBar();
              }, 700);
            } else {
              loadUntilTarget(turn, token);
            }
          }, 90);
          return;
        }
        loadUntilTarget(turn, token);
      }

      /** 兜底：轨道不可用时逐页加载到目标轮。 */
      function loadUntilTarget(turn, token) {
        const port = pickActivePort();
        if (port === null) {
          targetJumping = false;
          setTargetStatus(isChinese() ? "没有会话" : "No conversation");
          return;
        }
        let attempts = 0;
        const tick = () => {
          if (disposed || token !== targetJumpToken) return;
          const turns = collectTurns(port);
          const index = turns.findIndex((candidate) => candidate.turn === turn);
          if (index >= 0) {
            targetJumping = false;
            targetFollow = true;
            targetTurn = turn;
            targetInput.value = String(turn);
            scrollToAnchor(port, turns, index, null);
            updateTargetBar();
            announceQuickTurnState("arrived");
            return;
          }
          const button = findLoadOlderButton(port);
          if (button === null || attempts >= 20) {
            targetJumping = false;
            setTargetStatus(isChinese() ? "没有更多历史" : "No more history");
            updateTargetBar();
            return;
          }
          attempts += 1;
          setTargetStatus(
            isChinese() ? "加载中 " + attempts + "…" : "Loading " + attempts + "…",
            true
          );
          button.click();
          window.setTimeout(tick, OLDER_LOADING_MS + 120);
        };
        tick();
      }

      function currentTurnNumber() {
        const port = activePort !== null ? activePort : pickActivePort();
        if (port === null) return null;
        const turns = collectTurns(port);
        const index = readingIndex(port, turns);
        return index >= 0 ? turns[index].turn : null;
      }

      function announceQuickTurnState(status) {
        const detail = {
          turn: targetTurn,
          currentTurn: currentTurnNumber(),
          status,
          at: Date.now()
        };
        window.dispatchEvent(new CustomEvent("dsh-turn:state", { detail }));
        window.dispatchEvent(new CustomEvent("dsh-jump:state", { detail }));
        if (window.opener && !window.opener.closed) {
          try {
            window.opener.postMessage({ type: "dsh-turn:state", ...detail }, "*");
            window.opener.postMessage({ type: "dsh-jump:state", ...detail }, "*");
          } catch (error) {}
        }
      }

      function externalGoto(turn) {
        const value = Number(turn);
        if (!Number.isSafeInteger(value) || value < 1) return false;
        announceQuickTurnState("requested");
        jumpToTurn(value);
        return true;
      }

      function onQuickTurnGoto(event) {
        const turn = event && event.detail ? event.detail.turn : undefined;
        externalGoto(turn);
      }

      function onQuickTurnMessage(event) {
        if (!event || !event.data
          || (event.data.type !== "dsh-turn:goto" && event.data.type !== "dsh-jump:goto")) return;
        const sameWindow = event.source === window;
        const fromOpener = event.source !== null && event.source === window.opener;
        const sameOrigin = event.origin === window.location.origin;
        if (!sameWindow && !fromOpener && !sameOrigin) return;
        if (!externalGoto(event.data.turn)) return;
        if (event.source && event.source !== window) {
          try {
            const replyOrigin = event.origin && event.origin !== "null" ? event.origin : "*";
            const reply = { turn: targetTurn, currentTurn: currentTurnNumber(), status: "requested", at: Date.now() };
            event.source.postMessage({ type: "dsh-turn:state", ...reply }, replyOrigin);
            event.source.postMessage({ type: "dsh-jump:state", ...reply }, replyOrigin);
          } catch (error) {}
        }
      }

      function requestedTurnFromLocation() {
        const sources = [
          new URLSearchParams(window.location.search),
          new URLSearchParams(window.location.hash.replace(/^#/, ""))
        ];
        for (const params of sources) {
          for (const key of ["dsh-turn", "dshTurn"]) {
            const raw = params.get(key);
            if (raw === null || raw === "") continue;
            const value = Number(raw);
            if (Number.isSafeInteger(value) && value >= 1) return value;
          }
        }
        return null;
      }

      function requestedSeqFromLocation() {
        const sources = [
          new URLSearchParams(window.location.search),
          new URLSearchParams(window.location.hash.replace(/^#/, ""))
        ];
        for (const params of sources) {
          for (const key of ["dsh-seq", "dshSeq"]) {
            const raw = params.get(key);
            if (raw === null || raw === "") continue;
            const value = Number(raw);
            if (Number.isSafeInteger(value) && value >= 0) return value;
          }
        }
        return null;
      }

      function sessionTargetFromLocation() {
        const raw = new URLSearchParams(window.location.search).get("session");
        return raw === null || raw === "" ? null : raw;
      }

      function tryInitialQuickTurn() {
        initialTurnTimer = 0;
        if (disposed) return;
        const turn = requestedTurnFromLocation();
        if (turn === null) return;
        const wantedSession = sessionTargetFromLocation();
        const wantedSeq = requestedSeqFromLocation();
        const deadline = Date.now() + 30000;
        let stableChecks = 0;
        let attempts = 0;
        let lastAttempt = 0;
        let seqRequested = false;
        console.info("[dsh-turn] initial turn", turn, wantedSession);

        const schedule = (delay) => {
          if (Date.now() < deadline) initialTurnTimer = window.setTimeout(attempt, delay);
        };

        const attempt = () => {
          if (disposed) return;
          if (Date.now() >= deadline) return;

          // 有 ?session= 时，必须等会话真的切过去再跳轮次，避免跳到旧会话。
          const bridge = window.__DSH_TURN_SESSION__;
          if (wantedSession !== null) {
            if (!bridge || bridge.current !== wantedSession) {
              schedule(250);
              return;
            }
            // 给新会话的 DOM 一点时间，别拿旧会话的 DOM 误判。
            if (Date.now() - bridge.at < 1000) {
              schedule(250);
              return;
            }
          }

          if (wantedSeq !== null && !seqRequested) {
            const sessionId = wantedSession !== null ? wantedSession : (bridge && bridge.current);
            let binding = null;
            try { binding = sessionId && ctx.sessions.binding ? ctx.sessions.binding(sessionId) : null; } catch (error) {}
            const session = binding && binding.session;
            if (session && typeof session.loadThrough === "function") {
              seqRequested = true;
              console.info("[dsh-turn] load seq", wantedSeq, sessionId);
              try {
                Promise.resolve(session.loadThrough(wantedSeq)).then(function () {
                  schedule(250);
                }, function (error) {
                  console.error("[dsh-turn] load seq failed", error);
                });
              } catch (error) {
                console.error("[dsh-turn] load seq threw", error);
              }
              return;
            }
          }

          const port = activePort !== null ? activePort : pickActivePort();
          if (port === null) {
            schedule(400);
            return;
          }
          const turns = collectTurns(port);
          if (turns.length === 0) {
            schedule(400);
            return;
          }

          const current = currentTurnNumber();
          if (current === turn) {
            stableChecks += 1;
            if (stableChecks >= 2) {
              console.info("[dsh-turn] initial turn reached", turn);
              return;
            }
            schedule(1000);
            return;
          }

          // 不要每秒 hammer：DSH 正在加载时反复跳会让 conversation feed 重新订阅并失败。
          if (targetJumping) {
            schedule(700);
            return;
          }
          if (attempts >= 2) {
            schedule(900);
            return;
          }
          if (lastAttempt !== 0 && Date.now() - lastAttempt < 2500) {
            schedule(700);
            return;
          }

          stableChecks = 0;
          attempts += 1;
          lastAttempt = Date.now();
          console.info("[dsh-turn] initial turn attempt", attempts, turn);
          externalGoto(turn);
          schedule(1000);
        };

        initialTurnTimer = window.setTimeout(attempt, 300);
      }

      function setTargetStatus(text, busy = false) {
        targetStatus.textContent = text;
        targetStatus.toggleAttribute("data-busy", busy);
      }

      function scheduleTargetRefresh() {
        if (targetRefreshRaf !== 0) return;
        targetRefreshRaf = requestAnimationFrame(() => {
          targetRefreshRaf = 0;
          updateTargetBar();
        });
      }

      function placeTargetBar() {
        const header = document.querySelector(".wSkVaW_header");
        if (header === null) {
          targetBar.removeAttribute("data-visible");
          return;
        }
        const headerRect = header.getBoundingClientRect();
        const actions = header.querySelector(".wSkVaW_headerActions");
        const utilities = header.querySelector(".wSkVaW_headerUtilities");
        const actionsRect = actions !== null ? actions.getBoundingClientRect() : null;
        const actionRight = actionsRect !== null
          ? actionsRect.right
          : headerRect.left + 250;
        const utilitiesLeft = utilities !== null
          ? utilities.getBoundingClientRect().left
          : headerRect.right - 16;
        let anchorRight = actionRight;
        if (actions !== null) {
          for (const button of actions.querySelectorAll("button")) {
            const label = ((button.textContent || "") + " " + (button.getAttribute("aria-label") || "")).trim();
            if (/\.{3}|…|更多|more|菜单|menu/i.test(label)) {
              anchorRight = Math.max(anchorRight, button.getBoundingClientRect().right);
            }
          }
        }
        let left = anchorRight + 14;
        let right = utilitiesLeft - 10;
        const width = Math.round(right - left);
        const barLeft = Math.round(left);
        // 没有足够空隙就不悬浮，避免盖住 DSH 自己的标题/按钮/页签。
        if (width < 220 || headerRect.height < 30) {
          targetBar.removeAttribute("data-visible");
          return;
        }
        // 真实“顶栏高度”不是 header 元素本身，而是到对话区横线（scrollport 顶边）为止。
        const port = visibleConversationScrollport();
        const portRect = port === null ? null : port.getBoundingClientRect();
        const lineTop = portRect !== null && portRect.top > headerRect.top
          ? portRect.top
          : headerRect.bottom;
        const topAreaHeight = Math.max(headerRect.height, lineTop - headerRect.top);
        targetBar.dataset.topAreaHeight = String(Math.round(topAreaHeight));

        const compact = width < 360;
        // 标题两行撑满整个顶栏；状态文字出现时给它留出一行高度。
        const barHeight = compact
          ? Math.max(32, Math.min(44, Math.round(topAreaHeight * 0.6)))
          : Math.max(40, Math.min(88, Math.round(topAreaHeight * 0.95)));
        const barTop = Math.round(headerRect.top + (headerRect.height - barHeight) / 2);
        targetBar.toggleAttribute("data-compact", compact);
        targetBar.style.left = barLeft + "px";
        targetBar.style.top = barTop + "px";
        targetBar.style.height = barHeight + "px";
        targetBar.style.width = width + "px";
        // 数字组的右缘对齐动作区（PTC 模式等）的右缘，标题从目标条左缘开始。
        targetBar.style.setProperty("--jump-main-gap", (barLeft - actionRight).toFixed(2) + "px");
        let statusHeight = 0;
        if (targetStatus.getClientRects().length !== 0) {
          const statusLineHeight = parseFloat(getComputedStyle(targetStatus).lineHeight);
          statusHeight = Number.isFinite(statusLineHeight) && statusLineHeight > 0
            ? Math.ceil(statusLineHeight)
            : 17;
        }
        const titleLine = Math.max(12, Math.floor((barHeight - statusHeight) / 2));
        const titleSize = Math.max(12, Math.min(40, Math.round(titleLine / 1.05)));
        const baseNumberSize = Math.max(17, Math.min(40, Math.round(topAreaHeight * 0.45)));
        // 数字永远不比标题大；状态行占位使标题变小时，数字也跟着收。
        let numberSize = Math.max(14, Math.min(baseNumberSize, titleSize));
        const applyNumberSize = (size) => {
          targetBar.style.setProperty("--jump-number-size", size + "px");
          targetBar.style.setProperty("--jump-slash-size", Math.max(12, Math.round(size * 0.78)) + "px");
          targetBar.style.setProperty("--jump-dir-size", Math.max(10, Math.round(size * 0.58)) + "px");
        };
        applyNumberSize(numberSize);
        targetBar.style.setProperty("--jump-title-size", titleSize + "px");
        targetBar.style.setProperty("--jump-title-line", titleLine + "px");
        targetBar.style.setProperty("--jump-title-max", titleLine * 2 + "px");
        targetBar.style.setProperty("--jump-line-up", Math.max(0, barTop) + "px");
        targetBar.style.setProperty("--jump-line-down", Math.max(0, headerRect.bottom - (barTop + barHeight)) + "px");
        // 数字组只固定右缘；轮次号变长时向左长，不能压住页签行的“…”等按钮。
        const tabs = header.querySelector(".wSkVaW_tabs");
        let tabsRight = 0;
        if (tabs !== null) {
          for (const element of tabs.querySelectorAll("button, a[href], [role='tab'], [role='button']")) {
            const rect = element.getBoundingClientRect();
            if (rect.width > 0 && rect.height > 0) tabsRight = Math.max(tabsRight, rect.right);
          }
        }
        const maxMainWidth = tabsRight > 0 ? actionRight - tabsRight - 12 : Infinity;
        if (maxMainWidth <= 0) {
          targetBar.removeAttribute("data-visible");
          return;
        }
        const mainWidth = targetMain.getBoundingClientRect().width;
        if (mainWidth > maxMainWidth) {
          numberSize = Math.max(14, Math.floor(numberSize * maxMainWidth / mainWidth));
          applyNumberSize(numberSize);
          while (numberSize > 14 && targetMain.getBoundingClientRect().width > maxMainWidth) {
            numberSize -= 1;
            applyNumberSize(numberSize);
          }
          if (targetMain.getBoundingClientRect().width > maxMainWidth) {
            targetBar.removeAttribute("data-visible");
            return;
          }
        }
        // 数字组放到动作区下方，标题从目标条左缘起；竖向上让它落在标题行之下、顶栏底边之上。
        const mainHeight = targetMain.getBoundingClientRect().height;
        const titleRow = header.querySelector(".wSkVaW_titleRow");
        const titleRowBottom = titleRow !== null
          ? titleRow.getBoundingClientRect().bottom
          : headerRect.top + 36;
        const actionsBottom = actionsRect !== null ? actionsRect.bottom : titleRowBottom;
        const lowerTop = Math.min(headerRect.bottom, Math.max(actionsBottom, titleRowBottom));
        const mainCenterY = (lowerTop + headerRect.bottom) / 2;
        targetMain.style.top = Math.round(mainCenterY - mainHeight / 2 - barTop) + "px";
      }

      function updateTargetBar() {
        if (disposed) return;
        const port = pickActivePort();
        if (port === null) {
          targetBar.removeAttribute("data-visible");
          targetBar.setAttribute("aria-hidden", "true");
          return;
        }
        const turns = collectTurns(port);
        const index = readingIndex(port, turns);
        const current = index >= 0 ? turns[index].turn : null;
        if (current === null) {
          targetBar.removeAttribute("data-visible");
          targetBar.setAttribute("aria-hidden", "true");
          return;
        }
        if (!targetEditing && (targetTurn === null || targetFollow)) {
          targetTurn = current;
        }
        if (targetTurn === null) targetTurn = current;
        if (!targetEditing) targetInput.value = String(targetTurn);
        const loadedTarget = turns.find((candidate) => candidate.turn === targetTurn);
        const title = loadedTarget !== undefined && loadedTarget.title !== ""
          ? loadedTarget.title
          : (isChinese() ? "第 " + targetTurn + " 轮" : "Turn " + targetTurn);
        const chinese = isChinese();
        targetBar.setAttribute("aria-label", chinese ? "轮次目标" : "Turn target");
        targetCurrentNum.textContent = String(current);
        targetCurrentNum.title = chinese ? "当前轮 " + current : "Current turn " + current;
        targetInput.title = chinese
          ? "目标轮 " + targetTurn + "（悬浮滚轮调整）"
          : "Target turn " + targetTurn + " (scroll to change)";
        targetTitle.textContent = title;
        targetTitle.title = title;
        targetMain.title = title;
        const diff = targetTurn - current;
        targetDir.textContent = diff > 0 ? "▲" : diff < 0 ? "▼" : "";
        targetBar.toggleAttribute("data-rocket", Math.abs(diff) >= 10);
        if (targetJumping && loadedTarget !== undefined && current === targetTurn) {
          targetJumping = false;
          targetFollow = true;
        }
        targetBar.toggleAttribute("data-jumping", targetJumping);
        if (!targetJumping) {
          if (loadedTarget !== undefined && targetTurn === current) {
            targetFollow = true;
            setTargetStatus("");
          } else {
            setTargetStatus(
              isChinese() ? "目标" : "Target"
            );
          }
        }
        const total = Math.max(1, Math.abs(targetTurn - current));
        const progress = targetTurn === current ? 100 : Math.max(0, 100 - Math.min(95, total * 4));
        targetShaftFill.style.setProperty("--target-progress", progress + "%");
        targetBar.setAttribute("data-visible", "");
        targetBar.removeAttribute("aria-hidden");
        placeTargetBar();
      }

      function commitTarget() {
        if (targetGoTimer !== 0) {
          clearTimeout(targetGoTimer);
          targetGoTimer = 0;
        }
        if (targetBlurTimer !== 0) {
          clearTimeout(targetBlurTimer);
          targetBlurTimer = 0;
        }
        const parsed = Number.parseInt(targetInput.value, 10);
        targetEditing = false;
        targetBar.removeAttribute("data-editing");
        if (!Number.isFinite(parsed) || parsed < 1) {
          targetInput.value = targetCommitted === null ? String(targetTurn ?? "") : String(targetCommitted);
          updateTargetBar();
          return;
        }
        const turn = Math.max(1, Math.floor(parsed));
        targetInput.value = String(turn);
        jumpToTurn(turn);
      }

      function scheduleTargetGo() {
        if (targetGoTimer !== 0) clearTimeout(targetGoTimer);
        targetGoTimer = window.setTimeout(() => {
          targetGoTimer = 0;
          if (targetEditing) return;
          commitTarget();
        }, TARGET_HOVER_GO_MS);
      }

      function onTargetWheel(event) {
        if (event.ctrlKey || event.metaKey) return;
        event.preventDefault();
        event.stopPropagation();
        noteTocInteraction();
        const now = performance.now();
        if (now - targetWheelAt > 350) targetWheelAccum = 0;
        targetWheelAt = now;
        const value = event.deltaY !== 0 ? event.deltaY : event.deltaX;
        if (value === 0) return;
        const pixels = event.deltaMode === 1
          ? (value < 0 ? -STEP_THRESHOLD : STEP_THRESHOLD)
          : value;
        if (targetWheelAccum !== 0 && Math.sign(pixels) !== Math.sign(targetWheelAccum)) {
          targetWheelAccum = 0;
        }
        targetWheelAccum += pixels;
        if (Math.abs(targetWheelAccum) < STEP_THRESHOLD) return;
        const steps = targetWheelAccum > 0 ? 1 : -1;
        targetWheelAccum = 0;
        const base = Number.parseInt(targetInput.value, 10);
        const next = Math.max(1, (Number.isFinite(base) ? base : (targetTurn ?? 1)) + steps);
        targetTurn = next;
        targetFollow = false;
        targetEditing = document.activeElement === targetInput;
        targetInput.value = String(next);
        updateTargetBar();
        scheduleTargetGo();
      }

      targetMain.addEventListener("wheel", onTargetWheel, { passive: false });
      targetInput.addEventListener("focus", () => {
        targetEditing = true;
        targetBar.setAttribute("data-editing", "");
        if (targetGoTimer !== 0) {
          clearTimeout(targetGoTimer);
          targetGoTimer = 0;
        }
        if (targetBlurTimer !== 0) {
          clearTimeout(targetBlurTimer);
          targetBlurTimer = 0;
        }
        targetInput.select();
      });
      targetInput.addEventListener("input", () => {
        targetInput.value = targetInput.value.replace(/[^0-9]/g, "").slice(0, 4);
        const parsed = Number.parseInt(targetInput.value, 10);
        if (Number.isFinite(parsed)) {
          targetTurn = Math.max(1, parsed);
          targetFollow = false;
          updateTargetBar();
        }
      });
      targetInput.addEventListener("blur", () => {
        if (!targetEditing) return;
        if (targetGoTimer !== 0) clearTimeout(targetGoTimer);
        targetBlurTimer = window.setTimeout(() => {
          targetBlurTimer = 0;
          if (targetEditing) commitTarget();
        }, TARGET_BLUR_GO_MS);
      });
      targetInput.addEventListener("keydown", (event) => {
        if (event.key === "Enter") {
          event.preventDefault();
          event.stopPropagation();
          commitTarget();
          targetInput.blur();
          return;
        }
        if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          if (targetGoTimer !== 0) clearTimeout(targetGoTimer);
          if (targetBlurTimer !== 0) clearTimeout(targetBlurTimer);
          targetEditing = false;
          targetBar.removeAttribute("data-editing");
          targetInput.value = String(targetCommitted ?? targetTurn ?? "");
          targetInput.blur();
          updateTargetBar();
          return;
        }
        if (!/^[0-9]$/.test(event.key) && !["Backspace", "Delete", "ArrowLeft", "ArrowRight", "Tab"].includes(event.key)) {
          event.preventDefault();
        }
      });

      function onTargetBarPointerDown(event) {
        event.stopPropagation();
      }
      targetBar.addEventListener("pointerdown", onTargetBarPointerDown, true);

      function beginSelectionBlock(scrollport) {
        if (selectionBlocked) return;
        selectionBlocked = true;
        selectionScrollport = scrollport;
        scrollport.setAttribute("data-dsh-turn-gesture", "");
        const selection = window.getSelection();
        if (selection !== null) selection.removeAllRanges();
      }

      function endSelectionBlock() {
        if (!selectionBlocked) return;
        selectionBlocked = false;
        if (selectionScrollport !== null) {
          selectionScrollport.removeAttribute("data-dsh-turn-gesture");
        }
        selectionScrollport = null;
      }

      function disarm() {
        if (armedScrollport !== null) {
          armedScrollport.removeAttribute("data-dsh-turn-armed");
        }
        debug("disarm", { port: portTag(armedScrollport) });
        armed = false;
        armedScrollport = null;
        activePointerId = null;
        accumulated = 0;
        gesture = null;
        pointerDownInfo = null;
        cancelTocShow();
        cancelTocClickShow();
        endSelectionBlock();
        stopGestureObserver();
        if (tocVisible) scheduleTocHide();
      }

      function syncHalfStepOption() {
        tocOption.setAttribute("aria-pressed", halfStep ? "true" : "false");
      }

      function setHalfStep(value) {
        const next = value === true;
        if (next === halfStep) return halfStep;
        halfStep = next;
        writeHalfStepSetting(halfStep);
        gesture = null;
        syncHalfStepOption();
        debug("option", { halfStep });
        return halfStep;
      }

      function syncSkimOption() {
        tocSkimOption.setAttribute("aria-pressed", skim ? "true" : "false");
      }

      function setSkim(value) {
        const next = value === true;
        if (next === skim) return skim;
        skim = next;
        writeSkimSetting(skim);
        gesture = null;
        syncSkimOption();
        debug("option", { skim });
        return skim;
      }

      function syncSkimOverlapOption() {
        if (document.activeElement !== tocOverlapInput) {
          tocOverlapInput.value = String(skimOverlap);
        }
      }

      function setSkimOverlap(value) {
        const next = clampSkimOverlap(value);
        if (next !== skimOverlap) {
          skimOverlap = next;
          writeSkimOverlapSetting(skimOverlap);
          gesture = null;
          debug("option", { skimOverlap });
        }
        syncSkimOverlapOption();
        return skimOverlap;
      }

      tocOverlapInput.addEventListener("input", () => {
        if (tocOverlapInput.value.trim() === "") return;
        setSkimOverlap(tocOverlapInput.value);
      });
      const commitOverlapInput = () => {
        const raw = tocOverlapInput.value.trim();
        const next = setSkimOverlap(raw === "" ? skimOverlap : raw);
        tocOverlapInput.value = String(next);
      };
      tocOverlapInput.addEventListener("change", commitOverlapInput);
      tocOverlapInput.addEventListener("blur", commitOverlapInput);

      /** 正文翻页时可见内容的下边缘：避开固定在底部的输入框及其遮罩。 */
      function bodyViewportHeight(scrollport) {
        const rect = scrollport.getBoundingClientRect();
        const composerTop = composerTopOf(scrollport, rect);
        const bottom = composerTop !== null
          ? Math.min(rect.bottom, composerTop - 8)
          : rect.bottom;
        return Math.max(1, bottom - rect.top);
      }

      function pageStartsOf(state, index) {
        let starts = state.pages.get(index);
        if (starts === undefined) {
          const stop = state.stops[index];
          if (stop === undefined || stop.kind !== "body") return [];
          if (skim) {
            starts = computeBodyPageStarts(
              state.scrollport,
              stop.element,
              skimOverlap,
              bodyViewportHeight(state.scrollport)
            );
          } else {
            const maximum = Math.max(
              0,
              state.scrollport.scrollHeight - state.scrollport.clientHeight
            );
            starts = [Math.max(
              0,
              Math.min(maximum, topOfElement(state.scrollport, stop.element) - PAGE_TOP_GAP)
            )];
          }
          state.pages.set(index, starts);
        }
        return starts;
      }

      function pageIndexAt(starts, scrollTop) {
        let found = 0;
        for (let index = 0; index < starts.length; index += 1) {
          if (starts[index] <= scrollTop + 1) found = index;
          else break;
        }
        return found;
      }

      function scrollToBodyPage(scrollport, state, index, page) {
        const starts = pageStartsOf(state, index);
        if (starts.length === 0) return;
        const clamped = Math.max(0, Math.min(starts.length - 1, page));
        const maximum = Math.max(0, scrollport.scrollHeight - scrollport.clientHeight);
        scrollport.scrollTop = Math.max(0, Math.min(maximum, starts[clamped]));
      }

      function step(scrollport, direction) {
        const now = performance.now();
        if (
          gesture !== null
          && gesture.stops.some((stop) => !stop.element.isConnected)
        ) {
          gesture = null;
        }
        if (
          gesture === null
          || gesture.scrollport !== scrollport
          || now - gesture.at > GESTURE_IDLE_MS
        ) {
          const turns = collectTurns(scrollport);
          if (turns.length === 0) {
            // DOM 正在换页时不要让滚轮手势吞掉所有滚动，交还给原生滚动。
            armed = false;
            armedScrollport = null;
            activePointerId = null;
            gesture = null;
            stopGestureObserver();
            return;
          }
          const stops = buildSteps(turns, halfStep, skim);
          let index = readingIndex(scrollport, stops);
          // readingIndex 拿阅读线判断当前轮；翻页落点是视口顶部的行。若阅读线已经
          // 越过下一个停靠点，而视口顶部还没到，先把游标退回到视口顶部之前的
          // 停靠点，避免第一下滚轮跳过整页或滚回原页。
          const atBottom = scrollport.scrollTop + scrollport.clientHeight
            >= scrollport.scrollHeight - 2;
          if (!atBottom) {
            while (index > 0) {
              const stop = stops[index];
              if (stop === undefined) break;
              if (topOfElement(scrollport, stop.element) - 12 <= scrollport.scrollTop + 1) break;
              index -= 1;
            }
          }
          gesture = {
            scrollport,
            stops,
            index,
            page: 0,
            pages: new Map(),
            at: now
          };
          const current = gesture.index >= 0 ? stops[gesture.index] : undefined;
          if (current !== undefined && current.kind === "body") {
            const starts = pageStartsOf(gesture, gesture.index);
            gesture.page = pageIndexAt(starts, scrollport.scrollTop);
          }
        } else {
          gesture.at = now;
        }

        beginSelectionBlock(scrollport);
        if (tocVisible && tocScrollport !== scrollport) {
          tocScrollport = scrollport;
          placeToc(scrollport);
          refreshToc(true);
          if (tocObserver !== null) {
            tocObserver.disconnect();
            tocObserver.observe(scrollport);
          }
          if (tocMutations !== null) {
            tocMutations.disconnect();
            tocMutations.observe(scrollport, {
              childList: true,
              subtree: true,
              attributes: true,
              attributeFilter: ["data-chat-turn"]
            });
          }
        }

        const last = gesture.stops.length - 1;
        const stopAt = (position) =>
          position >= 0 && position <= last ? gesture.stops[position] : undefined;
        let index = gesture.index;
        let page = gesture.page;
        let edge = null;
        const current = stopAt(index);
        if (direction > 0) {
          if (index < 0) {
            index = 0;
            page = 0;
          } else if (current !== undefined && current.kind === "body") {
            const starts = pageStartsOf(gesture, index);
            if (page < starts.length - 1) {
              page += 1;
            } else if (index < last) {
              index += 1;
              page = 0;
            } else {
              edge = "bottom";
              page = Math.max(0, starts.length - 1);
            }
          } else if (index < last) {
            index += 1;
            page = 0;
          } else {
            edge = "bottom";
          }
        } else if (index <= 0) {
          edge = "top";
          index = 0;
          page = 0;
        } else if (current !== undefined && current.kind === "body" && page > 0) {
          page -= 1;
        } else {
          index -= 1;
          page = 0;
          const previous = stopAt(index);
          if (previous !== undefined && previous.kind === "body") {
            const starts = pageStartsOf(gesture, index);
            page = Math.max(0, starts.length - 1);
          }
        }

        const target = stopAt(index);
        let pageCount = 0;
        if (target !== undefined && target.kind === "body") {
          const starts = pageStartsOf(gesture, index);
          page = Math.max(0, Math.min(starts.length - 1, page));
          pageCount = starts.length;
        } else {
          page = 0;
        }
        gesture.index = index;
        gesture.page = page;
        activePort = scrollport;
        if (!targetJumping) targetFollow = true;
        scheduleTargetRefresh();
        if (edge === "top") {
          // 落顶后即使没有新的 scroll 事件，也在动画结束后检查一次。
          window.setTimeout(() => {
            if (scrollport.isConnected) scheduleOlderCheck(scrollport);
          }, 220);
        }
        if (target !== undefined) {
          debug("step", {
            port: portTag(scrollport),
            direction,
            index,
            page,
            pageCount,
            turn: target.turn,
            kind: target.kind,
            edge
          });
          if (edge === null && target.kind === "body") {
            scrollToBodyPage(scrollport, gesture, index, page);
          } else {
            scrollToAnchor(scrollport, gesture.stops, index, edge);
          }
        }
        if (tocVisible) {
          scheduleTocRefresh();
          scheduleTocHide();
        }
      }

      function onPointerDown(event) {
        suppressContextMenu = false;
        debug("pointerdown-raw", {
          target: targetTag(event.target),
          button: event.button,
          buttons: event.buttons,
          x: Math.round(event.clientX),
          y: Math.round(event.clientY),
          ports: document.querySelectorAll("[data-conversation-scroll]").length,
          point: portTag(conversationAtPoint(event.clientX, event.clientY)),
          toc: tocVisible
        });
        if (event.button !== 0 && event.button !== 1 && event.button !== 2) return;
        if (event.button === 1) event.preventDefault(); // 中键：别触发自动滚动/粘贴
        if (event.pointerType && event.pointerType !== "mouse" && event.pointerType !== "pen") {
          return;
        }
        if (event.ctrlKey || event.metaKey) return; // 保留 Ctrl+右键 菜单
        cancelTocClickShow();
        // 目录打开时，点击目录外先关闭；左键/中键到此为止，
        // 右键继续开始轮次手势，按住后可以直接滚轮。
        if (tocVisible) {
          if (toc.contains(event.target)) return;
          debug("toc-pointerdown-outside", {
            target: targetTag(event.target),
            x: Math.round(event.clientX),
            y: Math.round(event.clientY)
          });
          hideToc("outside-pointerdown");
          if (event.button !== 2) return;
        }
        if (isTocIgnoredTarget(event.target)) return;
        const scrollport = conversationScrollport(event.target)
          || conversationAtPoint(event.clientX, event.clientY);
        if (scrollport === null) return;
        activePort = scrollport;
        scheduleTargetRefresh();
        debug("pointerdown", {
          target: targetTag(event.target),
          point: portTag(conversationAtPoint(event.clientX, event.clientY)),
          port: portTag(scrollport)
        });
        // 右键按住 + 滚轮才是轮次手势。contextmenu 的触发时机因平台而异：
        // 按下即触发的平台上，普通右键菜单也会被手势占用，需要菜单时用
        // Ctrl+右键（上面的修饰键分支会让路）。
        if (event.button === 2) {
          // 不调用 preventDefault：否则会改变各平台的右键菜单时序。
          armed = true;
          armedScrollport = scrollport;
          activePointerId = event.pointerId;
          scrollport.setAttribute("data-dsh-turn-armed", "");
          observeGesture(scrollport);
          return;
        }
        // 目录仍由左键/中键打开：按住一会儿或单击后稍等。目录与
        // 滚轮手势都可以从按钮/工具行起手；只有输入区和宽度调整
        // 手柄被 isTocIgnoredTarget 排除。
        pointerDownInfo = {
          scrollport,
          x: event.clientX,
          y: event.clientY,
          pointerId: event.pointerId,
          moved: false
        };
        scheduleTocShow(scrollport, event);
      }

      function onMouseDown(event) {
        if (event.button !== 1) return;
        if (isTocIgnoredTarget(event.target)) return;
        const port = conversationScrollport(event.target)
          || conversationAtPoint(event.clientX, event.clientY);
        if (port !== null) event.preventDefault();
      }

      function onAuxClick(event) {
        if (event.button !== 1) return;
        if (isTocIgnoredTarget(event.target)) return;
        const port = conversationScrollport(event.target)
          || conversationAtPoint(event.clientX, event.clientY);
        if (port !== null) event.preventDefault();
      }

      function onPointerMove(event) {
        if (pointerDownInfo !== null && event.pointerId === pointerDownInfo.pointerId) {
          const dx = event.clientX - pointerDownInfo.x;
          const dy = event.clientY - pointerDownInfo.y;
          if (dx * dx + dy * dy > TOC_MOVE_CANCEL_PX * TOC_MOVE_CANCEL_PX) {
            pointerDownInfo.moved = true;
            cancelTocShow();
          }
        }
        if (tocHold === null || event.pointerId !== tocHold.pointerId) return;
        const dx = event.clientX - tocHold.x;
        const dy = event.clientY - tocHold.y;
        if (dx * dx + dy * dy > TOC_MOVE_CANCEL_PX * TOC_MOVE_CANCEL_PX) {
          cancelTocShow();
        }
      }

      function onPointerRelease(event) {
        debug("pointerup-raw", {
          target: targetTag(event?.target),
          pointerId: event?.pointerId ?? null,
          activePointerId,
          armed
        });
        if (
          event !== undefined
          && typeof event.pointerId === "number"
          && activePointerId !== null
          && event.pointerId !== activePointerId
        ) {
          return;
        }
        const info = pointerDownInfo;
        const showed = tocVisible;
        const releasePort = armedScrollport;
        disarm();
        if (releasePort !== null && releasePort.isConnected) {
          scheduleOlderCheck(releasePort);
        }
        // 单击（没有拖动）也允许在延迟后打开目录；按住超过 TOC_DELAY_MS
        // 的情况已经由 showToc 打开，不再重复计时。
        if (info !== null && !info.moved && !showed && info.scrollport.isConnected) {
          cancelTocClickShow();
          tocClickTimer = window.setTimeout(() => {
            tocClickTimer = 0;
            if (!armed && !tocVisible && info.scrollport.isConnected) {
              showToc(info.scrollport);
            }
          }, TOC_DELAY_MS);
        }
      }

      function onBlur(event) {
        // window 的 capture 监听也会收到按钮等子元素的 blur；只有窗口
        // 本身失焦才应结束手势/关闭目录，否则点第二行目录就会被误关。
        if (event !== undefined && event.target !== window && event.target !== document) return;
        disarm();
        hideToc("blur");
      }

      function onWheel(event) {
        debug("wheel-raw", {
          target: targetTag(event.target),
          dy: event.deltaY,
          dx: event.deltaX,
          mode: event.deltaMode,
          buttons: event.buttons,
          x: Math.round(event.clientX),
          y: Math.round(event.clientY),
          ports: document.querySelectorAll("[data-conversation-scroll]").length,
          point: portTag(conversationAtPoint(event.clientX, event.clientY)),
          armed,
          toc: tocVisible
        });
        if (event.ctrlKey || event.metaKey) return;
        if (tocVisible && toc.contains(event.target)) return;
        if (isTocIgnoredTarget(event.target)) return;

        const pointPort = conversationAtPoint(event.clientX, event.clientY)
          || conversationScrollport(event.target);
        const pressed = armed
          || (pointPort !== null && (event.buttons & 2) === 2); // 右键按住
        let scrollport = pointPort || (armed ? armedScrollport : null);
        if (scrollport === null || !scrollport.isConnected) {
          // 历史加载/会话重渲染可能替换卷轴节点；同一次按住里重新挂到
          // 当前卷轴，避免后续滚轮因为旧节点 disconnected 而全部失效。
          scrollport = pointPort || visibleConversationScrollport();
          if (scrollport === null || !scrollport.isConnected) return;
        }
        if (armed && armedScrollport !== scrollport) {
          armedScrollport = scrollport;
          scrollport.setAttribute("data-dsh-turn-armed", "");
          if (gesture !== null && gesture.scrollport !== scrollport) gesture = null;
          observeGesture(scrollport);
        }

        activePort = scrollport;
        if (targetJumping) {
          // 用户重新滚动会话时取消目标跳转，避免“前往中”长期盖住阅读状态。
          targetJumpToken += 1;
          targetJumping = false;
          targetFollow = true;
        }
        scheduleTargetRefresh();
        const delta = wheelDeltaPixels(event, scrollport);
        if (delta === 0) return;
        debug("wheel", {
          target: targetTag(event.target),
          point: portTag(pointPort),
          port: portTag(scrollport),
          armed,
          buttons: event.buttons,
          delta,
          mode: event.deltaMode,
          before: Math.round(scrollport.scrollTop)
        });

        // 首次向上滚动就把目录带出来；这比只依赖“点击后延迟”更可靠。
        if (delta < 0 && !tocVisible) showToc(scrollport);

        if (!pressed) return;
        if (!armed && isIgnoredTarget(event.target)) return;
        // 右键滚轮手势结束后，松开右键时浏览器还会派发 contextmenu；
        // 这一次菜单要压掉，但不会影响下一次普通右键。
        suppressContextMenu = true;

        // 只阻止原生像素滚动，不要 stopPropagation：DSH 在 scroller 的
        // capture 阶段监听 wheel 并调用 stopPreserving()。如果这里截断事件，
        // 历史加载后的 paging 锚点就永远不会释放，同一次按住会一直锁死。
        event.preventDefault();

        const now = performance.now();
        if (now - accumulatedAt > 250) accumulated = 0;
        accumulatedAt = now;
        if (accumulated !== 0 && Math.sign(delta) !== Math.sign(accumulated)) {
          accumulated = 0;
        }
        accumulated += delta;
        if (Math.abs(accumulated) < STEP_THRESHOLD) return;
        const direction = accumulated > 0 ? 1 : -1;
        accumulated = 0;
        step(scrollport, direction);
      }

      function onContextMenu(event) {
        const fromRightGesture = armed
          || (suppressContextMenu && event.button === 2);
        if (!fromRightGesture) return;
        debug("contextmenu-suppressed", {
          target: targetTag(event.target),
          armed,
          button: event.button
        });
        suppressContextMenu = false;
        event.preventDefault();
        // 同时挡住 DSH 自己的 contextmenu 监听（文字交互菜单）。
        event.stopPropagation();
      }

      function onAnyScroll(event) {
        const target = event.target;
        if (isElement(target) && target.matches("[data-conversation-scroll]")) {
          activePort = target;
          scheduleTargetRefresh();
          if (target.scrollTop > target.clientHeight * (OLDER_PREFETCH_VIEWPORTS + 0.5)) {
            olderBurst.delete(target);
          }
          scheduleOlderCheck(target);
        }
        if (!tocVisible || tocScrollport === null) return;
        if (toc.contains(target)) {
          scheduleTocHide();
          return;
        }
        if (target === tocScrollport || (isElement(target) && tocScrollport.contains(target))) {
          scheduleTocRefresh();
          scheduleTocHide();
        }
      }

      function onScrollEnd(event) {
        const target = event.target;
        if (!isElement(target) || !target.matches("[data-conversation-scroll]")) return;
        if (armed) scheduleOlderCheck(target);
        else maybeLoadOlder(target);
      }

      function onKeyDown(event) {
        if (event.key === "Escape" && tocVisible) hideToc("escape");
      }

      function onResize() {
        gesture = null;
        if (tocVisible && tocScrollport !== null) placeToc(tocScrollport);
        placeTargetBar();
        scheduleTargetRefresh();
      }

      function onSelectStart(event) {
        if (selectionBlocked) event.preventDefault();
      }

      function onDragStart(event) {
        if (selectionBlocked) event.preventDefault();
      }

      function onVisibilityChange() {
        if (document.hidden) {
          disarm();
          hideToc("hidden");
        }
      }

      function onStorage(event) {
        if (event.key === null || event.key === HALF_STEP_STORAGE_KEY) {
          const next = readHalfStepSetting();
          if (next !== halfStep) {
            halfStep = next;
            gesture = null;
            syncHalfStepOption();
          }
        }
        if (event.key === null || event.key === SKIM_STORAGE_KEY) {
          const next = readSkimSetting();
          if (next !== skim) {
            skim = next;
            gesture = null;
            syncSkimOption();
          }
        }
        if (event.key === null || event.key === SKIM_OVERLAP_STORAGE_KEY) {
          const next = readSkimOverlapSetting();
          if (next !== skimOverlap) {
            skimOverlap = next;
            gesture = null;
            syncSkimOverlapOption();
          }
        }
      }

      function noteTocInteraction() {
        tocHover = true;
        if (tocHideTimer !== 0) {
          clearTimeout(tocHideTimer);
          tocHideTimer = 0;
        }
      }

      toc.addEventListener("pointerenter", noteTocInteraction);
      toc.addEventListener("pointerdown", noteTocInteraction, true);
      toc.addEventListener("pointermove", noteTocInteraction, true);
      toc.addEventListener("focusin", noteTocInteraction, true);
      toc.addEventListener("pointerleave", () => {
        tocHover = false;
        scheduleTocHide();
      });
      toc.addEventListener("focusout", () => {
        if (!toc.contains(document.activeElement)) {
          tocHover = false;
          scheduleTocHide();
        }
      });

      previousQuickTurnApi = window.__DSH_TURN__;
      previousQuickTurnApiLegacy = window.__DSH_JUMP__;
      const quickTurnApi = {
        version: "0.9.7",
        goto: externalGoto,
        currentTurn: currentTurnNumber,
        targetTurn: () => targetTurn,
        jumping: () => targetJumping,
        halfStep: () => halfStep,
        setHalfStep: setHalfStep,
        skim: () => skim,
        setSkim: setSkim,
        skimOverlap: () => skimOverlap,
        setSkimOverlap: setSkimOverlap
      };
      window.__DSH_TURN__ = quickTurnApi;
      window.__DSH_JUMP__ = quickTurnApi;
      window.addEventListener("dsh-turn:goto", onQuickTurnGoto);
      window.addEventListener("dsh-jump:goto", onQuickTurnGoto);
      window.addEventListener("message", onQuickTurnMessage);
      tryInitialQuickTurn();

      window.addEventListener("mousedown", onMouseDown, true);
      window.addEventListener("auxclick", onAuxClick, true);
      window.addEventListener("pointerdown", onPointerDown, true);
      window.addEventListener("pointermove", onPointerMove, true);
      window.addEventListener("pointerup", onPointerRelease, true);
      window.addEventListener("pointercancel", onPointerRelease, true);
      window.addEventListener("blur", onBlur, true);
      window.addEventListener("wheel", onWheel, { capture: true, passive: false });
      window.addEventListener("contextmenu", onContextMenu, true);
      window.addEventListener("keydown", onKeyDown, true);
      window.addEventListener("resize", onResize);
      document.addEventListener("scroll", onAnyScroll, true);
      document.addEventListener("scrollend", onScrollEnd, true);
      document.addEventListener("selectstart", onSelectStart, true);
      document.addEventListener("dragstart", onDragStart, true);
      document.addEventListener("visibilitychange", onVisibilityChange);
      window.addEventListener("storage", onStorage);

      // 页面打开时如果会话恢复在靠近顶部的位置，也提前补一页历史。
      updateTargetBar();
      targetPlaceTimer = window.setInterval(placeTargetBar, 800);

      olderInitialTimer = window.setTimeout(() => {
        olderInitialTimer = 0;
        for (const scrollport of document.querySelectorAll("[data-conversation-scroll]")) {
          if (scrollport.getClientRects().length > 0) maybeLoadOlder(scrollport);
        }
      }, 1200);

      return () => {
        window.removeEventListener("mousedown", onMouseDown, true);
        window.removeEventListener("auxclick", onAuxClick, true);
        window.removeEventListener("dsh-turn:goto", onQuickTurnGoto);
        window.removeEventListener("dsh-jump:goto", onQuickTurnGoto);
        window.removeEventListener("message", onQuickTurnMessage);
        window.removeEventListener("pointerdown", onPointerDown, true);
        window.removeEventListener("pointermove", onPointerMove, true);
        window.removeEventListener("pointerup", onPointerRelease, true);
        window.removeEventListener("pointercancel", onPointerRelease, true);
        window.removeEventListener("blur", onBlur, true);
        window.removeEventListener("wheel", onWheel, true);
        window.removeEventListener("contextmenu", onContextMenu, true);
        window.removeEventListener("keydown", onKeyDown, true);
        window.removeEventListener("resize", onResize);
        document.removeEventListener("scroll", onAnyScroll, true);
        document.removeEventListener("scrollend", onScrollEnd, true);
        document.removeEventListener("selectstart", onSelectStart, true);
        document.removeEventListener("dragstart", onDragStart, true);
        document.removeEventListener("visibilitychange", onVisibilityChange);
        window.removeEventListener("storage", onStorage);
        if (tocShowTimer !== 0) clearTimeout(tocShowTimer);
        if (tocHideTimer !== 0) clearTimeout(tocHideTimer);
        if (tocClickTimer !== 0) clearTimeout(tocClickTimer);
        disposed = true;
        if (olderInitialTimer !== 0) clearTimeout(olderInitialTimer);
        if (olderCheckTimer !== 0) clearTimeout(olderCheckTimer);
        if (olderFollowupTimer !== 0) clearTimeout(olderFollowupTimer);
        if (targetGoTimer !== 0) clearTimeout(targetGoTimer);
        if (targetBlurTimer !== 0) clearTimeout(targetBlurTimer);
        if (targetRefreshRaf !== 0) cancelAnimationFrame(targetRefreshRaf);
        if (targetPlaceTimer !== 0) clearInterval(targetPlaceTimer);
        targetJumpToken += 1;
        if (initialTurnTimer !== 0) clearTimeout(initialTurnTimer);
        if (window.__DSH_TURN__ === quickTurnApi) {
          if (previousQuickTurnApi !== undefined) window.__DSH_TURN__ = previousQuickTurnApi;
          else delete window.__DSH_TURN__;
        }
        if (window.__DSH_JUMP__ === quickTurnApi) {
          if (previousQuickTurnApiLegacy !== undefined) window.__DSH_JUMP__ = previousQuickTurnApiLegacy;
          else delete window.__DSH_JUMP__;
        }
        if (tocRaf !== 0) cancelAnimationFrame(tocRaf);
        if (tocObserver !== null) tocObserver.disconnect();
        if (tocMutations !== null) tocMutations.disconnect();
        stopGestureObserver();
        endSelectionBlock();
        delete document.body.dataset.dshQuickTurnToc;
        if (window.__DSH_TURN_DEBUG__ !== undefined) {
          delete window.__DSH_TURN_DEBUG__;
        }
        if (window.__DSH_JUMP_DEBUG__ !== undefined) {
          delete window.__DSH_JUMP_DEBUG__;
        }
        style.remove();
        toc.remove();
        targetBar.remove();
      };
    }

    function apply(ctx) {
      console.info("[dsh-turn] loaded 0.9.7");
      // 先接管会话 URL，再安装轮次 UI；轮次初始跳转会等 session 状态就绪。
      installSessionUrl(ctx);
      ctx.effect(() => install(ctx), "dsh-turn: jump navigation");
    }

    exports.apply = apply;
    exports.inject = ["sessions", "uiWorkspace"];
    return module.exports;
  }
});
