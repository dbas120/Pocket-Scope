import type { ParsedPacket } from '../packet-engine/types'
import type { FilterNode } from './ast'
import { FIELD_MAP, getFieldValues, type FieldValue } from './fields'

export class UnknownFieldError extends Error {
  field: string
  constructor(field: string) {
    super(`Unknown filter field "${field}"`)
    this.field = field
  }
}

function compareOne(value: FieldValue, op: string, rhs: string | number): boolean {
  if (value === undefined) return false

  if (op === 'matches') {
    const pattern = String(rhs)
    try {
      const re = new RegExp(pattern, 'i')
      return re.test(String(value))
    } catch {
      return false
    }
  }

  if (op === 'contains') {
    return String(value).toLowerCase().includes(String(rhs).toLowerCase())
  }

  if (typeof value === 'number' || typeof rhs === 'number') {
    const a = typeof value === 'number' ? value : Number(value)
    const b = typeof rhs === 'number' ? rhs : Number(rhs)
    if (Number.isNaN(a) || Number.isNaN(b)) {
      // fall through to string comparison below
    } else {
      switch (op) {
        case '==':
          return a === b
        case '!=':
          return a !== b
        case '>':
          return a > b
        case '<':
          return a < b
        case '>=':
          return a >= b
        case '<=':
          return a <= b
      }
    }
  }

  if (typeof value === 'boolean') {
    const b = String(rhs).toLowerCase() === 'true' || rhs === 1
    return op === '==' ? value === b : value !== b
  }

  const a = String(value).toLowerCase()
  const b = String(rhs).toLowerCase()
  switch (op) {
    case '==':
      return a === b
    case '!=':
      return a !== b
    case '>':
      return a > b
    case '<':
      return a < b
    case '>=':
      return a >= b
    case '<=':
      return a <= b
    default:
      return false
  }
}

function validateField(field: string) {
  if (!FIELD_MAP.has(field)) {
    throw new UnknownFieldError(field)
  }
}

export function evaluateFilter(node: FilterNode, packet: ParsedPacket): boolean {
  switch (node.kind) {
    case 'and':
      return evaluateFilter(node.left, packet) && evaluateFilter(node.right, packet)
    case 'or':
      return evaluateFilter(node.left, packet) || evaluateFilter(node.right, packet)
    case 'not':
      return !evaluateFilter(node.expr, packet)
    case 'presence': {
      validateField(node.field)
      const def = FIELD_MAP.get(node.field)!
      const values = getFieldValues(packet, node.field)
      if (def.type === 'boolean') {
        return values.some((v) => v === true)
      }
      return values.some((v) => v !== undefined)
    }
    case 'comparison': {
      validateField(node.field)
      const values = getFieldValues(packet, node.field)
      return values.some((v) => compareOne(v, node.op, node.value))
    }
  }
}

/** Validates a filter AST against the known field registry, throwing UnknownFieldError on the first unknown field. */
export function validateFilterFields(node: FilterNode): void {
  switch (node.kind) {
    case 'and':
    case 'or':
      validateFilterFields(node.left)
      validateFilterFields(node.right)
      return
    case 'not':
      validateFilterFields(node.expr)
      return
    case 'presence':
    case 'comparison':
      validateField(node.field)
  }
}
