import { WorkflowAIAssistSettingsModel } from '../models/workflow-ai-assist-settings-model';
import { ResolvedAIAssistConfig, WorkflowAIAssistProvider, resolveAIAssistConfig } from '../models/workflow-ai-assist-settings';
import { L10n } from '@syncfusion/ej2-base';
import { WorkflowDefinition } from '../models/workflow-definition';
import { WorkflowExecutionError, WorkflowValidationMessage } from '../models/workflow-validation';
import { WorkflowJsonSerializer } from '../persistence/workflow-json-serializer';
import { WorkflowValidator } from '../validation/workflow-validator';
import { AiRequestExecutionResult, AiRequestExecutor } from '../simulation/ai-request-executor';
import { AIAssistView, PromptRequestEventArgs } from '@syncfusion/ej2-interactive-chat';
import { Button, CheckBox, ChangeEventArgs as CheckBoxChangeEventArgs, Fab, FabPosition } from '@syncfusion/ej2-buttons';
import { TextBox } from '@syncfusion/ej2-inputs';
import { DropDownList, ChangeEventArgs as DropDownChangeEventArgs } from '@syncfusion/ej2-dropdowns';
import { EditorComponents } from '../rendering/editors/editor-components';
import { ServiceLocator } from '../rendering/service';
import { CompactWorkflowSchema, createCompactWorkflowSchema } from './workflow-ai-schema';
import { layoutWorkflow } from './workflow-ai-layout';
import { NODE_CARD_SIZE } from '../rendering/node-size';
import { CustomStepResolver } from '../rendering/custom-step-resolver';
import { WorkflowCustomFieldDefinitionModel, WorkflowCustomStepDefinitionModel } from '../models/workflow-custom-step-model';
import { classifyFailure, AIFailureKind, FAILURE_CAPTION_KEYS } from './workflow-ai-errors';
import { AI_ASSIST_FALLBACKS, aiAssistFormatTemplate } from './ai-assist-fallbacks';
import { WorkflowStep } from '../models/workflow-step';
import { AI_WORKFLOW_VERSION } from './workflow-ai-contract';
import { CandidateIssue, normalizeStepEnums, validateStepPositions, validateStepUsage } from './workflow-ai-candidate';
import {
    MAX_FOLLOW_UP_QUESTIONS, normalizeOrchestration, OrchestrationResult, redactSecrets, RequirementMemory
} from './workflow-ai-conversation';
import {
    CorrectionRequest, generateWithRecovery, GenerationExhaustedError, GenerationSupersededError, ProcessHooks,
    processWorkflowCandidate, RecoveryResult
} from './workflow-ai-recovery';

// The AI Assist settings dialog now lives in its own module so this
// file's AIAssistView integration is untouched by the EJ2 migration.
// Re-exported here so existing importers keep working unchanged.
export {
    AIAssistSettingsDialog,
    AIAssistSettingsDialogResult,
    AIAssistSettingsDialogOptions,
    AIAssistSettingsDialogHandlers
} from './ai-assist-settings-dialog';
import { AIAssistSettingsDialog, AIAssistSettingsDialogResult } from './ai-assist-settings-dialog';

type ConversationQuestionKind = 'select' | 'multi-select' | 'text';
type AssistState = 'idle' | 'loadingQuestions' | 'collectingAnswers' | 'generating' | 'failed';

interface ConversationQuestion {
    id: string;
    label: string;
    kind: ConversationQuestionKind;
    options: string[];
    required: boolean;
}

interface ConversationAnswer {
    selected?: unknown;
    manual?: string;
}

interface WorkflowConversationContext {
    intent: string;
    interpretedIntent: string;
    assumptions: string[];
    answers: Record<string, ConversationAnswer>;
}

/**
 * @private
 */
export interface AIAssistHost {
    /** Apply the AI-generated workflow to the canvas. */
    apply: (definition: WorkflowDefinition) => void;
    /** Snapshot the current workflow JSON so the AI can be invoked with the latest state. */
    currentJson: () => WorkflowDefinition;
    /** Forward a named event to host listeners (e.g. `aiAssistCompleted`, `aiAssistFailed`, `aiAssistSettingsChanged`). */
    trigger: (name: string, args: Record<string, unknown>) => void;
    /** `executionSettings.aiConnectionMode`; only used to read the deprecated flat `credential` setting. */
    aiConnectionMode?: () => 'Server' | 'Direct';
    /** Resolves a credential reference through the host's `credentialRequested` handler. */
    resolveCredential?: (reference: string, signal: AbortSignal) => Promise<string>;
    /**
     * Raises `beforeRequestSend` for an AI Assist request. Resolves with `handled: true` and the response
     * when the host supplied one; rejects when the host cancelled the request.
     */
    interceptRequest?: (request: Record<string, unknown>) => Promise<{ handled: boolean; response?: unknown }>;
    /** The custom step definitions configured on the designer, so generated custom steps match them. */
    customDefinitions?: () => WorkflowCustomStepDefinitionModel[];
    /** Applies settings changed in the settings dialog through the component (`setProperties`). */
    updateSettings?: (changes: Record<string, unknown>) => void;
}

/**
 * Orchestrates requirement collection and AI workflow authoring.
 *
 * @private
 */
export class AIAssistController {
    private static legacyWarned: boolean = false;
    /** Upper bound for one provider call. */
    private static readonly REQUEST_TIMEOUT_MS: number = 300000;
    private static l10n: L10n | undefined;
    private static locator: ServiceLocator | undefined;
    private readonly settings: WorkflowAIAssistSettingsModel;
    private readonly host: AIAssistHost;
    private l10n: L10n;
    // Compact, de-duplicated schema view: smaller prompts, same step/port/required-prop information.
    private readonly workflowSchema: CompactWorkflowSchema = createCompactWorkflowSchema();
    private view: HTMLElement | null = null;
    private assistView: AIAssistView | null = null;
    private floatingButton: Fab | null = null;
    private questionHost: HTMLElement | null = null;
    private hostObserver: MutationObserver | null = null;
    private settingsDialog: AIAssistSettingsDialog | null = null;
    private settingsButton: HTMLButtonElement | null = null;
    private popupObserver: MutationObserver | null = null;
    private conversation: WorkflowConversationContext | null = null;
    private questions: ConversationQuestion[] = [];
    private currentQuestionIndex: number = 0;
    private state: AssistState = 'idle';
    private activeController: AbortController | null = null;
    // Why a request was aborted, so a timeout and a user cancellation are never confused.
    private readonly abortCauses: WeakMap<AbortController, 'timeout' | 'cancelled'> = new WeakMap<AbortController, 'timeout' | 'cancelled'>();
    private lastPrompt: string = '';
    // Confirmed requirements and recent turns survive across messages until the chat is cleared.
    private readonly requirements: RequirementMemory = new RequirementMemory();
    private history: { role: 'user' | 'assistant'; text: string }[] = [];
    // Every turn takes a token; a response is applied only while its token is still the latest one.
    private requestSeq: number = 0;
    private destroyed: boolean = false;
    // The AI assist controller always treats the active canvas as the
    // proposal source — see `requestQuestionPlan` / `generateAndApply`.
    // Hosts can't toggle the authoring mode; "CreateNew" vs "UpdateCurrent"
    // is a prompt-time distinction the AI model makes itself per the
    // user's intent.
    private mode: 'CreateNew' | 'UpdateCurrent' = 'UpdateCurrent';

    public constructor(
        settings: WorkflowAIAssistSettingsModel,
        host: AIAssistHost,
        serviceLocator: ServiceLocator
    ) {
        this.settings = settings;
        this.host = host;
        // Resolve the shared localization instance; the main component
        // registers it before any rendering begins.
        this.l10n = serviceLocator.getService<L10n>('localization');
        // Cache the locator so `setLocale()` (reached only at runtime)
        // can re-resolve the L10n without round-tripping through the host.
        AIAssistController.locator = serviceLocator;
    }

    /**
     * Mirror a fresh L10n instance (and the shared service locator) into
     * the static channel. The host calls this from `setLocale(l10n)` so
     * that subsequent `resolveCaption()` lookups return the latest
     * translation even when the controller was constructed before the
     * locale changed.
     *
     * Declared as an instance method (rather than `static`) so the host
     * can call `this.aiAssistController.setLocale(l10n, locator)` the
     * same way it calls every other `setLocale` mirror (e.g.
     * `propertyPanel.setLocale`, `simulationLog.setLocale`). The body
     * still writes through the static fields, so a single call updates
     * every live controller and any controller constructed later.
     *
     * @param {L10n} [l10n] The optional L10n instance to use.
     * @param {ServiceLocator} [locator] The optional shared service locator.
     * @returns {void} Nothing.
     * @private
     */
    public setLocale(l10n?: L10n, locator?: ServiceLocator): void {
        AIAssistController.l10n = l10n;
        if (l10n) {
            // The instance bundle is checked first when captions are resolved, so it must follow the locale.
            this.l10n = l10n;
        }
        if (locator) {
            AIAssistController.locator = locator;
        }
        const label: string = this.resolveCaption('aiAssist');
        if (this.floatingButton) {
            this.floatingButton.content = label;
            this.floatingButton.dataBind();
            this.floatingButton.element.setAttribute('title', label);
            this.floatingButton.element.setAttribute('aria-label', label);
        }
    }

    /**
     * Resolve a localised string from the active L10n bundle, with a
     * fallback to the bundled English string. Resolution order
     * (first non-null wins):
     *   1. The static L10n mirror (set by `setLocale()` at runtime).
     *   2. The shared ServiceLocator's `localization` service.
     *   3. The per-instance L10n captured at construction.
     *   4. The bundled `AI_ASSIST_FALLBACKS` table.
     *   5. The literal key (last-resort so the chrome never goes blank).
     *
     * @param {string} key The key.
     * @param {string[]} [args] The args.
     * @returns {string} The resolved string.
     * @private
     */
    private resolveCaption(key: string, args?: string[]): string {
        const fromLocator: L10n | undefined = AIAssistController.locator
            ? AIAssistController.locator.getService<L10n>('localization')
            : undefined;
        const l10n: L10n | undefined =
            this.l10n ||
            AIAssistController.l10n ||
            fromLocator ||
            this.l10n;
        let value: string = key;
        if (l10n) {
            const localised: string = l10n.getConstant(key);
            if (localised) {
                value = localised;
            }
        }
        if (value === key && AI_ASSIST_FALLBACKS[`${key}`]) {
            value = AI_ASSIST_FALLBACKS[`${key}`];
        }
        if (args && args.length) {
            return aiAssistFormatTemplate(value, args);
        }
        return value;
    }

    public isEnabled(): boolean {
        return Boolean(this.settings && this.settings.enabled);
    }

    public createFloatingButton(container: HTMLElement): HTMLElement | null {
        if (!this.isEnabled() || this.floatingButton) {
            return this.floatingButton ? this.floatingButton.element : null;
        }
        const buttonHost: HTMLButtonElement = document.createElement('button');
        buttonHost.type = 'button';
        const label: string = this.resolveCaption('aiAssist');
        buttonHost.setAttribute('title', label);
        buttonHost.setAttribute('aria-label', label);
        buttonHost.addEventListener('click', () => this.toggleView(container));
        container.appendChild(buttonHost);
        this.floatingButton = new Fab({
            content: label, iconCss: 'e-icons e-ai-chat', iconPosition: 'Left',
            position: FabPosition.BottomRight, target: container, isPrimary: true
        }, buttonHost);
        buttonHost.classList.add('e-wf-ai-assist-toggle');
        return buttonHost;
    }

    public generateWorkflow(prompt: string): Promise<WorkflowDefinition> {
        return this.generateAndApply('CreateNew', prompt, this.supersedeActiveWork());
    }

    public updateWorkflowFromPrompt(prompt: string): Promise<WorkflowDefinition> {
        return this.generateAndApply('UpdateCurrent', prompt, this.supersedeActiveWork());
    }

    /**
     * A direct call replaces any earlier work on purpose: the earlier request is cancelled and can no longer
     * import, so two concurrent calls never race to apply a workflow.
     *
     * @returns {number} The token identifying the new work.
     */
    private supersedeActiveWork(): number {
        this.cancelActiveRequest();
        return ++this.requestSeq;
    }

    public destroy(): void {
        this.destroyed = true;
        this.requestSeq++;
        this.requirements.clear();
        this.history = [];
        this.cancelActiveRequest();
        if (this.hostObserver) {
            this.hostObserver.disconnect();
            this.hostObserver = null;
        }
        if (this.settingsDialog) {
            this.settingsDialog.dispose();
            this.settingsDialog = null;
        }
        if (this.assistView) {
            this.assistView.destroy();
            this.assistView = null;
        }
        if (this.view) {
            this.view.remove();
            this.view = null;
        }
        if (this.floatingButton) {
            this.floatingButton.destroy();
            this.floatingButton = null;
        }
        if (this.questionHost && this.questionHost.parentElement) {
            this.questionHost.parentElement.removeChild(this.questionHost);
        }
        this.questionHost = null;
        this.settingsButton = null;
        if (this.popupObserver) {
            this.popupObserver.disconnect();
            this.popupObserver = null;
        }
        this.resetConversation(false);
    }

    private openView(container: HTMLElement): void {
        if (!this.isEnabled()) {
            return;
        }
        if (this.assistView) {
            this.assistView.getRootElement().style.display = '';
            this.assistView.getRootElement().focus();
            return;
        }
        // Mode is constant — see field declaration. Selection between
        // CreateNew vs UpdateCurrent is made per-call by the AI model
        // (the prompt includes the current workflow JSON).
        const viewHost: HTMLDivElement = document.createElement('div');
        viewHost.className = 'e-workflow-ai-assist-host';
        viewHost.classList.add('e-wf-ai-assist-position-right');
        viewHost.style.position = 'absolute';
        viewHost.style.right = '16px';
        viewHost.style.bottom = '72px';
        viewHost.style.zIndex = '1000';
        container.appendChild(viewHost);

        this.assistView = new AIAssistView({
            height: 480,
            width: 'min(660px, calc(100vw - 32px))',
            showHeader: true,
            allowTemporaryChat: false,
            allowConversationExport: false,
            toolbarSettings: {
                items: [
                    { iconCss: 'e-icons e-edit', align: 'Right', tooltip: this.resolveCaption('aiAssistStartOver'), cssClass: 'e-wf-ai-header-new-chat' },
                    { iconCss: 'e-icons e-settings e-wf-ai-header-settings', align: 'Right', tooltip: this.resolveCaption('aiAssistSettingsTitle'), cssClass: 'e-wf-ai-header-settings' },
                    { iconCss: 'e-icons e-close e-wf-ai-header-close', align: 'Right', tooltip: this.resolveCaption('aiAssistCloseTitle'), cssClass: 'e-wf-ai-header-close' }
                ],
                itemClicked: (args: { item?: { cssClass?: string } }) => this.onHeaderItemClicked(args)
            },
            promptPlaceholder: this.l10n.getConstant('aiPromptPlaceholder') || this.resolveCaption('aiPromptPlaceholder'),
            promptSuggestions: this.settings.promptSuggestions && this.settings.promptSuggestions.length
                ? this.settings.promptSuggestions.slice(0, 6)
                : this.defaultPromptSuggestions(),
            promptRequest: (args: PromptRequestEventArgs) => this.handlePromptRequest(args)
        });
        this.assistView.appendTo(viewHost);
        this.view = this.assistView.getRootElement();
        this.settingsButton = this.view.querySelector('.e-wf-ai-header-settings') as HTMLButtonElement | null;
        this.refreshSettingsButtonIndicator();
        this.wirePopupZIndex();
        const clear: () => void = (): void => {
            const q: HTMLElement | null = this.questionHost;
            if (this.conversation || (q && q.childElementCount)) {
                this.resetConversation(false);
            }
        };
        const av: { addEventListener?: (n: string, h: () => void) => void } = this.assistView as never;
        if (av.addEventListener) {
            ['conversationCreated', 'conversationSelected', 'conversationDeleted'].forEach((n: string) => av.addEventListener(n, clear));
        }
        // Insert the question card into the AIAssistView root. We append it
        // to the stable `.e-view-container` (created once by Syncfusion and
        // never rebuilt). The component-managed `.e-content` and
        // `.e-content-container` are torn down and rebuilt on every prompt
        // / response change, so attaching there would detach our panel the
        // moment the user sends a prompt. `.e-view-container` survives all
        // `renderOutputContent` rebuilds, keeping the question card visible
        // inside the AIAssistView box throughout the lifecycle.
        this.ensureQuestionHost();
        this.wireHostObserver();
        this.assistView.getRootElement().focus();
    }

    /**
     * Defensive reattachment helper. Returns the live, connected question
     * host inside the Syncfusion AIAssistView box.
     *
     * The component rebuilds its `.e-content` (and inner `.e-content-container`)
     * every time `addPromptResponse`, `dataBind`, or a `prompts` mutation runs.
     * Anything attached to those internal elements becomes orphaned the moment
     * the next prompt is added. `.e-view-container` is created once by the
     * Syncfusion base class and is the only stable parent we can rely on, so
     * the question host is appended there. A MutationObserver watches for the
     * Syncfusion-injected banner / footer nodes that may shift our element and
     * re-applies it as the last child of `.e-view-container` to keep it at the
     * bottom of the message stream.
     *
     * @returns {HTMLElement | null} The live, connected question host.
     */
    private ensureQuestionHost(): HTMLElement | null {
        if (!this.view) {
            return null;
        }
        const root: HTMLElement = this.view;
        // Anchor inside the AIAssistView's vertical message area (the
        // `.e-content-container` flex column that already hosts the prompts,
        // responses, and suggestion chips). Inside that column the host
        // stacks vertically below the latest response, full width, instead
        // of being laid out horizontally by `.e-views`.
        // Newer interactive-chat builds (Agent runtime) render the shell as
        // `.e-assist-content` with the chat pane in `.e-assist-view-chat`;
        // older builds used the `.e-content-container` family. Both are
        // probed so the host attaches on either build.
        const threadColumn: HTMLElement | null = root.querySelector('.e-assist-thread-column');
        const spacer: HTMLElement | null = threadColumn ? threadColumn.querySelector('.e-assist-thread-spacer') : null;
        const liveContent: HTMLElement | null =
            threadColumn ||
            root.querySelector('.e-content-container') ||
            root.querySelector('.e-content') ||
            root.querySelector('.e-view-container') ||
            root.querySelector('.e-views') ||
            root.querySelector('.e-assist-content') ||
            root.querySelector('.e-assist-view-chat');

        // Lazily create the host once.
        if (!this.questionHost) {
            this.questionHost = document.createElement('div');
            this.questionHost.className = 'e-wf-ai-conversation-questions';
            this.questionHost.setAttribute('data-wf-ai-host', '1');
            this.questionHost.style.display = 'none';
            this.questionHost.style.overflow = 'hidden';
        }

        // CRITICAL: when no Syncfusion container exists yet — typically
        // mid-rebuild when `.e-content-container` has been removed but not
        // yet recreated — do NOT move the host to the root. The
        // MutationObserver is debounced to fire after the rebuild settles,
        // so the host stays wherever it was last placed and the next pass
        // picks up the new container. Returning the existing reference
        // (even if orphaned for a tick) avoids dragging the element outside
        // the scroll area.
        if (!liveContent) {
            return this.questionHost;
        }

        const needsReattach: boolean =
            !this.questionHost.isConnected ||
            !liveContent.contains(this.questionHost) ||
            this.questionHost.parentElement === root;

        if (threadColumn && spacer) {
            // Directly after the messages, before the space the view keeps
            // below the newest prompt, so the card never lands below the input.
            if (this.questionHost.nextElementSibling !== spacer || this.questionHost.parentElement !== threadColumn) {
                threadColumn.insertBefore(this.questionHost, spacer);
            }
        } else if (needsReattach) {
            liveContent.appendChild(this.questionHost);
        }

        return this.questionHost.isConnected ? this.questionHost : null;
    }

    /**
     * Shows or hides the prompt-suggestion chips under the messages so the
     * question card is the only thing the user has to focus on while
     * answering. The chips are hidden whenever the question host is
     * visible and has content; they are restored when the user starts
     * over or after a successful workflow generation.
     *
     * @param {HTMLElement | null} host - The current question host element, or null when not attached.
     * @returns {void}
     */
    private syncSuggestionsVisibility(host: HTMLElement | null): void {
        if (!this.view) {
            return;
        }
        const suggestions: HTMLElement | null = this.view.querySelector('.e-suggestions');
        if (!suggestions) {
            return;
        }
        const hostVisible: boolean = Boolean(
            host && host.style.display !== 'none' && host.childElementCount > 0
        );
        suggestions.style.display = hostVisible ? 'none' : '';
    }

    /**
     * Starts a MutationObserver on the AIAssistView root so that any time
     * Syncfusion replaces internal nodes the question host is reattached to
     * the current live container. The reattach is scheduled on the next
     * microtask so it runs **after** Syncfusion finishes its multi-step
     * render cycle. Without this debounce, the observer fires mid-rebuild
     * when `.e-content-container` has been removed but not yet recreated,
     * causing the reattach to fall back to the root and end up outside the
     * scroll area. Idempotent; safe to call multiple times.
     *
     * @returns {void}
     */
    private wireHostObserver(): void {
        if (!this.view || this.hostObserver) {
            return;
        }
        let pending: number | null = null;
        this.hostObserver = new MutationObserver(() => {
            if (pending !== null) {
                return;
            }
            pending = window.setTimeout(() => {
                pending = null;
                this.ensureQuestionHost();
            }, 0);
        });
        this.hostObserver.observe(this.view, {
            childList: true,
            subtree: true
        });
    }

    /**
     * Variant of `assistView.addPromptResponse` that ensures the question
     * host is bound to the current live DOM immediately after the
     * AIAssistView mutates. Syncfusion builds DOM synchronously inside
     * `addPromptResponse`, so re-running `ensureQuestionHost` right after
     * keeps the panel attached without waiting for a follow-up render.
     *
     * `isFinalUpdate` controls whether Syncfusion renders the per-response
     * action toolbar (Copy / Like / Dislike). We default to `false` so
     * transient status messages (analyzing, generating, validating,
     * error/failure, manual-answer confirmations, prompt-cleared notices)
     * keep the loading-only treatment dictated by Issue 1. The toolbar is
     * only rendered when the caller marks the response as a final,
     * successfully-completed assistant reply.
     *
     * As part of Issue 2 we also defensively pin the workflow-suggestion
     * chips to the visible/empty states only:
     *  - When `isFinalUpdate === false` we set `display: none` on every
     *    `.e-suggestions` element, guaranteeing that prompt chips stay
     *    hidden while an assistant reply is in progress, regardless of
     *    Syncfusion's internal `suggestionsElement.hidden` toggling.
     *  - When `isFinalUpdate === true` we clear the inline display so
     *    Syncfusion's own `suggestionsElement.hidden = false` (issued from
     *    `renderOutputToolbarItems` for terminal updates) can take effect
     *    and the suggestion chips reappear below the completed
     *    conversation. Syncfusion places `.e-suggestions` as the last
     *    child of the `content` flex column that hosts the message
     *    stream, so the chips always render below the chat history — the
     *    DOM order satisfies the "below the conversation, not above it"
     *    requirement of Issue 2.
     *
     * @param {string} response - The response text to add.
     * @param {boolean} [isFinalUpdate=false] - Whether Syncfusion should treat this response as a final assistant reply and render its action toolbar.
     * @returns {void}
     */
    private safeAddPromptResponse(response: string, isFinalUpdate: boolean = false): void {
        if (!this.assistView) {
            return;
        }
        const safe: string = String(response).replace(/</g, '&lt;').replace(/>/g, '&gt;');
        this.assistView.addPromptResponse(safe, isFinalUpdate);
        this.applySuggestionVisibility(isFinalUpdate);
        this.ensureQuestionHost();
        // Syncfusion's `scrollToBottom` scrolls all the way to the footer of
        // the AIAssistView, which would hide the question card behind the
        // prompt textarea. We rely on the question-host's own
        // `scrollIntoView` calls when needed instead of scrolling blindly
        // here — that keeps the user's eye on the conversation content.
    }

    /**
     * Issue 2 helper: pin the workflow-suggestion chips to one of two
     * visible/empty states only — either hidden during in-progress
     * activity, or fully cleared so Syncfusion's own Success-update
     * unhide logic controls visibility after a completed workflow.
     *
     * @param {boolean} isFinalUpdate - When true, clear the inline display style so Syncfusion may unhide the chips for the completed success reply.
     * @returns {void}
     */
    private applySuggestionVisibility(isFinalUpdate: boolean): void {
        if (!this.view) {
            return;
        }
        const suggestionsList: NodeListOf<Element> = this.view.querySelectorAll('.e-suggestions');
        suggestionsList.forEach((node: Element) => {
            const element: HTMLElement = node as HTMLElement;
            element.style.display = isFinalUpdate ? '' : 'none';
        });
    }

    /**
     * Starts a fresh conversation. When the installed AIAssistView supports
     * conversations, a new one is created so the previous chat stays in the
     * history; otherwise the current chat is reset.
     *
     * @returns {void}
     */
    private startNewChat(): void {
        this.forgetConversationMemory();
        const view: { createConversation?: () => void } | null = this.assistView as unknown as { createConversation?: () => void } | null;
        this.resetConversation(false);
        if (view && typeof view.createConversation === 'function') {
            view.createConversation();
            return;
        }
        this.clearChatHistory(false);
    }

    private onHeaderItemClicked(args: { item?: { cssClass?: string } }): void {
        const css: string = (args.item && args.item.cssClass) || '';
        if (css.indexOf('e-wf-ai-header-new-chat') !== -1) {
            this.startNewChat();
        } else if (css.indexOf('e-wf-ai-header-settings') !== -1) {
            this.openSettingsDialog();
        } else if (css.indexOf('e-wf-ai-header-close') !== -1 && this.view) {
            this.view.style.display = 'none';
            if (this.floatingButton) {
                this.floatingButton.element.focus();
            }
        }
    }

    /**
     * Raises popups appended to the body (history context menu, context
     * usage popup) above the floating AI Assist panel.
     *
     * @returns {void}
     */
    private wirePopupZIndex(): void {
        if (this.popupObserver || typeof MutationObserver === 'undefined') {
            return;
        }
        const lift: (el: HTMLElement) => void = (el: HTMLElement): void => {
            if (el.nodeType === 1 && el.classList && (el.classList.contains('e-assist-portal') ||
                el.classList.contains('e-dlg-container') || el.classList.contains('e-contextmenu-wrapper') ||
                el.classList.contains('e-popup') || el.classList.contains('e-tooltip-wrap'))) {
                el.style.zIndex = '100000';
            }
        };
        Array.prototype.forEach.call(document.body.children, lift);
        this.popupObserver = new MutationObserver((records: MutationRecord[]) => {
            records.forEach((record: MutationRecord) => {
                record.addedNodes.forEach((node: Node) => lift(node as HTMLElement));
            });
        });
        this.popupObserver.observe(document.body, { childList: true });
    }

    private openSettingsDialog(): void {
        if (!this.view) {
            return;
        }
        if (this.settingsDialog) {
            this.settingsDialog.open();
            return;
        }
        const container: HTMLElement = this.view.parentElement || document.body;
        this.settingsDialog = new AIAssistSettingsDialog(
            container,
            this.settings,
            {
                onSave: (result: AIAssistSettingsDialogResult) => this.applySettingsResult(result),
                onCancel: () => this.handleSettingsCancel(),
                aiConnectionMode: this.host.aiConnectionMode ? this.host.aiConnectionMode() : 'Server'
            },
            this.l10n
        );
        this.settingsDialog.open();
        this.refreshSettingsButtonIndicator();
    }

    private applySettingsResult(result: AIAssistSettingsDialogResult): void {
        // The dialog's single credential field is a reference name in Server mode and a raw key
        // (development only) in Direct mode.
        const inline: boolean = this.credentialModeValue() === 'Direct';
        const credential: string = result.credential || '';
        const changes: Record<string, unknown> = {
            server: { url: result.serverUrl || '' },
            direct: {
                provider: (result.provider || '') as WorkflowAIAssistProvider,
                model: result.model || '',
                credentialRef: inline ? '' : credential,
                apiKey: inline ? credential : ''
            },
            // The dialog writes the current shape; clear the deprecated flat values it replaces.
            provider: null, model: null, credential: null, serverUrl: null
        };
        if (this.host.updateSettings) {
            this.host.updateSettings(changes);
        } else {
            this.assignSettings(changes);
        }
        this.refreshSettingsButtonIndicator();
    }

    /**
     * Writes settings in place when no host is wired to apply them through `setProperties`
     * (unit tests and standalone use).
     *
     * @param {Record<string, unknown>} changes - The changes to apply.
     * @returns {void} Nothing.
     */
    private assignSettings(changes: Record<string, unknown>): void {
        const target: Record<string, unknown> = this.settings as unknown as Record<string, unknown>;
        Object.keys(changes).forEach((key: string) => {
            const value: unknown = changes[`${key}`];
            if (value && typeof value === 'object' && !Array.isArray(value)) {
                const current: Record<string, unknown> = (target[`${key}`] || {}) as Record<string, unknown>;
                Object.keys(value as Record<string, unknown>).forEach((inner: string) => {
                    current[`${inner}`] = (value as Record<string, unknown>)[`${inner}`];
                });
                target[`${key}`] = current;
            } else {
                target[`${key}`] = value;
            }
        });
    }

    private credentialModeValue(): string {
        return this.host.aiConnectionMode ? this.host.aiConnectionMode() : 'Server';
    }

    /**
     * The AI Assist configuration, with the deprecated flat settings folded in.
     *
     * @returns {ResolvedAIAssistConfig} The resolved configuration.
     */
    private config(): ResolvedAIAssistConfig {
        const config: ResolvedAIAssistConfig = resolveAIAssistConfig(this.settings, this.credentialModeValue());
        if (config.usedLegacy && !AIAssistController.legacyWarned) {
            AIAssistController.legacyWarned = true;
            // eslint-disable-next-line no-console
            console.warn('WorkflowDesigner: aiAssistSettings.provider, model, credential and serverUrl are deprecated. '
                + 'Use aiAssistSettings.direct and aiAssistSettings.server.');
        }
        return config;
    }

    private handleSettingsCancel(): void {
        this.refreshSettingsButtonIndicator();
    }

    /**
     * Renders a small green/red dot on the settings gear so users can see
     * whether the AI is configured (provider + model + a usable credential
     * for direct, or a serverUrl for server).
     *
     * @returns {void}
     */
    private refreshSettingsButtonIndicator(): void {
        if (!this.settingsButton) {
            return;
        }
        this.settingsButton.classList.remove('e-wf-ai-assist-settings-gear--ready', 'e-wf-ai-assist-settings-gear--pending');
        if (this.isReadyForCall()) {
            this.settingsButton.classList.add('e-wf-ai-assist-settings-gear--ready');
            this.settingsButton.title = this.resolveCaption('aiAssistSettingsReady');
        } else {
            this.settingsButton.classList.add('e-wf-ai-assist-settings-gear--pending');
            this.settingsButton.title = this.resolveCaption('aiAssistSettingsPending');
        }
    }

    /**
     * Returns true when the current configuration carries enough to make a
     * real AI call without raising the missing-config error message.
     *
     * @returns {boolean} Whether the controller can place an AI call today.
     */
    private isReadyForCall(): boolean {
        return !this.missingAiConfig();
    }

    private handlePromptRequest(args: PromptRequestEventArgs): void {
        const prompt: string = String(args.prompt || '').trim();
        if (!prompt) {
            return;
        }
        if (this.state === 'collectingAnswers' && this.questions.length) {
            this.saveManualAnswer(prompt);
            return;
        }
        if (this.state === 'loadingQuestions' || this.state === 'generating') {
            this.showStatus(this.resolveCaption('aiAssistBusyWait'));
            return;
        }
        void this.beginConversation(prompt);
    }

    private async beginConversation(prompt: string): Promise<void> {
        this.resetConversation(false);
        const token: number = ++this.requestSeq;
        this.lastPrompt = prompt;
        this.state = 'loadingQuestions';
        const safePrompt: string = redactSecrets(prompt);
        this.conversation = { intent: safePrompt, interpretedIntent: safePrompt, assumptions: [], answers: {} };
        this.remember('user', prompt);
        this.renderThinking(this.resolveCaption('aiAssistThinkingAnalyze'));
        try {
            const result: OrchestrationResult = await this.requestOrchestration(prompt);
            if (!this.isCurrent(token) || !this.conversation) {
                return;
            }
            this.requirements.update(result, prompt);
            if (result.intent === 'CancelRequest') {
                this.requirements.clear();
                this.resetConversation(true);
                return;
            }
            if (result.readiness === 'conversational') {
                this.resetConversation(false);
                const reply: string = result.reply || this.resolveCaption('aiAssistConversationalFallback');
                this.showStatus(reply, true);
                this.remember('assistant', reply);
                return;
            }
            this.conversation.interpretedIntent = result.interpretedIntent;
            this.conversation.assumptions = result.assumptions;
            this.questions = result.questions;
            if (result.readiness === 'ready') {
                await this.finishConversation();
                return;
            }
            this.currentQuestionIndex = 0;
            this.state = 'collectingAnswers';
            this.remember('assistant', this.questions.map((question: ConversationQuestion) => question.label).join(' '));
            this.renderCurrentQuestion();
        } catch (error) {
            if (this.isCurrent(token)) {
                this.handleFailure(error, 'Unable to prepare workflow questions.');
            }
        }
    }

    /**
     * Records a short, secret-free chat turn so follow-up messages keep their context.
     *
     * @param {string} role - Who spoke.
     * @param {string} text - What was said.
     * @returns {void}
     */
    private remember(role: 'user' | 'assistant', text: string): void {
        this.history.push({ role, text: redactSecrets(text.replace(/\s+/g, ' ').trim()).slice(0, 300) });
        this.history = this.history.slice(-8);
    }

    private async requestOrchestration(prompt: string): Promise<OrchestrationResult> {
        const raw: unknown = await this.requestAI({
            phase: 'AnalyzeRequest',
            mode: this.mode,
            prompt: redactSecrets(prompt),
            recentMessages: this.history.slice(0, -1),
            confirmedRequirements: this.requirements.snapshot(),
            supportedStepTypes: Object.keys(this.workflowSchema.steps),
            currentWorkflow: this.summarizeWorkflow(this.host.currentJson()),
            maximumQuestions: MAX_FOLLOW_UP_QUESTIONS,
            instruction: [
                'You are a conversational workflow copilot. Analyze the latest user message in the context of recentMessages, confirmedRequirements and currentWorkflow. Do not generate workflow JSON in this phase.',
                'Set "intent" to exactly one of: CreateWorkflow, ModifyWorkflow, AddStep, RemoveStep, ReplaceStep, ConfigureStep, ModifyBranch, ExplainWorkflow, CapabilityQuestion, ProvideInformation, ConfirmInterpretation, RejectInterpretation, CancelRequest, UnsupportedRequest, Unrelated.',
                '"confirmedRequirements" is the COMPLETE updated list of short requirement statements confirmed so far: keep earlier ones, apply corrections by replacing the earlier instruction, and drop requirements of an unrelated earlier request when a new workflow starts. Never include passwords, API keys, tokens or other secrets.',
                'Ask a question only when a missing detail would materially change the workflow structure or behaviour (trigger, branch behaviour, approvers, recipients, data sources, API request, loop, switch cases, notification channel, error handling, schedule, authentication, terminal outcomes, destructive actions, data mappings, expressions, retry policy). Ask at most ' + String(MAX_FOLLOW_UP_QUESTIONS) + ' concise questions in plain workflow terms, grouping related details.',
                'Do not ask about anything already answered, derivable from currentWorkflow, optional, safely defaulted or representable as an editable placeholder; list such defaults in "assumptions". Never guess approvers, recipients, URLs, credentials or branch outcomes.',
                'Prefer select or multi-select questions whose options come only from supportedStepTypes and the values the workflow steps support; use text only when no options fit.',
                'For ExplainWorkflow, CapabilityQuestion, UnsupportedRequest, Unrelated and CancelRequest put the user-facing answer in "reply" and ask no questions.',
                'Return JSON only in this exact shape:',
                '{"intent":"string","interpretedIntent":"string","confirmedRequirements":["string"],"unresolvedRequirements":["string"],"assumptions":["string"],"reply":"string","questions":[{"id":"string","label":"string","kind":"select|multi-select|text","options":["string"],"required":boolean}]}'
            ].join('\n')
        }, true);
        return normalizeOrchestration(this.parseAIValue(raw), prompt);
    }


    private renderCurrentQuestion(): void {
        const host: HTMLElement | null = this.ensureQuestionHost();
        if (!host || !this.conversation || !this.questions.length) {
            return;
        }
        // The previous card's EJ2 components must be disposed before its DOM
        // is discarded; clearing the host alone would orphan every instance
        // along with any popup it owns.
        EditorComponents.clear(host);
        // Reveal the question card and hide the prompt-suggestion chips so the
        // question is the only visible action in the message area.
        host.style.display = '';
        this.syncSuggestionsVisibility(host);
        const question: ConversationQuestion = this.questions[this.currentQuestionIndex];
        const wrapper: HTMLDivElement = document.createElement('div');
        wrapper.className = 'e-wf-ai-question';
        // Attached up front so every component below is instantiated on an
        // element that is already in the document.
        host.appendChild(wrapper);
        const label: HTMLDivElement = document.createElement('div');
        label.className = 'e-wf-ai-question-label';
        label.textContent = question.label;
        wrapper.appendChild(label);
        this.renderAnswerControl(wrapper, question);
        this.renderManualAnswer(wrapper, question);
        this.createQuestionNavigation(wrapper);

        const actions: HTMLDivElement = document.createElement('div');
        actions.className = 'e-wf-ai-question-actions';
        wrapper.appendChild(actions);
        this.createButton(actions, this.resolveCaption('aiAssistStartOver'), 'e-wf-ai-start-over', () => this.clearChatHistory(true));
        this.createButton(actions, this.resolveCaption('aiAssistSubmit'), 'e-wf-ai-question-submit', () => void this.finishConversation());
        // Bring the question card into view inside the AIAssistView scroll
        // area. `scrollIntoView({ block: 'nearest' })` keeps the question in
        // the visible region without scrolling the footer textarea past the
        // bottom of the viewport (which would hide the question card behind
        // the textarea).
        try {
            (host as HTMLElement & { scrollIntoView: (opts?: { block?: string }) => void }).scrollIntoView({ block: 'nearest' });
        } catch {
            // Older browsers without scrollIntoView({ block }) — fall back to
            // the Syncfusion `scrollToBottom` helper when available.
            if (this.assistView && this.assistView.scrollToBottom) {
                this.assistView.scrollToBottom();
            }
        }
    }

    private renderAnswerControl(parent: HTMLElement, question: ConversationQuestion): void {
        const answer: ConversationAnswer = this.getAnswer(question.id);
        if (question.kind === 'select') {
            const host: HTMLInputElement = document.createElement('input');
            host.type = 'text';
            parent.appendChild(host);
            // The placeholder replaces the blank first <option> the native
            // select carried, so "nothing chosen" still reads as an empty
            // answer rather than a literal empty string in the option list.
            const select: DropDownList = new DropDownList({
                cssClass: 'e-wf-ai-question-select',
                dataSource: question.options.slice(),
                placeholder: this.l10n.getConstant('selectAnswer'),
                value: typeof answer.selected === 'string' && answer.selected ? answer.selected : null,
                change: (args: DropDownChangeEventArgs) => {
                    const next: unknown = args && args.value !== undefined && args.value !== null ? args.value : '';
                    this.saveSelectedAnswer(question.id, String(next));
                }
            });
            select.appendTo(host);
            select.element.setAttribute('aria-label', question.label);
            return;
        }
        if (question.kind === 'multi-select') {
            const selected: string[] = Array.isArray(answer.selected) ? answer.selected as string[] : [];
            // One record per option, so the group is read by iteration rather
            // than by indexing parallel arrays.
            const controls: Array<{ option: string; box: CheckBox }> = [];
            const collect: () => void = (): void => {
                this.saveSelectedAnswer(
                    question.id,
                    controls
                        .filter((entry: { option: string; box: CheckBox }) => entry.box.checked)
                        .map((entry: { option: string; box: CheckBox }) => entry.option)
                );
            };
            question.options.forEach((option: string) => {
                const row: HTMLLabelElement = document.createElement('label');
                row.className = 'e-wf-ai-question-option';
                const host: HTMLInputElement = document.createElement('input');
                host.type = 'checkbox';
                row.appendChild(host);
                parent.appendChild(row);
                const box: CheckBox = new CheckBox({
                    label: option,
                    checked: selected.indexOf(option) !== -1,
                    change: (args: CheckBoxChangeEventArgs) => {
                        void args;
                        collect();
                    }
                });
                box.appendTo(host);
                controls.push({ option: option, box: box });
            });
            return;
        }
        // `text` questions: render a real textarea inside the question card so
        // the user can type their answer without scrolling down to the
        // AIAssistView footer. The previous behaviour told the user to type
        // "in the chat prompt box below" but offered no input on the card
        // itself, leaving them stuck. Keystrokes stream into the conversation
        // state immediately; the value is also committed on Submit / Next
        // so navigating between questions preserves the typed text.
        const initial: string = this.getAnswer(question.id).manual || '';
        const textHost: HTMLTextAreaElement = document.createElement('textarea');
        parent.appendChild(textHost);
        const textarea: TextBox = new TextBox({
            multiline: true,
            cssClass: 'e-wf-ai-question-text-input',
            placeholder: this.l10n.getConstant('typeAnswerHere'),
            value: initial
        });
        textarea.appendTo(textHost);
        textarea.element.name = 'aiAssistQuestionText_' + question.id;
        textarea.element.setAttribute('aria-label', question.label);
        textarea.element.setAttribute('rows', '3');
        textarea.element.spellcheck = false;
        // Listeners stay on the inner textarea so keystroke streaming and the
        // Ctrl/Cmd+Enter shortcut behave exactly as before.
        textarea.element.addEventListener('input', () => {
            this.saveManualAnswerFor(question.id, textarea.element.value);
        });
        textarea.element.addEventListener('keydown', (event: KeyboardEvent) => {
            if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
                event.preventDefault();
                void this.finishConversation();
            }
        });
        const hint: HTMLDivElement = document.createElement('div');
        hint.className = 'e-wf-ai-question-text-hint';
        hint.textContent = this.resolveCaption('aiAssistTextHint');
        parent.appendChild(hint);
    }

    /**
     * Targeted manual-answer save for the current question without
     * advancing the question index. Used by the inline textarea so the
     * conversation state mirrors what the user has typed.
     *
     * @param {string} questionId - The question id whose manual answer is being updated.
     * @param {string} value - The raw text typed by the user.
     * @returns {void}
     */
    private saveManualAnswerFor(questionId: string, value: string): void {
        if (!this.conversation) {
            return;
        }
        const answer: ConversationAnswer = this.getAnswer(questionId);
        answer.manual = value.trim();
        this.conversation.answers[`${questionId}`] = answer;
    }

    private renderManualAnswer(parent: HTMLElement, question: ConversationQuestion): void {
        const manual: string = this.getAnswer(question.id).manual || '';
        if (!manual) {
            return;
        }
        const status: HTMLDivElement = document.createElement('div');
        status.className = 'e-wf-ai-manual-answer';
        status.textContent = this.resolveCaption('aiAssistManualAnswerPrefix', [manual]);
        parent.appendChild(status);
    }

    private createQuestionNavigation(container: HTMLElement): void {
        const navigation: HTMLDivElement = document.createElement('div');
        navigation.className = 'e-wf-ai-question-navigation';
        // Attached before any component is mounted inside it.
        container.appendChild(navigation);
        const atFirst: boolean = this.currentQuestionIndex === 0;
        const atLast: boolean = this.currentQuestionIndex >= this.questions.length - 1;
        // As before, an unavailable direction is omitted rather than
        // rendered disabled.
        if (!atFirst) {
            this.createNavButton(navigation, 'previous', this.resolveCaption('aiAssistPreviousAria'),
                                 () => this.navigateTo(this.currentQuestionIndex - 1));
        }
        const progress: HTMLSpanElement = document.createElement('span');
        progress.className = 'e-wf-ai-question-progress';
        progress.textContent = this.resolveCaption(
            'aiAssistQuestionProgress',
            [String(this.currentQuestionIndex + 1), String(this.questions.length)]
        );
        navigation.appendChild(progress);
        if (!atLast) {
            this.createNavButton(navigation, 'next', this.resolveCaption('aiAssistNextAria'),
                                 () => this.navigateTo(this.currentQuestionIndex + 1));
        }
    }

    /**
     * Builds one question-card navigation button.
     *
     * @param {HTMLElement} container The attached navigation row.
     * @param {Object} direction Which side the button represents.
     * @param {string} label The accessible name.
     * @param {Function} action The click handler.
     * @returns {void} Nothing.
     * @private
     */
    private createNavButton(
        container: HTMLElement,
        direction: 'previous' | 'next',
        label: string,
        action: () => void
    ): void {
        const host: HTMLButtonElement = document.createElement('button');
        host.className = 'e-wf-ai-question-nav';
        host.setAttribute('aria-label', label);
        container.appendChild(host);
        new Button({
            cssClass: 'e-wf-ai-question-nav e-flat',
            // Syncfusion's built-in chevrons, matching the property panel's
            // expand control rather than ad-hoc Unicode arrows.
            iconCss: direction === 'previous'
                ? 'e-icons e-chevron-left'
                : 'e-icons e-chevron-right'
        }).appendTo(host);
        host.addEventListener('click', action);
    }

    private navigateTo(index: number): void {
        if (index < 0 || index >= this.questions.length) {
            return;
        }
        this.currentQuestionIndex = index;
        this.renderCurrentQuestion();
    }

    private saveSelectedAnswer(id: string, value: unknown): void {
        if (!this.conversation) {
            return;
        }
        const answer: ConversationAnswer = this.getAnswer(id);
        answer.selected = value;
        this.conversation.answers[`${id}`] = answer;
    }

    private saveManualAnswer(value: string): void {
        if (!this.conversation || !this.questions.length) {
            return;
        }
        const question: ConversationQuestion = this.questions[this.currentQuestionIndex];
        const answer: ConversationAnswer = this.getAnswer(question.id);
        answer.manual = value.trim();
        this.conversation.answers[`${question.id}`] = answer;
        this.showStatus(this.resolveCaption('aiAssistManualAnswerRecorded', [question.label]));
        const nextUnanswered: number = this.findNextUnanswered(this.currentQuestionIndex + 1);
        if (nextUnanswered !== -1) {
            this.currentQuestionIndex = nextUnanswered;
        }
        this.renderCurrentQuestion();
    }

    private getAnswer(id: string): ConversationAnswer {
        if (!this.conversation) {
            return {};
        }
        return this.conversation.answers[`${id}`] || {};
    }

    private effectiveAnswer(id: string): unknown {
        const answer: ConversationAnswer = this.getAnswer(id);
        if (answer.manual && answer.manual.trim()) {
            return answer.manual.trim();
        }
        return answer.selected;
    }

    private findNextUnanswered(start: number): number {
        for (let index: number = start; index < this.questions.length; index++) {
            // eslint-disable-next-line security/detect-object-injection
            const question: ConversationQuestion = this.questions[index];
            if (!this.hasAnswer(question)) {
                return index;
            }
        }
        return -1;
    }

    private hasAnswer(question: ConversationQuestion): boolean {
        const value: unknown = this.effectiveAnswer(question.id);
        if (Array.isArray(value)) {
            return value.length > 0;
        }
        return value !== undefined && value !== null && String(value).trim().length > 0;
    }

    private validateAnswers(): ConversationQuestion | null {
        for (let index: number = 0; index < this.questions.length; index++) {
            // eslint-disable-next-line security/detect-object-injection
            const question: ConversationQuestion = this.questions[index];
            if (question.required && !this.hasAnswer(question)) {
                return question;
            }
        }
        return null;
    }

    private async finishConversation(): Promise<void> {
        if (!this.conversation || this.state === 'generating') {
            return;
        }
        const missing: ConversationQuestion | null = this.validateAnswers();
        if (missing) {
            this.currentQuestionIndex = this.questions.indexOf(missing);
            this.state = 'collectingAnswers';
            this.renderCurrentQuestion();
            this.showStatus(this.resolveCaption('aiAssistAnswerRequired', [missing.label]));
            return;
        }
        const context: WorkflowConversationContext = this.conversation;
        const answers: Record<string, unknown> = {};
        this.questions.forEach((question: ConversationQuestion) => {
            const value: unknown = this.effectiveAnswer(question.id);
            if (value !== undefined) {
                answers[`${question.id}`] = { question: question.label, answer: value };
                this.requirements.recordAnswer(question.label, Array.isArray(value) ? value.join(', ') : String(value));
            }
        });
        const token: number = this.requestSeq;
        this.state = 'generating';
        this.renderThinking(this.resolveCaption('aiAssistThinkingGenerate'));
        const prompt: string = [
            'Original request: ' + context.intent,
            'Interpreted intent: ' + context.interpretedIntent,
            'Collected answers: ' + redactSecrets(JSON.stringify(answers))
        ].join('\n');
        try {
            await this.generateAndApply(this.mode, prompt, token);
            if (!this.isCurrent(token)) {
                return;
            }
            // This is the only assistant reply in the success path. Mark it
            // as final so Syncfusion renders the Copy / Like / Dislike
            // toolbar for this completed response. Earlier status messages
            // (analyzing, generating, validating, error) are intentionally
            // non-final and therefore have no action icons.
            this.showStatus(this.resolveCaption('aiAssistSuccess'), true);
            this.remember('assistant', this.resolveCaption('aiAssistSuccess'));
            this.resetConversation(false);
        } catch (error) {
            if (this.isCurrent(token)) {
                this.handleFailure(error, 'Unable to generate or import the workflow.');
            }
        }
    }

    /**
     * Generates a complete workflow, silently correcting recoverable invalid candidates (at most
     * `MAX_INTERNAL_CORRECTIONS` extra provider calls, none of them visible in chat) and importing it
     * only after every validation stage passed.
     *
     * @param {string} mode - Whether the prompt creates a new workflow or updates the current one.
     * @param {string} prompt - The consolidated request.
     * @param {number} token - Identifies this piece of work; a newer token makes this one stale.
     * @returns {Promise<WorkflowDefinition>} The imported definition.
     */
    private async generateAndApply(mode: 'CreateNew' | 'UpdateCurrent', prompt: string, token: number): Promise<WorkflowDefinition> {
        const current: WorkflowDefinition = this.host.currentJson();
        const customs: WorkflowCustomStepDefinitionModel[] = this.customDefinitionsFor(current);
        const requestText: string = [prompt].concat(this.requirements.snapshot()).join(' ');
        const base: Record<string, unknown> = {
            mode, prompt, workflowSchema: this.schemaFor(customs.length > 0), currentWorkflow: this.promptView(current),
            confirmedRequirements: this.requirements.snapshot(),
            assumptions: this.conversation ? this.conversation.assumptions : []
        };
        if (customs.length) {
            base.customSteps = this.describeCustomSteps(customs);
        }
        const result: RecoveryResult = await generateWithRecovery({
            generate: () => this.requestAI(Object.assign({ phase: 'GenerateWorkflow', instruction: this.generationInstruction(customs.length > 0) }, base), true),
            correct: (request: CorrectionRequest) => this.requestAI(Object.assign({}, base, {
                phase: 'CorrectWorkflow', attempt: request.attempt, invalidWorkflow: request.candidate,
                validationIssues: request.issues, instruction: this.correctionInstruction()
            }), true),
            process: (raw: unknown) => processWorkflowCandidate(raw, this.candidateHooks(current, customs, requestText)),
            isActive: () => this.isCurrent(token)
        });
        if (result.status === 'superseded' || !result.definition) {
            if (result.status === 'exhausted') {
                throw new GenerationExhaustedError(result.issues);
            }
            throw new GenerationSupersededError();
        }
        // The model's positions are used as given. Only when they are still missing or overlapping after the
        // internal corrections is the deterministic fallback layout applied, so nodes are never stacked.
        if (validateStepPositions(result.definition).length) {
            layoutWorkflow(result.definition);
        }
        this.importAtomically(result.definition, current);
        this.host.trigger('aiAssistCompleted', { workflow: result.definition });
        return result.definition;
    }

    /**
     * Prompt view of a workflow: what the model can use. Size, appearance and the custom step schema snapshot
     * are resolved internally, so they only add tokens here; positions are kept so the model can place new steps.
     *
     * @param {WorkflowDefinition} definition - The current workflow.
     * @returns {object} A trimmed copy.
     */
    private promptView(definition: WorkflowDefinition): Record<string, unknown> {
        return {
            name: definition.name,
            workflowSteps: (definition.workflowSteps || []).map((step: WorkflowStep) => ({
                id: step.id, stepType: step.stepType, label: step.label, props: step.props,
                customStepId: step.customStepId, position: step.position, errorHandling: step.errorHandling
            })),
            workflowConnections: (definition.workflowConnections || []).map((connection: {
                id?: string;
                sourceStepId?: string;
                sourcePort?: string;
                targetStepId?: string;
            }) => ({
                id: connection.id, sourceStepId: connection.sourceStepId, sourcePort: connection.sourcePort,
                targetStepId: connection.targetStepId, targetPort: 'input'
            }))
        };
    }

    /**
     * One line per step: enough for intent analysis without the full step properties.
     *
     * @param {WorkflowDefinition} definition - The current workflow.
     * @returns {object} The summary.
     */
    private summarizeWorkflow(definition: WorkflowDefinition): Record<string, unknown> {
        return {
            name: definition.name,
            steps: (definition.workflowSteps || []).map((step: WorkflowStep) => step.id + ':' + step.stepType + ':' + (step.label || '')),
            connections: (definition.workflowConnections || []).length
        };
    }

    private candidateHooks(current: WorkflowDefinition, customs: WorkflowCustomStepDefinitionModel[] = [], requestText: string = ''): ProcessHooks {
        const validator: WorkflowValidator = new WorkflowValidator(this.l10n, this.credentialModeValue());
        return {
            current,
            normalize: (definition: WorkflowDefinition) => this.normalizeGeneratedWorkflow(definition, customs),
            deserialize: (definition: WorkflowDefinition) => new WorkflowJsonSerializer().deserialize(definition),
            finalize: (definition: WorkflowDefinition) => this.populateAiStepServerUrl(definition),
            validate: (definition: WorkflowDefinition) => this.unknownCustomSteps(definition, customs).concat(
                (validator.validateDefinition(definition, true, customs).messages || [])
                    .filter((message: WorkflowValidationMessage) => message.severity === 'Error')
                    .map((message: WorkflowValidationMessage): CandidateIssue => ({
                        code: message.code || 'ERROR',
                        path: (message.stepId ? 'workflowSteps[id=' + message.stepId + ']' : message.connectionId ? 'workflowConnections[id=' + message.connectionId + ']' : '$')
                            + (message.propertyPath ? '.' + message.propertyPath : ''),
                        description: message.message
                    }))),
            // Advisory only: ask once or twice for better step usage and a tidy layout, never block a valid workflow.
            advise: (definition: WorkflowDefinition) => validateStepUsage(definition, requestText).concat(validateStepPositions(definition))
        };
    }

    private unknownCustomSteps(definition: WorkflowDefinition, customs: WorkflowCustomStepDefinitionModel[]): CandidateIssue[] {
        return (definition.workflowSteps || [])
            .filter((step: WorkflowStep) => step.stepType === 'Custom' && !customs.some((entry: WorkflowCustomStepDefinitionModel) => entry.id === step.customStepId))
            .map((step: WorkflowStep): CandidateIssue => ({
                code: 'CUSTOM_STEP_UNKNOWN', path: 'workflowSteps[id=' + String(step.id) + '].customStepId',
                description: 'A Custom step must set customStepId to one of the ids listed in customSteps; use another step type when none fits.'
            }));
    }

    /**
     * Custom step definitions available to the model: the ones configured on the designer plus those already
     * present on the canvas (read from their saved schema snapshot).
     *
     * @param {WorkflowDefinition} current - The current workflow.
     * @returns {WorkflowCustomStepDefinitionModel[]} Unique definitions.
     */
    private customDefinitionsFor(
        current: WorkflowDefinition
    ): WorkflowCustomStepDefinitionModel[] {
        const result: WorkflowCustomStepDefinitionModel[] = [];
        const add: (definition: WorkflowCustomStepDefinitionModel | undefined) => void = (
            definition: WorkflowCustomStepDefinitionModel | undefined
        ): void => {
            if (definition && definition.id && !result.some((entry: WorkflowCustomStepDefinitionModel) => entry.id === definition.id)) {
                result.push(definition);
            }
        };
        (this.host.customDefinitions ? this.host.customDefinitions() || [] : []).forEach(add);
        (current.workflowSteps || []).forEach((step: WorkflowStep) => {
            if (step.stepType === 'Custom') {
                add(CustomStepResolver.findDefinitionSnapshot(step));
            }
        });
        return result;
    }

    private schemaFor(withCustom: boolean): CompactWorkflowSchema {
        if (withCustom) {
            return this.workflowSchema;
        }
        const steps: CompactWorkflowSchema['steps'] = {};
        Object.keys(this.workflowSchema.steps).filter((type: string) => type !== 'Custom').forEach((type: string) => {
            steps[`${type}`] = this.workflowSchema.steps[`${type}`];
        });
        return { defs: this.workflowSchema.defs, steps };
    }

    /**
     * Compact description of the custom steps: what the model needs to fill `props` the way the property panel
     * expects (field keys, types, allowed option values, limits).
     *
     * @param {WorkflowCustomStepDefinitionModel[]} definitions - The available definitions.
     * @returns {object[]} The description.
     */
    private describeCustomSteps(definitions: WorkflowCustomStepDefinitionModel[]): Record<string, unknown>[] {
        return definitions.map((definition: WorkflowCustomStepDefinitionModel): Record<string, unknown> => ({
            id: definition.id,
            label: definition.label,
            description: definition.description || undefined,
            fields: CustomStepResolver.getFields(definition).map((field: WorkflowCustomFieldDefinitionModel): Record<string, unknown> => {
                const validation: Record<string, unknown> = (field.validation || {}) as Record<string, unknown>;
                const limits: Record<string, unknown> = {};
                ['minLength', 'maxLength', 'min', 'max', 'regex'].forEach((key: string) => {
                    const value: unknown = validation[`${key}`];
                    if (value !== undefined && value !== null && value !== '') {
                        limits[`${key}`] = value;
                    }
                });
                return {
                    key: field.key, label: field.label, type: field.type || 'TextBox',
                    required: field.required ? true : undefined,
                    // A disabled field always keeps its default value.
                    fixed: field.disabled ? true : undefined,
                    default: field.defaultValue === null ? undefined : field.defaultValue,
                    options: Array.isArray(field.options) && field.options.length
                        ? field.options.map((option: { value: unknown }) => option.value)
                        : undefined,
                    limits: Object.keys(limits).length ? limits : undefined
                };
            })
        }));
    }

    /**
     * Applies a validated workflow. If the designer fails part-way, the previous workflow is restored and a
     * single safe failure is reported.
     *
     * @param {WorkflowDefinition} definition - The fully validated candidate.
     * @param {WorkflowDefinition} previous - Snapshot of the workflow before the import.
     * @returns {void}
     */
    private importAtomically(definition: WorkflowDefinition, previous: WorkflowDefinition): void {
        try {
            this.host.apply(definition);
        } catch (error) {
            try {
                this.host.apply(previous);
            } catch (restoreError) {
                // The previous snapshot could not be re-applied; the original failure is still the one reported.
            }
            throw new GenerationExhaustedError([{ code: 'IMPORT_FAILED', path: '$', description: this.describeError(error) }]);
        }
    }

    private generationInstruction(hasCustom: boolean): string {
        const node: number = NODE_CARD_SIZE;
        const pitch: number = node + 120;
        const lane: number = node + 100;
        const lines: string[] = [
            'Return ONE complete workflow JSON object only (no markdown, prose, comments or partial patch): schemaVersion "' + AI_WORKFLOW_VERSION + '", name, workflowSteps, workflowConnections, stickyNotes.',
            'Use the fewest steps that satisfy every requirement. Put closely related work into one step when its properties allow it (for example one SetVariable with several variables, one Notify, one AI step that writes a report) instead of one step per item. No duplicate, empty pass-through or disconnected steps and no unsupported step types. A detailed request still needs every meaningful requirement represented.',
            'Pick the step type that fits: Condition for a yes/no decision (missing or abnormal values, comparing with a target or threshold), Switch for three or more cases, Approve for any human sign-off, Loop to repeat over a list, Formatter to show details to people. When the request contains a decision, exception, approval or choice, model it as separate branches: every output port gets its own route to its own outcome step (or a shared End); do not produce a straight line.',
            'Show results with a Formatter (inputSource PreviousStep, format Markdown, Table or Text) directly after the step that produces data people need to read (an API result, a calculation, report text) and before the step that delivers it. One Formatter per displayed result, not one per field.',
            'currentWorkflow is the active workflow: if the request is unrelated, build a new one; otherwise change only what was asked, keep unaffected steps, connections, ids and positions, and return the complete updated workflow. Honour every confirmedRequirements entry (later entries correct earlier ones); never invent approvers, recipients, URLs, credentials or branch outcomes.',
            'workflowSchema lists each step type with its output ports (out), required props (req) and prop shapes; use its exact case-sensitive names and enum values. Do not set size, appearance, connector styling, customProps or any other internal property.',
            'Ids match ^[A-Za-z0-9_-]+$ and are unique across steps and connections. A connection is {id, sourceStepId, sourcePort, targetStepId, targetPort:"input"} and sourcePort must be one of the source step\'s out ports.',
            'Graph: every non-trigger step is reachable from a trigger; triggers have no incoming and End no outgoing connections; no self, duplicate or dangling connections; each (sourceStepId, sourcePort) has at most one outgoing connection; never merge branches into one chain; cycles only as the Loop body.',
            'Layout: give every step an integer position {x, y} (node centre). Nodes are ' + node + 'x' + node + '. Put the trigger at x=100,y=200 and every following step on the main path ' + pitch + ' to the right on the same y. A Condition or Approve sends its first outcome (true, approved) along the main y and its second outcome ' + lane + ' below; a Switch spreads its cases ' + lane + ' apart around the main y with default last; a Loop sends loop-body steps along a lane ' + lane + ' below while done continues on the main y. A step that merges branches sits one column after the deepest branch; extra branch lanes go further down in steps of ' + lane + '. Never overlap nodes; keep at least 120 between node edges so connectors stay readable.',
            'FormInputTrigger fields need a unique name and type (DropDown, CheckBoxes, RadioButton also need options). Approve needs reviewers, requestMessage and requestFields from the confirmed requirements. AI steps: leave credentialRef empty and never copy the AI Assist credential.',
            'Expressions start with $.input, $.previousStep, $.nodes, $.action, $.ai, $.loop, $.variables or $.simulation; a step output is {{$.nodes["<stepId>"].response.<field>}} with an existing stepId and a declared field; form fields are {{$.input.response.<field>}}.'
        ];
        if (hasCustom) {
            lines.push('Custom steps: use one only when customSteps lists it, as {id, stepType:"Custom", customStepId:<customSteps id>, label, props:{<field key>: value}}. Give each field a value that matches its type, one of its options, and its limits (min, max, minLength, maxLength, regex); fill every required field; fixed fields keep their default. Never write customProps.');
        }
        return lines.join('\n');
    }

    private correctionInstruction(): string {
        return [
            'The previous workflow candidate needs changes. Return one complete corrected workflow object only (JSON, no prose, no partial patch).',
            'Fix every item in validationIssues (errors must be fixed; USAGE_* and POSITION_* items ask for better step usage, branching, a Formatter or a tidier layout), keep everything that is valid, and keep honouring confirmedRequirements. Do not change confirmed behaviour just to pass validation.',
            'Follow workflowSchema exactly; never add size, appearance, customProps or internal properties.'
        ].join('\n');
    }

    private async requestAI(payload: Record<string, unknown>, jsonOutput: boolean): Promise<unknown> {
        return this.sendRequest(payload, jsonOutput);
    }

    /**
     * Source-driven AI completion. Always invokes the configured provider
     * directly via `AiRequestExecutor`. If the required AI configuration is
     * incomplete, a clear `AIConfigError` is raised so the user can fix the
     * settings.
     *
     * @param {Record<string, unknown>} payload - The request payload sent to the AI provider.
     * @param {boolean} jsonOutput - Whether the AI provider should return JSON-formatted output.
     * @returns {Promise<unknown>} The AI provider's response content.
     */
    private async sendRequest(payload: Record<string, unknown>, jsonOutput: boolean): Promise<unknown> {
        const missing: string = this.missingAiConfig();
        if (missing) {
            throw new Error(this.resolveCaption('aiAssistMissingSetting', [missing]));
        }
        const controller: AbortController = new AbortController();
        this.activeController = controller;
        // The timeout is internal (not a public setting). It bounds one provider call: a detailed workflow
        // request can legitimately take several minutes on a slow model, and the previous 120 s limit aborted
        // it with the browser's "signal is aborted without reason".
        const timer: ReturnType<typeof setTimeout> = setTimeout(() => this.abortRequest(controller, 'timeout'), AIAssistController.REQUEST_TIMEOUT_MS);
        try {
            const config: ResolvedAIAssistConfig = this.config();
            // The host sees the request before any secret is resolved or attached; it can add
            // headers (Server mode), rewrite it, supply the response or cancel it.
            const request: Record<string, unknown> = {
                mode: config.mode,
                provider: config.provider,
                model: config.model,
                systemPrompt: 'You are a workflow designer assistant. Follow the supplied instruction and schema exactly.',
                prompt: JSON.stringify(payload),
                outputFormat: jsonOutput ? 'Json' : 'Text'
            };
            if (config.mode === 'Server') {
                request.serverUrl = config.serverUrl;
            }
            if (this.host.interceptRequest) {
                const intercepted: { handled: boolean; response?: unknown } = await this.host.interceptRequest(request);
                if (intercepted.handled) {
                    return intercepted.response;
                }
            }
            const executionProps: Record<string, unknown> = { ...request };
            if (String(executionProps.mode) !== 'Server') {
                // Direct mode: a credential reference is resolved by the host; a raw key is used as is.
                let secret: string = config.apiKey;
                if (config.credentialRef) {
                    if (!this.host.resolveCredential) {
                        throw new Error(this.resolveCaption('errorAIAssistCredential'));
                    }
                    secret = await this.host.resolveCredential(config.credentialRef, controller.signal);
                }
                executionProps.credentialRef = secret;
            }
            const execution: AiRequestExecutionResult = await AiRequestExecutor.execute(executionProps, controller.signal);
            return execution.content;
        } catch (error) {
            if (controller.signal.aborted && !this.destroyed) {
                // Report why it was aborted instead of the browser's reason-less AbortError.
                const timedOut: boolean = this.abortCauses.get(controller) === 'timeout';
                const abortError: Error & { code?: string; type?: string } = new Error(
                    this.resolveCaption(timedOut ? 'aiAssistErrorTimeout' : 'aiAssistErrorCancelled')
                );
                abortError.name = timedOut ? 'TimeoutError' : 'AbortError';
                abortError.type = 'AI';
                abortError.code = timedOut ? 'AI_TIMEOUT' : 'AI_CANCELLED';
                throw abortError;
            }
            throw error;
        } finally {
            clearTimeout(timer);
            if (this.activeController === controller) {
                this.activeController = null;
            }
        }
    }

    /**
     * Returns the name of the first missing AI setting, or empty string when
     * configuration is complete. Used to short-circuit with a clear error
     * instead of attempting an HTTP call that would fail with an opaque network
     * message.
     *
     * @returns {string} The name of the first missing setting, or an empty string.
     */
    private missingAiConfig(): string {
        const config: ResolvedAIAssistConfig = this.config();
        if (config.mode === 'Server') {
            // The server chooses the provider and model; only its URL is required.
            return config.serverUrl ? '' : 'serverUrl';
        }
        if (!config.provider) {
            return 'provider';
        }
        if (!config.model) {
            return 'model';
        }
        return config.credentialRef || config.apiKey ? '' : 'credential';
    }

    /**
     * In Server mode every AI step requires a `serverUrl`, which generated workflows leave empty.
     * Fills the empty ones from the AI Assist server URL, which is already configured when generation runs.
     *
     * @param {WorkflowDefinition} definition - The generated definition, updated in place.
     * @returns {void}
     */
    private populateAiStepServerUrl(definition: WorkflowDefinition): void {
        if (this.credentialModeValue() === 'Direct') {
            return;
        }
        const serverUrl: string = String(this.config().serverUrl || '').trim();
        if (!serverUrl) {
            return;
        }
        (definition.workflowSteps || []).forEach((step: typeof definition.workflowSteps[0]) => {
            if (step.stepType !== 'AI') {
                return;
            }
            const props: Record<string, unknown> = (step.props || {}) as Record<string, unknown>;
            if (!String(props.serverUrl || '').trim()) {
                props.serverUrl = serverUrl;
                step.props = props as typeof step.props;
            }
        });
    }

    /**
     * Safe, non-inventive normalization of a sanitized candidate: a fallback label, enum casing taken from
     * the public schema, and shape coercion of form fields. Business values (approvers, URLs, conditions,
     * switch cases, loop collections, schedules) are never invented here; missing ones fail validation and
     * go through internal correction.
     *
     * @param {WorkflowDefinition} definition The sanitized definition, updated in place.
     * @param {WorkflowCustomStepDefinitionModel[]} customs The available custom step definitions.
     * @returns {void} Nothing.
     * @private
     */
    private normalizeGeneratedWorkflow(definition: WorkflowDefinition, customs: WorkflowCustomStepDefinitionModel[] = []): void {
        (definition.workflowSteps || []).forEach((step: WorkflowStep, index: number) => {
            const stepType: string = String(step.stepType || '');
            step.props = this.asRecord(step.props);
            const suppliedLabel: string = typeof step.label === 'string' ? step.label.trim() : '';
            step.label = suppliedLabel || this.fallbackStepLabel(stepType, index);
            if (stepType === 'Custom') {
                this.applyCustomDefinition(step, customs);
            } else {
                this.normalizeGeneratedStepProps(step);
            }
        });
    }

    /**
     * Gives a generated custom step the same shape a palette-inserted one has, so import parses it and the
     * property panel builds its fields: `props` keyed by field key (defaults filled, fixed fields held at their
     * default), the field schema snapshot in `customProps`, and the definition's size and appearance.
     *
     * @param {WorkflowStep} step - The generated custom step.
     * @param {WorkflowCustomStepDefinitionModel[]} customs - The available definitions.
     * @returns {void}
     */
    private applyCustomDefinition(step: WorkflowStep, customs: WorkflowCustomStepDefinitionModel[]): void {
        const definition: WorkflowCustomStepDefinitionModel | undefined = customs.filter(
            (entry: WorkflowCustomStepDefinitionModel) => entry.id === step.customStepId)[0];
        if (!definition) {
            return;
        }
        const supplied: Record<string, unknown> = this.asRecord(step.props);
        const values: Record<string, unknown> = {};
        CustomStepResolver.getFields(definition).forEach((field: WorkflowCustomFieldDefinitionModel) => {
            if (field.disabled && field.defaultValue !== undefined && field.defaultValue !== null) {
                values[field.key] = field.defaultValue;
            } else if (supplied[field.key] !== undefined) {
                values[field.key] = this.coerceCustomValue(field, supplied[field.key]);
            }
        });
        step.props = CustomStepResolver.resolveValues(definition, values);
        step.customProps = CustomStepResolver.attachDefinitionSnapshot({}, definition);
        if (definition.size && typeof definition.size === 'object') {
            step.size = CustomStepResolver.clone(definition.size) as WorkflowStep['size'];
        }
        if (definition.appearance && typeof definition.appearance === 'object') {
            step.appearance = CustomStepResolver.clone(definition.appearance) as WorkflowStep['appearance'];
        }
    }

    private coerceCustomValue(field: WorkflowCustomFieldDefinitionModel, value: unknown): unknown {
        if (field.type === 'NumericTextBox' && typeof value === 'string' && value.trim() && isFinite(Number(value))) {
            return Number(value);
        }
        if (field.type === 'CheckBox' && (value === 'true' || value === 'false')) {
            return value === 'true';
        }
        return value;
    }

    private fallbackStepLabel(stepType: string, index: number): string {
        const labels: { type: string; label: string }[] = [
            { type: 'ManualTrigger', label: 'Manual Trigger' },
            { type: 'ScheduledTrigger', label: 'Scheduled Trigger' },
            { type: 'WebhookTrigger', label: 'Webhook Trigger' },
            { type: 'FormInputTrigger', label: 'Form Input' },
            { type: 'SetVariable', label: 'Set Variable' },
            { type: 'Filter', label: 'Filter Items' },
            { type: 'Sort', label: 'Sort Items' },
            { type: 'ApiRequest', label: 'API Request' },
            { type: 'Delay', label: 'Delay' },
            { type: 'Condition', label: 'Condition' },
            { type: 'Switch', label: 'Switch' },
            { type: 'Loop', label: 'Loop' },
            { type: 'Approve', label: 'Approval' },
            { type: 'Notify', label: 'Notify' },
            { type: 'AI', label: 'AI Processing' },
            { type: 'Formatter', label: 'Formatter' },
            { type: 'Custom', label: 'Custom Step' },
            { type: 'End', label: 'End' }
        ];
        const matchingLabel: { type: string; label: string } | undefined = labels.filter(
            (entry: { type: string; label: string }) => entry.type === stepType
        )[0];
        return matchingLabel ? matchingLabel.label : 'Workflow Step ' + String(index + 1);
    }

    private normalizeGeneratedStepProps(step: WorkflowStep): void {
        const props: Record<string, unknown> = normalizeStepEnums(step);
        if (step.stepType === 'FormInputTrigger' || step.stepType === 'WebhookTrigger') {
            const fieldKey: string = step.stepType === 'FormInputTrigger' ? 'fields' : 'payloadSchema';
            if (Array.isArray(props[`${fieldKey}`])) {
                props[`${fieldKey}`] = (props[`${fieldKey}`] as unknown[]).map((raw: unknown) => {
                    const field: Record<string, unknown> = this.asRecord(raw);
                    if (typeof field.name === 'string') {
                        field.name = field.name.trim();
                    }
                    if (['DropDown', 'CheckBoxes', 'RadioButton'].indexOf(String(field.type)) !== -1 && Array.isArray(field.options)) {
                        field.options = this.normalizeChoiceOptions(field.options);
                    }
                    if ((typeof field.label !== 'string' || !field.label.trim()) && typeof field.name === 'string' && field.name) {
                        field.label = field.name.replace(/[_-]+/g, ' ').replace(/\b\w/g, (letter: string) => letter.toUpperCase());
                    }
                    return field;
                });
            }
        }
        step.props = props;
    }

    private normalizeChoiceOptions(raw: unknown): { label: string; value: string }[] {
        const options: { label: string; value: string }[] = [];
        const seen: Record<string, boolean> = Object.create(null);
        (Array.isArray(raw) ? raw as unknown[] : []).forEach((item: unknown) => {
            let label: string = '';
            let value: string = '';
            if (typeof item === 'string') {
                label = item.trim();
                value = label;
            } else if (item && typeof item === 'object') {
                const record: Record<string, unknown> = item as Record<string, unknown>;
                label = typeof record.label === 'string' ? record.label.trim()
                    : (typeof record.text === 'string' ? record.text.trim() : '');
                value = typeof record.value === 'string' ? record.value.trim()
                    : (typeof record.value === 'number' || typeof record.value === 'boolean'
                        ? String(record.value) : '');
            }
            if (!label) { label = value; }
            if (!value) { value = label; }
            if (label && value && !seen[`${label.toLowerCase()}|${value.toLowerCase()}`]) {
                seen[`${label.toLowerCase()}|${value.toLowerCase()}`] = true;
                options.push({ label, value });
            }
        });
        return options;
    }


    private parseAIValue(raw: unknown): unknown {
        if (typeof raw === 'string') {
            const text: string = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
            try {
                return JSON.parse(text) as unknown;
            } catch (error) {
                return raw;
            }
        }
        if (raw && typeof raw === 'object') {
            const record: Record<string, unknown> = raw as Record<string, unknown>;
            if (record.response !== undefined) {
                return this.parseAIValue(record.response);
            }
            if (record.content !== undefined && Object.keys(record).length <= 7) {
                return this.parseAIValue(record.content);
            }
        }
        return raw;
    }

    private handleFailure(error: unknown, prefix: string): void {
        const kind: AIFailureKind = classifyFailure(error, this.config().mode);
        if (this.destroyed || kind === 'superseded') {
            return;
        }
        if (kind !== 'unknown') {
            // Classified failures get one short, safe message: no raw provider text, headers or codes.
            const safe: string = this.resolveCaption(FAILURE_CAPTION_KEYS[`${kind}`]);
            const rawCode: string = error && typeof error === 'object' ? String((error as { code?: unknown }).code || '') : '';
            const diagnostics: WorkflowExecutionError = { type: 'AI', code: rawCode || (kind === 'import' ? 'AI_WORKFLOW_IMPORT_FAILED' : 'AI_WORKFLOW_INVALID'), message: safe };
            if (error instanceof GenerationExhaustedError) {
                // Structured diagnostics for developers, delivered through `aiAssistFailed`.
                diagnostics.details = error.issues.map((entry: { code: string; path: string }) => ({ code: entry.code, path: entry.path }));
            }
            this.state = 'failed';
            this.host.trigger('aiAssistFailed', { error: diagnostics });
            this.renderFallback(safe);
            return;
        }
        // Executor failures are plain `aiError` envelopes ({ type, code,
        // message }), not Error instances. Nested provider payloads also put
        // the human text on `.error.message` or `.details`. String()-ing any
        // of those objects renders as "[object Object]".
        const raw: string = this.describeError(error);
        const code: string = (error && typeof error === 'object' && (error as { code?: string }).code)
            ? String((error as { code?: string }).code)
            : '';
        const hint: string = this.networkHint(code);
        const message: string = hint ? (prefix + ' ' + raw + ' ' + hint) : (prefix + ' ' + raw);
        const failed: WorkflowExecutionError = { type: 'AI', message };
        this.state = 'failed';
        this.host.trigger('aiAssistFailed', { error: failed });
        this.renderFallback(message, code);
    }

    /**
     * Returns a short human-readable hint tailored to the failure code so the
     * user can fix the configuration without digging through network logs.
     *
     * @param {string} code - The AI error code (for example `AI_NETWORK`).
     * @returns {string} A short hint sentence, or empty when no hint applies.
     */
    private networkHint(code: string): string {
        if (code === 'AI_CREDENTIAL_REQUIRED' || code === 'AI_MODEL_REQUIRED') {
            return this.resolveCaption('aiAssistHintConfig');
        }
        return '';
    }

    private renderFallback(message: string, code?: string): void {
        // Always show the error in the visible AIAssistView message stream
        // so the user sees it even when the question host is off-screen or
        // collapsed inside the Syncfusion content area. Errors are not a
        // successfully-completed assistant response, so Syncfusion must not
        // render the Copy / Like / Dislike toolbar here.
        this.safeAddPromptResponse(message, false);
        const host: HTMLElement | null = this.ensureQuestionHost();
        if (!host) {
            return;
        }
        // Dispose the previous card's components before discarding its DOM.
        EditorComponents.clear(host);
        host.style.display = '';
        this.syncSuggestionsVisibility(host);
        const text: HTMLDivElement = document.createElement('div');
        text.className = 'e-wf-ai-error';
        text.textContent = message;
        if (code) {
            text.dataset.errorCode = code;
        }
        host.appendChild(text);
        const actions: HTMLDivElement = document.createElement('div');
        actions.className = 'e-wf-ai-question-actions';
        host.appendChild(actions);
        this.createButton(actions, this.resolveCaption('aiAssistRetry'), 'e-wf-ai-question-submit', () => void this.beginConversation(this.lastPrompt));
        this.createButton(actions, this.resolveCaption('aiAssistOpenSettings'), 'e-wf-ai-open-settings', () => this.openSettingsDialog());
        this.createButton(actions, this.resolveCaption('aiAssistStartOver'), 'e-wf-ai-start-over', () => this.clearChatHistory(true));
        host.scrollIntoView({ block: 'nearest' });
    }

    /**
     * Issue 3 entry point: lightweight reset used during ordinary turn
     * transitions. Drops the in-memory conversation state machine
     * (conversation / questions / currentQuestionIndex / state), cancels
     * any in-flight request, hides the question host, and lets the
     * suggestion chips behave per Issue 2. **Crucially, this method does
     * NOT touch the Syncfusion `prompts` collection** — the rendered
     * message history is preserved end-to-end across question submission,
     * workflow generation, success / failure messages, and the user
     * starting follow-up requests. The only time the visible history is
     * cleared is when `clearChatHistory` runs from an explicit user
     * action (Start Over).
     *
     * @param {boolean} showMessage - When true, append a "Current workflow request cleared…" status to the visible chat. Only used by Start Over paths; ordinary transitions leave it false.
     * @returns {void}
     */
    private resetConversation(showMessage: boolean): void {
        this.requestSeq++;
        this.cancelActiveRequest();
        this.conversation = null;
        this.questions = [];
        this.currentQuestionIndex = 0;
        this.state = 'idle';
        const host: HTMLElement | null = this.ensureQuestionHost();
        if (host) {
            host.textContent = '';
            // Hide the question card again so the next conversation starts
            // with the empty-state layout (prompt suggestions visible).
            host.style.display = 'none';
        }
        this.syncSuggestionsVisibility(host);
        // ISSUE 3: deliberately do NOT clear the Syncfusion `prompts`
        // collection here. The visible message history (user prompts,
        // analysis thinking messages, generation status, success / error
        // replies) must remain on screen across turn transitions. The
        // single sanctioned wipe is `clearChatHistory`, which is reached
        // only from explicit user Start Over / destroy actions. The old
        // unconditional `assistView.prompts = []; dataBind()` was wiping
        // the chat exactly when Issue 3 required preservation.
        if (showMessage) {
            this.showStatus(this.resolveCaption('aiAssistRequestCleared'));
        }
    }

    /**
     * Issue 3 sanctioned wipe. Clears the visible AI Assist message
     * history — fully destroying the Syncfusion `prompts` collection —
     * in addition to the lightweight state reset. Reachable only from
     * explicit user actions (Start Over buttons on the question card and
     * the error fallback), per Issue 3's "Only an explicit Start Over or
     * clear-chat action may clear the history" rule.
     *
     * @param {boolean} showMessage - When true, append the "cleared" status to the empty chat.
     * @returns {void}
     */
    private clearChatHistory(showMessage: boolean): void {
        this.forgetConversationMemory();
        this.resetConversation(showMessage);
        // After the lightweight state reset we wipe the Syncfusion
        // `prompts` collection and re-bind so the message stream returns
        // to its empty-state layout. This branch intentionally only runs
        // when the user explicitly chose Start Over — there are no other
        // callers.
        const assistView: AIAssistView | null = this.assistView;
        if (!assistView) {
            return;
        }
        try {
            // `prompts` is a public collection on `AIAssistViewModel`;
            // clearing it and calling `dataBind()` is the supported way to
            // re-render the AI Assist message stream empty.
            assistView.prompts = [];
            assistView.dataBind();
        } catch {
            // dataBind is unavailable in some older builds; skip silently
            // — the controller-level state was already reset above, so
            // any subsequent render paths still behave correctly even if
            // Syncfusion refuses to re-render.
        }
        // Start Over is an explicit return to the empty state. Restore both
        // visibility mechanisms because the cleared-status message is a
        // non-final response and Issue 2 intentionally hides suggestions
        // for non-final responses.
        const suggestions: HTMLElement | null = this.view
            ? this.view.querySelector('.e-suggestions') as HTMLElement | null
            : null;
        if (suggestions) {
            suggestions.hidden = false;
            suggestions.style.display = '';
        }
    }

    private forgetConversationMemory(): void {
        this.requirements.clear();
        this.history = [];
    }

    private isCurrent(token: number): boolean {
        return !this.destroyed && token === this.requestSeq;
    }

    private cancelActiveRequest(): void {
        if (this.activeController) {
            this.abortRequest(this.activeController, 'cancelled');
            this.activeController = null;
        }
    }

    private abortRequest(controller: AbortController, cause: 'timeout' | 'cancelled'): void {
        if (controller.signal && controller.signal.aborted) {
            return;
        }
        this.abortCauses.set(controller, cause);
        const reason: Error = new Error(cause === 'timeout' ? 'The AI request timed out.' : 'The AI request was cancelled.');
        reason.name = cause === 'timeout' ? 'TimeoutError' : 'AbortError';
        // `abort(reason)` keeps the cause on `signal.reason`; older browsers ignore the argument.
        (controller as unknown as { abort: (reason?: unknown) => void }).abort(reason);
    }

    private renderThinking(label: string): void {
        const host: HTMLElement | null = this.ensureQuestionHost();
        if (host) {
            host.textContent = '';
        }
        if (!this.assistView) {
            return;
        }
        const html: string = label + '…';
        // Thinking / loading status is a transient in-progress reply, not a
        // final assistant response. Pass `false` so Syncfusion suppresses the
        // per-response Copy / Like / Dislike toolbar until the assistant
        // actually completes a response.
        this.safeAddPromptResponse(html, false);
    }

    private showStatus(message: string, isFinalUpdate: boolean = false): void {
        this.safeAddPromptResponse(message, isFinalUpdate);
    }

    private createButton(container: HTMLElement, text: string, className: string, action: () => void): void {
        const host: HTMLButtonElement = document.createElement('button');
        host.className = className;
        // Attached before instantiation: an EJ2 component initialised while
        // detached measures zero.
        container.appendChild(host);
        new Button({
            cssClass: className + ' e-flat',
            content: text
        }).appendTo(host);
        host.addEventListener('click', action);
    }

    private asRecord(value: unknown): Record<string, unknown> {
        return value !== null && typeof value === 'object' && !Array.isArray(value)
            ? value as Record<string, unknown> : {};
    }

    /**
     * Turns an unknown rejection into display text. Walks Error.message,
     * aiError envelopes, nested `{ error: { message } }` provider bodies, and
     * validation-message arrays so the UI never shows "[object Object]".
     *
     * @param {unknown} error - The thrown value.
     * @returns {string} A non-empty human-readable message.
     */
    private describeError(error: unknown): string {
        const text: string = this.errorText(error, 0);
        return text && text !== '[object Object]' ? text : 'Unknown error';
    }

    private errorText(error: unknown, depth: number): string {
        if (depth > 4 || error === undefined || error === null) {
            return '';
        }
        if (typeof error === 'string' || typeof error === 'number' || typeof error === 'boolean') {
            return String(error);
        }
        if (error instanceof Error && error.message && error.message !== '[object Object]') {
            return error.message;
        }
        if (Array.isArray(error)) {
            return error
                .map((item: unknown) => this.errorText(item, depth + 1))
                .filter((item: string) => !!item)
                .join(' ');
        }
        if (typeof error !== 'object') {
            return '';
        }
        const record: Record<string, unknown> = error as Record<string, unknown>;
        const direct: string = this.scalarText(record.message);
        if (direct) {
            return direct;
        }
        const nested: string = this.errorText(record.error, depth + 1)
            || this.errorText(record.details, depth + 1)
            || this.errorText(record.cause, depth + 1)
            || this.errorText(record.messages, depth + 1);
        if (nested) {
            return nested;
        }
        try {
            const json: string = JSON.stringify(error);
            return json && json !== '{}' ? json : '';
        } catch {
            return '';
        }
    }

    private scalarText(value: unknown): string {
        if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
            const text: string = String(value);
            return text && text !== '[object Object]' ? text : '';
        }
        return '';
    }

    private toggleView(container: HTMLElement): void {
        if (!this.assistView) {
            this.openView(container);
            return;
        }
        const root: HTMLElement = this.assistView.getRootElement();
        root.style.display = root.style.display === 'none' ? '' : 'none';
        if (root.style.display === 'none' && this.floatingButton) {
            this.floatingButton.element.focus();
        } else {
            root.focus();
        }
    }

    private defaultPromptSuggestions(): string[] {
        return [
            'Create an approval workflow',
            'Build a notification workflow for new requests',
            'Set up a scheduled daily summary'
        ];
    }
}
