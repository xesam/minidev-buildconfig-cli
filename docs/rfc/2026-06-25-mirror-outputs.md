# RFC: 多输出目录（multiple outputs）支持

## 状态

草案

## 背景

`minidev-buildconfig-cli` 当前将所有生成产物输出到 `{miniprogramRoot}/generated/` 目录下。这一约定在单包小程序中工作良好，但在包含**独立分包**的小程序项目中会遇到问题。

微信小程序的独立分包（`"independent": true`）**运行时与主包完全隔离，不能 `require` 主包的 JS 文件**。因此独立分包无法导入主包 `generated/` 目录下的 `buildconfig.js`。

这导致独立分包只能维护自己的一份配置读取逻辑，与主包各自硬编码兜底值，产生以下问题：

1. 两处兜底值容易不一致，开发工具预览时主包和分包上报的数据不同
2. 每次发版需手动改多处，容易漏改

## 目标

让 CLI 支持一次 `generate` 命令将产物**同时写入多个目录**，使独立分包也能直接导入 `buildconfig.js`，消除硬编码兜底值。

### 非目标

- 不改变无 `--output` 参数时的默认行为（向后兼容）
- 不引入文件模板系统或后处理钩子
- 不解决独立分包的其他隔离问题（仅处理配置文件写入）

## 方案

### 配置方式

在 `package.json` 的 `minidevBuildConfig` 中新增 `outputs` 字段：

```json
{
  "minidevBuildConfig": {
    "outputs": ["src/generated", "src/subpackages/foo/generated"]
  }
}
```

- 类型：`string[]`，每项为相对项目根目录的路径
- 默认值：`["{miniprogramRoot}/generated"]`（与当前行为一致）

同时支持 CLI 参数 `--output <path>`，可重复传入：

```bash
minidev-buildconfig generate --env release --pkg version \
  --output src/generated \
  --output src/subpackages/foo/generated
```

优先级：CLI `--output` 覆盖 `minidevBuildConfig.outputs`，不合并。不传 `--output` 时回退到 `minidevBuildConfig.outputs`，再回退到默认目录。

### 生成行为

`generateConfig` 将所有产物（`buildconfig` + 命名空间配置）直接写入 `outputs` 中的每个目录，不区分"主输出"和"副本"：

```text
src/generated/
  buildconfig.js
  api.js
src/subpackages/foo/generated/
  buildconfig.js
  api.js
```

同一次 generate 写入，天然保证所有目录内容一致。

### 路径安全

写入前对每个 `outputDir` 做以下检查：
- 解析为绝对路径后不得与其他输出目录重复（防止同路径重复写）
- 不做路径遍历（`../`）的主动拦截，此 CLI 为本地开发工具，使用者即配置者

## 实现计划

涉及 4 个文件：

### 1. `packages/cli/src/core/load-user-config.ts`

`UserConfig` 类型新增字段：

```ts
outputs: string[] | undefined
```

在 `loadUserConfig` 中读取 `minidevBuildConfig.outputs`，校验为字符串数组：

```ts
function readOptionalStringArray(source: Record<string, unknown>, key: string): string[] | undefined {
  const value = source[key]
  if (!Array.isArray(value)) return undefined
  return value.every((item) => typeof item === 'string') ? value : undefined
}
```

调用：

```ts
outputs: readOptionalStringArray(rawConfig, 'outputs'),
```

`emptyUserConfig()` 中初始化为 `undefined`。

### 2. `packages/cli/src/cli.ts`

`CliOptions` 新增 `output?: string[]`。

在 `parseGenerateArgs` 中解析 `--output` 参数（支持重复传入），解析时校验 value 存在且不以 `--` 开头：

```ts
if (arg === '--output') {
  if (!value || value.startsWith('--')) {
    throw new Error('--output requires a path argument')
  }
  if (!options.output) options.output = []
  options.output.push(value)
  index += 1
  continue
}
```

更新 `printUsage` 说明。

### 3. `packages/cli/src/core/generate-config.ts`

`generateConfig` 函数的 `options` 参数类型（内联类型，独立于 `CliOptions`）新增 `output?: string[]`。

解析最终输出目录列表，替换原有单目录逻辑：

```ts
const defaultOutputDir = path.join(cwd, miniprogramRoot, 'generated')
const rawOutputDirs: string[] = options.output ?? userConfig.outputs ?? [defaultOutputDir]

// 解析为绝对路径并去重
const seen = new Set<string>()
const outputDirs: string[] = []
for (const dir of rawOutputDirs) {
  const abs = path.resolve(cwd, dir)
  if (!seen.has(abs)) {
    seen.add(abs)
    outputDirs.push(abs)
  }
}
```

对每个 `outputDir` 执行写入（现有 `generateBuildConfig` / `writeFile` 逻辑循环调用）。

`return` 结果新增 `outputDirs` 字段，供 CLI 打印日志：

```ts
return {
  cwd,
  env: options.env,
  platform: platform ?? detectedCandidate?.platform,
  miniprogramRoot,
  lang,
  outputs,      // 生成的文件列表（含各目录）
  outputDirs,   // 实际写入的目录列表
}
```

### 4. `packages/cli/src/cli.ts`（日志输出）

在 `main` 中打印输出目录信息：

```ts
if (result.outputDirs.length > 1) {
  console.log('Output directories:')
  for (const dir of result.outputDirs) {
    console.log(`  ${path.relative(cwd, dir)}`)
  }
}
```

### 5. 测试

新增 fixture `tests/fixtures/multi-output-project/`：

```
multi-output-project/
  configs/app.dev.json5
  package.json              # { "minidevBuildConfig": { "outputs": ["src/generated", "sub/generated"] } }
  project.config.json       # { "miniprogramRoot": "src/" }
  src/app.js
```

测试用例：

1. **CLI 参数多输出** — 传入 `--output src/generated --output sub/generated`，验证两个目录下的 `buildconfig.js` 存在且内容一致
2. **package.json 配置多输出** — 不传 `--output`，fixture 的 `minidevBuildConfig.outputs` 生效，验证两个目录都生成
3. **默认单输出向后兼容** — 不传 `--output`，`minidevBuildConfig` 无 `outputs`，验证只生成默认目录，行为不变
4. **CLI 参数覆盖 package.json** — fixture 配置了 `outputs: ["a/generated"]`，CLI 传入 `--output b/generated`，验证只有 `b/generated` 生成文件，`a/generated` 不存在
5. **重复路径去重** — CLI 传入 `--output src/generated --output src/generated`，验证只写入一次，无报错
6. **`--output` 缺少参数值** — 传入 `--output --env release`，验证抛出明确错误而非静默吞掉 `--env`

### 6. README 更新

在"高级配置"章节新增 `outputs` 说明，在"CLI 参数"表格新增 `--output` 行。

## 使用示例

含独立分包的项目，`package.json`：

```json
{
  "minidevBuildConfig": {
    "miniprogramRoot": "src",
    "lang": "js",
    "outputs": ["src/generated", "src/subpackages/foo/generated"]
  }
}
```

产物：

```
src/generated/buildconfig.js                    ← 主包导入
src/subpackages/foo/generated/buildconfig.js    ← 独立分包导入
```

主包和独立分包各自从最近的 `generated/` 目录导入，不再需要硬编码兜底值。
