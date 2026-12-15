<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { ToolCallPart } from '../../../shared/types/ai.js'
import { describeTool } from '../../utils/tool-display.js'
import MessageBubble from './MessageBubble.vue'
import MessageParts from './MessageParts.vue'
import ComposerSection from './ComposerSection.vue'
import ChatTaskReminder from './ChatTaskReminder.vue'
import PlanTracker from './PlanTracker.vue'
import { useChatStore } from '../../stores/chat.store.js'
import { useSessionStore } from '../../stores/session.store.js'
import { useProjectStore } from '../../stores/project.store.js'
import { useUiStore } from '../../stores/ui.store.js'

const { t } = useI18n()
const chat = useChatStore()
const sessions = useSessionStore()
const projects = useProjectStore()
const ui = useUiStore()
const messagesEl = ref<HTMLElement | null>(null)

// 计划面板：plan 模式的文本解析计划,或 agent 用 UpdatePlan 驱动的权威计划(后者无视 planMode)
const showPlanTracker = computed(() => chat.activePlan && (ui.planMode || chat.activePlanIsAgentDriven))
const showStreamingPlaceholder = computed(() => chat.isRunning && !chat.hasStreaming)
const showStreamingBlock = computed(() => chat.hasStreaming || showStreamingPlaceholder.value)

// ── Agent 实时状态行：当前动作(微光) + 第 n/m 步 + 耗时 + 停止 ──────────
const runStartedAt = ref<number | null>(null)
const now = ref(Date.now())
let elapsedTimer: ReturnType<typeof setInterval> | null = null

watch(
  () => chat.isRunning,
  (running) => {
    if (running) {
      runStartedAt.value = Date.now()
      now.value = runStartedAt.value
      if (!elapsedTimer) {
        elapsedTimer = setInterval(() => { now.value = Date.now() }, 1000)
      }
      return
    }
    runStartedAt.value = null
    if (elapsedTimer) {
      clearInterval(elapsedTimer)
      elapsedTimer = null
    }
  },
  { immediate: true }
)

onUnmounted(() => {
  if (elapsedTimer) clearInterval(elapsedTimer)
})

const elapsedLabel = computed(() => {
  if (!runStartedAt.value) return ''
  const sec = Math.max(1, Math.round((now.value - runStartedAt.value) / 1000))
  if (sec < 60) return `${sec}s`
  return `${Math.floor(sec / 60)}m ${sec % 60}s`
})

/** 当前动作：最后一个在跑的工具(动词+标的) > 思考 > 回复 > 兜底响应中 */
const currentActivity = computed(() => {
  const parts = chat.streamingParts
  for (let i = parts.length - 1; i >= 0; i--) {
    const part = parts[i]
    if (part?.type === 'tool' && (part.status === 'running' || part.status === 'pending')) {
      const display = describeTool(part as ToolCallPart)
      return display.target ? `${display.verb} ${display.target}` : display.verb
    }
  }
  const last = parts[parts.length - 1]
  if (last?.type === 'thinking') return t('chat.statusThinking')
  if (last?.type === 'text') return t('chat.statusWriting')
  return t('chat.pendingResponse')
})

const statusLabel = computed(() =>
  chat.showPendingConfirm ? t('chat.statusWaiting') : currentActivity.value
)

const stepInfo = computed(() => {
  const { currentStep, maxSteps } = chat.loopState
  if (!currentStep) return ''
  return t('chat.statusStep', { current: currentStep, total: maxSteps })
})

async function handleSend(): Promise<void> {
  if (!chat.input.trim() && ui.composerAttachments.length === 0) return
  const ready = await projects.ensureWorkspace()
  if (!ready) return
  await sessions.ensureActiveSession()
  await chat.sendMessage()
}

/** 状态卡「继续」：一键续跑,不再只是把文案填进输入框等用户手动发送 */
function handleContinue(): void {
  chat.input = t('chat.continuePrompt')
  void handleSend()
}

function scrollToBottom(): void {
  const el = messagesEl.value
  if (!el) return
  el.scrollTop = el.scrollHeight
}

/** 等 DOM 与 Markdown 布局完成后再滚到底部 */
async function scrollToBottomWhenReady(): Promise<void> {
  await nextTick()
  scrollToBottom()
  requestAnimationFrame(scrollToBottom)
}

onMounted(() => {
  void scrollToBottomWhenReady()
})

watch(
  () => [
    sessions.activeSessionId,
    chat.messages.length,
    chat.messages[chat.messages.length - 1]?.id,
    chat.isRunning,
    chat.streamingParts
  ] as const,
  () => { void scrollToBottomWhenReady() },
  { deep: true, flush: 'post' }
)

watch(
  () => chat.showPendingConfirm,
  (visible) => {
    if (!visible) return
    void nextTick(() => {
      document.querySelector('.confirm-card')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    })
  }
)
</script>

<template>
  <div class="chat-view">
    <div class="messages-shell">
      <div ref="messagesEl" class="messages pretty-scrollbar">
        <div class="messages-inner">
          <MessageBubble
            v-for="msg in chat.displayMessages"
            :key="msg.id"
            :role="msg.role === 'user' ? 'user' : 'assistant'"
            :content="msg.content"
            :parts="msg.parts"
            :meta="msg.meta"
            :timestamp="msg.timestamp"
            @continue="handleContinue"
          />

          <div v-if="showStreamingBlock" class="streaming-block">
            <MessageParts v-if="chat.hasStreaming" :parts="chat.streamingParts" live />
            <div
              v-if="chat.isRunning"
              class="agent-status"
              :class="{ 'is-waiting': chat.showPendingConfirm }"
              role="status"
              aria-live="polite"
            >
              <span v-if="!chat.showPendingConfirm" class="agent-status-spinner" aria-hidden="true" />
              <span class="agent-status-label" :class="{ 'status-shimmer': !chat.showPendingConfirm }">{{ statusLabel }}</span>
              <span class="agent-status-meta">
                <span v-if="stepInfo">{{ stepInfo }}</span>
                <span v-if="elapsedLabel">{{ elapsedLabel }}</span>
              </span>
              <button type="button" class="agent-status-stop" @click="chat.stopAgent()">
                {{ t('composer.stop') }}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div class="composer-area">
      <div class="composer-stack">
        <ChatTaskReminder />
        <PlanTracker
          v-if="showPlanTracker"
          :plan="chat.activePlan"
          :collapsed="chat.planCollapsed"
          class="plan-panel"
          @update:collapsed="chat.planCollapsed = $event"
        />
        <ComposerSection
          :placeholder="t('composer.placeholderChat')"
          popover-placement="above"
          @send="handleSend"
        />
      </div>
    </div>
  </div>
</template>

<style scoped>
.chat-view {
  @apply flex-1 flex flex-col bg-codex-bg min-h-0;
}
.messages-shell {
  @apply flex flex-1 min-h-0;
}
.messages {
  @apply flex-1 overflow-y-auto min-h-0;
}
.messages-inner {
  @apply flex w-full max-w-[var(--content-measure)] flex-col gap-6 mx-auto px-6 py-8;
}
.streaming-block {
  @apply w-full;
}
.agent-status {
  @apply mt-1.5 flex w-full items-center gap-2.5 text-[13px];
}
.agent-status-spinner {
  @apply h-3.5 w-3.5 shrink-0 rounded-full;
  border: 1.5px solid var(--codex-border-hover);
  border-top-color: var(--codex-text-secondary);
  animation: agent-status-spin 0.9s linear infinite;
}
.agent-status-label {
  @apply min-w-0 truncate font-medium text-codex-muted;
}
.status-shimmer {
  background: linear-gradient(90deg, var(--codex-muted) 35%, var(--codex-text) 50%, var(--codex-muted) 65%);
  background-size: 200% 100%;
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  animation: agent-status-shimmer 2.2s linear infinite;
}
.agent-status-meta {
  @apply flex shrink-0 items-center gap-2.5 text-[12px] text-codex-muted tabular-nums;
}
.agent-status-stop {
  @apply ml-auto shrink-0 rounded-full border border-codex-border px-2.5 py-0.5 text-[11px] text-codex-muted
         transition-colors hover:border-codex-border-hover hover:bg-codex-hover hover:text-codex-text;
}
@keyframes agent-status-spin {
  to { transform: rotate(360deg); }
}
@keyframes agent-status-shimmer {
  to { background-position: -200% 0; }
}
.composer-area {
  @apply shrink-0 px-6 pb-6 flex flex-col items-center;
}
.composer-stack {
  @apply w-full max-w-[var(--content-measure)] flex flex-col gap-2.5;
}
.plan-panel {
  @apply shrink-0;
}
@media (max-width: 720px) {
  .messages-inner {
    @apply px-4 py-6;
  }
  .composer-area {
    @apply px-4 pb-4;
  }
}
</style>
