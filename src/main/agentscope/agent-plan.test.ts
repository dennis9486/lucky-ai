import { describe, expect, it } from 'vitest'
import {
  clearConversationPlan,
  normalizeAgentPlan,
  readConversationPlan,
  setConversationPlan
} from './agent-plan.js'

describe('normalizeAgentPlan', () => {
  it('规整状态别名并丢弃空步骤', () => {
    const plan = normalizeAgentPlan({
      title: '  重构 ',
      steps: [
        { text: '读代码', status: 'in-progress' },
        { text: '  ', status: 'done' }, // 空文本丢弃
        { content: '写测试', status: 'TODO' }, // content 作为 text 别名 + 大小写
        { text: '跑验证', status: 'completed' }
      ]
    })
    expect(plan.title).toBe('重构')
    expect(plan.steps).toEqual([
      { id: 'step-1', text: '读代码', status: 'running' },
      { id: 'step-3', text: '写测试', status: 'pending' },
      { id: 'step-4', text: '跑验证', status: 'done' }
    ])
    expect(plan.status).toBe('running')
  })

  it('全部完成/跳过 → 计划 done,缺省标题兜底', () => {
    const plan = normalizeAgentPlan({ steps: [{ text: 'a', status: 'done' }, { text: 'b', status: 'skipped' }] })
    expect(plan.title).toBe('Task plan')
    expect(plan.status).toBe('done')
  })

  it('未知状态回落 pending,prevId 保持计划 id 稳定', () => {
    const plan = normalizeAgentPlan({ steps: [{ text: 'x', status: 'weird' }] }, 'plan-fixed')
    expect(plan.id).toBe('plan-fixed')
    expect(plan.steps[0].status).toBe('pending')
  })

  it('非数组 steps 容错为空', () => {
    const plan = normalizeAgentPlan({ steps: 'nope' as unknown })
    expect(plan.steps).toEqual([])
    expect(plan.status).toBe('running')
  })
})

describe('conversation plan store', () => {
  it('set 单调递增版本,read 取回,clear 清空', () => {
    const key = 'conv-test-1'
    clearConversationPlan(key)
    expect(readConversationPlan(key)).toBeUndefined()

    const first = setConversationPlan(key, normalizeAgentPlan({ steps: [{ text: 'a' }] }))
    expect(first.version).toBe(1)
    const second = setConversationPlan(key, normalizeAgentPlan({ steps: [{ text: 'a', status: 'done' }] }))
    expect(second.version).toBe(2)
    expect(readConversationPlan(key)?.plan.steps[0].status).toBe('done')

    clearConversationPlan(key)
    expect(readConversationPlan(key)).toBeUndefined()
  })
})
