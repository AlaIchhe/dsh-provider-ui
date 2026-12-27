import { AccountCard, Button, QuotaGrid, QuotaGroup, QuotaProgressBar, StatusDot, Tag } from 'dsh-provider-ui';

export function Accounts() {
  const actions = <>
    <Button size="sm" variant="ghost" iconOnly aria-label="刷新额度">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <path d="M20 10a8 8 0 1 0-1 6M20 4v6h-6" />
      </svg>
    </Button>
    <Button size="sm" variant="ghost" iconOnly aria-label="更多操作">•••</Button>
  </>;
  return (
    <div id="accounts" style={{ display: 'grid', gap: 12 }}>
      <AccountCard title="工作账号" avatar="W" badge={<Tag>Pro</Tag>} subtitle="studio@example.com"
        status={<><StatusDot tone="ok" />当前使用</>} actions={actions}>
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
      <AccountCard title="团队账号" avatar="T" badge={<Tag>基础版</Tag>} subtitle="设计协作组" actions={actions}>
        <QuotaProgressBar label="剩余积分" valueText="4.48 / 2,000" percent={0.224} subtitle="剩余不足 1% · 明天 00:00 重置" />
      </AccountCard>
    </div>
  );
}
