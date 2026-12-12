import { tokenize, FilterSyntaxError, type Token } from './tokenizer'
import type { ComparisonOp, FilterNode } from './ast'

class Parser {
  tokens: Token[]
  pos = 0

  constructor(tokens: Token[]) {
    this.tokens = tokens
  }

  private peek(): Token {
    return this.tokens[this.pos]
  }

  private next(): Token {
    return this.tokens[this.pos++]
  }

  private expect(type: Token['type']): Token {
    const t = this.next()
    if (t.type !== type) {
      throw new FilterSyntaxError(`Expected ${type} but found '${t.value || t.type}'`, t.pos)
    }
    return t
  }

  parseExpression(): FilterNode {
    const node = this.parseOr()
    this.expect('EOF')
    return node
  }

  private parseOr(): FilterNode {
    let left = this.parseAnd()
    while (this.peek().type === 'OR') {
      this.next()
      const right = this.parseAnd()
      left = { kind: 'or', left, right }
    }
    return left
  }

  private parseAnd(): FilterNode {
    let left = this.parseNot()
    while (this.peek().type === 'AND') {
      this.next()
      const right = this.parseNot()
      left = { kind: 'and', left, right }
    }
    return left
  }

  private parseNot(): FilterNode {
    if (this.peek().type === 'NOT') {
      this.next()
      return { kind: 'not', expr: this.parseNot() }
    }
    return this.parsePrimary()
  }

  private parsePrimary(): FilterNode {
    const t = this.peek()
    if (t.type === 'LPAREN') {
      this.next()
      const node = this.parseOr()
      this.expect('RPAREN')
      return node
    }
    if (t.type === 'IDENT') {
      const field = this.next().value
      const opToken = this.peek()
      if (opToken.type === 'OP') {
        this.next()
        const op = opToken.value as ComparisonOp
        if (op === 'matches') {
          const valueToken = this.next()
          if (valueToken.type !== 'REGEX' && valueToken.type !== 'STRING') {
            throw new FilterSyntaxError('`matches` expects a /regex/ or quoted string', valueToken.pos)
          }
          return { kind: 'comparison', field, op, value: valueToken.value }
        }
        const valueToken = this.next()
        if (valueToken.type === 'NUMBER') {
          return { kind: 'comparison', field, op, value: Number(valueToken.value) }
        }
        if (valueToken.type === 'STRING' || valueToken.type === 'IDENT') {
          return { kind: 'comparison', field, op, value: valueToken.value }
        }
        throw new FilterSyntaxError(`Unexpected value for '${field} ${op}'`, valueToken.pos)
      }
      return { kind: 'presence', field }
    }
    throw new FilterSyntaxError(`Unexpected token '${t.value || t.type}'`, t.pos)
  }
}

export function parseFilter(input: string): FilterNode {
  const tokens = tokenize(input)
  const parser = new Parser(tokens)
  return parser.parseExpression()
}

export { FilterSyntaxError }
