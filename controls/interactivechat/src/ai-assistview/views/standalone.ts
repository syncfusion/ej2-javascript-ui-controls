/**
 * Views without AIAssistView: `createAssistContext` provides the services the views need (strings, toasts,
 * dialogs, panels, markdown hydration) for a runtime you create, and `mount` keeps a view in step with the runtime.
 * ```typescript
 * const runtime = new AssistRuntime({ transport: new AnthropicProvider({ url: '/ai/anthropic' }) });
 * const ctx = createAssistContext({ runtime: runtime, root: document.getElementById('chat') });
 * const thread = mount(ctx, new ThreadView(ctx, ctx.menu));
 * ctx.root.appendChild(thread.element);
 * runtime.init();
 * ```
 */
import { createElement } from '@syncfusion/ej2-base';
import { Runtime } from '../core/runtime';
import { RuntimeState, MessageNode, Source, Info, FilePart } from '../core/types';
import { ContextUsage } from '../core/usage';
import { AGENT_DEFAULT_STRINGS } from '../core/strings';
import { formatMessage } from '../core/i18n';
import { MarkdownHydrator, Loaders } from '../dom/hydrate';
import { copyText } from '../dom/util';
import { Context, ViewOptions, ToastAction, CanvasRequest } from './context';
import { Menu } from './menu';
import { Announcer, Toaster, Dialogs, Drawers, Popovers, createTooltips } from './overlays';

/** View flags of a view when no AIAssistView resolves them (the AIAssistView defaults). */
export const AGENT_DEFAULT_VIEW_OPTIONS: ViewOptions = {
    layout: 'Full', assistantName: 'Assistant', assistantIcon: '', userName: '', userInitials: '', userSubtitle: '', userIcon: '', showAvatars: true, showReasoning: true,
    showToolCalls: true, showInlineCitations: true, showSuggestions: true, showResponseDetails: true, showContextUsage: true,
    showFeedback: true, showDisclaimer: true, showSidebar: true, showHeader: true, showExportMenu: true, showTemporaryChat: true,
    autoHideActionBar: true, redactSensitiveData: true, confirmExternalLinks: true, enableAttachments: true, enableDictation: true, placeholder: 'Ask anything...', toolbarPosition: 'Bottom',
    disclaimer: '', compact: false, trustedDomains: [], dictationLang: 'en-US', allowCustomConnectors: false, allowQueue: true,
    allowArgumentEditing: true, allowBranching: true, enableVoiceMode: false, showPlanProgress: true, showCheckpoints: false,
    enablePermissionMode: false, enableAgentMode: false
};

export interface ContextOptions {
    /** Runtime that holds the conversations and talks to the provider. */
    runtime: Runtime;
    /** Element that hosts the views; it receives the AIAssistView theme classes. */
    root: HTMLElement;
    /** View flags that differ from `DEFAULT_VIEW_OPTIONS`. */
    view?: Partial<ViewOptions>;
    /** Culture for numbers, dates and plurals (default: the browser language). */
    locale?: string;
    /** Strings that replace the English defaults (keys of `DEFAULT_STRINGS`). */
    strings?: { [key: string]: string };
    /** Loaders for KaTeX and Mermaid (as `AIAssistView.libraryLoaders`). */
    libraryLoaders?: Loaders;
    /** Right-to-left layout. */
    enableRtl?: boolean;
    /** `Light` (default), `Dark` or `System`. */
    colorScheme?: string;
    /** Replaces individual services, for example `{ openLink: (url) => router.navigate(url) }`. */
    services?: Partial<Context>;
}

/** Context of standalone views, with the shared menu and a `destroy` for the services it created. */
export interface StandaloneContext extends Context {
    /** Shared floating menu that ThreadView, ComposerView and ShellView take. */
    menu: Menu;
    /** Removes the portal, toasts, dialogs, panels and tooltips. */
    destroy: () => void;
    /** Source of the context-window usage shown by the context popover; `mount` sets it from a ComposerView. */
    usageSource: () => ContextUsage;
}

/**
 * Creates the services the views need, for a runtime you own.
 *
 * @param {ContextOptions} o - Runtime, host element and options.
 * @returns {StandaloneContext} Context for ThreadView, ComposerView, ShellView and ConnectorsView.
 */
export function createAgentContext(o: ContextOptions): StandaloneContext {
    const root: HTMLElement = o.root;
    const scheme: string = (o.colorScheme || 'Light').toLowerCase();
    root.classList.add('e-aiassistview', 'e-assist-root');
    root.setAttribute('data-assist-color-scheme', scheme);
    if (o.enableRtl) {
        root.setAttribute('dir', 'rtl');
    }
    const portal: HTMLElement = createElement('div');
    portal.className = 'e-aiassistview e-assist-root e-assist-portal';
    portal.setAttribute('data-assist-color-scheme', scheme);
    portal.setAttribute('dir', o.enableRtl ? 'rtl' : 'ltr');
    document.body.appendChild(portal);
    const locale: string = o.locale || (typeof navigator !== 'undefined' ? navigator.language : 'en');
    const strings: { [key: string]: string } = o.strings || {};
    const t: (key: string, args?: { [key: string]: string | number }) => string =
        (key: string, args?: { [key: string]: string | number }): string =>
            formatMessage(strings[key as string] || AGENT_DEFAULT_STRINGS[key as string] || key, args, locale);
    // Popups outside the host (portal, dialogs, toasts, tooltips) get the scheme, the direction and, under an
    // `.e-dark-mode` ancestor of the host, the dark-host class (read when each popup opens).
    const decorate: (el: HTMLElement) => void = (el: HTMLElement): void => {
        el.classList.add('e-assist-root');
        el.setAttribute('data-assist-color-scheme', scheme);
        el.setAttribute('dir', o.enableRtl ? 'rtl' : 'ltr');
        el.classList[root.closest('.e-dark-mode') ? 'add' : 'remove']('e-assist-dark-host');
    };
    decorate(portal);
    // The portal follows an `.e-dark-mode` class added to (or removed from) the host or an ancestor after creation.
    // The observer of the root's own window (a root inside an iframe belongs to that document).
    const win: Window = root.ownerDocument && root.ownerDocument.defaultView || window;
    const MO: typeof MutationObserver = (win as { MutationObserver?: typeof MutationObserver }).MutationObserver;
    const darkObserver: MutationObserver = MO ? new MO((): void => decorate(portal)) : null;
    for (let element: HTMLElement = root; element && darkObserver; element = element.parentElement) {
        darkObserver.observe(element, { attributes: true, attributeFilter: ['class'] });
    }
    const themeKey: () => string = (): string => {
        const dark: boolean = scheme === 'dark' || (scheme !== 'light' && (!!root.closest('.e-dark-mode') ||
            (scheme === 'system' && !!window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches)));
        return getComputedStyle(root).getPropertyValue('--e-assist-primary-color').trim() + ':' + (dark ? 'dark' : 'light');
    };
    const announcer: Announcer = new Announcer(root);
    const hydrator: MarkdownHydrator = new MarkdownHydrator(t, o.libraryLoaders || {}, themeKey, (): HTMLElement => root);
    const view: ViewOptions = Object.assign({}, AGENT_DEFAULT_VIEW_OPTIONS, o.view || {});
    const menu: Menu = new Menu(portal);
    const toaster: Toaster = new Toaster(portal, announcer, decorate);
    let dialogs: Dialogs = null;
    let drawers: Drawers = null;
    let popovers: Popovers = null;
    const ctx: StandaloneContext = {
        runtime: o.runtime, t: t, locale: locale, root: root, portal: portal, hydrator: hydrator, menu: menu,
        view: (): ViewOptions => view,
        rtl: (): boolean => !!o.enableRtl,
        toast: (m: string, kind?: 'ok' | 'err' | '', action?: ToastAction): void => toaster.show(m, kind || '', action),
        announce: (text: string, alert?: boolean): void => announcer.say(text, alert),
        copy: (text: string, toastText?: string): Promise<boolean> => copyText(text).then((ok: boolean): boolean => {
            if (!ok) {
                toaster.show(t('toast.clipboardBlocked'), 'err');
            } else if (toastText) {
                toaster.show(toastText, 'ok');
            }
            return ok;
        }),
        openLink: (url: string): void => dialogs.openLink(url),
        openSources: (m: MessageNode, hl?: number): void => drawers.openSources(m, hl),
        openCanvas: (r: CanvasRequest): void => drawers.openCanvas(r),
        openImage: (src: string, alt: string): void => dialogs.openImage(src, alt),
        openFilePreview: (file: FilePart): void => drawers.openFilePreview(file),
        openSearch: (): void => dialogs.openSearch(),
        openShortcuts: (): void => dialogs.openShortcuts(),
        confirmDeleteAll: (): void => dialogs.confirmDeleteAll((): void => o.runtime.threads.deleteAll()),
        setView: (): void => undefined,
        speak: (): void => undefined,
        showCitation: (b: HTMLElement, s: Source): void => popovers.showCitation(b, s),
        hideCitation: (): void => popovers.hideCitation(),
        showStat: (a: HTMLElement, kind: 'usage' | 'context', id?: string, pin?: boolean): void => popovers.showStat(a, kind, id, !!pin),
        hideStat: (): void => popovers.hideStat(),
        customItems: (): [] => [],
        toolbarWidth: (): string => '100%',
        customItemClick: (): boolean => true,
        renderTemplate: (): boolean => false,
        toolTemplate: (): boolean => false,
        uiTemplate: (): boolean => false,
        agent: (id: string): Info => (o.runtime.getState().config.agents || []).filter((a: Info): boolean => a.id === id)[0] ||
            { id: id, name: id },
        fork: (messageId: string): void => {
            o.runtime.threads.fork(messageId, t('branch.title', { title: o.runtime.threadTitle() }));
        },
        now: (): number => Date.now(),
        beginFork: (messageId: string): boolean => o.runtime.threads.beginFork(messageId),
        cancelFork: (): void => o.runtime.threads.cancelFork(),
        openBranches: (): void => dialogs.openBranches(),
        startVoice: (): void => undefined,
        trigger: (name: string, args: Object): void => o.runtime.emit(name, args as { [key: string]: unknown }),
        panelHost: (): HTMLElement => root,
        decorate: decorate,
        destroy: (): void => undefined,
        usageSource: (): ContextUsage => null
    };
    Object.keys(o.services || {}).forEach((k: string): void => {
        (ctx as unknown as { [key: string]: unknown })[k as string] = (o.services as { [key: string]: unknown })[k as string];
    });
    dialogs = new Dialogs(ctx, (): void => { o.runtime.threads.create(); });
    drawers = new Drawers(ctx);
    popovers = new Popovers(ctx, (): ContextUsage => ctx.usageSource());
    const tooltips: { destroy: () => void }[] = [createTooltips(root, decorate), createTooltips(portal, decorate)];
    ctx.destroy = (): void => {
        if (darkObserver) {
            darkObserver.disconnect();
        }
        tooltips.forEach((x: { destroy: () => void }): void => x.destroy());
        [popovers, drawers, dialogs, toaster, menu, hydrator].forEach((x: { destroy?: () => void }): void => {
            if (x && x.destroy) {
                x.destroy();
            }
        });
        if (portal.parentNode) {
            portal.parentNode.removeChild(portal);
        }
    };
    return ctx;
}

/** A view that renders runtime state (ThreadView, ComposerView, ShellView). */
export interface StatefulView {
    readonly element: HTMLElement;
    update(state: RuntimeState): void;
    destroy(): void;
}

/**
 * Keeps a view in step with the runtime (one update per animation frame) and renders it once.
 *
 * @param {Context} ctx - Context from `createAssistContext`.
 * @param {StatefulView} view - ThreadView, ComposerView or ShellView.
 * @returns {StatefulView} The view; its `destroy` also stops the updates.
 */
export function mountAgentView<T extends StatefulView>(ctx: Context, view: T): T {
    let pending: boolean = false;
    const schedule: () => void = (): void => {
        if (pending) {
            return;
        }
        pending = true;
        requestAnimationFrame((): void => {
            pending = false;
            view.update(ctx.runtime.getState());
        });
    };
    const unsubscribe: () => void = ctx.runtime.subscribe(schedule);
    const destroy: () => void = view.destroy.bind(view);
    view.destroy = (): void => {
        unsubscribe();
        destroy();
    };
    view.update(ctx.runtime.getState());
    // A ComposerView (or a ThreadView that owns one) feeds the context-usage popover of a standalone context.
    type UsageOwner = { usage?: () => ContextUsage };
    const composer: UsageOwner = (view as unknown as { composer?: UsageOwner }).composer || (view as unknown as UsageOwner);
    if (composer && typeof composer.usage === 'function' && (ctx as StandaloneContext).usageSource) {
        (ctx as StandaloneContext).usageSource = (): ContextUsage => composer.usage();
    }
    return view;
}
