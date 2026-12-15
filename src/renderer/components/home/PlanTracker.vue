<script setup lang="ts">
import { computed, type Component } from 'vue'
import { Check, Circle, LoaderCircle, ListChecks } from 'lucide-vue-next'
import type { AgentPlan, PlanStepStatus } from '../../../shared/types/ai.js'

const props = defineProps<{
  plan: AgentPlan | null
  collapsed?: boolean
}>()

const emit = defineEmits<{ 'update:collapsed': [value: boolean] }>()

const doneCount = computed(() => props.plan?.steps.filter((s) => s.status === 'done').length ?? 0)
const totalCount = computed(() => props.plan?.steps.length ?? 0)
const progress = computed(() => (totalCount.value ? (doneCount.value / totalCount.value) * 100 : 0))

function stepIcon(status: PlanStepStatus): Component {
  if (status === 'done') return Check
  if (status === 'running') return LoaderCircle
  return Circle
}
</script>

<template>
  <div v-if="plan" class="plan-tracker">
    <button
      type="button"
      class="plan-head"
      @click="emit('update:collapsed', !collapsed)"
    >
      <ListChecks :size="14" class="plan-icon" />
      <span class="plan-title">{{ plan.title }}</span>
      <span class="plan-progress">{{ doneCount }}/{{ totalCount }}</span>
    </button>
    <div class="plan-bar" role="progressbar" :aria-valuenow="doneCount" :aria-valuemax="totalCount">
      <div class="plan-bar-fill" :style="{ width: `${progress}%` }" />
    </div>

    <ol v-if="!collapsed" class="plan-steps">
      <li
        v-for="step in plan.steps"
        :key="step.id"
        class="plan-step"
        :class="`is-${step.status}`"
      >
        <span class="step-icon-wrap">
          <component
            :is="stepIcon(step.status)"
            :size="14"
            :stroke-width="step.status === 'done' ? 2.25 : 1.75"
            class="step-icon"
            :class="{ spinning: step.status === 'running' }"
          />
        </span>
        <span class="step-text">{{ step.text }}</span>
      </li>
    </ol>
  </div>
</template>

<style scoped>
.plan-tracker {
  @apply overflow-hidden rounded-[14px] border bg-codex-bg;
  border-color: color-mix(in srgb, var(--codex-border) 85%, transparent);
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.03);
}
.plan-head {
  @apply flex w-full items-center gap-2 px-4 py-2.5 text-left transition-colors hover:bg-codex-hover;
}
.plan-icon {
  @apply shrink-0 text-codex-accent;
}
.plan-title {
  @apply min-w-0 flex-1 truncate text-[12px] font-semibold text-codex-text;
}
.plan-progress {
  @apply shrink-0 text-[11px] font-medium text-codex-muted tabular-nums;
}
.plan-bar {
  @apply h-[2px] w-full bg-codex-hover;
}
.plan-bar-fill {
  @apply h-full rounded-full bg-codex-accent transition-all duration-300;
}
.plan-steps {
  @apply m-0 flex list-none flex-col px-2.5 py-2;
}
.plan-step {
  @apply flex items-start gap-2.5 rounded-lg px-2 py-[5px] text-[12.5px] leading-normal text-codex-text-secondary;
}
.step-icon-wrap {
  @apply mt-[2px] flex h-[15px] w-[15px] shrink-0 items-center justify-center;
}
.plan-step.is-pending .step-icon {
  @apply text-codex-border-hover;
}
.plan-step.is-running {
  @apply font-medium text-codex-text;
  background-color: color-mix(in srgb, var(--codex-accent) 5%, var(--codex-bg));
}
.plan-step.is-running .step-icon {
  @apply text-codex-accent;
}
.plan-step.is-done {
  @apply text-codex-muted;
}
.plan-step.is-done .step-icon {
  @apply text-emerald-600;
}
:global([data-theme='dark']) .plan-step.is-done .step-icon {
  @apply text-emerald-400;
}
.plan-step.is-done .step-text {
  text-decoration: line-through;
  text-decoration-color: color-mix(in srgb, var(--codex-muted) 55%, transparent);
}
.plan-step.is-skipped {
  @apply text-codex-muted opacity-70;
}
.plan-step.is-skipped .step-icon {
  @apply text-codex-border-hover;
}
.step-text {
  @apply min-w-0;
  overflow-wrap: anywhere;
}
.spinning {
  animation: plan-spin 1s linear infinite;
}
@keyframes plan-spin {
  to { transform: rotate(360deg); }
}
</style>
