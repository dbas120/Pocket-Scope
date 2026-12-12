export type ComparisonOp = '==' | '!=' | '>' | '<' | '>=' | '<=' | 'contains' | 'matches'

export type FilterNode =
  | { kind: 'and'; left: FilterNode; right: FilterNode }
  | { kind: 'or'; left: FilterNode; right: FilterNode }
  | { kind: 'not'; expr: FilterNode }
  | { kind: 'comparison'; field: string; op: ComparisonOp; value: string | number }
  | { kind: 'presence'; field: string }
