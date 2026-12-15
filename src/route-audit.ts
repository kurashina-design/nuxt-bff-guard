import { readFile } from 'node:fs/promises'
import { relative } from 'node:path'
import { globby } from 'globby'
import ts from 'typescript'

export const guardImport = '#bff-guard'
const routeExtension = /\.(?:js|mjs|cjs|ts|mts|cts|tsx|jsx)$/
const serverScriptExtension = /\.(?:js|mjs|cjs|ts|mts|cts)$/

export interface InternalFetchLocation {
  file: string
  line: number
}

export async function auditRoutes(
  serverDirs: string[],
  routePatterns: string[],
  ignore: string[],
  rootDir: string,
  requireExplicitAccess = false,
) {
  const patterns = routePatterns.map(pattern => pattern.slice('server/'.length))
  const groups = await Promise.all(serverDirs.map(cwd => globby(patterns, {
    cwd,
    absolute: true,
    dot: true,
    ignore,
  })))
  const files = [...new Set(groups.flat())].filter(file => routeExtension.test(file))
  const results = await Promise.all(files.sort().map(async file => {
    const source = ts.createSourceFile(file, await readFile(file, 'utf8'), ts.ScriptTarget.Latest)
    return { file: relative(rootDir, file), ...inspectDefaultExport(source) }
  }))
  const unguarded = results.filter(result => !result.guarded).map(result => result.file)
  const implicitAccess = requireExplicitAccess
    ? results.filter(result => !result.explicitAccess).map(result => result.file)
    : []
  if (unguarded.length || implicitAccess.length) {
    const messages = ['[bffGuard] Route coverage check failed.']
    if (unguarded.length) messages.push(
      'Import defineBffHandler from #bff-guard and call it in the default export:',
      ...unguarded.map(file => '  - ' + file),
    )
    if (implicitAccess.length) messages.push(
      "Set access to 'user', 'visitor', or 'public' with an object literal in each defineBffHandler call:",
      ...implicitAccess.map(file => '  - ' + file),
    )
    throw new Error(messages.join('\n'))
  }
}

export async function findInternalApiFetches(
  serverDirs: string[],
  ignore: string[],
  rootDir: string,
): Promise<InternalFetchLocation[]> {
  const groups = await Promise.all(serverDirs.map(cwd => globby('**/*', {
    cwd,
    absolute: true,
    dot: true,
    ignore,
  })))
  const files = [...new Set(groups.flat())].filter(file => serverScriptExtension.test(file))
  const locations = await Promise.all(files.sort().map(async file => {
    const source = ts.createSourceFile(file, await readFile(file, 'utf8'), ts.ScriptTarget.Latest)
    const found: InternalFetchLocation[] = []
    const visit = (node: ts.Node) => {
      if (ts.isCallExpression(node) && isFetchCallee(node.expression)
        && node.arguments[0] && startsWithApiPath(node.arguments[0])) {
        found.push({
          file: relative(rootDir, file),
          line: source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1,
        })
      }
      ts.forEachChild(node, visit)
    }
    visit(source)
    return found
  }))
  return locations.flat()
}

function inspectDefaultExport(source: ts.SourceFile) {
  const bindings = new Set<string>()
  for (const statement of source.statements) {
    if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier)
      || statement.moduleSpecifier.text !== guardImport || statement.importClause?.isTypeOnly) continue
    const named = statement.importClause?.namedBindings
    if (named && ts.isNamedImports(named)) {
      for (const specifier of named.elements) {
        if (!specifier.isTypeOnly && (specifier.propertyName ?? specifier.name).text === 'defineBffHandler') {
          bindings.add(specifier.name.text)
        }
      }
    }
  }

  const call = source.statements.find(statement =>
    ts.isExportAssignment(statement) && !statement.isExportEquals
    && ts.isCallExpression(statement.expression)
    && ts.isIdentifier(statement.expression.expression)
    && bindings.has(statement.expression.expression.text)
    && statement.expression.arguments.length > 0)
  if (!call || !ts.isExportAssignment(call) || !ts.isCallExpression(call.expression)) {
    return { guarded: false, explicitAccess: false }
  }
  const options = call.expression.arguments[1]
  const explicitAccess = !!options && ts.isObjectLiteralExpression(options)
    && options.properties.some(property => ts.isPropertyAssignment(property)
      && !property.name.getText(source).startsWith('...')
      && ((ts.isIdentifier(property.name) && property.name.text === 'access')
        || (ts.isStringLiteral(property.name) && property.name.text === 'access'))
      && ts.isStringLiteral(property.initializer)
      && ['user', 'visitor', 'public'].includes(property.initializer.text))
  return { guarded: true, explicitAccess }
}

function isFetchCallee(expression: ts.LeftHandSideExpression) {
  return (ts.isIdentifier(expression) && expression.text === '$fetch')
    || (ts.isPropertyAccessExpression(expression)
      && (expression.name.text === '$fetch' || expression.name.text === 'fetch'))
}

function startsWithApiPath(expression: ts.Expression) {
  let prefix: string | undefined
  if (ts.isStringLiteral(expression) || ts.isNoSubstitutionTemplateLiteral(expression)) prefix = expression.text
  else if (ts.isTemplateExpression(expression)) prefix = expression.head.text
  return prefix === '/api' || prefix?.startsWith('/api/') === true
}
