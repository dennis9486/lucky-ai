<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { ChevronDown, CircleAlert, CirclePause, Copy, Gauge, Pencil, RotateCcw } from 'lucide-vue-next'
import type { ChatMessageMeta, ChatStopReason, MessagePart } from '../../../shared/types/ai.js'
import { formatMessageTimestamp } from '../../utils/time.js'
import { useChatStore } from '../../stores/chat.store.js'
import { useUiStore } from '../../stores/ui.store.js'
import { filePathToSrc } from '../../utils/attachment-preview.js'
import MarkdownContent from '../common/MarkdownContent.vue'
import MessageParts from './MessageParts.vue'
import ChatChangedFiles from './ChatChangedFiles.vue'

const props = defineProps<{
  role: 'user' | 'assistant'
  content: string
  timestamp: number
  parts?: MessagePart[]
  meta?: ChatMessageMeta
}>()

const emit = defineEmits<{ continue: [] }>()

const { t } = useI18n()
const chat = useChatStore()
const ui = useUiStore()
const copied = ref(false)
let copiedTimer: ReturnType<typeof setTimeout> | null = null

const isUser = computed(() => props.role === 'user')
const messageImages = computed(() => props.meta?.images ?? [])
const hasParts = computed(() => !isUser.value && Array.isArray(props.parts) && props.parts.length > 0)
const showMarkdownFallback = computed(() => !isUser.value && !hasParts.value && props.content.trim())
// ── 回合状态卡：中断/失败/步数上限收成一张克制的卡片,错误原文折叠进「详情」 ──
const stopReason = computed<ChatStopReason | null>(() =>
  props.meta?.stopReason ?? (props.meta?.incomplete ? 'interrupted' : null)
)
const showStopCard = computed(() => !isUser.value && stopReason.value !== null)
const stopIcon = computed(() => {
  if (stopReason.value === 'error') return CircleAlert
  if (stopReason.value === 'max_steps') return Gauge
  return CirclePause
})
const stopTitle = computed(() => {
  switch (stopReason.value) {
    case 'error': return t('chat.stopErrorTitle')
    case 'max_steps': return t('chat.stopMaxStepsTitle')
    default: return t('chat.incompleteLabel')
  }
})
const stopHint = computed(() => (stopReason.value === 'max_steps' ? t('chat.maxStepsReached') : ''))
const stopDetailOpen = ref(false)
const runSummary = computed(() => props.meta?.runSummary)
const showRunSummary = computed(() =>
  !isUser.value
  && Boolean(runSummary.value)
  && (
    (runSummary.value?.toolCount ?? 0) > 0
    || (runSummary.value?.changedFiles.length ?? 0) > 0
    || (runSummary.value?.verificationCommands.length ?? 0) > 0
    || (runSummary.value?.failureReasons.length ?? 0) > 0
  )
)
const copyText = computed(() => {
  const content = props.content.trim()
  if (content) return content
  const fromParts = props.parts
    ?.filter((part) => part.type === 'text')
    .map((part) => part.text.trim())
    .filter(Boolean)
    .join('\n\n')
  return fromParts?.trim() ?? ''
})
const canCopy = computed(() => Boolean(copyText.value))

function imageSrc(path: string, previewUrl?: string): string {
  return previewUrl || filePathToSrc(path)
}

function openImage(path: string): void {
  ui.openImageAttachment(path, messageImages.value.map((image) => ({ ...image, kind: 'image' })))
}

async function copyContent(): Promise<void> {
  if (!copyText.value) return
  await navigator.clipboard.writeText(copyText.value)
  copied.value = true
  if (copiedTimer) clearTimeout(copiedTimer)
  copiedTimer = setTimeout(() => { copied.value = false }, 1200)
}

function editContent(): void {
  chat.input = props.content
  document.querySelector<HTMLTextAreaElement>('.composer-input')?.focus()
}

function continueResponse(): void {
  emit('continue')
}
</script>

<template>
  <div class="message-block" :class="{ 'is-user': isUser, 'is-assistant': !isUser }">
    <div v-if="isUser" class="user-message-stack">
      <div v-if="messageImages.length" class="user-images">
        <img
          v-for="img in messageImages"
          :key="img.path"
          class="user-image"
          :src="imageSrc(img.path, img.previewUrl)"
          :alt="img.name"
          :title="img.name"
          @click="openImage(img.path)"
        />
      </div>
      <div v-if="content" class="bubble user-bubble">
        <MarkdownContent :source="content" />
      </div>
    </div>
    <MessageParts v-else-if="hasParts" :parts="parts!" />
    <MarkdownContent v-else-if="showMarkdownFallback" :source="content" />
    <ChatChangedFiles
      v-if="showRunSummary"
      :parts="parts"
      :summary="runSummary"
    />

    <div v-if="showStopCard" class="turn-stop" :class="`is-${stopReason}`">
      <div class="stop-row">
        <component :is="stopIcon" :size="15" :stroke-width="1.8" class="stop-icon" />
        <span class="stop-title">{{ stopTitle }}</span>
        <button
          v-if="meta?.errorDetail"
          type="button"
          class="stop-detail-toggle"
          :aria-expanded="stopDetailOpen"
          @click="stopDetailOpen = !stopDetailOpen"
        >
          {{ t('chat.stopDetail') }}
          <ChevronDown :size="12" class="stop-chev" :class="{ open: stopDetailOpen }" />
        </button>
        <button type="button" class="stop-continue" @click="continueResponse">
          <RotateCcw :size="12" />
          {{ t('common.continue') }}
        </button>
      </div>
      <p v-if="stopHint" class="stop-hint">{{ stopHint }}</p>
      <pre v-if="stopDetailOpen && meta?.errorDetail" class="stop-detail-text">{{ meta.errorDetail }}</pre>
    </div>

    <div class="message-meta">
      <span class="timestamp">{{ formatMessageTimestamp(timestamp) }}</span>
      <div class="meta-actions">
        <button
          type="button"
          class="meta-btn"
          :class="{ copied }"
          :disabled="!canCopy"
          :title="copied ? t('common.copied') : t('message.copy')"
          @click="copyContent"
        >
          <Copy :size="13" />
        </button>
        <button v-if="isUser" type="button" class="meta-btn" :title="t('message.edit')" @click="editContent">
          <Pencil :size="13" />
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.message-block {
  @apply flex w-full flex-col gap-2;
  user-select: text;
}
.message-block.is-assistant {
  @apply items-start max-w-full;
}
.turn-stop {
  @apply mt-1 w-full rounded-xl border px-3 py-2;
  border-color: color-mix(in srgb, var(--codex-border) 85%, transparent);
  background: color-mix(in srgb, var(--codex-text) 2%, var(--codex-bg));
}
.turn-stop.is-error {
  border-color: color-mix(in srgb, #d92d20 20%, var(--codex-border));
  background: color-mix(in srgb, #d92d20 3%, var(--codex-bg));
}
.stop-row {
  @apply flex items-center gap-2;
}
.stop-icon {
  @apply shrink-0 text-codex-muted;
}
.turn-stop.is-error .stop-icon {
  color: #d92d20;
}
:global([data-theme='dark']) .turn-stop.is-error .stop-icon {
  color: #f97066;
}
.stop-title {
  @apply min-w-0 flex-1 truncate text-[12.5px] font-medium text-codex-text-secondary;
}
.turn-stop.is-error .stop-title {
  @apply text-codex-text;
}
.stop-detail-toggle {
  @apply inline-flex h-7 shrink-0 items-center gap-1 rounded-lg px-2 text-[12px] text-codex-muted
         transition-colors hover:bg-codex-hover hover:text-codex-text;
}
.stop-chev {
  @apply transition-transform duration-150;
}
.stop-chev.open {
  @apply rotate-180;
}
.stop-continue {
  @apply inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full border border-codex-border bg-codex-bg px-2.5
         text-[12px] font-medium text-codex-text-secondary transition-colors
         hover:border-codex-border-hover hover:bg-codex-hover hover:text-codex-text;
}
.stop-hint {
  @apply m-0 mt-1.5 pl-[23px] text-[12px] leading-relaxed text-codex-muted;
}
.stop-detail-text {
  @apply m-0 mt-2 max-h-44 overflow-auto rounded-lg px-2.5 py-2 text-[11px] leading-relaxed text-codex-text-secondary;
  background: color-mix(in srgb, var(--codex-text) 4%, var(--codex-bg));
  font-family: var(--codex-code-font);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.bubble {
  @apply text-[15px] font-normal leading-[1.5];
}
.user-bubble {
  /* 用户消息同样走 Markdown 渲染(长 prompt 的标题/列表/代码不再是裸文本);
     注意不能 pre-wrap:渲染后的块级标签间换行会被当成空白显示 */
  @apply inline-block max-w-[78%] rounded-[18px] px-4 py-2.5 text-left text-codex-text;
  background-color: color-mix(in srgb, var(--codex-text) 5.5%, var(--codex-bg));
  border: 1px solid color-mix(in srgb, var(--codex-text) 4%, transparent);
  overflow-wrap: anywhere;
  word-break: break-word;
}
.user-message-stack {
  @apply flex w-full flex-col items-end gap-3;
}
.user-images {
  @apply flex max-w-[78%] flex-wrap justify-end gap-2;
  user-select: none;
}
.user-image {
  @apply block h-[128px] w-[128px] cursor-pointer rounded-[16px] object-cover shadow-sm transition-transform hover:-translate-y-0.5;
  border: 1px solid color-mix(in srgb, var(--codex-text) 12%, transparent);
  background: color-mix(in srgb, var(--codex-text) 4%, var(--codex-bg));
}
.message-block.is-user {
  @apply items-end;
}
.message-meta {
  @apply flex items-center gap-2 px-0.5 mt-0.5 opacity-0 transition-opacity duration-150;
}
.message-block:hover .message-meta {
  @apply opacity-100;
}
.message-block.is-assistant .timestamp {
  order: 1;
}
.message-block.is-assistant .meta-actions {
  order: 0;
}
.timestamp {
  @apply text-[11px] text-codex-muted;
}
.meta-actions {
  @apply flex items-center gap-0.5;
}
.meta-btn {
  @apply flex h-7 w-7 items-center justify-center rounded-lg text-codex-muted hover:bg-codex-hover hover:text-codex-text transition-colors;
  user-select: none;
}
.meta-btn:disabled {
  @apply cursor-not-allowed opacity-40 hover:bg-transparent hover:text-codex-muted;
}
.meta-btn.copied {
  @apply text-codex-accent;
}
@media (max-width: 720px) {
  .user-bubble,
  .user-images {
    @apply max-w-[88%];
  }
}
</style>
