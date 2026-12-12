import type { ParsedPacket } from '../packet-engine/types'
import { parseFilter, FilterSyntaxError } from './parser'
import { evaluateFilter, validateFilterFields, UnknownFieldError } from './evaluate'
import type { FilterNode } from './ast'

export { FIELDS, FIELD_MAP } from './fields'
export type { FilterNode } from './ast'
export { FilterSyntaxError } from './parser'
export { UnknownFieldError } from './evaluate'

export interface FilterResult {
  ok: boolean
  error?: string
  matched?: ParsedPacket[]
  ast?: FilterNode
}

/** Parses and applies a filter expression to a packet list. Returns a structured error instead of throwing. */
export function applyFilter(packets: ParsedPacket[], expression: string): FilterResult {
  const trimmed = expression.trim()
  if (!trimmed) {
    return { ok: true, matched: packets }
  }
  let ast: FilterNode
  try {
    ast = parseFilter(trimmed)
    validateFilterFields(ast)
  } catch (err) {
    if (err instanceof FilterSyntaxError) {
      return { ok: false, error: `Syntax error at position ${err.pos}: ${err.message}` }
    }
    if (err instanceof UnknownFieldError) {
      return { ok: false, error: err.message }
    }
    return { ok: false, error: err instanceof Error ? err.message : String(err) }
  }
  const matched = packets.filter((p) => evaluateFilter(ast, p))
  return { ok: true, matched, ast }
}

export function isFilterValid(expression: string): { ok: boolean; error?: string } {
  const trimmed = expression.trim()
  if (!trimmed) return { ok: true }
  try {
    const ast = parseFilter(trimmed)
    validateFilterFields(ast)
    return { ok: true }
  } catch (err) {
    if (err instanceof FilterSyntaxError) return { ok: false, error: err.message }
    if (err instanceof UnknownFieldError) return { ok: false, error: err.message }
    return { ok: false, error: err instanceof Error ? err.message : String(err) }
  }
}
