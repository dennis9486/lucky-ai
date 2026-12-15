<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { BookOpen, Bug, MessageSquare, SquareTerminal, Wrench } from 'lucide-vue-next'
import type { SessionSummary } from '../../../shared/types/conversation.js'
import { useChatStore } from '../../stores/chat.store.js'
import { useSessionStore } from '../../stores/session.store.js'
import { useUiStore } from '../../stores/ui.store.js'
import { formatMessageTimestamp } from '../../utils/time.js'

/** 首页起手式：建议 prompt chips + 最近会话（对标主流 agent 的空状态，替代旧集成卡片）。 */

const { t } = useI18n()
const chat = useChatStore()
const sessions = useSessionStore()
const ui = useUiStore()

const suggestions = computed(() => [
  { key: 'fix', icon: Bug, text: t('home.suggestFix') },
  { key: 'explain', icon: BookOpen, text: t('home.suggestExplain') },
  { key: 'refactor', icon: Wrench, text: t('home.suggestRefactor') },
  { key: 'script', icon: SquareTerminal, text: t('home.suggestScript') }
])

const recentSessions = computed(() =>
  sessions.summaries
    .filter((item) => item.messageCount > 0 && !item.archivedAt && item.id !== sessions.activeSessionId)
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, 3)
)

function recentMeta(item: SessionSummary): string {
  return [item.workspaceName, formatMessageTimestamp(item.updatedAt)].filter(Boolean).join(' · ')
}

function pickSuggestion(text: string): void {
  chat.input = text
  document.querySelector<HTMLElement>('.composer-rich-input')?.focus()
}

async function openRecent(id: string): Promise<void> {
  chat.abortIfRunning()
  const session = await sessions.selectSessionWithProject(id)
  if (!session) return
  ui.currentView = session.messages.length > 0 ? 'chat' : 'home'
}
</script>

<template>
  <div class="quick-start">
    <div class="suggestion-row">
      <button
        v-for="item in suggestions"
        :key="item.key"
        type="button"
        class="suggestion-chip"
        @click="pickSuggestion(item.text)"
      >
        <component :is="item.icon" :size="14" :stroke-width="1.75" class="chip-icon" />
        <span>{{ item.text }}</span>
      </button>
    </div>

    <div v-if="recentSessions.length" class="recent-section">
      <div class="recent-label">{{ t('home.recent') }}</div>
      <button
        v-for="item in recentSessions"
        :key="item.id"
        type="button"
        class="recent-item"
        @click="openRecent(item.id)"
      >
        <MessageSquare :size="14" :stroke-width="1.75" class="recent-icon" />
        <span class="recent-title">{{ item.title }}</span>
        <span class="recent-meta">{{ recentMeta(item) }}</span>
      </button>
    </div>
  </div>
</template>

<style scoped>
.quick-start {
  @apply mt-7 flex w-full flex-col;
}
.suggestion-row {
  @apply flex flex-wrap justify-center gap-2.5;
}
.suggestion-chip {
  @apply inline-flex items-center gap-1.5 rounded-full border border-codex-border bg-codex-bg px-3.5 py-[7px]
         text-[13px] text-codex-text-secondary transition-colors
         hover:border-codex-border-hover hover:bg-codex-hover hover:text-codex-text;
}
.chip-icon {
  @apply shrink-0 text-codex-muted;
}
.recent-section {
  @apply mt-8;
}
.recent-label {
  @apply px-1 pb-1.5 text-[12px] font-medium text-codex-muted;
}
.recent-item {
  @apply flex w-full items-center gap-2.5 rounded-[10px] px-3 py-2 text-left text-[13px] text-codex-text-secondary
         transition-colors hover:bg-codex-hover hover:text-codex-text;
}
.recent-icon {
  @apply shrink-0 text-codex-muted;
}
.recent-title {
  @apply min-w-0 flex-1 truncate;
}
.recent-meta {
  @apply ml-3 shrink-0 text-[11px] text-codex-muted;
}
</style>
