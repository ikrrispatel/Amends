import { type ProviderAdapterSet } from '../domain/run-orchestrator';
import { type RecoveryActionType } from '../domain/recovery';
import { type NotionProviderState } from '../providers/contracts/notion';
import { type SlackProviderState } from '../providers/contracts/slack';
import { type StripeProviderState } from '../providers/contracts/stripe';

export type LocalProviderWorldSnapshot = {
  stripe: StripeProviderState;
  notion: NotionProviderState;
  slack: SlackProviderState;
};

export type LocalProviderWorldOptions = {
  clock?: () => string;
  failAction?: RecoveryActionType;
  faulted?: boolean;
};

/**
 * A credential-free provider simulator with mutable, persistent-in-runtime
 * state. It is intentionally labeled TEST and is used for local evaluation;
 * it is not presented as a live Stripe, Notion, or Slack connection.
 */
export class LocalProviderWorld {
  private readonly clock: () => string;
  private failAction?: RecoveryActionType;
  private readonly faulted: boolean;
  private readonly actionResults = new Map<string, string>();
  private state: LocalProviderWorldSnapshot;

  constructor(options: LocalProviderWorldOptions = {}) {
    this.clock = options.clock ?? (() => new Date().toISOString());
    this.failAction = options.failAction;
    this.faulted = options.faulted ?? true;
    this.state = this.initialState(this.faulted);
  }

  getAdapterSet(): ProviderAdapterSet {
    return {
      stripe: {
        inspect: async () => structuredClone(this.state.stripe),
        executeAllowlistedRecovery: async (context) => {
          this.assertAction('RESTORE_STRIPE_GRANDFATHERED_PRICE');
          const existing = this.actionResults.get(context.idempotencyKey);
          if (existing) return this.stripeResult('SKIPPED', existing);
          this.state.stripe = {
            ...this.state.stripe,
            currentPriceId: 'price_99',
            unitAmountCents: 9_900,
            quantity: 87,
            readAt: this.clock(),
          };
          this.actionResults.set(context.idempotencyKey, context.actionId);
          return this.stripeResult('SUCCEEDED', context.actionId);
        },
        verifyReread: async () => structuredClone(this.state.stripe),
      },
      notion: {
        inspect: async () => structuredClone(this.state.notion),
        executeAllowlistedRecovery: async (context) => {
          this.assertAction('RESTORE_NOTION_PRICING_POLICY');
          const existing = this.actionResults.get(context.idempotencyKey);
          if (existing) return this.notionResult('SKIPPED', existing);
          this.state.notion = {
            ...this.state.notion,
            scope: 'new_customers_only',
            existingPriceCents: 9_900,
            newCustomerPriceCents: 12_900,
            readAt: this.clock(),
          };
          this.actionResults.set(context.idempotencyKey, context.actionId);
          return this.notionResult('SUCCEEDED', context.actionId);
        },
        verifyReread: async () => structuredClone(this.state.notion),
      },
      slack: {
        inspect: async () => structuredClone(this.state.slack),
        requestApproval: async () => this.slackResult('SUCCEEDED', 'approval-request'),
        postAllowlistedRecoveryReceipt: async (context) => {
          this.assertAction('POST_SLACK_RECOVERY_RECEIPT');
          if (this.state.slack.recoveryReceiptExists && this.state.slack.currentRunCode === context.runCode) return this.slackResult('SKIPPED', `receipt-${context.runCode}`);
          this.state.slack = { ...this.state.slack, currentRunCode: context.runCode, recoveryReceiptExists: true, readAt: this.clock() };
          return this.slackResult('SUCCEEDED', `receipt-${context.runCode}`);
        },
        verifyReread: async () => structuredClone(this.state.slack),
      },
    };
  }

  snapshot(): LocalProviderWorldSnapshot { return structuredClone(this.state); }
  setFailure(action?: RecoveryActionType): void { this.failAction = action; }
  reset(): void { this.state = this.initialState(false); this.actionResults.clear(); }
  injectFault(): void {
    this.state = {
      ...this.state,
      stripe: { ...this.state.stripe, currentPriceId: 'price_129', unitAmountCents: 12_900, readAt: this.clock() },
      notion: { ...this.state.notion, scope: 'all_customers', existingPriceCents: 12_900, newCustomerPriceCents: 12_900, readAt: this.clock() },
      slack: { ...this.state.slack, recoveryReceiptExists: false, currentRunCode: null, readAt: this.clock() },
    };
    this.actionResults.clear();
  }

  private initialState(faulted: boolean): LocalProviderWorldSnapshot {
    const now = this.clock();
    return {
      stripe: {
        provider: 'Stripe', customerAlias: 'northstar', accountMode: 'TEST', subscriptionItemId: 'si_local_northstar',
        grandfatheredPriceId: 'price_99', currentPriceId: faulted ? 'price_129' : 'price_99', status: 'ACTIVE', unitAmountCents: faulted ? 12_900 : 9_900,
        quantity: 87, invoiceFingerprint: null, readAt: now,
      },
      notion: {
        provider: 'Notion', accountMode: 'TEST', pageId: 'page_local_pricing', databaseId: 'db_local_pricing',
        scope: faulted ? 'all_customers' : 'new_customers_only', existingPriceCents: faulted ? 12_900 : 9_900, newCustomerPriceCents: 12_900,
        propertyIds: { scope: 'prop_scope', existingPrice: 'prop_existing', newCustomerPrice: 'prop_new' }, readAt: now,
      },
      slack: {
        provider: 'Slack', accountMode: 'TEST', channelId: 'CLOCAL', approverUserId: 'U_APPROVER',
        originalInstructionAvailable: true, currentRunCode: null, recoveryReceiptExists: false, readAt: now,
      },
    };
  }

  private assertAction(action: RecoveryActionType): void {
    if (this.failAction === action) throw new Error(`Local ${action} provider failure injected.`);
  }
  private stripeResult(status: 'SUCCEEDED' | 'SKIPPED', resultId: string) { return { provider: 'Stripe' as const, actionType: 'RESTORE_STRIPE_GRANDFATHERED_PRICE' as const, status, resultId, verified: true, readAt: this.clock() }; }
  private notionResult(status: 'SUCCEEDED' | 'SKIPPED', resultId: string) { return { provider: 'Notion' as const, actionType: 'RESTORE_NOTION_PRICING_POLICY' as const, status, resultId, verified: true, readAt: this.clock() }; }
  private slackResult(status: 'SUCCEEDED' | 'SKIPPED', resultId: string) { return { provider: 'Slack' as const, actionType: 'POST_SLACK_RECOVERY_RECEIPT' as const, status, resultId, verified: true, readAt: this.clock() }; }
}

export function createLocalProviderSet(options: LocalProviderWorldOptions = {}): { world: LocalProviderWorld; providers: ProviderAdapterSet } {
  const world = new LocalProviderWorld(options);
  return { world, providers: world.getAdapterSet() };
}
