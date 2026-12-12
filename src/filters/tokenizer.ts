export type TokenType =
  | 'IDENT'
  | 'STRING'
  | 'NUMBER'
  | 'REGEX'
  | 'OP'
  | 'AND'
  | 'OR'
  | 'NOT'
  | 'LPAREN'
  | 'RPAREN'
  | 'EOF'

export interface Token {
  type: TokenType
  value: string
  pos: number
}

const OPERATORS = ['==', '!=', '>=', '<=', '>', '<', 'contains', 'matches']

function isWordChar(ch: string): boolean {
  return /[A-Za-z0-9_.:\-/*]/.test(ch)
}

export class FilterSyntaxError extends Error {
  pos: number
  constructor(message: string, pos: number) {
    super(message)
    this.pos = pos
  }
}

export function tokenize(input: string): Token[] {
  const tokens: Token[] = []
  let i = 0
  const n = input.length

  while (i < n) {
    const ch = input[i]

    if (/\s/.test(ch)) {
      i++
      continue
    }

    if (ch === '(') {
      tokens.push({ type: 'LPAREN', value: '(', pos: i })
      i++
      continue
    }
    if (ch === ')') {
      tokens.push({ type: 'RPAREN', value: ')', pos: i })
      i++
      continue
    }

    if (ch === '"' || ch === "'") {
      const quote = ch
      let j = i + 1
      let value = ''
      while (j < n && input[j] !== quote) {
        if (input[j] === '\\' && j + 1 < n) {
          value += input[j + 1]
          j += 2
        } else {
          value += input[j]
          j++
        }
      }
      if (j >= n) throw new FilterSyntaxError('Unterminated string literal', i)
      tokens.push({ type: 'STRING', value, pos: i })
      i = j + 1
      continue
    }

    if (ch === '/') {
      // Regex literal: /pattern/
      let j = i + 1
      let value = ''
      while (j < n && input[j] !== '/') {
        if (input[j] === '\\' && j + 1 < n) {
          value += input[j] + input[j + 1]
          j += 2
        } else {
          value += input[j]
          j++
        }
      }
      if (j >= n) throw new FilterSyntaxError('Unterminated regex literal', i)
      tokens.push({ type: 'REGEX', value, pos: i })
      i = j + 1
      continue
    }

    if (ch === '=' && input[i + 1] === '=') {
      tokens.push({ type: 'OP', value: '==', pos: i })
      i += 2
      continue
    }
    if (ch === '!' && input[i + 1] === '=') {
      tokens.push({ type: 'OP', value: '!=', pos: i })
      i += 2
      continue
    }
    if (ch === '>' && input[i + 1] === '=') {
      tokens.push({ type: 'OP', value: '>=', pos: i })
      i += 2
      continue
    }
    if (ch === '<' && input[i + 1] === '=') {
      tokens.push({ type: 'OP', value: '<=', pos: i })
      i += 2
      continue
    }
    if (ch === '>') {
      tokens.push({ type: 'OP', value: '>', pos: i })
      i++
      continue
    }
    if (ch === '<') {
      tokens.push({ type: 'OP', value: '<', pos: i })
      i++
      continue
    }
    if (ch === '&' && input[i + 1] === '&') {
      tokens.push({ type: 'AND', value: '&&', pos: i })
      i += 2
      continue
    }
    if (ch === '|' && input[i + 1] === '|') {
      tokens.push({ type: 'OR', value: '||', pos: i })
      i += 2
      continue
    }
    if (ch === '!') {
      tokens.push({ type: 'NOT', value: '!', pos: i })
      i++
      continue
    }

    if (isWordChar(ch)) {
      let j = i
      while (j < n && isWordChar(input[j])) j++
      const word = input.slice(i, j)
      const lower = word.toLowerCase()
      if (lower === 'and') tokens.push({ type: 'AND', value: word, pos: i })
      else if (lower === 'or') tokens.push({ type: 'OR', value: word, pos: i })
      else if (lower === 'not') tokens.push({ type: 'NOT', value: word, pos: i })
      else if (lower === 'eq') tokens.push({ type: 'OP', value: '==', pos: i })
      else if (lower === 'ne') tokens.push({ type: 'OP', value: '!=', pos: i })
      else if (lower === 'gt') tokens.push({ type: 'OP', value: '>', pos: i })
      else if (lower === 'lt') tokens.push({ type: 'OP', value: '<', pos: i })
      else if (lower === 'ge') tokens.push({ type: 'OP', value: '>=', pos: i })
      else if (lower === 'le') tokens.push({ type: 'OP', value: '<=', pos: i })
      else if (lower === 'contains') tokens.push({ type: 'OP', value: 'contains', pos: i })
      else if (lower === 'matches') tokens.push({ type: 'OP', value: 'matches', pos: i })
      else if (/^-?\d+(\.\d+)?$/.test(word)) tokens.push({ type: 'NUMBER', value: word, pos: i })
      else tokens.push({ type: 'IDENT', value: word, pos: i })
      i = j
      continue
    }

    throw new FilterSyntaxError(`Unexpected character '${ch}'`, i)
  }

  tokens.push({ type: 'EOF', value: '', pos: n })
  return tokens
}

export { OPERATORS }
