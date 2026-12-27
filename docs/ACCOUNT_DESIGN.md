# 账号卡片设计指南

让用户先认出账号，再判断额度够不够，最后找到需要的操作。账号页无需复刻服务商的控制台。

![宽屏深色：多组额度与单项积分](./accounts-dark.png)

## 库与插件各自负责什么

| UI 库 | 插件 |
| --- | --- |
| `AccountCard` 排版、长副标题省略、窄屏换行 | 选择安全可识别的名称、组织、头像和套餐；决定是否脱敏 |
| `QuotaGrid` 自适应一到两列，`QuotaGroup` 提供分组名称 | 决定分组、顺序、周期、时区、重置规则与单位 |
| `QuotaProgressBar` 展示剩余比例和可访问数值 | 换算剩余百分比，提供精确余额、失效提示或自定义色调 |
| `Button`、`StatusDot`、菜单等展示组件 | 登录、切换、刷新、删除、权限、确认、异常处理与本地化 |

`AccountCard` 只要求 `title`，其他内容按需传入。没有额度时，直接省略内容区。库不依赖账号数据结构，不推断“已登录”或“当前使用”，也不内置菜单项。升级库不会自动替换插件已有的自绘卡片。

## 先做减法

- **身份**：第一行是用户能识别的名字，最多带一个中性色套餐标签。第二行放能区分同名账号的组织或脱敏邮箱。不要把令牌、内部 UUID 或长串机器标识当作副标题；省略号不是脱敏，字符串副标题会写入 `title`。需要完整信息时提供可用键盘打开的详情。
- **状态**：只点明有意义的差异。“当前使用”旁无需再写“已登录”。用小圆点配文字，不要用整圈彩色边框表达状态。额度低不代表登录失效。
- **操作**：常驻一个高频操作和一个更多菜单即可。把备注、重新授权、移除收进菜单；仅在授权失效时把重新授权提到卡面。移除前确认目标。刷新时保留已有数据，使用 `Button loading`，避免按钮变宽或整卡跳动。
- **层次**：卡片已有 16px 内边距和一条分隔线。多卡之间建议留 12px。不要再套带边框的 `SettingsPage variant="card"`，也不要给每个分组加背景、投影或边框。使用宿主字体和 `--dpui-*` 变量，品牌色留给头像。

## 接入示例

以下示例放在 `SettingsPage` 或 `UiRoot` 内。文案和数据仅作演示；正式插件从自己的状态与语言资源传入。`avatar` 只用于装饰，不能放按钮；图标按钮需要可访问名称。

```tsx
import type { ReactNode } from 'react';
import {
  AccountCard, Button, QuotaGrid, QuotaGroup, QuotaProgressBar, StatusDot, Tag,
} from 'dsh-provider-ui';

export function WorkAccount({ current, refreshing, refresh, menu }: {
  current: boolean;
  refreshing: boolean;
  refresh: () => void;
  menu: ReactNode;
}) {
  return (
    <AccountCard
      title="工作账号" subtitle="studio@example.com" avatar="W" badge={<Tag>Pro</Tag>}
      status={current && <><StatusDot tone="ok" />当前使用</>}
      actions={<>
        <Button variant="ghost" size="sm" loading={refreshing} onClick={refresh}>刷新</Button>
        {menu}
      </>}
    >
      <QuotaGrid>
        <QuotaGroup title="通用模型">
          <QuotaProgressBar label="每周剩余" percent={18} subtitle="2 天 1 小时后重置" />
          <QuotaProgressBar label="5 小时剩余" percent={67} subtitle="2 小时 58 分后重置" />
        </QuotaGroup>
        <QuotaGroup title="推理模型">
          <QuotaProgressBar label="每周剩余" percent={50} subtitle="2 天 5 小时后重置" />
          <QuotaProgressBar label="5 小时剩余" percent={100} />
        </QuotaGroup>
      </QuotaGrid>
    </AccountCard>
  );
}
```

只有一项余额时，不需要分组。把精确值放在右侧，辅助行解释小额余额和重置时间：

```tsx
<AccountCard title="团队账号" subtitle="设计协作组" avatar="T" badge={<Tag>基础版</Tag>}>
  <QuotaProgressBar label="剩余积分" percent={0.224} valueText="4.48 / 2,000"
    subtitle="剩余不足 1% · 明天 00:00 重置" />
</AccountCard>
```

`percent` 用 0–100 的**剩余**比例，传入前不要取整。`0` 是耗尽，`null` 是未知，正数不足 1% 默认显示 `<1%`。已知余额但没有上限时，直接显示文本，不要虚构进度条。相同周期在不同分组中保持同一顺序。`footer` 适合整张卡共用的提示；不要在每根进度条下重复同一条错误。

## 窄屏与验收

<img src="./accounts-light.png" width="352" alt="320px 浅色卡片：分组单列，状态和操作按空间换行" />

- 在 320px 设置侧栏和宽面板中分别检查：名称能识别、操作不被挤出、分组不横向滚动。布局依据容器宽度，不依赖设备名称。
- 检查深浅主题、字体放大、长名称、无头像、无额度、未知值、零值、极小正数和刷新失败。
- 用键盘操作菜单、取消移除并检查焦点返回。多账号时确保能区分操作对象。状态和告警不能仅依赖颜色。
