/**
 * Selection kit — Codex-style annotations plus persistent reading highlights.
 *
 * Two selection actions replace the shipped quote button:
 *   - add to chat: the passage becomes a numbered annotation with a speech-bubble
 *     number badge at the end of the selection, a chip inside the composer card,
 *     and a hover list that edits or deletes entries; the numbered block rides
 *     along with the next message;
 *   - highlight: paints a persistent reading highlight.
 *
 * Badges are children of the conversation scroller (content coordinates), so they
 * scroll with the text. The composer chip is a real child of the composer card,
 * so it takes layout space instead of floating over the page.
 */
window.__ModuleLoader__.load({
  id: 'dsh-selection-kit',
  factory(require) {
    const React = require('react')
    const h = React.createElement

    const NS = 'selectionKit'
    const ANNOTATION_KEY = 'dsh.selectionKit.annotations.v2'
    const HIGHLIGHT_KEY = 'dsh.selectionKit.highlights.v2'
    const PREFS_KEY = 'dsh.selectionKit.highlightPrefs.v1'
    const HL_SELECTION = 'dsh-selk-selection'
    const BADGE_SIZE = 20
    const LIST_WIDTH = 380
    const EDITOR_WIDTH = 320
    const DEFAULT_PREFS = { color: '#FFFF00', opacity: 0.55 }
    const EMPTY = Object.freeze([])

    /** Module-level runtime: plugin context and copy for helpers outside React. */
    const runtime = { ctx: null, bound: null }

    // ------------------------------------------------------------------ copy

    const DICTIONARIES = {
      en: {
        'menu.add': 'Add to chat',
        'menu.highlight': 'Highlight',
        'menu.label': 'Selection actions',
        'input.placeholder': 'Add an optional comment...',
        'input.confirm': 'Confirm',
        'chip.unit': 'annotations',
        'chip.one': 'annotation',
        'chip.clear': 'Clear all annotations',
        'list.source': 'Selected text:',
        'list.note': 'Comment:',
        'list.edit': 'Edit',
        'list.delete': 'Delete',
        'editor.cancel': 'Cancel',
        'editor.save': 'Save',
        'editor.delete': 'Delete annotation',
        'editor.placeholder': 'Ask about this passage...',
        'notice.anchorFailed': 'Could not anchor this selection. Try selecting the text again.',
        'notice.attachFailed': 'Could not attach the annotations to this message.',
        'hl.remove': 'Remove highlight',
        'hl.yellow': 'Yellow',
        'hl.green': 'Green',
        'hl.blue': 'Blue',
        'hl.pink': 'Pink',
        'hl.custom': 'Custom',
        'hl.settings': 'Highlight settings',
        'hl.defaultColor': 'Default color',
        'hl.opacity': 'Opacity',
        'hl.reset': 'Reset',
        'hl.done': 'Done',
        'hl.note': 'New highlights use these settings.',
        'block.intro': 'I annotated the following passages; respond to each one:',
        'block.source': 'Excerpt',
        'block.note': 'Comment',
        'block.ask': 'Answer the numbered annotations, then my question below.',
      },
      zh: {
        'menu.add': '添加到对话',
        'menu.highlight': '高亮',
        'menu.label': '选区操作',
        'input.placeholder': '添加可选评论...',
        'input.confirm': '确认',
        'chip.unit': '条注释',
        'chip.one': '条注释',
        'chip.clear': '清空全部注释',
        'list.source': '所选文本：',
        'list.note': '用户评论：',
        'list.edit': '编辑',
        'list.delete': '删除',
        'editor.cancel': '取消',
        'editor.save': '保存',
        'editor.delete': '删除注释',
        'editor.placeholder': '针对这段内容继续问…',
        'notice.anchorFailed': '没能定位这段文字，请重新选择。',
        'notice.attachFailed': '没能把注释附加到这条消息。',
        'hl.remove': '取消高亮',
        'hl.yellow': '黄色',
        'hl.green': '绿色',
        'hl.blue': '蓝色',
        'hl.pink': '粉色',
        'hl.custom': '自定义',
        'hl.settings': '高亮设置',
        'hl.defaultColor': '默认颜色',
        'hl.opacity': '透明度',
        'hl.reset': '恢复默认',
        'hl.done': '完成',
        'hl.note': '新添加的高亮使用这些设置。',
        'block.intro': '我批注了以下内容，请逐条回应：',
        'block.source': '原文',
        'block.note': '评论',
        'block.ask': '请按编号回应上面的批注，再回答我下面的问题。',
      },
    }

    // ------------------------------------------------------------------ styles

    const GLOBAL_CSS = `::highlight(${HL_SELECTION}){background-color:rgba(0,136,255,0.22);}`

    const UI_CSS = [
      /* ---- selection capsule: one border, one shadow, stable size ---- */
      '.dsh-selk-row{display:inline-flex;align-items:center;gap:2px;padding:2px;border-radius:999px;background:var(--dsw-alias-button-floating-fill);--dsw-elevation-stroke-color:var(--dsw-alias-border-l3);box-shadow:var(--dsw-elevation-panel);}',
      '.dsh-selk-act{display:inline-flex;align-items:center;gap:4px;padding:4px 9px;border:none;border-radius:999px;background:transparent;color:var(--dsw-alias-label-secondary);font:var(--dsw-font-xs-13);white-space:nowrap;cursor:pointer;}',
      '@media (hover:hover){.dsh-selk-act:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary);}}',
      '.dsh-selk-inputrow{display:flex;align-items:center;gap:6px;box-sizing:border-box;width:320px;max-width:100%;height:36px;padding:0 4px 0 12px;border:1px solid var(--dsw-alias-border-l2);border-radius:999px;background:var(--dsw-alias-bg-layer-1);box-shadow:var(--dsw-elevation-soft);}',
      '.dsh-selk-input{flex:1 1 auto;min-width:0;height:24px;padding:0;border:none;background:transparent;color:var(--dsw-alias-label-primary);font:var(--dsw-font-s-14);line-height:24px;outline:none;}',
      '.dsh-selk-input::placeholder{color:var(--dsw-alias-label-tertiary);}',
      '.dsh-selk-ok{flex:none;display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;width:28px;height:28px;padding:0;border:none;border-radius:999px;background:#0088FF;color:#fff;font-size:13px;line-height:1;cursor:pointer;}',
      '@media (hover:hover){.dsh-selk-ok:hover{background:#0077e0;}}',
      '.dsh-selk-ok[disabled]{opacity:.6;cursor:default;}',
      '.dsh-selk-error{position:absolute;top:calc(100% + 6px);left:0;right:0;color:var(--dsw-alias-state-error-primary);font:var(--dsw-font-xs-13);white-space:normal;}',
      /* ---- composer chip (real layout child of the composer card) ---- */
      '[data-selk-chip-host]{display:flex;justify-content:flex-start;padding:2px 12px 0;margin:0;}',
      '.dsh-selk-chipbar{display:inline-flex;align-items:center;gap:10px;box-sizing:border-box;max-width:100%;padding:6px 8px 6px 12px;border:1px solid var(--dsw-alias-border-l1);border-radius:12px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font:var(--dsw-font-s-14);line-height:20px;cursor:default;}',
      '.dsh-selk-chipbar-icon{flex:none;display:inline-flex;width:18px;height:18px;color:#969C94;}',
      '.dsh-selk-chipbar-label{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:15px;font-weight:500;color:var(--dsw-alias-label-primary);}',
      '.dsh-selk-chipbar-clear{flex:none;display:inline-flex;align-items:center;justify-content:center;width:24px;height:24px;padding:0;border:none;border-radius:50%;background:#2b2b2b;color:#fff;cursor:pointer;}',
      '@media (hover:hover){.dsh-selk-chipbar-clear:hover{background:#1f1f1f;}}',
      /* ---- hover list ---- */
      '.dsh-selk-list{position:fixed;z-index:72;box-sizing:border-box;width:420px;max-width:calc(100vw - 24px);max-height:340px;overflow:auto;padding:4px 0;border:1px solid var(--dsw-alias-border-l1);border-radius:16px;background:var(--dsw-alias-bg-layer-1);box-shadow:var(--dsw-elevation-soft);color:var(--dsw-alias-label-primary);font:var(--dsw-font-s-14);}',
      '.dsh-selk-list-row{position:relative;display:flex;gap:10px;padding:10px 14px;}',
      '.dsh-selk-list-sep{height:1px;margin:0 14px;background:var(--dsw-alias-border-l1);}',
      '.dsh-selk-list-body{min-width:0;flex:1 1 auto;padding-right:52px;}',
      '.dsh-selk-list-num{flex:none;width:20px;color:#969C94;font-size:14px;line-height:20px;}',
      '.dsh-selk-list-group + .dsh-selk-list-group{margin-top:8px;}',
      '.dsh-selk-list-label{margin:0;color:#969C94;font-size:13px;font-weight:500;line-height:18px;}',
      '.dsh-selk-list-content{margin:2px 0 0;color:var(--dsw-alias-label-primary);font-size:14px;font-weight:400;line-height:21px;white-space:pre-wrap;word-break:break-word;}',
      
      '.dsh-selk-list-actions{position:absolute;top:8px;right:10px;display:flex;gap:4px;}',
      '.dsh-selk-list-action{display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;padding:0;border:none;border-radius:50%;background:transparent;color:#969C94;cursor:pointer;}',
      '@media (hover:hover){.dsh-selk-list-action:hover{background:var(--dsw-alias-interactive-bg-hover);color:#5F665F;}}',
      /* ---- badge: speech-bubble shape at the end of the selection ---- */
      '.dsh-selk-markers{position:absolute;top:0;left:0;width:100%;height:0;pointer-events:none;z-index:1;}',
      `.dsh-selk-badge{position:absolute;box-sizing:border-box;min-width:${BADGE_SIZE}px;height:${BADGE_SIZE}px;padding:0 5px;border:none;border-radius:11px 11px 11px 3px;background:#0088FF;color:#fff;font-family:var(--dsw-font-family);font-size:11px;font-weight:600;line-height:${BADGE_SIZE}px;text-align:center;pointer-events:auto;cursor:pointer;transform:translateY(-100%);}`,
      '.dsh-selk-badge::after{content:"";position:absolute;inset:-3px;border-radius:14px;}',
      '@media (hover:hover){.dsh-selk-badge:hover{background:#0077e0;}}',
      '.dsh-selk-badge:active{background:#006ad0;}',
      '.dsh-selk-badge:focus-visible{outline:2px solid var(--dsw-alias-border-selected);outline-offset:1px;}',
      /* ---- annotation editor (Codex card) ---- */
      '.dsh-selk-editor{position:fixed;z-index:74;box-sizing:border-box;width:320px;max-width:calc(100vw - 24px);padding:10px 10px 8px;border-radius:var(--dsw-radius-lg);background:var(--dsw-alias-bg-layer-1);--dsw-elevation-stroke-color:var(--dsw-alias-border-l3);box-shadow:var(--dsw-elevation-panel);color:var(--dsw-alias-label-primary);font:var(--dsw-font-s-14);}',
      '.dsh-selk-editor-input{display:block;box-sizing:border-box;width:100%;min-height:62px;padding:2px;border:none;background:transparent;color:var(--dsw-alias-label-primary);font:inherit;line-height:1.45;resize:none;outline:none;}',
      '.dsh-selk-editor-input::placeholder{color:var(--dsw-alias-label-tertiary);}',
      '.dsh-selk-editor-foot{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:6px;}',
      '.dsh-selk-editor-actions{display:flex;align-items:center;gap:6px;}',
      '.dsh-selk-iconbtn{display:inline-flex;align-items:center;justify-content:center;width:24px;height:24px;padding:0;border:none;border-radius:var(--dsw-radius-sm);background:transparent;color:var(--dsw-alias-label-tertiary);cursor:pointer;}',
      '@media (hover:hover){.dsh-selk-iconbtn:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary);}}',
      '.dsh-selk-textbtn{padding:5px 10px;border:none;border-radius:var(--dsw-radius-sm);background:transparent;color:var(--dsw-alias-label-secondary);font:var(--dsw-font-xs-13);cursor:pointer;}',
      '@media (hover:hover){.dsh-selk-textbtn:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary);}}',
      '.dsh-selk-savebtn{padding:5px 12px;border:none;border-radius:var(--dsw-radius-sm);background:#0088FF;color:#fff;font:var(--dsw-font-xs-strong-13);cursor:pointer;}',
      '@media (hover:hover){.dsh-selk-savebtn:hover{background:#0077e0;}}',
      /* ---- highlight menu / settings ---- */
      '.dsh-selk-edit{position:fixed;z-index:70;box-sizing:border-box;width:184px;max-width:calc(100vw - 24px);padding:8px 10px;border:1px solid var(--dsw-alias-border-l1);border-radius:12px;background:var(--dsw-alias-bg-layer-1);box-shadow:var(--dsw-elevation-soft);color:var(--dsw-alias-label-primary);font:var(--dsw-font-xs-13);}',
      '.dsh-selk-swatches{display:flex;align-items:center;justify-content:center;gap:8px;margin:0 0 8px;}',
      '.dsh-selk-swatch{position:relative;display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;width:24px;height:24px;padding:0;border:none;border-radius:50%;background-clip:padding-box;color:#111;cursor:pointer;}',
      '.dsh-selk-swatch-add{background:transparent;border:1px solid var(--dsw-alias-border-l3);color:#969C94;}',
      '.dsh-selk-set-row{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:6px 0;}',
      '.dsh-selk-set-row input[type="color"]{width:36px;height:24px;padding:0;border:1px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-xs);background:transparent;}',
      '.dsh-selk-set-row input[type="range"]{flex:1 1 auto;min-width:80px;}',
      '.dsh-selk-foot{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:8px;padding-top:8px;border-top:1px solid var(--dsw-alias-border-l1);}',
      '.dsh-selk-hint{min-width:0;color:var(--dsw-alias-label-tertiary);font:var(--dsw-font-xxs-12);}',
      '.dsh-selk-sep-line{height:1px;margin:0 0 6px;background:var(--dsw-alias-border-l1);}',
      '.dsh-selk-actions-row{display:flex;align-items:center;justify-content:space-between;gap:6px;}',
      '.dsh-selk-action{display:inline-flex;align-items:center;gap:4px;padding:2px 4px;border:none;border-radius:6px;background:transparent;color:#969C94;font:var(--dsw-font-xxs-12);cursor:pointer;}',
      '@media (hover:hover){.dsh-selk-action:hover,.dsh-selk-swatch-add:hover{background:var(--dsw-alias-interactive-bg-hover);color:#5F665F;}}',
      '.dsh-selk-action svg{flex:none;color:#969C94;}',
      '.dsh-selk-notice{position:fixed;left:50%;bottom:96px;transform:translateX(-50%);z-index:80;padding:6px 12px;border-radius:var(--dsw-radius-sm);background:var(--dsw-alias-toast-bg);color:var(--dsw-alias-toast-label);font:var(--dsw-font-xs-13);pointer-events:none;}',
    ].join('\n')

    // ---------------------------------------------------------------- helpers

    function uid() {
      return `a${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`
    }

    function clamp(value, min, max) {
      return Math.min(Math.max(value, min), max)
    }

    /** Collapse whitespace and bound one excerpt for storage and prompts. */
    function squash(text, limit) {
      const flat = String(text ?? '').replace(/\s+/gu, ' ').trim()
      return flat.length > limit ? `${flat.slice(0, limit)}…` : flat
    }

    /** Resolve `#RGB`/`#RRGGBB` plus opacity into a CSS color. */
    function rgbaOf(color, opacity) {
      const hex = String(color ?? '').trim()
      const match = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/iu.exec(hex)
      if (match === null) return `rgba(255,255,0,${clamp(opacity, 0, 1)})`
      let value = match[1]
      if (value.length === 3) value = value.split('').map(part => part + part).join('')
      const n = Number.parseInt(value, 16)
      const r = (n >> 16) & 255
      const g = (n >> 8) & 255
      const b = n & 255
      return `rgba(${r},${g},${b},${clamp(Number(opacity), 0.05, 1)})`
    }

    /** Text nodes of one subtree in reading order, skipping non-prose chrome. */
    function projectText(root) {
      const nodes = []
      const bounds = new Map()
      let text = ''
      const walk = (node) => {
        if (node.nodeType === 3) {
          const value = node.nodeValue ?? ''
          if (value !== '') {
            nodes.push({ node, start: text.length })
            text += value
          }
          return
        }
        if (node.nodeType !== 1) return
        if (node.hasAttribute('hidden') || node.hasAttribute('inert')) return
        if (node.getAttribute('aria-hidden') === 'true') return
        const cls = typeof node.className === 'string' ? node.className : ''
        if (cls.includes('katex-mathml') || cls.includes('sr-only')) return
        const tag = String(node.tagName ?? '').toUpperCase()
        if (tag === 'BUTTON' || tag === 'SCRIPT' || tag === 'STYLE') return
        const start = text.length
        for (const child of node.childNodes) walk(child)
        bounds.set(node, { start, end: text.length })
      }
      walk(root)
      return { text, nodes, bounds }
    }

    /** Character offsets of one DOM Range inside a projected source subtree. */
    function offsetsOfRange(root, range) {
      const { nodes, bounds } = projectText(root)
      const locate = (container, offset, side) => {
        for (const entry of nodes) {
          if (entry.node === container) return entry.start + offset
        }
        if (container.nodeType === 1) {
          const boundsOf = bounds.get(container)
          if (boundsOf === undefined) return null
          return side === 'start' ? boundsOf.start : boundsOf.end
        }
        return null
      }
      const start = locate(range.startContainer, range.startOffset, 'start')
      const end = locate(range.endContainer, range.endOffset, 'end')
      if (start === null || end === null || end < start) return null
      return { start, end }
    }

    /** Rebuild a DOM Range from projected offsets. */
    function rangeOfOffsets(root, start, end) {
      const { nodes } = projectText(root)
      const point = (offset) => {
        for (const entry of nodes) {
          const length = (entry.node.nodeValue ?? '').length
          if (offset <= entry.start + length) {
            return { node: entry.node, offset: clamp(offset - entry.start, 0, length) }
          }
        }
        const last = nodes[nodes.length - 1]
        if (last === undefined) return null
        return { node: last.node, offset: (last.node.nodeValue ?? '').length }
      }
      const from = point(start)
      const to = point(end)
      if (from === null || to === null) return null
      try {
        const range = document.createRange()
        range.setStart(from.node, from.offset)
        range.setEnd(to.node, to.offset)
        return range
      } catch (_error) {
        return null
      }
    }

    /** One selectable source element and its row key. */
    function sourceOf(range) {
      const container = range.startContainer
      const element = container.nodeType === 1 ? container : container.parentElement
      const source = element === null || element === undefined
        ? null
        : element.closest('[data-text-interaction-source]')
      if (source === null) return null
      const row = source.closest('[data-chat-anchor-key]')
      if (row === null) return null
      const sources = [...row.querySelectorAll('[data-text-interaction-source]')]
      const index = sources.indexOf(source)
      if (index < 0) return null
      return { source, row, key: row.getAttribute('data-chat-anchor-key') ?? '', index }
    }

    /** Turn a live Range into a durable text-quote anchor. */
    function captureAnchor(range) {
      const found = sourceOf(range)
      if (found === null) return null
      const projected = projectText(found.source)
      const offsets = offsetsOfRange(found.source, range)
      if (offsets === null) return null
      const exact = projected.text.slice(offsets.start, offsets.end)
      if (exact.trim() === '') return null
      return {
        key: found.key,
        index: found.index,
        start: offsets.start,
        end: offsets.end,
        exact,
        prefix: projected.text.slice(Math.max(0, offsets.start - 24), offsets.start),
        suffix: projected.text.slice(offsets.end, offsets.end + 24),
      }
    }

    /** Score one candidate match of an anchor's exact text by its context. */
    function contextScore(text, at, anchor) {
      let score = 0
      if (anchor.prefix !== '' && text.slice(Math.max(0, at - anchor.prefix.length), at) === anchor.prefix) score += 2
      if (anchor.suffix !== '' && text.slice(at + anchor.exact.length, at + anchor.exact.length + anchor.suffix.length) === anchor.suffix) score += 1
      return score
    }

    /** The rendered conversation container of one Session, when it is mounted. */
    function conversationRoot(sessionId) {
      if (sessionId === undefined || sessionId === null) return null
      for (const root of document.querySelectorAll('[data-conversation-session]')) {
        if (root.getAttribute('data-conversation-session') === sessionId) return root
      }
      return null
    }

    /** Locate one stored anchor in the current DOM, scoped to its conversation. */
    function locateAnchor(anchor, sessionId) {
      if (anchor === null || anchor === undefined) return null
      const scoped = sessionId === undefined ? undefined : conversationRoot(sessionId)
      if (sessionId !== undefined && scoped === null) return null
      const rows = (scoped ?? document).querySelectorAll('[data-chat-anchor-key]')
      let row = null
      for (const candidate of rows) {
        if (candidate.getAttribute('data-chat-anchor-key') === anchor.key) { row = candidate; break }
      }
      if (row === null) return null
      const sources = [...row.querySelectorAll('[data-text-interaction-source]')]
      const source = sources[anchor.index] ?? sources[0]
      if (source === undefined) return null
      const { text } = projectText(source)
      if (text.slice(anchor.start, anchor.end) === anchor.exact && anchor.exact !== '') {
        return rangeOfOffsets(source, anchor.start, anchor.end)
      }
      let best = -1
      let bestScore = -1
      let at = text.indexOf(anchor.exact)
      while (at !== -1) {
        const score = contextScore(text, at, anchor)
        if (score > bestScore) { bestScore = score; best = at }
        if (score >= 3) break
        at = text.indexOf(anchor.exact, at + 1)
      }
      if (best >= 0) return rangeOfOffsets(source, best, best + anchor.exact.length)
      return null
    }

    /** Message block prepended to the outgoing prompt. */
    function buildBlock(list, t) {
      const lines = [t('block.intro')]
      list.forEach((item, index) => {
        lines.push(`${index + 1}. ${t('block.source')}: "${squash(item.text, 800)}"`)
        const note = squash(item.note ?? '', 600)
        if (note !== '') lines.push(`   ${t('block.note')}: ${note}`)
      })
      lines.push(t('block.ask'))
      return lines.join('\n')
    }

    // ---------------------------------------------------------------- stores

    function createSessionStore(storageKey) {
      const data = new Map()
      const subs = new Map()
      let loaded = false
      const load = () => {
        if (loaded) return
        loaded = true
        try {
          const raw = JSON.parse(window.localStorage.getItem(storageKey) ?? '{}')
          if (raw !== null && typeof raw === 'object') {
            for (const [sessionId, list] of Object.entries(raw)) {
              if (Array.isArray(list)) data.set(sessionId, list)
            }
          }
        } catch (_error) { /* unreadable storage starts empty */ }
      }
      const persist = () => {
        try {
          const out = {}
          for (const [sessionId, list] of data) if (list.length > 0) out[sessionId] = list
          window.localStorage.setItem(storageKey, JSON.stringify(out))
        } catch (_error) { /* storage full or denied: keep the in-memory copy */ }
      }
      const emit = (sessionId) => {
        const set = subs.get(sessionId)
        if (set === undefined) return
        for (const listener of [...set]) listener()
      }
      return {
        read(sessionId) {
          load()
          if (sessionId === undefined) return EMPTY
          return data.get(sessionId) ?? EMPTY
        },
        write(sessionId, list) {
          load()
          if (list.length === 0) data.delete(sessionId)
          else data.set(sessionId, list)
          persist()
          emit(sessionId)
        },
        subscribe(sessionId, listener) {
          if (sessionId === undefined) return () => {}
          let set = subs.get(sessionId)
          if (set === undefined) { set = new Set(); subs.set(sessionId, set) }
          set.add(listener)
          return () => {
            set.delete(listener)
            if (set.size === 0) subs.delete(sessionId)
          }
        },
      }
    }

    const annotationStore = createSessionStore(ANNOTATION_KEY)
    const highlightStore = createSessionStore(HIGHLIGHT_KEY)

    function createValueStore(initial) {
      let value = initial
      const subs = new Set()
      return {
        get: () => value,
        set(next) {
          if (Object.is(next, value)) return
          value = next
          for (const listener of [...subs]) listener()
        },
        subscribe(listener) {
          subs.add(listener)
          return () => { subs.delete(listener) }
        },
      }
    }

    const activeSession = createValueStore(undefined)
    const noticeStore = createValueStore(undefined)
    const editorStore = createValueStore(undefined)
    const prefsStore = createValueStore(readPrefs())
    let noticeTimer = 0

    function readPrefs() {
      try {
        const raw = JSON.parse(window.localStorage.getItem(PREFS_KEY) ?? 'null')
        if (raw === null || typeof raw !== 'object') return { ...DEFAULT_PREFS }
        return {
          color: typeof raw.color === 'string' ? raw.color : DEFAULT_PREFS.color,
          opacity: typeof raw.opacity === 'number' ? clamp(raw.opacity, 0.05, 1) : DEFAULT_PREFS.opacity,
        }
      } catch (_error) {
        return { ...DEFAULT_PREFS }
      }
    }

    function writePrefs(next) {
      prefsStore.set(next)
      try { window.localStorage.setItem(PREFS_KEY, JSON.stringify(next)) } catch (_error) { /* ignore */ }
    }

    function showNotice(text) {
      noticeStore.set({ text, seq: Date.now() })
      window.clearTimeout(noticeTimer)
      noticeTimer = window.setTimeout(() => { noticeStore.set(undefined) }, 4000)
    }

    function useSessionList(store, sessionId) {
      const [value, setValue] = React.useState(() => store.read(sessionId))
      React.useEffect(() => {
        setValue(store.read(sessionId))
        return store.subscribe(sessionId, () => setValue(store.read(sessionId)))
      }, [store, sessionId])
      return value
    }

    function useStoreValue(store) {
      const [value, setValue] = React.useState(store.get)
      React.useEffect(() => {
        setValue(store.get())
        return store.subscribe(() => setValue(store.get()))
      }, [store])
      return value
    }

    // ------------------------------------------------------- highlight paint

    function highlightsApi() {
      return typeof CSS !== 'undefined' && CSS.highlights !== undefined ? CSS.highlights : undefined
    }

    function paint(name, ranges) {
      const api = highlightsApi()
      if (api === undefined || typeof Highlight !== 'function') return
      try {
        if (ranges.length === 0) { api.delete(name); return }
        const highlight = new Highlight()
        for (const range of ranges) {
          try { highlight.add(range) } catch (_error) { /* detached range */ }
        }
        api.set(name, highlight)
      } catch (_error) { /* one bad range must not break the page */ }
    }

    function clearPaint(names) {
      const api = highlightsApi()
      if (api === undefined) return
      for (const name of names) {
        try { api.delete(name) } catch (_error) { /* ignore */ }
      }
    }

    /** Style element carrying one `::highlight` rule per color in use. */
    let readingStyle = null
    let readingNames = 0

    /** Paint reading highlights, one generated `::highlight` name per color. */
    function paintReading(entries) {
      if (readingStyle === null) {
        readingStyle = document.createElement('style')
        readingStyle.setAttribute('data-selk-highlights', '')
        document.head.appendChild(readingStyle)
      }
      const byColor = new Map()
      for (const entry of entries) {
        const color = rgbaOf(entry.color, entry.opacity)
        const list = byColor.get(color) ?? []
        list.push(entry.range)
        byColor.set(color, list)
      }
      let css = ''
      let index = 0
      for (const [color, ranges] of byColor) {
        const name = `dsh-selk-hl-${index}`
        css += `::highlight(${name}){background-color:${color};}\n`
        paint(name, ranges)
        index += 1
      }
      for (let stale = index; stale < readingNames; stale += 1) clearPaint([`dsh-selk-hl-${stale}`])
      readingNames = index
      readingStyle.textContent = css
    }

    // -------------------------------------------------------- icons (16px)

    const ICONS = {
      comment: 'M2.5 3.5h11a1.5 1.5 0 0 1 1.5 1.5v5.5a1.5 1.5 0 0 1-1.5 1.5H8.5L5 15v-2H2.5A1.5 1.5 0 0 1 1 11.5V5a1.5 1.5 0 0 1 1.5-1.5Z',
      trash: 'M4 5.2h8M6.4 5.2V3.7a.6.6 0 0 1 .6-.6h2a.6.6 0 0 1 .6.6v1.5M5.4 5.2l.4 8.1h4.4l.4-8.1M7 7.6v3.4M9 7.6v3.4',
      edit: 'M3.4 12.6l.6-2.6 6.2-6.2a1.1 1.1 0 0 1 1.6 0l.8.8a1.1 1.1 0 0 1 0 1.6L6.4 12.4l-3 .2Z',
      gear: 'M6.6 2.6h2.8l.3 1.5c.4.1.8.3 1.2.5l1.4-.6 1.4 2.4-1.1 1.1c.1.4.1.8 0 1.2l1.1 1.1-1.4 2.4-1.4-.6c-.4.2-.8.4-1.2.5l-.3 1.5H6.6l-.3-1.5c-.4-.1-.8-.3-1.2-.5l-1.4.6-1.4-2.4 1.1-1.1a4.7 4.7 0 0 1 0-1.2L2.3 6.4l1.4-2.4 1.4.6c.4-.2.8-.4 1.2-.5l.3-1.5ZM8 6.3a1.7 1.7 0 1 0 0 3.4 1.7 1.7 0 0 0 0-3.4Z',
      check: 'M3.6 8.4l2.7 2.7 6.1-6.3',
      plus: 'M8 3.6v8.8M3.6 8h8.8',
      eraser: 'M6.4 12.8H13M3.2 9.8l4.1-4.1a1.3 1.3 0 0 1 1.8 0l1.9 1.9a1.3 1.3 0 0 1 0 1.8l-2.9 2.9H5.7l-2.5-2.5Z',
      close: 'M4.6 4.6l6.8 6.8M11.4 4.6l-6.8 6.8',
    }

    function svgElement(name, size) {
      const ns = 'http://www.w3.org/2000/svg'
      const svg = document.createElementNS(ns, 'svg')
      svg.setAttribute('viewBox', '0 0 16 16')
      svg.setAttribute('width', String(size))
      svg.setAttribute('height', String(size))
      svg.setAttribute('fill', 'none')
      svg.setAttribute('stroke', 'currentColor')
      svg.setAttribute('stroke-width', '1.3')
      svg.setAttribute('stroke-linecap', 'round')
      svg.setAttribute('stroke-linejoin', 'round')
      const path = document.createElementNS(ns, 'path')
      path.setAttribute('d', ICONS[name])
      svg.appendChild(path)
      return svg
    }

    function icon(name, size) {
      return h('svg', {
        viewBox: '0 0 16 16', width: size, height: size,
        fill: 'none', stroke: 'currentColor', strokeWidth: 1.3,
        strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true,
      }, h('path', { d: ICONS[name] }))
    }

    // ------------------------------------------------------------ selection

    /** Last transcript selection, kept because focusing an input collapses it. */
    let lastSelection = null

    function inTranscript(node) {
      const element = node === null || node === undefined
        ? null
        : node.nodeType === 1 ? node : node.parentElement
      if (element === null || element === undefined) return false
      return element.closest('[data-conversation-scroll]') !== null
        && element.closest('[data-composer-card]') === null
    }

    function liveSelection() {
      const selection = window.getSelection()
      if (selection !== null && selection.rangeCount === 1 && !selection.isCollapsed
        && inTranscript(selection.getRangeAt(0).commonAncestorContainer)) {
        return selection.getRangeAt(0).cloneRange()
      }
      if (lastSelection !== null && lastSelection.startContainer.isConnected) {
        return lastSelection.cloneRange()
      }
      return null
    }

    // ------------------------------------------------------------- components

    /** Session is writable: it exists and is not a read-only subagent fork. */
    function readableSession(state) {
      return !state.removed
        && (state.subagent === null || state.subagent.address.mode === 'continuable')
    }

    /** Whether an event is an IME composition key. */
    function composing(event) {
      const native = event.nativeEvent
      if (native !== undefined && native !== null
        && (native.isComposing === true || native.keyCode === 229)) return true
      return event.isComposing === true || event.keyCode === 229
    }

    /** Two actions: add to chat, highlight. */
    function SelectionSurface(props) {
      const t = typeof props.t === 'function' ? props.t : key => DICTIONARIES.en[key] ?? key
      const useSession = typeof props.useSession === 'function' ? props.useSession : () => true
      const enabled = useSession(readableSession)
      const sessionId = props.sessionId
      const [mode, setMode] = React.useState('menu')
      const [comment, setComment] = React.useState('')
      const [error, setError] = React.useState('')
      const inputRef = React.useRef(null)
      const captured = React.useRef(undefined)

      if (captured.current === undefined) {
        const range = liveSelection()
        captured.current = range === null ? null : { anchor: captureAnchor(range), range, text: range.toString() }
      }

      // The blue wash exists only while the comment capsule is open.
      React.useEffect(() => {
        const current = captured.current
        if (current === null || current === undefined) return undefined
        paint(HL_SELECTION, [current.range])
        return () => { clearPaint([HL_SELECTION]) }
      }, [])

      React.useEffect(() => {
        if (!enabled) props.dismiss()
      }, [enabled, props.dismiss])

      React.useEffect(() => {
        if (mode !== 'input') return
        const element = inputRef.current
        if (element !== null) element.focus({ preventScroll: true })
      }, [mode])

      const finish = () => {
        clearPaint([HL_SELECTION])
        props.clearSelection()
        props.dismiss()
      }

      const confirm = () => {
        const current = captured.current
        if (current === null || current === undefined) { props.dismiss(); return }
        if (current.anchor === null) { showNotice(t('notice.anchorFailed')); return }
        const list = annotationStore.read(sessionId)
        annotationStore.write(sessionId, [...list, {
          id: uid(), text: squash(current.text.trim(), 2000), note: comment.trim(),
          anchor: current.anchor, createdAt: Date.now(),
        }])
        finish()
      }

      const highlight = () => {
        const current = captured.current
        if (current === null || current === undefined) { props.dismiss(); return }
        if (current.anchor === null) { showNotice(t('notice.anchorFailed')); return }
        const prefs = prefsStore.get()
        const list = highlightStore.read(sessionId)
        highlightStore.write(sessionId, [...list, {
          id: uid(), color: prefs.color, opacity: prefs.opacity, anchor: current.anchor, createdAt: Date.now(),
        }])
        finish()
      }

      const onKeyDown = (event) => {
        if (composing(event)) {
          if (event.key === 'Enter' || event.key === 'Escape') event.stopPropagation()
          return
        }
        if (event.key === 'Escape') {
          event.preventDefault()
          props.dismiss()
          return
        }
        if (event.key !== 'Enter') return
        event.preventDefault()
        confirm()
      }

      if (!enabled) return null

      if (mode === 'menu') {
        return h('div', { className: 'dsh-selk-row', role: 'toolbar', 'aria-label': t('menu.label') },
          h('button', {
            type: 'button', className: 'dsh-selk-act',
            onPointerDown: event => { event.preventDefault() },
            onClick: () => setMode('input'),
          }, t('menu.add')),
          h('button', {
            type: 'button', className: 'dsh-selk-act',
            onPointerDown: event => { event.preventDefault() },
            onClick: highlight,
          }, t('menu.highlight')))
      }

      return h('div', { style: { position: 'relative', display: 'inline-flex' } },
        h('div', { className: 'dsh-selk-inputrow' },
          h('input', {
            ref: inputRef,
            type: 'text',
            className: 'dsh-selk-input',
            value: comment,
            placeholder: t('input.placeholder'),
            'aria-label': t('input.placeholder'),
            onChange: event => { setComment(event.target.value); setError('') },
            onKeyDown,
          }),
          h('button', {
            type: 'button',
            className: 'dsh-selk-ok',
            'aria-label': t('input.confirm'),
            title: t('input.confirm'),
            onPointerDown: event => { event.preventDefault() },
            onClick: confirm,
          }, '✓')),
        error === '' ? null : h('div', { className: 'dsh-selk-error', role: 'alert' }, error))
    }

    // ------------------------------------------------- composer chip (vanilla)

    /**
     * Mount the annotation chip as a real child of the composer card, so it takes
     * layout space and grows the card instead of floating over the page.
     */
    function mountComposerChip(sessionId, t) {
      const content = conversationRoot(sessionId)
      if (content === null) return () => {}
      let container = null
      let listEl = null
      let closeTimer = 0
      let disposer = null

      const chipHost = () => {
        const card = content.querySelector('[data-composer-card]')
        if (card === null) return null
        if (container === null) {
          container = document.createElement('div')
          container.setAttribute('data-selk-chip-host', '')
          container.setAttribute('data-selk-ui', '')
        }
        if (!container.isConnected) {
          const input = card.querySelector('[data-composer-input]')
          let anchor = input
          while (anchor !== null && anchor.parentElement !== card) anchor = anchor.parentElement
          card.insertBefore(container, anchor)
        }
        return container
      }

      const closeList = () => {
        window.clearTimeout(closeTimer)
        if (listEl !== null) { listEl.remove(); listEl = null }
      }

      const scheduleClose = () => {
        window.clearTimeout(closeTimer)
        closeTimer = window.setTimeout(closeList, 180)
      }

      const renderList = () => {
        if (listEl === null) return
        const list = annotationStore.read(sessionId)
        listEl.textContent = ''
        list.forEach((item, index) => {
          if (index > 0) {
            const separator = document.createElement('div')
            separator.className = 'dsh-selk-list-sep'
            listEl.appendChild(separator)
          }
          const row = document.createElement('div')
          row.className = 'dsh-selk-list-row'

          // Gray ordinal, like the reference: "1." / "2.".
          const num = document.createElement('span')
          num.className = 'dsh-selk-list-num'
          num.textContent = `${index + 1}.`

          const body = document.createElement('div')
          body.className = 'dsh-selk-list-body'
          const group = (label, value) => {
            const wrap = document.createElement('div')
            wrap.className = 'dsh-selk-list-group'
            const tag = document.createElement('p')
            tag.className = 'dsh-selk-list-label'
            tag.textContent = label
            const content = document.createElement('p')
            content.className = 'dsh-selk-list-content'
            content.textContent = value === '' ? '—' : value
            wrap.appendChild(tag)
            wrap.appendChild(content)
            return wrap
          }
          body.appendChild(group(t('list.source'), item.text))
          body.appendChild(group(t('list.note'), item.note))

          const actions = document.createElement('div')
          actions.className = 'dsh-selk-list-actions'
          const editBtn = document.createElement('button')
          editBtn.type = 'button'
          editBtn.className = 'dsh-selk-list-action'
          editBtn.setAttribute('aria-label', t('list.edit'))
          editBtn.title = t('list.edit')
          editBtn.appendChild(svgElement('edit', 17))
          editBtn.addEventListener('click', (event) => {
            event.preventDefault()
            event.stopPropagation()
            closeList()
            editorStore.set({ id: item.id, sessionId })
          })
          const delBtn = document.createElement('button')
          delBtn.type = 'button'
          delBtn.className = 'dsh-selk-list-action'
          delBtn.setAttribute('aria-label', t('list.delete'))
          delBtn.title = t('list.delete')
          delBtn.appendChild(svgElement('trash', 17))
          delBtn.addEventListener('click', (event) => {
            event.preventDefault()
            event.stopPropagation()
            const live = annotationStore.read(sessionId)
            annotationStore.write(sessionId, live.filter(entry => entry.id !== item.id))
            closeList()
          })
          actions.appendChild(editBtn)
          actions.appendChild(delBtn)

          row.appendChild(num)
          row.appendChild(body)
          row.appendChild(actions)
          listEl.appendChild(row)
        })
      }

      const positionList = () => {
        if (listEl === null) return
        const chip = container?.querySelector('.dsh-selk-chipbar')
        if (chip === null || chip === undefined) return
        const rect = chip.getBoundingClientRect()
        listEl.style.left = `${clamp(rect.left, 8, Math.max(8, window.innerWidth - LIST_WIDTH - 8))}px`
        listEl.style.bottom = `${Math.max(8, window.innerHeight - rect.top + 6)}px`
        listEl.style.width = `${Math.min(LIST_WIDTH, window.innerWidth - 16)}px`
      }

      const openList = () => {
        window.clearTimeout(closeTimer)
        if (listEl !== null) return
        listEl = document.createElement('div')
        listEl.className = 'dsh-selk-list'
        listEl.setAttribute('data-selk-ui', '')
        listEl.addEventListener('pointerenter', () => window.clearTimeout(closeTimer))
        listEl.addEventListener('pointerleave', scheduleClose)
        document.body.appendChild(listEl)
        positionList()
        renderList()
      }

      const ensureHost = () => { if (container !== null && !container.isConnected) chipHost() }
      const hostObserver = new MutationObserver(() => { window.requestAnimationFrame(ensureHost) })
      hostObserver.observe(content, { childList: true, subtree: true })

      const render = () => {
        const host = chipHost()
        if (host === null) return
        const list = annotationStore.read(sessionId)
        if (list.length === 0) {
          closeList()
          host.style.display = 'none'
          host.textContent = ''
          return
        }
        host.style.display = 'block'
        host.textContent = ''
        const bar = document.createElement('div')
        bar.className = 'dsh-selk-chipbar'
        bar.setAttribute('role', 'button')
        bar.setAttribute('tabindex', '0')
        bar.setAttribute('aria-label', `${list.length} ${list.length === 1 ? t('chip.one') : t('chip.unit')}`)
        const iconWrap = document.createElement('span')
        iconWrap.className = 'dsh-selk-chipbar-icon'
        iconWrap.appendChild(svgElement('comment', 18))
        const label = document.createElement('span')
        label.className = 'dsh-selk-chipbar-label'
        label.textContent = `${list.length} ${list.length === 1 ? t('chip.one') : t('chip.unit')}`
        const clear = document.createElement('button')
        clear.type = 'button'
        clear.className = 'dsh-selk-chipbar-clear'
        clear.setAttribute('aria-label', t('chip.clear'))
        clear.title = t('chip.clear')
        clear.appendChild(svgElement('close', 13))
        clear.addEventListener('click', (event) => {
          event.preventDefault()
          event.stopPropagation()
          annotationStore.write(sessionId, [])
          closeList()
        })
        bar.appendChild(iconWrap)
        bar.appendChild(label)
        bar.appendChild(clear)
        bar.addEventListener('pointerenter', openList)
        bar.addEventListener('pointerleave', scheduleClose)
        bar.addEventListener('click', (event) => {
          if (event.target === clear) return
          if (listEl === null) openList()
          else closeList()
        })
        host.appendChild(bar)
        if (listEl !== null) renderList()
      }

      const onScroll = () => { if (listEl !== null) positionList() }
      render()
      disposer = annotationStore.subscribe(sessionId, render)
      window.addEventListener('scroll', onScroll, true)
      window.addEventListener('resize', onScroll)

      return () => {
        if (disposer !== null) disposer()
        window.removeEventListener('scroll', onScroll, true)
        window.removeEventListener('resize', onScroll)
        closeList()
        window.clearTimeout(closeTimer)
        hostObserver.disconnect()
        if (container !== null) container.remove()
      }
    }

    /** React plumbing: input state, the send hook, and the imperative chip mount. */
    function ComposerPlumbing(props) {
      const t = typeof props.t === 'function' ? props.t : key => DICTIONARIES.en[key] ?? key
      const sessionId = props.sessionId
      const input = typeof props.useInput === 'function' ? props.useInput(state => state) : undefined
      const inputActions = props.inputActions
      const pending = React.useRef(false)
      const sawSending = React.useRef(false)
      const latest = React.useRef({})

      latest.current = { sessionId, input, inputActions, t }

      React.useEffect(() => {
        activeSession.set(sessionId)
        return () => { if (activeSession.get() === sessionId) activeSession.set(undefined) }
      }, [sessionId])

      React.useEffect(() => mountComposerChip(sessionId, t), [sessionId])

      /** Prepend the annotation block to the draft about to be sent. */
      const prepare = () => {
        const live = latest.current
        const list = annotationStore.read(live.sessionId)
        if (list.length === 0) return true
        if (live.input === undefined || live.inputActions === undefined) return true
        if (live.input.draft.trimStart().startsWith('/')) return true
        // Frozen composer: never let a send go out without the annotations.
        if (live.input.phase !== 'plain') return false
        if (live.input.draft.trim() === '') return true
        const block = buildBlock(list, live.t)
        if (live.input.draft.indexOf(block) !== -1) return true
        const applied = live.inputActions.insertText(`${block}\n\n`, {
          start: 0, end: 0, draftRev: live.input.draftRev,
        })
        if (!applied) {
          showNotice(live.t('notice.attachFailed'))
          return false
        }
        pending.current = true
        sawSending.current = false
        return true
      }

      React.useEffect(() => {
        const owns = (element) => {
          const content = element.closest('[data-conversation-content]')
          return content !== null && content.getAttribute('data-conversation-session') === sessionId
        }
        const onKeyDown = (event) => {
          if (event.key !== 'Enter' || event.shiftKey || event.altKey || event.ctrlKey || event.metaKey) return
          if (composing(event)) return
          const target = event.target
          if (!(target instanceof Element)) return
          if (target.closest('[data-composer-input]') === null) return
          if (!owns(target)) return
          if (!prepare()) {
            event.preventDefault()
            event.stopPropagation()
          }
        }
        const onClick = (event) => {
          const target = event.target
          if (!(target instanceof Element)) return
          const button = target.closest('button[aria-busy]')
          if (button === null || button.disabled) return
          if (!owns(button)) return
          prepare()
        }
        document.addEventListener('keydown', onKeyDown, true)
        document.addEventListener('click', onClick, true)
        return () => {
          document.removeEventListener('keydown', onKeyDown, true)
          document.removeEventListener('click', onClick, true)
        }
      }, [sessionId])

      // Clear annotations only after the composer reported sending them.
      React.useEffect(() => {
        const draftText = input?.draft ?? ''
        if (pending.current && input?.phase === 'sending') sawSending.current = true
        if (pending.current && sawSending.current && draftText === '') {
          pending.current = false
          sawSending.current = false
          annotationStore.write(sessionId, [])
        }
      }, [input?.draft, input?.phase, sessionId])

      return null
    }

    // ------------------------------------------------------- overlay surfaces

    function OverlayLayer(props) {
      const t = typeof props.t === 'function' ? props.t : key => DICTIONARIES.en[key] ?? key
      const sessionId = useStoreValue(activeSession)
      const editing = useStoreValue(editorStore)
      const highlights = useSessionList(highlightStore, sessionId)
      const annotations = useSessionList(annotationStore, sessionId)
      const notice = useStoreValue(noticeStore)
      const prefs = useStoreValue(prefsStore)
      const [draft, setDraft] = React.useState('')
      const dirty = React.useRef(false)
      const [menu, setMenu] = React.useState(null)
      const [settings, setSettings] = React.useState(false)
      const [tick, setTick] = React.useState(0)
      const ranges = React.useRef({ highlights: [] })
      const closeEditor = React.useRef(null)
      const colorRef = React.useRef(null)

      React.useEffect(() => { editorStore.set(undefined) }, [sessionId])

      // Re-anchor after transcript mutations (streaming, paging, folding).
      React.useEffect(() => {
        const scroller = document.querySelector('[data-conversation-scroll]')
        if (scroller === null) return undefined
        let timer = 0
        const bump = () => {
          if (timer !== 0) return
          timer = window.setTimeout(() => { timer = 0; setTick(value => value + 1) }, 150)
        }
        /** Ignore our own layers; only transcript changes re-anchor highlights. */
        const foreign = records => records.some((record) => {
          const target = record.target
          const node = target.nodeType === 1 ? target : target.parentElement
          return node === null || node === undefined || node.closest('[data-selk-ui]') === null
        })
        const observer = new MutationObserver(records => { if (foreign(records)) bump() })
        const resize = new ResizeObserver(bump)
        resize.observe(scroller)
        return () => {
          observer.disconnect()
          resize.disconnect()
          if (timer !== 0) window.clearTimeout(timer)
        }
      }, [sessionId])

      // Reading highlights repaint from the store at content positions.
      React.useEffect(() => {
        const painted = []
        highlights.forEach((item) => {
          const range = locateAnchor(item.anchor, sessionId)
          if (range !== null) painted.push({ id: item.id, range, color: item.color, opacity: item.opacity })
        })
        ranges.current = { highlights: painted }
        paintReading(painted)
      }, [sessionId, tick, highlights])

      // Badges live inside the scroller: content coordinates, clipped with text.
      React.useEffect(() => {
        const scroller = document.querySelector('[data-conversation-scroll]')
        if (scroller === null) return undefined
        const computed = window.getComputedStyle(scroller).position
        const previousPosition = scroller.style.position
        if (computed === 'static') scroller.style.position = 'relative'
        const layer = document.createElement('div')
        layer.className = 'dsh-selk-markers'
        layer.setAttribute('data-selk-markers', '')
        layer.setAttribute('data-selk-ui', '')
        scroller.appendChild(layer)
        const badges = new Map()

        const removeBadge = (id) => {
          const badge = badges.get(id)
          if (badge === undefined) return
          badge.remove()
          badges.delete(id)
        }

        /** Reconcile badges in place: a replaced node would swallow its own click. */
        const render = () => {
          if (!layer.isConnected) scroller.appendChild(layer)
          const list = annotationStore.read(sessionId)
          const scrollRect = scroller.getBoundingClientRect()
          const keep = new Set()
          list.forEach((item, index) => {
            const range = locateAnchor(item.anchor, sessionId)
            const rects = range === null ? [] : [...range.getClientRects()].filter(rect => rect.width > 0 && rect.height > 0)
            const rect = rects[rects.length - 1]
            if (rect === undefined) { removeBadge(item.id); return }
            keep.add(item.id)
            let badge = badges.get(item.id)
            if (badge === undefined) {
              badge = document.createElement('button')
              badge.type = 'button'
              badge.className = 'dsh-selk-badge'
              badge.setAttribute('data-selk-ui', '')
              // Open on pointerdown: any re-render between mousedown and click
              // would otherwise destroy the node and drop the click.
              badge.addEventListener('pointerdown', (event) => {
                if (event.button !== 0) return
                event.preventDefault()
                event.stopPropagation()
                editorStore.set({ id: item.id, sessionId })
              })
              badge.addEventListener('keydown', (event) => {
                if (event.key !== 'Enter' && event.key !== ' ') return
                event.preventDefault()
                editorStore.set({ id: item.id, sessionId })
              })
              badges.set(item.id, badge)
              layer.appendChild(badge)
            }
            badge.textContent = String(index + 1)
            badge.setAttribute('aria-label', `${index + 1}`)
            badge.title = item.note === '' ? item.text : item.note
            badge.style.left = `${rect.right - scrollRect.left + scroller.scrollLeft - 2}px`
            badge.style.top = `${rect.top - scrollRect.top + scroller.scrollTop - 1}px`
          })
          for (const id of [...badges.keys()]) if (!keep.has(id)) removeBadge(id)
        }

        let timer = 0
        const schedule = () => {
          if (timer !== 0) return
          timer = window.setTimeout(() => { timer = 0; render() }, 80)
        }
        /** Ignore mutations our own layer produces, or every render retriggers it. */
        const foreign = records => records.some((record) => {
          const target = record.target
          const node = target.nodeType === 1 ? target : target.parentElement
          return node === null || node === undefined || node.closest('[data-selk-ui]') === null
        })
        const observer = new MutationObserver(records => { if (foreign(records)) schedule() })
        observer.observe(scroller, { childList: true, subtree: true, characterData: true })
        const resize = new ResizeObserver(schedule)
        resize.observe(scroller)
        render()
        return () => {
          observer.disconnect()
          resize.disconnect()
          if (timer !== 0) window.clearTimeout(timer)
          layer.remove()
          if (computed === 'static') scroller.style.position = previousPosition
        }
      }, [sessionId, annotations])

      // A deleted annotation closes its editor.
      React.useEffect(() => {
        if (editing !== undefined && annotationStore.read(editing.sessionId).every(item => item.id !== editing.id)) {
          editorStore.set(undefined)
        }
      }, [editing?.id, annotations])

      // Editor lifecycle: draft reset, temp blue wash, outside/Esc close.
      const annotation = editing === undefined ? undefined : annotationStore.read(editing.sessionId).find(item => item.id === editing.id)
      const range = React.useMemo(
        () => (editing === undefined || annotation === undefined ? null : locateAnchor(annotation.anchor, editing.sessionId)),
        [editing?.id, tick, annotation?.note],
      )

      React.useEffect(() => {
        if (editing === undefined) { setDraft(''); dirty.current = false; return undefined }
        setDraft(annotation?.note ?? '')
        dirty.current = false
        if (range !== null) paint(HL_SELECTION, [range])
        return () => { clearPaint([HL_SELECTION]) }
      }, [editing?.id, range])

      // Delete / save / cancel from the editor footer.
      const deleteAnnotation = () => {
        if (editing === undefined) return
        const list = annotationStore.read(editing.sessionId)
        annotationStore.write(editing.sessionId, list.filter(item => item.id !== editing.id))
        editorStore.set(undefined)
      }
      const saveAnnotation = () => {
        if (editing === undefined) return
        const list = annotationStore.read(editing.sessionId)
        annotationStore.write(editing.sessionId, list.map(item =>
          item.id === editing.id ? { ...item, note: draft.trim() } : item))
        editorStore.set(undefined)
      }
      closeEditor.current = () => {
        if (editing === undefined) return
        setMenu(null)
        if (dirty.current) saveAnnotation()
        else editorStore.set(undefined)
      }

      // Outside press and Escape: save a changed draft, otherwise just close.
      React.useEffect(() => {
        if (editing === undefined) return undefined
        const onPointerDown = (event) => {
          const target = event.target
          if (!(target instanceof Element)) return
          if (target.closest('.dsh-selk-editor') !== null) return
          if (target.closest('.dsh-selk-badge') !== null) return
          if (dirty.current) saveAnnotation()
          else editorStore.set(undefined)
        }
        const onKeyDown = (event) => {
          if (event.key !== 'Escape') return
          if (dirty.current) saveAnnotation()
          else editorStore.set(undefined)
        }
        document.addEventListener('pointerdown', onPointerDown, true)
        document.addEventListener('keydown', onKeyDown, true)
        return () => {
          document.removeEventListener('pointerdown', onPointerDown, true)
          document.removeEventListener('keydown', onKeyDown, true)
        }
      }, [editing?.id, draft])

      // Highlight swatches: clicking the passage opens the color menu.
      React.useEffect(() => {
        const onClick = (event) => {
          const target = event.target
          if (!(target instanceof Element)) return
          if (target.closest('[data-selk-ui]') !== null) return
          if (target.closest('[data-conversation-scroll]') === null) return
          if (target.closest('a, button, input, textarea, select, [role="button"], [contenteditable]:not([contenteditable="false"])') !== null) return
          const selection = window.getSelection()
          if (selection !== null && !selection.isCollapsed) { setMenu(null); return }
          const hit = highlightAt(ranges.current.highlights, event.clientX, event.clientY)
          if (hit === undefined) { setMenu(null); return }
          if (closeEditor.current !== null) closeEditor.current()
          event.preventDefault()
          event.stopPropagation()
          setSettings(false)
          setMenu({ id: hit.id, x: clamp(event.clientX, 8, Math.max(8, window.innerWidth - 260)), y: clamp(event.clientY, 8, Math.max(8, window.innerHeight - 140)) })
        }
        document.addEventListener('click', onClick, true)
        return () => { document.removeEventListener('click', onClick, true) }
      }, [])

      React.useEffect(() => {
        if (menu === null) return undefined
        const onPointerDown = (event) => {
          const target = event.target
          if (!(target instanceof Element)) return
          if (target.closest('.dsh-selk-edit') !== null) return
          setMenu(null)
          setSettings(false)
        }
        const onKeyDown = (event) => {
          if (event.key === 'Escape') { setMenu(null); setSettings(false) }
        }
        document.addEventListener('pointerdown', onPointerDown, true)
        document.addEventListener('keydown', onKeyDown, true)
        return () => {
          document.removeEventListener('pointerdown', onPointerDown, true)
          document.removeEventListener('keydown', onKeyDown, true)
        }
      }, [menu])

      const menuItem = menu === null ? undefined : highlightStore.read(sessionId).find(item => item.id === menu.id)
      const presetColors = COLOR_CHOICES.map(choice => choice.color.toLowerCase())
      const swatchChoices = [
        ...COLOR_CHOICES.map(choice => ({ color: choice.color, label: t(`hl.${choice.key}`) })),
        ...(menuItem === undefined || presetColors.includes(String(menuItem.color).toLowerCase())
          ? []
          : [{ color: menuItem.color, label: t('hl.custom') }]),
      ]
      const activeColor = menuItem === undefined ? '' : String(menuItem.color).toLowerCase()

      // Editor geometry: centered above the badge, adjusted only when needed.
      let editorStyle = null
      if (editing !== undefined && annotation !== undefined) {
        const rects = range === null ? [] : [...range.getClientRects()].filter(entry => entry.width > 0 && entry.height > 0)
        const rect = rects[rects.length - 1]
        const centerX = rect === undefined ? window.innerWidth / 2 : rect.right + 6
        const top = rect === undefined ? window.innerHeight / 2 : rect.top
        const left = clamp(centerX - EDITOR_WIDTH / 2, 8, Math.max(8, window.innerWidth - EDITOR_WIDTH - 8))
        const estimated = 170
        editorStyle = top > estimated + 16
          ? { left: `${left}px`, bottom: `${Math.max(8, window.innerHeight - top + 10)}px` }
          : { left: `${left}px`, top: `${Math.min(window.innerHeight - estimated, top + 20)}px` }
      }

      return h(React.Fragment, null,
        h('style', { key: 'global' }, GLOBAL_CSS),
        h('style', { key: 'ui' }, UI_CSS),
        editing === undefined || annotation === undefined || editorStyle === null ? null : h('div', {
          className: 'dsh-selk-editor',
          'data-selk-ui': '',
          style: editorStyle,
          role: 'dialog',
          'aria-label': t('menu.add'),
        },
        h('textarea', {
          className: 'dsh-selk-editor-input',
          value: draft,
          autoFocus: true,
          rows: 3,
          placeholder: t('editor.placeholder'),
          'aria-label': t('editor.placeholder'),
          onChange: (event) => { setDraft(event.target.value); dirty.current = true },
          onKeyDown: (event) => {
            if (composing(event)) return
            if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
              event.preventDefault()
              saveAnnotation()
            }
          },
        }),
        h('div', { className: 'dsh-selk-editor-foot' },
          h('button', {
            type: 'button',
            className: 'dsh-selk-iconbtn',
            'aria-label': t('editor.delete'),
            title: t('editor.delete'),
            onClick: deleteAnnotation,
          }, icon('trash', 16)),
          h('div', { className: 'dsh-selk-editor-actions' },
            h('button', {
              type: 'button',
              className: 'dsh-selk-textbtn',
              onClick: () => editorStore.set(undefined),
            }, t('editor.cancel')),
            h('button', {
              type: 'button',
              className: 'dsh-selk-savebtn',
              onClick: saveAnnotation,
            }, t('editor.save'))))),
        menu === null || menuItem === undefined ? null : h('div', {
          className: 'dsh-selk-edit',
          'data-selk-ui': '',
          style: { left: `${menu.x}px`, top: `${menu.y}px`, ...(settings ? { width: '240px' } : {}) },
        },
        settings
          ? h('div', null,
            h('div', { className: 'dsh-selk-set-row' },
              h('span', null, t('hl.defaultColor')),
              h('input', {
                type: 'color',
                value: prefs.color,
                onChange: event => writePrefs({ ...prefs, color: event.target.value }),
              })),
            h('div', { className: 'dsh-selk-set-row' },
              h('span', null, t('hl.opacity')),
              h('input', {
                type: 'range', min: 5, max: 100, step: 5,
                value: Math.round(prefs.opacity * 100),
                onChange: event => writePrefs({ ...prefs, opacity: Number(event.target.value) / 100 }),
              }),
              h('span', null, `${Math.round(prefs.opacity * 100)}%`)),
            h('p', { className: 'dsh-selk-hint', style: { margin: '4px 0 10px' } }, t('hl.note')),
            h('div', { className: 'dsh-selk-actions-row' },
              h('button', {
                type: 'button',
                className: 'dsh-selk-action',
                onClick: () => writePrefs({ ...DEFAULT_PREFS }),
              }, icon('gear', 13), t('hl.reset')),
              h('button', {
                type: 'button',
                className: 'dsh-selk-action',
                onClick: () => { setSettings(false); setMenu(null) },
              }, t('hl.done'))))
          : h(React.Fragment, null,
            h('div', { className: 'dsh-selk-swatches' },
              swatchChoices.map(choice => h('button', {
                key: choice.color,
                type: 'button',
                className: 'dsh-selk-swatch',
                'data-active': activeColor === choice.color.toLowerCase(),
                'aria-label': choice.label,
                title: choice.label,
                'aria-pressed': activeColor === choice.color.toLowerCase(),
                style: { background: choice.color },
                onClick: () => {
                  highlightStore.write(sessionId, highlightStore.read(sessionId).map(item =>
                    item.id === menuItem.id ? { ...item, color: choice.color } : item))
                  setMenu(null)
                },
              }, activeColor === choice.color.toLowerCase()
                ? h('span', { style: { display: 'inline-flex', color: '#111' } }, icon('check', 13))
                : null)),
              h('button', {
                type: 'button',
                className: 'dsh-selk-swatch dsh-selk-swatch-add',
                'aria-label': t('hl.custom'),
                title: t('hl.custom'),
                onClick: () => { if (colorRef.current !== null) colorRef.current.click() },
              }, icon('plus', 13))),
            h('div', { className: 'dsh-selk-sep-line' }),
            h('div', { className: 'dsh-selk-actions-row' },
              h('button', {
                type: 'button',
                className: 'dsh-selk-action',
                onClick: () => setSettings(true),
              }, icon('gear', 13), t('hl.settings')),
              h('button', {
                type: 'button',
                className: 'dsh-selk-action',
                onClick: () => {
                  highlightStore.write(sessionId, highlightStore.read(sessionId).filter(item => item.id !== menuItem.id))
                  setMenu(null)
                },
              }, icon('eraser', 13), t('hl.remove'))),
            h('input', {
              ref: colorRef,
              type: 'color',
              value: menuItem.color,
              style: { position: 'absolute', width: 0, height: 0, opacity: 0, pointerEvents: 'none', border: 0, padding: 0 },
              'aria-hidden': true,
              onChange: (event) => {
                highlightStore.write(sessionId, highlightStore.read(sessionId).map(item =>
                  item.id === menuItem.id ? { ...item, color: event.target.value } : item))
                setMenu(null)
              },
            }))),
        notice === undefined ? null : h('div', { className: 'dsh-selk-notice', role: 'status' }, notice.text))
    }

    /** Fixed palette offered for reading highlights. */
    const COLOR_CHOICES = [
      { key: 'yellow', color: '#FFFF00' },
      { key: 'green', color: '#2F9E63' },
      { key: 'blue', color: '#3B82F6' },
      { key: 'pink', color: '#D6469B' },
    ]

    /** First highlight whose painted rect contains the click point. */
    function highlightAt(list, x, y) {
      for (const item of list) {
        let rects = []
        try { rects = [...item.range.getClientRects()] } catch (_error) { continue }
        for (const rect of rects) {
          if (x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom) return item
        }
      }
      return undefined
    }

    // ------------------------------------------------------------------ plugin

    return {
      inject: ['sessions', 'slots', 'locale', 'uiConversation'],
      apply(ctx) {
        runtime.ctx = ctx
        const bound = ctx.locale.bind(NS)
        runtime.bound = bound
        ctx.effect(() => ctx.locale.register(NS, DICTIONARIES), 'selection-kit: dictionaries')

        ctx.effect(() => {
          const onSelectionChange = () => {
            const selection = window.getSelection()
            if (selection === null || selection.rangeCount !== 1 || selection.isCollapsed) return
            const range = selection.getRangeAt(0)
            if (!inTranscript(range.commonAncestorContainer)) return
            lastSelection = range.cloneRange()
          }
          document.addEventListener('selectionchange', onSelectionChange)
          return () => {
            document.removeEventListener('selectionchange', onSelectionChange)
            lastSelection = null
          }
        }, 'selection-kit: selection memory')

        // A keyed cell renders its lowest-priority live entry. Register below the
        // shipped quote cell (default priority 0) so this surface shadows it
        // deterministically; disabling this plugin drops the entry and the
        // shipped quote button returns. Never try to win the cell by
        // re-registering at the same priority: that races the shipped entry and
        // throws "already has an entry for key ... at priority 0".
        const surface = (key, priority) => ctx.slots.inject('conversation.chat.text-interaction', () => ctx.slots.register({
          name: 'conversation.chat.text-interaction', key, locale: NS,
          ...(priority === undefined ? {} : { priority }),
        }, SelectionSurface))
        // Both registrations are owned by this plugin's fiber through
        // slots.inject, so unload/HMR removes them; there is no timer or manual
        // disposer that could outlive the fiber and re-register a stale entry.
        surface('quote', -10)

        ctx.effect(() => ctx.uiConversation.interactions.register({
          id: 'selection-kit',
          onInteraction(request) {
            if (request.trigger !== 'selection' || request.readText() === null) return
            const binding = ctx.sessions.binding(request.sessionId)
            if (binding === undefined) return
            if (!readableSession(binding.session.getSnapshot())) return
            request.open()
          },
        }), 'selection-kit: selection admission')
        surface('selection-kit')

        // Invisible plumbing: input state, send hook, and the in-card chip mount.
        ctx.slots.inject('conversation.input.overlay', () => ctx.slots.register({
          name: 'conversation.input.overlay', id: 'selection-kit-plumbing', order: 90, locale: NS,
        }, ComposerPlumbing))
        ctx.slots.inject('shell.overlay', () => ctx.slots.register({
          name: 'shell.overlay', id: 'selection-kit-overlay', locale: NS,
        }, OverlayLayer))

        ctx.effect(() => () => {
          if (readingStyle !== null) {
            readingStyle.remove()
            readingStyle = null
          }
        }, 'selection-kit: highlight styles')

        if (typeof window !== 'undefined' && window.__DSH_SELECTION_KIT_DEBUG__ === true) {
          window.__selectionKit = {
            projectText, squash, buildBlock, rgbaOf, readPrefs, DEFAULT_PREFS,
          }
        }
      },
    }
  },
})
