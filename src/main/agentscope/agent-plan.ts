/**
 * agent-plan.ts — Deep Agent 结构化任务计划(TODO)。
 *
 * agent 通过 UpdatePlan 工具显式写/改一份有序 TODO,作为自主执行的权威计划来源
 * (取代从回复文本正则抠取的脆弱方式)。本模块提供:
 *  1. normalizeAgentPlan —— 把宽松的工具入参规整成 UI 用的 AgentPlan(纯函数,可测)。
 *  2. 按 conversationKey 的计划仓(供 agent-manager 取出后作为 agent_plan 事件推给 PlanTracker)。
 */
import type { AgentPlan, PlanStep, PlanStepStatus } from '../../shared/types/ai.js'

export interface PlanToolStepInput {
  text?: unknown
  /** 兼容 TodoWrite 风格的 content / title 作为 text 的别名 */
  content?: unknown
  title?: unknown
  status?: unknown
}

export interface PlanToolInput {
  title?: unknown
  steps?: unknown
}

/** 容忍模型给出的各种状态写法,归一到 PlanStepStatus */
const STATUS_ALIASES: Record<string, PlanStepStatus> = {
  pending: 'pending', todo: 'pending', not_started: 'pending', queued: 'pending', waiting: 'pending',
  running: 'running', in_progress: 'running', active: 'running', doing: 'running', current: 'running', started: 'running',
  done: 'done', completed: 'done', complete: 'done', finished: 'done', success: 'done',
  skipped: 'skipped', cancelled: 'skipped', canceled: 'skipped', blocked: 'skipped', wont_do: 'skipped'
}

const MAX_STEPS = 40

function normalizeStatus(raw: unknown): PlanStepStatus {
  const key = String(raw ?? '').trim().toLowerCase().replace(/[\s-]+/g, '_')
  return STATUS_ALIASES[key] ?? 'pending'
}

/** 把 UpdatePlan 工具的宽松入参规整成一份 AgentPlan。prevId 保持同一任务计划 id 稳定。 */
export function normalizeAgentPlan(input: PlanToolInput, prevId?: string): AgentPlan {
  const rawSteps = Array.isArray(input.steps) ? input.steps : []
  const steps: PlanStep[] = rawSteps
    .map((raw, index): PlanStep | null => {
      const step = (raw ?? {}) as PlanToolStepInput
      const text = String(step.text ?? step.content ?? step.title ?? '').trim()
      if (!text) return null
      return { id: `step-${index + 1}`, text, status: normalizeStatus(step.status) }
    })
    .filter((step): step is PlanStep => step !== null)
    .slice(0, MAX_STEPS)

  const title = String(input.title ?? '').trim() || 'Task plan'
  const allSettled = steps.length > 0 && steps.every((step) => step.status === 'done' || step.status === 'skipped')
  return {
    id: prevId ?? `plan-${Date.now().toString(36)}`,
    title,
    steps,
    status: allSettled ? 'done' : 'running'
  }
}

interface PlanEntry {
  plan: AgentPlan
  /** 单调递增版本号:agent-manager 据此判断是否有新计划要推给 UI */
  version: number
}

const planStore = new Map<string, PlanEntry>()

export function setConversationPlan(conversationKey: string, plan: AgentPlan): PlanEntry {
  const prev = planStore.get(conversationKey)
  const entry: PlanEntry = { plan, version: (prev?.version ?? 0) + 1 }
  planStore.set(conversationKey, entry)
  return entry
}

export function readConversationPlan(conversationKey: string): PlanEntry | undefined {
  return planStore.get(conversationKey)
}

export function clearConversationPlan(conversationKey: string): void {
  planStore.delete(conversationKey)
}
