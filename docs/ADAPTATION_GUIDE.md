# dsh-provider-ui 插件适配指南

本文档面向两类 DeepSeek Harness（DSH）插件开发者，提供与 `dsh-provider-ui` 协同工作的完整契约与实战示例：

- **第一类：Provider / 功能类插件（消费方）** — 使用 `dsh-provider-ui` 构建设置页、插件配置页、模型目录、对话输入框额度胶囊及交互浮层。
- **第二类：主题 / 外观类插件（覆盖方）** — 让全局主题自动或精细地覆盖 `dsh-provider-ui` 的色彩、圆角、字体、动效与组件细节，实现零耦合视觉统一。

---

## 一、运行环境与兼容性基线

| 项目 | 要求 | 说明 |
| --- | --- | --- |
| DSH 版本 | `engines.dsh: ^0.3.0-rc.1 \|\| ^0.4.0-alpha.1` | 契约类型与运行时测试对齐 DSH `0.3.x` / `0.4.x` 客户端插槽协议 |
| Node.js | `>= 24.22.3` | 仅使用标准 ESM |
| React | `peerDependencies: ^19.3.1` | **必须与宿主共享单一 React 实例**；插件打包时务必将 `react` 保持为 external |
| 运行时依赖 | 零第三方运行时依赖 | 不依赖任何私有宿主包（禁止引入 `@deepseek-ai/dsh-client-ui-primitives`） |

---

## 二、Provider / 功能类插件接入指南

### 2.1 安装与子路径导入

```bash
npm install dsh-provider-ui
```

在插件的 `package.json` 中确保 React 作为 `peerDependencies`（不要把 React 打进客户端 bundle）：

```json
{
  "engines": {
    "dsh": "^0.3.0-rc.1 || ^0.4.0-alpha.1"
  },
  "dependencies": {
    "dsh-provider-ui": "^1.4.1"
  },
  "peerDependencies": {
    "react": "^19.3.1"
  }
}
```

可以直接从根入口 `dsh-provider-ui` 导入，也可以按子路径按需导入以获得更清晰的模块边界：

| 子路径 | 内容 |
| --- | --- |
| `dsh-provider-ui` | 全量公共导出 |
| `dsh-provider-ui/dsh` | `registerProviderSettings`、`commitDshConfigForm`、`toDshSettingsPathOps`、`registerComposerQuotaSlot`、`registerComposerTopDockSlot`、`registerComposerDockSlot`、`registerTurnTailSlot`、`registerAssistantActionSlot`、`registerModelMenuOptionSlot`、`registerModelMenuPaneSlot`、`registerModelsProviderCardSlot`、`registerModelsFooterSlot`、`registerPluginDetailSectionSlot`、`registerPluginBundleSettingsSlot`、`registerPluginBundleActivationSlot`、`registerPluginDetailBadgeSlot`、`registerPluginDetailActionsSlot`、`registerQuotaNoticeSlot`、DSH 0.3.x/0.4.x 插槽常量与便携服务类型 |
| `dsh-provider-ui/context` | `UiProvider`、`UiRoot`、`useUi` |
| `dsh-provider-ui/settings` | `SettingsPage`、`SettingsTabs`、`SettingsGroup`、`SettingsRow`、`PreviewCards`、`DirtyBar` |
| `dsh-provider-ui/models` | `ModelList` |
| `dsh-provider-ui/quota` | `QuotaProgressBar`、`SegmentedQuotaBar`、`ComposerQuotaPill`、`TurnUsageLine`、`resolveQuotaTone` |
| `dsh-provider-ui/primitives` | 全部基础原语、分段导航原语、`Popover` / `PopoverItem` / `PopoverDivider` / `Modal` |
| `dsh-provider-ui/core` | Token 常量、`mountProviderUiStyles`、`motionMs`、浮层定位与缩放、`useOptimisticSettings`、`useCommittedInput`、`useSettingsDraft`、`useStableScrollerGutter` |
| `dsh-provider-ui/styles.css` | 预构建的 `@layer dpui` 静态样式表 |

> **样式自动挂载说明**：`UiRoot`（已被 `SettingsPage` 和 `ComposerQuotaPill` 内部自动包裹）会在 `useInsertionEffect` 中通过 `mountProviderUiStyles()` 自动向文档注入并引用计数 `@layer dpui` 样式表，**通常不需要手动导入 CSS**。仅当你的构建管线需要显式静态抽离样式时，才需 `import 'dsh-provider-ui/styles.css'`。

---

### 2.2 接入设置页与插件配置页（`registerProviderSettings`）

`registerProviderSettings` 一次性桥接 DSH `0.3.x / 0.4.x` 的 4 个设置相关插槽，并自动将宿主的 `useDocumentPortal`、`useDocumentViewport`、`useTheme`、`useMobile` 注入 `UiProvider`（可通过 `uiLocale` 显式覆盖 UI BCP-47 语言标签；`locale` 为 DSH 插槽本地化命名空间键）：

| 插槽常量 | 槽位名 | 触发条件 | 渲染模式 |
| --- | --- | --- | --- |
| `SETTINGS_SECTION_SLOT` | `settings.section` | 始终注册 | 独立设置页（`embedded: false`，自动注入 `ui.close`） |
| `SETTINGS_SECTION_ICON_SLOT` | `settings.section.icon` | 传入 `meta.icon` 时 | 设置左侧导航图标（接收 `{ size, active }`） |
| `PLUGIN_BUNDLE_CONFIG_SLOT` | `plugins.bundle.config` | 传入 `meta.bundleKey` 时 | 插件包管理页内嵌配置（仅渲染 `view === 'page'`，`embedded: true`） |
| `PLUGIN_ROW_CONFIG_SLOT` | `plugins.row.config` | 传入 `meta.rowKey` 时 | 插件行管理页内嵌配置（`view === 'page'` 渲染主组件；若传入 `meta.summary`，`view === 'summary'` 渲染摘要组件） |

#### Props 签名契约（重要）

- **仅注册 `settings.section`**（未传 `bundleKey` 和 `rowKey`）：组件可接收 `DshSettingsSectionProps`（其中 `close: () => void` 必然存在）。
- **同时作为插件管理配置页复用**（传了 `bundleKey` 或 `rowKey`）：组件**必须**接收联合类型 `DshSettingsPageProps`（即 `DshSettingsSectionProps | (DshPluginConfigViewProps & { view: 'page' })`）。在内嵌视图下宿主不提供 `close`，可通过 `useUi().close` 或 `'close' in props` 判空后调用。
- **`summary` 仅配合 `rowKey` 生效**：类型系统已强制约束，未提供 `rowKey` 时不可传 `summary`。

#### 交互模式选型：乐观即时更新（推荐）vs 显式保存

为与 DSH 原生设置页（通用设置、外观、辅助模型）保持一致的零阻力体验，请按配置生效语义选择持久化模式：

| 场景 | 推荐方案 | 适用控件 |
| --- | --- | --- |
| 独立偏好项（改完即生效，无需底部保存栏） | **`useOptimisticSettings` + `commitDshConfigForm` + `SettingsRow`（`busy` / `error` / `onRetry`）** | `Switch`、`SegmentedControl`、`Select`、`PreviewCards`、`ModelList` 启停开关、经 `useCommittedInput` 失焦/回车提交的独立文本项 |
| 联动多字段原子生效 / 密钥凭证 / 高代价操作 | **`useSettingsDraft` + `DirtyBar`（或 `Modal`）** | 同时修改 `baseUrl` + `apiKey` + `protocol` 的连接配置卡片、新增自定义 Provider、批量导入/重置 |

#### 完整接入示例（推荐：乐观即时更新）

```tsx
import {
  Button,
  ModelList,
  SegmentedControl,
  SettingsGroup,
  SettingsPage,
  SettingsRow,
  SettingsTabs,
  StatusDot,
  Switch,
  TextInput,
  commitDshConfigForm,
  registerProviderSettings,
  useCommittedInput,
  useOptimisticSettings,
  type DshClientContext,
  type DshPluginConfigViewProps,
  type DshSettingsPageProps,
  type DshSettingsSectionIconProps,
} from 'dsh-provider-ui';

interface MyProviderConfig {
  enabled: boolean;
  baseUrl: string;
  routeMode: 'auto' | 'fast' | 'quality';
  enabledModels: string[];
}

const DEFAULT_CONFIG: MyProviderConfig = {
  enabled: true,
  baseUrl: 'https://api.example.com/v1',
  routeMode: 'auto',
  enabledModels: ['example-pro'],
};

function formatErr(error: unknown): string | undefined {
  if (!error) return undefined;
  return error instanceof Error ? error.message : String(error);
}

function ProviderIcon({ size, active }: DshSettingsSectionIconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <circle cx="8" cy="8" r="6" stroke="currentColor" strokeWidth={active ? 2 : 1.5} />
    </svg>
  );
}

function ProviderRowSummary(_props: DshPluginConfigViewProps & { view: 'summary' }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
      <StatusDot tone="ok" />
      <span>已连接</span>
    </span>
  );
}

function ProviderSettingsView(props: DshSettingsPageProps) {
  const form = 'form' in props ? props.form : undefined;
  const writable = form ? form.state.writable : true;
  const source: MyProviderConfig = {
    ...DEFAULT_CONFIG,
    ...(form?.state.value as Partial<MyProviderConfig> | undefined),
  };

  // 乐观即时更新：点击立刻响应，按手势顺序串行提交，失败仅回滚对应行并支持行内重试
  const settings = useOptimisticSettings<MyProviderConfig>({
    source,
    revision: form?.state.revision,
    onCommit: (patch) =>
      form ? commitDshConfigForm(form, patch) : Promise.resolve(true) /* 或调用自定义 RPC */,
  });

  // CJK 输入法安全绑定：组合输入期间不发请求，Enter/失焦触发乐观提交，失败自动回滚回已确认值
  const baseUrlInput = useCommittedInput({
    value: settings.value.baseUrl,
    onCommit: (baseUrl) => {
      void settings.setField('baseUrl', baseUrl);
    },
  });

  return (
    <SettingsPage
      title="My Provider"
      description="配置路由策略与可用模型（更改即时生效）"
      readOnly={!writable}
      actions={
        <Button size="sm" onClick={() => {/* 测试连通性 */}}>
          测试连接
        </Button>
      }
    >
      <SettingsTabs
        tabs={[
          {
            id: 'general',
            label: '常规配置',
            content: (
              <SettingsGroup title="连接与路由">
                <SettingsRow
                  title="启用此 Provider"
                  description="关闭后将不再向对话界面暴露该服务商的模型"
                  busy={settings.isPending('enabled')}
                  error={formatErr(settings.errorOf('enabled'))}
                  onRetry={() => { void settings.retry('enabled'); }}
                  control={
                    <Switch
                      checked={settings.value.enabled}
                      onChange={(enabled) => { void settings.setField('enabled', enabled); }}
                    />
                  }
                />
                <SettingsRow
                  sub
                  title="接口地址"
                  note="留空时使用默认官方端点"
                  noteTone="muted"
                  disabled={!settings.value.enabled}
                  busy={settings.isPending('baseUrl')}
                  error={formatErr(settings.errorOf('baseUrl'))}
                  onRetry={() => { void settings.retry('baseUrl'); }}
                  controlWidth="wide"
                  control={<TextInput {...baseUrlInput.inputProps} />}
                />
                <SettingsRow
                  title="路由模式"
                  busy={settings.isPending('routeMode')}
                  error={formatErr(settings.errorOf('routeMode'))}
                  onRetry={() => { void settings.retry('routeMode'); }}
                  controlWidth="wide"
                  control={
                    <SegmentedControl
                      ariaLabel="路由模式"
                      value={settings.value.routeMode}
                      onChange={(routeMode) => { void settings.setField('routeMode', routeMode); }}
                      options={[
                        { value: 'auto', label: '自动' },
                        { value: 'fast', label: '低延迟' },
                        { value: 'quality', label: '高质量' },
                      ]}
                    />
                  }
                />
              </SettingsGroup>
            ),
          },
          {
            id: 'models',
            label: '模型目录',
            content: (
              <ModelList
                models={[
                  {
                    id: 'example-pro',
                    name: 'Example Pro',
                    group: '主力模型',
                    description: '适合复杂推理与代码生成',
                    tags: [{ label: '推荐', tone: 'brand' }, '128K'],
                  },
                  {
                    id: 'example-lite',
                    name: 'Example Lite',
                    group: '轻量模型',
                    tags: ['低延迟'],
                  },
                ]}
                enabledIds={settings.value.enabledModels}
                onToggle={(id, enabled) => {
                  const set = new Set(settings.value.enabledModels);
                  if (enabled) set.add(id);
                  else set.delete(id);
                  void settings.setField('enabledModels', Array.from(set));
                }}
                onBatchToggle={(ids, enabled) => {
                  const set = new Set(settings.value.enabledModels);
                  for (const id of ids) {
                    if (enabled) set.add(id);
                    else set.delete(id);
                  }
                  void settings.setField('enabledModels', Array.from(set));
                }}
              />
            ),
          },
        ]}
      />
    </SettingsPage>
  );
}

export function apply(ctx: DshClientContext) {
  return registerProviderSettings(
    ctx,
    {
      id: 'my-provider',
      order: 40,
      label: () => 'My Provider',
      icon: ProviderIcon,
      bundleKey: 'dsh-my-provider',
      rowKey: 'dsh-my-provider#main',
      summary: ProviderRowSummary,
      messages: {
        retry: '重试',
        showSecret: '显示',
        hideSecret: '隐藏',
        searchModels: '搜索模型…',
      },
    },
    ProviderSettingsView,
  );
}
```

> **何时使用 `useSettingsDraft` + `DirtyBar`**：若某块表单包含密钥凭证（`SecretInput`）或需要多字段同时校验后一次性原子提交，请将草稿边界收敛到该分组/弹窗内，使用 `useSettingsDraft` 配合 `DirtyBar`（或确认按钮）显式保存，而不必让整页所有开关都依赖底部保存栏。

> **自动中英语言跟随**：`dsh-provider-ui` 内置英文（`DEFAULT_UI_MESSAGES`）与简体中文（`ZH_CN_UI_MESSAGES`）两套完整默认文案，`UiProvider` / `UiRoot` 会自动跟随宿主 `<html lang>` 动态切换（也可通过 `UiProvider` 的 `locale` 属性显式指定），仅在需要定制个别文案时才需传入 `messages`。

> **表单与列表交互细节**：`ModelList` 支持首次加载骨架（`loading`）、搜索时自动临时展开折叠分组、`Escape` 清空搜索以及可选 `showEnabledFilter`（仅看已启用）；`SecretInput` 采用弹性控制盒布局（`className`/`style` 直接作用于外层容器，默认关闭自动填充与拼写检查并支持 `hideOnBlur`）；`Row` 内的 `TextInput` / `SecretInput` / `Select` / `Field` 自动以零优先级弹性自适应单行排列（支持 `align` 对齐）；全库控件共享 `--dpui-control-h` / `--dpui-menu-row-h` 高度令牌，桌面端与触屏端（44px）天然等高；`Notice` 原生支持 `icon`、`title`、`action` 与 `dismissible`；公开 `Text` 与 `EmptyState` 原语替代对内部 `.dp2-*` 类的直接依赖；`MenuGroup` / `MenuItem`（支持 `paneKey` 自动绑定 `data-model-menu-pane` 焦点回退）/ `MenuRadioItem` / `MenuSwitchItem` / `MenuDivider` 与 DSH 模型选择器菜单原生对齐，并在 `Popover` 中同样支持键盘方向键导航；`useCommittedInput` 支持 `trim` 自动去除首尾空白；`SettingsTabs` 支持非受控 `defaultValue`；`ComposerQuotaPill` 支持 `compact="auto"`（移动端自动收起文字）或 `compact` 紧凑模式，以及 `onOpenSettings` 弹层直达设置入口。

> **生命周期说明**：`registerProviderSettings` 与 `registerComposerQuotaSlot` 均内部使用 `ctx.inject(['slots', 'theme', 'uiResponsive'], ...)` 和 `slots.inject(...)`，自动处理热重载与卸载清理；返回值是标准的 `Disposer`（`() => void`），可直接保存或在插件停用时调用。

---

### 2.3 接入对话输入框额度胶囊（`registerComposerQuotaSlot`）

`registerComposerQuotaSlot` 会将你的组件注册到 DSH `0.3.x / 0.4.x` 的 `conversation.input.right` 插槽（对话输入栏提交按钮左侧），透传 `sessionId: string`，并自动注入 `portal`、`viewport`、`theme`、`isMobile`。

```tsx
import {
  ComposerQuotaPill,
  KeyValueRow,
  QuotaProgressBar,
  SegmentedQuotaBar,
  Stack,
  registerComposerQuotaSlot,
  type DshClientContext,
  type DshComposerSlotProps,
} from 'dsh-provider-ui';

function MyQuotaSlot({ sessionId }: DshComposerSlotProps) {
  // 可按 sessionId 过滤：仅当当前会话选用本 Provider 时渲染
  const remainingPercent = 68;
  const stale = false;

  return (
    <ComposerQuotaPill
      label={`${remainingPercent}%`}
      title="今日额度"
      percent={remainingPercent}
      miniBars={[
        { percent: remainingPercent, label: '日配额' },
        { percent: 82, label: '5h 窗口' },
      ]}
      stale={stale}
      onRefresh={() => {
        /* 触发刷新额度 */
      }}
    >
      <Stack gap={12}>
        <QuotaProgressBar
          label="日配额剩余"
          percent={remainingPercent}
          subtitle="次日 00:00 重置"
        />
        <SegmentedQuotaBar
          label="按场景消耗"
          total={100}
          segments={[
            { id: 'chat', label: '对话', value: 22, tone: 'brand', valueText: '22%' },
            { id: 'code', label: '代码', value: 10, tone: 'ok', valueText: '10%' },
          ]}
        />
        <KeyValueRow label="当前会话" value={sessionId} />
      </Stack>
    </ComposerQuotaPill>
  );
}

export function apply(ctx: DshClientContext) {
  return registerComposerQuotaSlot(
    ctx,
    {
      id: 'my-provider-quota',
      order: 20,
      messages: {
        refresh: '刷新',
        refreshing: '刷新中…',
        close: '关闭',
        stale: '数据可能已过期',
        unavailable: '暂不可用',
      },
    },
    MyQuotaSlot,
  );
}
```

> **胶囊内进度条**：未传 `miniBars` 时，只要 `percent` 为有效数值，`ComposerQuotaPill` 会在胶囊按钮内部自动渲染一条与 `tone` 同色的进度条；传入 `miniBars`（最多 5 条）可展示多条额度窗口进度条，传 `[]` 可仅保留圆点与文字。

> **浮层头部自定义**：`Popover`、`Modal` 与 `ComposerQuotaPill` 现均支持 `showClose?: boolean`（默认 `true`，隐藏后仍保留 `Escape`、点击外部 / 遮罩关闭）及 `headerAction?: ReactNode`；`ComposerQuotaPill` 额外支持 `refreshPlacement?: 'footer' | 'header' | 'none'`（默认 `'footer'`），无需再注入 `<style>` 隐藏 `.dp2-overlay-close`。推荐使用简洁组合 `showClose={false} refreshPlacement="header"`（此时刷新按钮自动采用 `subtle` 样式，长标题自动单行省略并保留悬停全称）。

#### 扩展插槽速查表（DSH 0.3.x / 0.4.x）

| 辅助函数 | 插槽常量 / 槽位名 | `kind` / `scope` | 典型用途 |
| --- | --- | --- | --- |
| `registerTurnTailSlot` | `TURN_TAIL_SLOT`（`conversation.chat.turnTail`） | `list` / `session` | 完成轮次操作行上方的单行信息（可搭配 `TurnUsageLine`），无内容时返回 `null` |
| `registerComposerTopDockSlot` | `COMPOSER_TOP_DOCK_SLOT`（`conversation.input.dock`） | `list` / `session` | 输入框卡片上方的全宽停靠区（接收 `session` / `input`）；浮层由 `UiProvider` 自动 portal 到 body |
| `registerComposerDockSlot` | `COMPOSER_DOCK_SLOT`（`conversation.composer.dock`） | `list` / `session` | 输入框卡片下方的环境状态条；浮层由 `UiProvider` 自动 portal 到 body |
| `registerAssistantActionSlot` | `ASSISTANT_ACTIONS_SLOT`（`conversation.chat.assistant-actions`） | `list` / `session` | 已完成 assistant 消息操作行内按钮；异步操作可加 `data-action-ongoing` 防止 hover-only 行隐藏 |
| `registerModelMenuOptionSlot` | `MODEL_MENU_OPTIONS_SLOT`（`conversation.input.model.options`） | `list` / `session` | 模型菜单根级选项；交互项需渲染为 `role="menuitem" \| "menuitemradio" \| "switch"` 的 `button` |
| `registerModelMenuPaneSlot` | `MODEL_MENU_PANE_SLOT`（`conversation.input.model.pane`） | `keyed` / `session` | 模型菜单子面板（与 `openPane({ key, title })` 对应） |
| `registerModelsProviderCardSlot` | `MODELS_PROVIDER_CARD_SLOT`（`settings.models.provider-card`） | `keyed` / `root` | 原生「设置 → 模型」卡片内按适配器命名空间扩展 |
| `registerModelsFooterSlot` | `MODELS_FOOTER_SLOT`（`settings.models.footer`） | `list` / `root` | 「设置 → 模型」列表底部扩展区 |
| `registerPluginDetailSectionSlot` | `PLUGIN_DETAIL_SECTION_SLOT`（`plugins.detail.section`） | `list` / `root` | 插件 / bundle / 官方项详情页下方区块，无关 subject 返回 `null` |
| `registerPluginBundleSettingsSlot` | `PLUGIN_BUNDLE_SETTINGS_SLOT`（`plugins.bundle.settings`） | `list` / `root` | DSH 0.4+ bundle 详情页附加设置区（位于自身配置之后、组件行之前），无关 subject 返回 `null` |
| `registerPluginBundleActivationSlot` | `PLUGIN_BUNDLE_ACTIVATION_SLOT`（`plugins.bundle.activation`） | `keyed` / `root` | 用户启用 bundle 后弹出的引导条（按 npm 包名寻址，提供 `onDismiss` / `onOpenDetails`） |
| `registerPluginDetailBadgeSlot` | `PLUGIN_DETAIL_BADGE_SLOT`（`plugins.detail.badge`） | `list` / `root` | 插件详情页标题旁的状态徽标（位于版本/beta/异常标签之后），无关 subject 返回 `null` |
| `registerPluginDetailActionsSlot` | `PLUGIN_DETAIL_ACTIONS_SLOT`（`plugins.detail.actions`） | `list` / `root` | 插件详情页头部快捷操作按钮（位于原生开关与卸载之前），无关 subject 返回 `null` |
| `registerQuotaNoticeSlot` | `QUOTA_NOTICE_SLOT`（`shell.quota-notice`） | `chain` / `root` | 全局配额失败提示链，通过 `select(owner)` 返回非 `null` 值认领并作为 `matched` 传入 |

#### DSH 0.4.0 迁移与协作注意事项

1. **版本范围声明**：在 DSH `0.4.0-alpha.1+` 上运行插件时，`package.json` 的 `engines.dsh` 须覆盖 `0.4.0-alpha.1`（如 `"^0.3.0-rc.1 || ^0.4.0-alpha.1"`），仅写 `^0.3.0-rc.1` 会被新版本以 `incompatible-version` 拒载。
2. **Cordis 4.2.2 变更**：
   - 关联服务键名已从 `.` 迁移为 `:`（如 `remote:<namespace>`、`connection:authentication`、`uiSession:sessionStatus`），JavaScript 属性访问仍保持 `ctx.remote.<namespace>` 不变。
   - `ctx.on()` / `ctx.once()` 第三参数不再接受布尔值 `true` 作为 `prepend` 简写，须传入 `{ prepend: true }`。
3. **与 `ctx.connectorAccounts` 的槽位互斥**：DSH 0.4.0 新增 `@deepseek-ai/dsh-client-ui-connector-account` 后，若插件在 Host 侧携带 `packageName` 注册账号，宿主会自动占用该包的 `plugins.bundle.config`、`plugins.bundle.activation` 与 `plugins.detail.badge`。由于 `plugins.bundle.config` 是 `keyed` 槽位，同一 bundle 不可同时给 `registerProviderSettings` 传入同名 `bundleKey`（请改用 `rowKey`、`registerPluginBundleSettingsSlot` 或 `settings.section`）。
4. **插件变更与跨页跳转服务**：`dsh-provider-ui/dsh` 导出了 `DshPluginChangesService`（`ctx.pluginChanges.bundle(pkg)`，用于在 bundle 重载期间暂停轮询）与 `DshPluginNavigationService`（`ctx.pluginNavigation.openBundle(pkg)`，用于从额度胶囊或提示条跳转到插件配置页）的便携类型投影。
5. **DSH `0.4.0-alpha.2` 变更提示**：
   - `dsh-provider-ui` 的 19 个插槽契约、40 个官方主题 Token 与 `ConfigPageForm` 在 `0.4.0-alpha.2` 下零破坏性变更；`TurnUsageLine` 已显式声明 `user-select: text` 以兼容宿主 `TurnTailNodeView` 新增的 `user-select: none`。
   - 若下游 Provider 插件自身在 Host/Client 侧注入了定时服务，需按官方指南将 `timer` / `ctx.timer` 迁移至 `std:timer` / `ctx.std.timer`；若使用 `conversation.view` 滚动标记，需改写至最近的 `[data-conversation-scroll]` 祖先元素。

#### 纯展示每轮用量行（`TurnUsageLine`）

```tsx
import {
  TurnUsageLine,
  readTurnTailData,
  registerTurnTailSlot,
  type DshClientContext,
  type DshTurnTailSlotProps,
} from 'dsh-provider-ui';

function MyTurnUsage({ turn, seq }: DshTurnTailSlotProps) {
  // 零 DSH 包依赖时可用 readTurnTailData(turn) 安全读取内置 'turn-tail'（tokenUsage / routes 可能为空）；
  // 若已 import type {} from '@deepseek-ai/dsh-client-ui-chat/client'，也可直接用真实 TurnLocation 调用 turn.data.get('turn-tail')。
  const tail = readTurnTailData(turn);
  const total = tail?.tokenUsage?.totalTokens;
  return (
    <TurnUsageLine
      approximate
      approximateLabel="估算值"
      items={[
        { id: 'turn', label: '轮次', value: `#${turn.turn}` },
        { id: 'tokens', label: '用量', value: total ?? `${seq}`, tone: 'ok' },
      ]}
      onRefresh={() => {
        /* 刷新统计 */
      }}
    />
  );
}

export function apply(ctx: DshClientContext) {
  return registerTurnTailSlot(ctx, { id: 'my-provider-turn-usage', order: 50 }, MyTurnUsage);
}
```

#### 额度色调与状态契约（`resolveQuotaTone`）

`QuotaProgressBar`、`ComposerQuotaPill` 内部默认使用 `resolveQuotaTone(remainingPercent, options)` 自动推导色调，语义如下：

| 条件 | 返回 `Tone` | 说明 |
| --- | --- | --- |
| `disabled === true` | `'idle'` | 显式禁用态 |
| `stale === true` | `'warn'` | 缓存过期警告态 |
| `percent` 为 `null` / `undefined` / `NaN` | `'idle'` | 未知/不可用态（**与 `0` 严格区分**） |
| `percent <= errorThreshold`（默认 `10`） | `'error'` | 危急/耗尽态（含真实 `0%`） |
| `percent <= warnThreshold`（默认 `30`） | `'warn'` | 低额度预警态 |
| 其余 | `'ok'` | 充足态 |

#### 跨插件浮层协同机制

`Popover` 与 `Modal` 通过全局符号 `Symbol.for('dsh-provider-ui.overlay-registry.v2')` 协调：
- 即使多个 Provider 插件各自打包了独立副本的 `dsh-provider-ui`，在同一页面中打开任意一个 `ComposerQuotaPill` / `Popover`，之前打开的其他插件浮层也会自动关闭，不会相互遮挡。
- 多个嵌套 `Modal` 维护统一栈顶顺序，`Escape` 键与遮罩点击仅关闭当前栈顶弹窗。

---

### 2.4 脱离插槽适配器单独使用（自定义页面 / 独立插槽）

如果你的插件需要将 `dsh-provider-ui` 组件渲染在 `registerProviderSettings` / `registerComposerQuotaSlot` 之外的自定义插槽或独立容器中，请手动包裹 `UiProvider` 和 `UiRoot`：

```tsx
import { Button, Modal, UiProvider, UiRoot, type DshStandardSlotProps } from 'dsh-provider-ui';

function CustomSlotPanel(props: DshStandardSlotProps) {
  const portal = props.useDocumentPortal();
  const viewport = props.useDocumentViewport();
  const colorScheme = props.useTheme((s) => s.active.colorScheme);
  const isMobile = props.useMobile();

  return (
    <UiProvider
      portal={portal}
      viewport={viewport}
      theme={colorScheme}
      isMobile={isMobile}
      messages={{ close: '关闭' }}
    >
      <UiRoot>
        {/* 在此自由组合任意 primitives / patterns 组件 */}
        <Button variant="primary">操作</Button>
        <Modal open={false} title="详情">内容</Modal>
      </UiRoot>
    </UiProvider>
  );
}
```

> **为什么必须传 `portal` 与 `viewport`？**
> DSH 面板容器常带有 `overflow: hidden` 或局部滚动。通过 `UiProvider` 传入 `useDocumentPortal()` 和 `useDocumentViewport()` 后，`Popover` / `Modal` 会自动挂载到宿主文档顶层 Portal（并包裹 `<UiRoot contents>` 保持样式作用域），同时根据真实视口边界和页面 `zoom` 进行自动翻转与防溢出夹紧。

---

### 2.5 国际化与内置文案覆盖（`UiMessages`）

所有组件内建的英文默认文案均定义在 `UiMessages` 中，可通过以下两种方式按需覆盖（支持部分覆盖，未传字段沿用父级或默认值）：

1. 在 `registerProviderSettings` / `registerComposerQuotaSlot` 的 `meta.messages` 中传入静态对象或函数 `() => Partial<UiMessages>`（适合接入 i18n 运行时动态切换语言）。
2. 在 `<UiProvider messages={...}>` 中局部覆盖。

全部 23 个可覆写文案键：

| 分类 | 键名 | 默认值 |
| --- | --- | --- |
| 通用操作 | `confirm` / `close` / `clear` | `Confirm` / `Close` / `Clear` |
| 密钥与代码 | `showSecret` / `hideSecret` / `copy` / `copied` / `copyFailed` | `Show` / `Hide` / `Copy` / `Copied` / `Copy failed` |
| 草稿与保存 | `save` / `discard` / `saving` / `unsavedChanges` | `Save` / `Discard` / `Saving…` / `Unsaved changes` |
| 刷新状态 | `refresh` / `refreshing` | `Refresh` / `Refreshing…` |
| 模型列表 | `searchModels` / `noModels` / `noMatches` / `enableAll` / `disableAll` / `enabled` | `Filter models…` / `No models available` / `No matching models` / `Enable all` / `Disable all` / `Enabled` |
| 额度与状态 | `stale` / `unavailable` / `disabled` | `Stale` / `Unavailable` / `Disabled` |

---

### 2.6 Provider 插件编写规范与避坑指南

1. **不要手写 `<h1>`–`<h4>` 标签**：全局主题插件常对原生 `h1–h4` 应用衬线展示字体或大字号。请使用 `SettingsPage`、`SettingsGroup` 自带的标题属性（内部采用 `<div role="heading" aria-level={2|3}>`），既符合无障碍标准又避免排版污染。
2. **善用 `SettingsRow` 的层级与布局属性**：
   - 附属子项设置 `sub`（带缩进与左侧引导线）；多级嵌套设置 `nested`。
   - 宽控件（输入框、分段器）使用 `controlWidth="wide"`；多行复杂内容（如代码块、卡片列表）使用 `layout="block"`。
   - 行内提示使用 `note` + `noteTone="muted" | "accent" | "warn"`。
3. **不要硬编码颜色与 `z-index`**：若插件确需补充少量自定义样式，请直接复用 `--dpui-*` 语义变量（如 `var(--dpui-text)`、`var(--dpui-muted)`、`var(--dpui-border)`、`var(--dpui-card)`、`var(--dpui-r-sm)`、`var(--dpui-layer-popover)`），确保自动兼容所有主题与明暗模式。
4. **不要绕过 `UiRoot` 强行硬写 `theme="light"` 或 `theme="dark"`**：除非刻意做与宿主相反的局部预览块，否则保持 `theme` 与宿主一致（`registerProviderSettings` / `registerComposerQuotaSlot` 默认已对齐），这样外部主题在 `body` 上声明的变量才能零障碍穿透。

---

## 三、主题 / 外观类插件适配指南

`dsh-provider-ui` 的样式系统专为**零耦合、零摩擦覆盖**设计：主题插件无需依赖 `dsh-provider-ui`，也无需书写 `!important` 或探测加载顺序，即可在 3 个层级上完整接管外观。

### 3.1 CSS 层叠架构原理

`dsh-provider-ui` 所有内置样式严格限定在三个 CSS Cascade Layer 内：

```css
@layer dpui.tokens, dpui.base, dpui.components;
```

- **零特异性默认值**：在 `@layer dpui.tokens` 中，所有默认变量均使用 `:where(...)`（特异性为 `0,0,0`）：
  - `:where(:root, :host)`：动效时长/缓动、位移/缩放参数、`z-index` 层级。
  - `:where(body, :host)`：浅色语义色、表面色、边框、圆角、等宽字体与字号基准。
  - `:where(body[data-ds-dark-theme], html[data-ds-dark-theme] body, html.dark body, body.dark)`：深色表面与阴影。
- **不遮蔽祖先覆盖**：常规模式下 `[data-dpui="v2"]` **不会**重声明颜色、表面或圆角变量（仅在子树被显式强制为与文档相反的明暗模式时，才通过 `[data-dpui-theme-force="light"|"dark"]` 重声明）。因此，主题插件写在 `html`、`body` 或 `body[data-ds-dark-theme]` 上的变量覆写会直接穿透生效。
- **未分层 CSS 永远胜出**：依据 CSS Cascade Layers 规范，任何**未放入 `@layer`** 的普通主题样式表，无论加载早于还是晚于 `dsh-provider-ui`，优先级均无条件高于 `@layer dpui.*`。

---

### 3.2 三层适配策略（按推荐优先级）

#### Tier 1：零感知自动适配（覆写 DSH 官方 Token，推荐）

如果你的主题插件已正确覆写 DSH 官方 `--dsw-*` / `--ds-*` 变量，**无需针对 `dsh-provider-ui` 写任何额外代码**，所有 36 个组件都会自动跟随你的主题色板、圆角体系、字体与焦点环。

以下是 `dsh-provider-ui` 实际绑定的全部 **32 个 DSH 官方 Token** 对照表（也是静态门禁白名单）：

| 类别 | DSH 官方 Token | 映射到的 `--dpui-*` 及视觉影响 |
| --- | --- | --- |
| **背景表面** | `--dsw-alias-bg-base` | `--dpui-base`、浅色 `--dpui-selected`、`--dpui-switch-thumb` |
| | `--dsw-alias-bg-layer-1` | `--dpui-surface`、`--dpui-card`、`--dpui-plate`（**注意**：卡片与分组容器直接跟随 `bg-layer-1`） |
| | `--dsw-alias-bg-layer-2` | `--dpui-overlay`、`--dpui-plate-hover`、深色 `--dpui-track` 回退 |
| | `--dsw-alias-bg-overlay` | `--dpui-overlay` 回退（Popover / Modal 背景） |
| | `--dsw-alias-bg-mask-1` | `--dpui-scrim`（Modal 遮罩背景） |
| | `--dsw-specific-sidebar-fill` | `--dpui-sidebar` |
| | `--dsw-specific-selector` | 深色 `--dpui-track`、`--dpui-switch-track` |
| **交互态底色** | `--dsw-alias-interactive-bg-hover` | `--dpui-hover`、浅色 `--dpui-track` |
| | `--dsw-alias-interactive-bg-active` | `--dpui-active`、浅色 `--dpui-switch-track`、深色 `--dpui-selected` |
| **文字与前景** | `--dsw-alias-label-primary` | `--dpui-text`（主文本、标题） |
| | `--dsw-alias-label-secondary` | `--dpui-muted`（副标题、描述） |
| | `--dsw-alias-label-tertiary` | `--dpui-subtle`（辅助弱化文本） |
| | `--dsw-alias-label-caption` | `--dpui-caption`（微弱提示与元数据） |
| | `--dsw-alias-label-primary-foreground` | `--dpui-on-accent`（主按钮文字、**开启态 `Switch` 滑块**，请确保与 `brand-primary` 有足够对比度） |
| | `--dsw-alias-label-on-color` | `--dpui-on-color`（彩色实心徽章/危险按钮前景） |
| **品牌与状态色** | `--dsw-alias-brand-primary` | `--dpui-accent`（主按钮、开启态 Switch、选中边框与品牌标签） |
| | `--dsw-alias-state-business-primary` | 焦点环主色回退 |
| | `--dsw-alias-state-success-primary` | `--dpui-success`（`ok` 色调、充足额度） |
| | `--dsw-alias-state-warn-primary` | `--dpui-warning`（`warn` 色调、警告提示、过期态） |
| | `--dsw-alias-state-error-primary` | `--dpui-error`（`error` 色调、危险操作、危急额度） |
| | `--dsw-alias-state-idle-primary` | `--dpui-idle`（`idle` 色调、未知/离线态） |
| **边框与分割线** | `--dsw-alias-border-l1` | `--dpui-line`（设置行细分割线）、深色 `--dpui-border` |
| | `--dsw-alias-border-l2` | 浅色 `--dpui-border`、深色 `--dpui-border-hover` |
| | `--dsw-alias-border-l3` | 浅色 `--dpui-border-hover` |
| **圆角体系** | `--dsw-radius-xs` | `--dpui-r-xs`（默认 `4px`，小徽章/标签） |
| | `--dsw-radius-sm` | `--dpui-r-sm`（默认 `8px`，按钮、输入框、分段项、Popover 项） |
| | `--dsw-radius-md` | `--dpui-r-md`（默认 `12px`，卡片、设置组、提示条、代码块、Popover） |
| | `--dsw-radius-lg` | `--dpui-r-lg`（默认 `16px`，Modal 弹窗） |
| **字体与焦点** | `--dsw-font-family` | 全局正文字体 |
| | `--ds-font-family-code` | `--dpui-font-mono`（`CodeBlock` 等代码/等宽内容） |
| | `--dsw-focus-ring-width` | `:focus-visible` 焦点环宽度 |
| | `--dsw-focus-ring-color` | `--dpui-focus-ring` 焦点环基色 |

> **锐角主题技巧**：当你的主题将 `--dsw-radius-xs/sm/md/lg` 设为 `0px`（极简/终端风格），`dsh-provider-ui` 的按钮、输入框、卡片、分组、标签页、弹窗都会自动变为直角；若希望连胶囊形控件（`Switch`、`Tag`、`Chip`、`ComposerQuotaPill`）也改为直角，只需再补一行 `--dpui-r-pill: 0px;`。

---

#### Tier 2：精细语义 Token 覆盖（直接覆写 `--dpui-*`）

若你的主题希望微调 `dsh-provider-ui` 的局部表面对比度、阴影、字号缩放或动效节奏，可直接把未分层规则写在 `:root` 或 `body` 上（无需 `!important`、无需写 `[data-dpui="v2"]`）：

```css
/* 全局缩放与动效定制（:root 或 body 均可） */
:root {
  --dpui-font-scale: 1.05;          /* 等比缩放所有 --dpui-fs-xs/sm/md/lg */
  --dpui-dur-open: 180ms;           /* 浮层展开时长 */
  --dpui-dur-slide: 180ms;          /* 分段滑块移动时长 */
  --dpui-r-pill: 6px;               /* 如需将胶囊圆角改为微圆角或 0px */
}

/* 浅色表面精细覆盖 */
body {
  --dpui-card: #fdfbf7;
  --dpui-plate: #f4efe6;
  --dpui-plate-hover: #ebe4d7;
  --dpui-shadow: 0 8px 24px rgba(40, 30, 20, 0.12);
}

/* 深色表面精细覆盖 */
body[data-ds-dark-theme] {
  --dpui-card: #1d1e20;
  --dpui-plate: #252629;
  --dpui-border: rgba(255, 255, 255, 0.1);
}
```

> **提示**：`--dpui-fs-*` 会在 `[data-dpui="v2"]` 处基于 `--dpui-font-scale` 重新计算，因此无论把 `--dpui-font-scale` 写在 `:root`、`body` 还是某个局部 `UiRoot` 容器上都能生效。

---

#### Tier 3：组件级未分层 CSS 定制（`.dp2-*` 与 ARIA 属性）

如需对特定组件结构做风格化微调（如边框质感、字距、毛玻璃背景等），可直接编写未分层的 `.dp2-*` 选择器，它们天然覆盖 `@layer dpui.components`，无需 `!important`：

```css
/* 例：为按钮和弹窗添加自定义质感 */
.dp2-button {
  letter-spacing: 0.01em;
}

.dp2-popover,
.dp2-modal {
  backdrop-filter: blur(16px);
}

/* 例：结合稳定语义属性定位状态 */
.dp2-switch[data-checked="true"] {
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--dpui-accent) 40%, transparent);
}
```

常用稳定类名与语义属性速查：

| 组件 | 稳定类名 | 稳定状态/变体属性 |
| --- | --- | --- |
| 根作用域 | `.dp2-root` | `[data-dpui="v2"]`、`[data-dpui-theme="light"\|"dark"]` |
| 按钮 | `.dp2-button` | `[data-variant="default"\|"primary"\|"ghost"\|"danger"]`、`[data-size="sm"\|"md"]` |
| 开关 | `.dp2-switch` / `.dp2-switch-thumb` | `role="switch"`、`[data-checked="true"\|"false"]` |
| 输入类 | `.dp2-input` / `.dp2-textarea` / `.dp2-select` | 标准 `:focus-visible`、`:disabled` |
| 分段导航 | `.dp2-segment-group` / `.dp2-segment-indicator` / `.dp2-segment-btn` | `role="tablist"`、`role="tab"`、`[data-active="true"]` |
| 标签与提示 | `.dp2-tag` / `.dp2-chip` / `.dp2-notice` / `.dp2-dot` | `[data-tone="default"\|"brand"\|"ok"\|"warn"\|"error"\|"idle"]`、`[data-kind="info"\|"ok"\|"warn"\|"error"]` |
| 设置页 | `.dp2-settings-page` / `.dp2-settings-group` / `.dp2-settings-row` / `.dp2-dirty-bar` | `[data-variant="section"\|"embedded"\|"card"]`、`[data-sub="true"]`、`[data-layout="inline"\|"block"]` |
| 模型列表 | `.dp2-model-list` / `.dp2-model-row` | `[data-enabled="true"\|"false"]` |
| 额度组件 | `.dp2-quota-pill` / `.dp2-quota-bar` / `.dp2-quota-seg` | `[data-tone]`、`[data-stale="true"]`、`[data-known="true"\|"false"]` |
| 浮层 | `.dp2-popover` / `.dp2-popover-item` / `.dp2-modal-scrim` / `.dp2-modal` / `.dp2-overlay-head` / `.dp2-overlay-title` / `.dp2-overlay-actions` / `.dp2-overlay-close` | `role="dialog"`、`[data-open="true"\|"false"]`、`[data-size="sm"\|"md"\|"lg"]` |

---

### 3.3 动效减弱与页面缩放协同

- **动效减弱（Reduced Motion）**：
  - `dsh-provider-ui` 同时响应系统级 `@media (prefers-reduced-motion: reduce)` 和 `body[data-dpui-motion="reduced"]`。
  - 如果你的主题插件提供“关闭/减弱动画”开关，只需在 `document.body` 上切换 `data-dpui-motion="reduced"` 属性，所有 CSS 过渡与 JS 退场延时（`isReducedMotion()` / `motionMs()`）都会自动归零。
- **页面缩放（CSS `zoom`）**：
  - `dsh-provider-ui` 的浮层定位引擎（`pageZoomFactor()`）会自动检测 `document.documentElement` 与 `document.body` 的计算后 CSS `zoom`，以及可选的 `data-dpui-page-zoom` 属性，并在定位 `Popover` 时自动折算坐标与视口尺寸。
  - 若你的主题插件通过标准 CSS `zoom` 缩放整页，**无需任何额外适配**；若采用其他非标准缩放方案，可将缩放系数同步写入 `document.body.dataset.dpuiPageZoom`（如 `"1.1"`）。

---

### 3.4 主题插件避坑清单

1. **不要把主题样式放进排在 `dpui` 之前的 `@layer`**：保持主题样式未分层（最简单可靠），或将主题 layer 显式声明在 `dpui` 之后。
2. **避免粗暴的全局元素规则 + `!important`**：例如 `button { border-radius: 0 !important; background: ... !important; }` 会破坏 `Switch` 滑块、幽灵按钮和分段滑块的层次感；优先使用 Tier 1 的 `--dsw-*` 和 Tier 2 的 `--dpui-*` 变量控制。
3. **确保深色模式标记同步**：`dsh-provider-ui` 通过 `html` / `body` 上的 `data-ds-dark-theme`（或 `.dark` 类）识别深色模式；如果主题插件接管明暗切换，请保持该属性与当前色板一致。
4. **注意主色与前景的对比度**：当深色主题采用高亮主色（如纯白、亮荧光绿）时，务必将 `--dsw-alias-label-primary-foreground` 设为深色（如 `#111111`），这样主按钮文字和开启态 `Switch` 滑块都能保持清晰可读。

---

## 四、联调与验收清单

### Provider 插件上线前自检

- [ ] `package.json` 中 `react` 为 `peerDependencies`（未打进客户端 bundle），与宿主共享同一 React 实例。
- [ ] `engines.dsh` 与 `^0.3.0-rc.1 || ^0.4.0-alpha.1`（或目标运行版本）兼容，源码零引入 `@deepseek-ai/dsh-client-ui-primitives`。
- [ ] 同时注册 `settings.section` 与 `plugins.bundle.config` / `plugins.row.config` 时，组件已按 `DshSettingsPageProps` 兼容无 `close` 的内嵌模式。
- [ ] 表单输入若可能包含中文/日文/韩文，已使用 `useCommittedInput` 或受控草稿 `useSettingsDraft`，不打断输入法组合。
- [ ] 额度展示在 `0%`、未知（`null`）、过期（`stale`）、禁用（`disabled`）四种状态下视觉语义区分清晰。
- [ ] 在宿主切换浅色/深色模式、调整窗口窄宽度与页面缩放后，设置行与 `Popover` / `Modal` 无错位或裁切。
- [ ] 在存在另一个使用 `dsh-provider-ui` 的插件时，打开两个插件的额度 `Popover` 互斥关闭、无叠层。

### 主题插件上线前自检

- [ ] 明/暗双模式下，所有 40 个已绑定官方 `--dsw-*` / `--ds-*` Token（尤其是 `--dsw-alias-bg-layer-1`、`--dsw-alias-interactive-bg-hover/active`、`--dsw-alias-label-primary-foreground`、`--dsw-alias-scrollbar-bg-l2`）对比度达标。
- [ ] 设置页分组标题（`SettingsPage` / `SettingsGroup`）字体、字重正常，未被全局展示标题规则破坏。
- [ ] `Switch` 关闭态轨道与开启态滑块在明/暗模式下均清晰可辨。
- [ ] `SegmentedControl` / `SettingsTabs` 的滑动高亮块位置准确，选中项与轨道之间有明确层次。
- [ ] 锐角或大圆角主题切换时，按钮、输入框、卡片、弹窗圆角随 `--dsw-radius-*` 联动生效。
- [ ] 开启系统 `prefers-reduced-motion: reduce` 或 `body[data-dpui-motion="reduced"]` 时，浮层与开关无残留动画。

---

## 五、常见问题排查

| 现象 | 常见原因 | 解决方案 |
| --- | --- | --- |
| 组件没有样式或样式错乱 | 未包裹在 `UiRoot`（或 `SettingsPage` / `ComposerQuotaPill`）内 | 用 `<UiRoot>` 包裹组件子树，或显式导入 `dsh-provider-ui/styles.css` |
| `Popover` 被父容器裁切或位置偏移 | 自定义插槽中未将 `useDocumentPortal()` / `useDocumentViewport()` 传入 `UiProvider` | 优先使用 `registerProviderSettings` / `registerComposerQuotaSlot`，或在自定义场景手动传给 `UiProvider` |
| 报错 `Invalid hook call` / 上下文取不到值 | 插件打包时把 `react` 或两份 `dsh-provider-ui` 打入 bundle | 将 `react` 设为构建 external（peerDependency），保持与宿主共用同一 React 实例 |
| 主题覆写了 `body { --dpui-* }` 却没生效 | 消费插件在 `UiRoot` 上强行传了与文档相反的 `theme` 属性（触发 `data-dpui-theme-force`），或主题样式被放进了排在 `dpui` 之前的 `@layer` | 消费插件不要硬编码不匹配的 `theme`；主题插件保持覆写规则未分层 |
| 深色模式下开启态 `Switch` 滑块看不清 | 主题主色 `--dsw-alias-brand-primary` 较浅，但未同步设置深色 `--dsw-alias-label-primary-foreground` | 在深色主题中将 `--dsw-alias-label-primary-foreground` 设为高对比度深色 |
