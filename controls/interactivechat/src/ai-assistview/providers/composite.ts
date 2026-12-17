/**
 * Several providers in one view (AIAssistView `providers`): one transport that routes every call to the provider of the
 * selected model. Internal; AIAssistView creates it when `providers` is not empty.
 */
import {
    Transport, TransportHandlers, RunHandle, ApprovalDecision, ApprovalDetails, PlanDecision,
    UiSubmission, Localizer, TransportError
} from '../core/transport';
import {
    RunRequest, Config, ModelInfo, Connector, Skill, Info, QuestionAnswer, RunSettings,
    AaspEvent, HistoryEntry
} from '../core/types';

/** One entry of the AIAssistView `providers` property. */
export interface ProviderEntry {
    /** Id of the provider; models name it in `providerId`. */
    id: string;
    /** The provider (any transport, for example `new OpenAIProvider({ url })`). */
    provider: Transport;
}

/** Where the composite reads the state of the view. */
export interface CompositeTransportOptions {
    /**
     * Id of the selected model (uploads, `checkConnection`, `supportedCapabilities` and calls without a recorded run,
     * message or connector go to its provider). Read at the time of the call.
     */
    selectedModel?: () => string;
    /** Models of the picker (their `providerId` routes them). Read at the time of the call. */
    models?: () => ModelInfo[];
}

/** Every capability, for a provider without `supportedCapabilities`. */
const ALL_CAPABILITIES: string[] = ['webSearch', 'imageGeneration', 'mcpServers'];

/** Optional `Transport` methods: the composite has one only when at least one provider has it. */
const OPTIONAL_METHODS: string[] = [
    'sendActionResult', 'answerQuestion', 'decidePlan', 'submitUi', 'decideDiff', 'restoreCheckpoint', 'steer', 'acceptsSteering',
    'decideProposal', 'getConfig', 'upload', 'removeUpload', 'sendFeedback', 'setPermission', 'setConnectorEnabled', 'connect',
    'resume', 'checkConnection', 'setLocalizer', 'supportedCapabilities', 'setSettings'
];

/** An attached file and its id at each provider it was uploaded to. */
interface CompositeFile {
    file: File;
    ids: { [providerId: string]: string };
    pending: { [providerId: string]: Promise<void> };
}

/**
 * Transport over several providers. The request goes to the provider of `request.model`: the model's `providerId` when it
 * names a provider, else the first provider whose `getConfig()` lists the id (`id` or `apiId`), else the first provider.
 * Later calls follow the run, the message or the connector to the provider that has it.
 */
export class CompositeTransport implements Transport {
    private entries: ProviderEntry[];
    private o: CompositeTransportOptions;
    private modelOwner: { [modelId: string]: string } = {};
    private connectorOwner: { [connectorId: string]: string } = {};
    private configs: { [providerId: string]: Config } = {};
    private defaultModel: string = '';
    private runOwner: { [runId: string]: string } = {};
    /** Runs that ended (finished, failed or closed); their owners are dropped when the next run starts. */
    private endedRuns: string[] = [];
    private messageOwner: { [messageId: string]: string } = {};
    private checkpointOwner: { [checkpointId: string]: string } = {};
    private files: { [fileId: string]: CompositeFile } = {};

    constructor(entries: ProviderEntry[], options?: CompositeTransportOptions) {
        this.entries = (entries || []).filter((e: ProviderEntry): boolean => !!(e && e.provider));
        this.o = options || {};
        // The runtime checks optional methods by presence: leave out the ones no provider has.
        for (const name of OPTIONAL_METHODS) {
            if (!this.entries.some((e: ProviderEntry): boolean =>
                typeof (e.provider as unknown as { [key: string]: unknown })[name as string] === 'function')) {
                (this as unknown as { [key: string]: unknown })[name as string] = undefined;
            }
        }
    }

    // ------------------------------------------------------------------ routing

    /**
     * Provider entry by id.
     *
     * @param {string} id - Provider id.
     * @returns {ProviderEntry} Entry, or null.
     */
    private entry(id: string): ProviderEntry {
        return this.entries.filter((e: ProviderEntry): boolean => e.id === id)[0] || null;
    }

    /**
     * Provider of a model: its `providerId` when that names a provider, else the first provider that listed the id (or the
     * model's `apiId`), else the first provider.
     *
     * @param {string} modelId - Model id (empty: the default model).
     * @returns {ProviderEntry} Entry.
     */
    public ownerOf(modelId: string): ProviderEntry {
        const id: string = modelId || this.defaultModel;
        const info: ModelInfo = ((this.o.models ? this.o.models() : null) || [])
            .filter((m: ModelInfo): boolean => !!m && m.id === id)[0];
        const named: ProviderEntry = info && info.providerId ? this.entry(info.providerId) : null;
        if (named) {
            return named;
        }
        const listed: string = this.modelOwner[id as string] || (info && info.apiId ? this.modelOwner[info.apiId] : undefined);
        return (listed && this.entry(listed)) || this.entries[0] || null;
    }

    /**
     * Provider of the selected model.
     *
     * @returns {ProviderEntry} Entry.
     */
    private selected(): ProviderEntry {
        return this.ownerOf(this.o.selectedModel ? this.o.selectedModel() : '');
    }

    /**
     * Provider recorded for an id, else the provider of the selected model.
     *
     * @param {Object} map - Recorded owners.
     * @param {string} id - Run, message, checkpoint or connector id.
     * @returns {ProviderEntry} Entry.
     */
    private recorded(map: { [id: string]: string }, id: string): ProviderEntry {
        const owner: string = map[id as string];
        return (owner && this.entry(owner)) || this.selected();
    }

    /**
     * Provider recorded for a run (null when the run is unknown).
     *
     * @param {string} runId - Run id.
     * @returns {Transport} Provider.
     */
    private runProvider(runId: string): Transport {
        const error: ProviderEntry = this.runOwner[runId as string] ? this.entry(this.runOwner[runId as string]) : null;
        return error ? error.provider : null;
    }

    // ------------------------------------------------------------------ configuration

    /**
     * Configuration of every provider, merged in `providers` order: models tagged with `providerId` (a model id listed by
     * an earlier provider is left out, with an error in the console), connectors, skills and agents concatenated (an id
     * already listed is left out), the first default model and, for other settings, the first provider that gives them.
     * A provider whose `getConfig()` rejects is skipped (error in the console).
     *
     * @returns {Promise<Config>} Configuration.
     */
    public getConfig(): Promise<Config> {
        const loads: Promise<Config>[] = this.entries.map((e: ProviderEntry): Promise<Config> => {
            if (!e.provider.getConfig) {
                return Promise.resolve(null);
            }
            let part: Promise<Config>;
            try {
                part = e.provider.getConfig();
            } catch (err) {
                part = Promise.reject(err);
            }
            return Promise.resolve(part).then((c: Config): Config => c || {}, (err: Error): Config => {
                console.error('AIAssistView: the configuration of provider "' + e.id + '" could not be loaded; it is skipped. ' +
                    (err && err.message ? err.message : String(err)));
                return undefined;
            });
        });
        return Promise.all(loads).then((list: Config[]): Config => {
            const asked: number = list.filter((c: Config): boolean => c !== null).length;
            if (asked && !list.some((c: Config): boolean => !!c)) {
                throw new Error('No provider configuration could be loaded.');
            }
            return this.merge(list);
        });
    }

    /**
     * Merges the configurations of the providers (in `providers` order) and records who listed each model and connector.
     *
     * @param {Config[]} list - Configuration per provider (null or undefined: none).
     * @returns {Config} Merged configuration.
     */
    private merge(list: Config[]): Config {
        const out: Config = {};
        // Other settings: the first provider that gives one wins.
        for (let index: number = list.length - 1; index >= 0; index--) {
            if (list[index as number]) {
                Object.assign(out, list[index as number]);
            }
        }
        const models: ModelInfo[] = [];
        const connectors: Connector[] = [];
        const skills: Skill[] = [];
        const agents: Info[] = [];
        const modelOwner: { [id: string]: string } = {};
        const listedBy: { [id: string]: string } = {};
        const connectorOwner: { [id: string]: string } = {};
        const configs: { [id: string]: Config } = {};
        let defaultModel: string = '';
        this.entries.forEach((e: ProviderEntry, index: number): void => {
            const child: Config = list[index as number];
            if (!child) {
                return;
            }
            configs[e.id] = child;
            for (const node of child.models || []) {
                if (!node || !node.id) {
                    continue;
                }
                if (listedBy[node.id]) {
                    // Ids are never rewritten (saved preferences name them): the later model is left out.
                    console.error('AIAssistView: model id "' + node.id + '" of provider "' + e.id + '" is already listed by provider "' +
                        listedBy[node.id] + '"; it is left out of the model list.');
                    continue;
                }
                listedBy[node.id] = e.id;
                models.push(Object.assign({}, node, { providerId: e.id }));
                for (const key of [node.id, node.apiId]) {
                    if (key && !modelOwner[key as string]) {
                        modelOwner[key as string] = e.id;
                    }
                }
            }
            for (const x of child.connectors || []) {
                if (x && !connectorOwner[x.id]) {
                    connectorOwner[x.id] = e.id;
                    connectors.push(x);
                }
            }
            for (const state of child.skills || []) {
                if (state && !skills.some((k: Skill): boolean => k.id === state.id)) {
                    skills.push(state);
                }
            }
            for (const item of child.agents || []) {
                if (item && !agents.some((k: Info): boolean => k.id === item.id)) {
                    agents.push(item);
                }
            }
            if (!defaultModel && child.defaultModel) {
                defaultModel = child.defaultModel;
            }
        });
        this.modelOwner = modelOwner;
        this.connectorOwner = connectorOwner;
        this.configs = configs;
        this.defaultModel = defaultModel;
        delete out.models;
        delete out.connectors;
        delete out.skills;
        delete out.agents;
        delete out.defaultModel;
        if (models.length) {
            out.models = models;
        }
        if (defaultModel) {
            out.defaultModel = defaultModel;
        }
        if (connectors.length) {
            out.connectors = connectors;
        }
        if (skills.length) {
            out.skills = skills;
        }
        if (agents.length) {
            out.agents = agents;
        }
        return out;
    }

    // ------------------------------------------------------------------ runs

    public start(request: RunRequest, handlers: TransportHandlers): RunHandle {
        const error2: ProviderEntry = this.ownerOf(request.model);
        if (request.assistantMessageId) {
            this.messageOwner[request.assistantMessageId] = error2.id;
        }
        let handle: RunHandle = null;
        let aborted: boolean = false;
        const wrapped: TransportHandlers = this.track(error2, handlers);
        const go: (r: RunRequest) => void = (r: RunRequest): void => {
            if (!aborted) {
                handle = error2.provider.start(r, wrapped);
            }
        };
        const ready: RunRequest | Promise<RunRequest> = this.prepare(request, error2);
        if (typeof (ready as Promise<RunRequest>).then === 'function') {
            (ready as Promise<RunRequest>).then(go, (err: Error): void => {
                if (!aborted) {
                    handlers.onError({ code: 'upload_failed', message: err && err.message ? err.message : String(err), retryable: false });
                    handlers.onClose();
                }
            });
        } else {
            go(ready as RunRequest);
        }
        return {
            abort: (): void => {
                aborted = true;
                if (handle) {
                    handle.abort();
                }
            }
        };
    }

    /**
     * Handlers that record the run id and checkpoints of a provider's run before passing the events on, and mark the run
     * ended when it finishes, fails or closes (not on a lost connection, which may be resumed).
     *
     * @param {ProviderEntry} e - Provider of the run.
     * @param {TransportHandlers} handlers - Handlers of the runtime.
     * @param {string} knownRunId - Run id when it is known already (`resume`).
     * @returns {TransportHandlers} Handlers.
     */
    private track(e: ProviderEntry, handlers: TransportHandlers, knownRunId?: string): TransportHandlers {
        let runId: string = knownRunId || null;
        // A lost connection may be resumed (`resume` needs the owner); any other end of the run marks it ended.
        let lost: boolean = false;
        const forget: () => void = (): void => {
            if (runId !== null && this.endedRuns.indexOf(runId) < 0) {
                this.endedRuns.push(runId);
            }
        };
        return {
            onEvent: (ev: AaspEvent): void => {
                const data2: { [key: string]: unknown } = (ev && ev.data) || {};
                if (ev && ev.event === 'run.started' && data2.runId) {
                    runId = String(data2.runId);
                    this.dropEndedRuns();
                    this.runOwner[runId as string] = e.id;
                    if (data2.messageId) {
                        this.messageOwner[String(data2.messageId)] = e.id;
                    }
                } else if (ev && ev.event === 'checkpoint' && data2.checkpointId) {
                    this.checkpointOwner[String(data2.checkpointId)] = e.id;
                }
                handlers.onEvent(ev);
            },
            onError: (err: TransportError): void => {
                lost = !!err && err.code === 'connection_lost';
                handlers.onError(err);
                if (!lost) {
                    forget();
                }
            },
            onClose: (): void => {
                handlers.onClose();
                if (!lost) {
                    forget();
                }
            }
        };
    }

    /**
     * Forgets the owners of runs that ended. They are kept until the next run starts, so Stop still reaches a provider that
     * asks for follow-up suggestions after its answer finished.
     *
     * @returns {void}
     */
    private dropEndedRuns(): void {
        for (const id of this.endedRuns) {
            delete this.runOwner[id as string];
        }
        this.endedRuns = [];
    }

    public cancel(runId: string): void {
        const part: Transport = this.runProvider(runId);
        if (part) {
            part.cancel(runId);
        }
        delete this.runOwner[runId as string];
    }

    public approve(runId: string, toolCallId: string, decision: ApprovalDecision, details?: ApprovalDetails): void {
        const part2: Transport = this.runProvider(runId);
        if (part2) {
            part2.approve(runId, toolCallId, decision, details);
        }
    }

    public sendActionResult(runId: string, actionCallId: string, result: unknown): void {
        const part3: Transport = this.runProvider(runId);
        if (part3 && part3.sendActionResult) {
            part3.sendActionResult(runId, actionCallId, result);
        }
    }

    public answerQuestion(runId: string, questionId: string, answer: QuestionAnswer | null): void {
        const part4: Transport = this.runProvider(runId);
        if (part4 && part4.answerQuestion) {
            part4.answerQuestion(runId, questionId, answer);
        }
    }

    public decidePlan(runId: string, planId: string, decision: PlanDecision): void {
        const part5: Transport = this.runProvider(runId);
        if (part5 && part5.decidePlan) {
            part5.decidePlan(runId, planId, decision);
        }
    }

    public submitUi(runId: string, uiId: string, submission: UiSubmission): void {
        const part6: Transport = this.runProvider(runId);
        if (part6 && part6.submitUi) {
            part6.submitUi(runId, uiId, submission);
        }
    }

    public steer(runId: string, text: string): boolean {
        const part7: Transport = this.runProvider(runId);
        return !!(part7 && part7.steer) && part7.steer(runId, text);
    }

    public acceptsSteering(runId: string): boolean {
        const part8: Transport = this.runProvider(runId);
        if (!part8) {
            return false;
        }
        if (part8.acceptsSteering) {
            return part8.acceptsSteering(runId);
        }
        // Without the method the provider's configuration says it (as for a single transport).
        const child: Config = this.configs[this.runOwner[runId as string]];
        return !!part8.steer && !!(child && child.features && child.features.steering);
    }

    public decideProposal(runId: string, proposalId: string, accept: boolean): void {
        const part9: Transport = this.runProvider(runId);
        if (part9 && part9.decideProposal) {
            part9.decideProposal(runId, proposalId, accept);
        }
    }

    public resume(runId: string, lastEventId: number, handlers: TransportHandlers): RunHandle {
        const error: ProviderEntry = this.runOwner[runId as string] ? this.entry(this.runOwner[runId as string]) : null;
        if (error && error.provider.resume) {
            return error.provider.resume(runId, lastEventId, this.track(error, handlers, runId));
        }
        handlers.onError({ code: 'connection_lost', message: 'The provider of this response cannot resume it.', retryable: false });
        return { abort: (): void => undefined };
    }

    // ------------------------------------------------------------------ messages and connectors

    public decideDiff(diffId: string, accept: boolean, messageId: string): void {
        const error2: ProviderEntry = this.recorded(this.messageOwner, messageId);
        if (error2 && error2.provider.decideDiff) {
            error2.provider.decideDiff(diffId, accept, messageId);
        }
    }

    public restoreCheckpoint(checkpointId: string): Promise<void> {
        const error3: ProviderEntry = this.recorded(this.checkpointOwner, checkpointId);
        return error3 && error3.provider.restoreCheckpoint ? error3.provider.restoreCheckpoint(checkpointId) : Promise.resolve();
    }

    public sendFeedback(messageId: string, value: string | null, reasons: string[], comment: string): void {
        const error4: ProviderEntry = this.recorded(this.messageOwner, messageId);
        if (error4 && error4.provider.sendFeedback) {
            error4.provider.sendFeedback(messageId, value, reasons, comment);
        }
    }

    public setPermission(connectorId: string, toolId: string, permission: string): void {
        const error5: ProviderEntry = this.recorded(this.connectorOwner, connectorId);
        if (error5 && error5.provider.setPermission) {
            error5.provider.setPermission(connectorId, toolId, permission);
        }
    }

    public setConnectorEnabled(connectorId: string, enabled: boolean): void {
        const error6: ProviderEntry = this.recorded(this.connectorOwner, connectorId);
        if (error6 && error6.provider.setConnectorEnabled) {
            error6.provider.setConnectorEnabled(connectorId, enabled);
        }
    }

    public connect(connectorId: string): Promise<{ authorizationUrl?: string }> {
        const error7: ProviderEntry = this.recorded(this.connectorOwner, connectorId);
        return error7 && error7.provider.connect ? error7.provider.connect(connectorId) : Promise.resolve({});
    }

    // ------------------------------------------------------------------ uploads

    /**
     * Uploads a file to the provider of the selected model (or, when it has no `upload`, the first provider that has one)
     * and keeps the `File`, so it can be uploaded again when the request goes to another provider.
     *
     * @param {File} file - Attached file.
     * @returns {Promise<Object>} File id and thumbnail of that provider.
     */
    public upload(file: File): Promise<{ fileId: string; thumbnailUrl?: string }> {
        const state: ProviderEntry = this.selected();
        const e: ProviderEntry = state && state.provider.upload ? state :
            this.entries.filter((x: ProviderEntry): boolean => !!x.provider.upload)[0];
        return e.provider.upload(file).then((r: { fileId: string; thumbnailUrl?: string }): { fileId: string; thumbnailUrl?: string } => {
            if (r && r.fileId) {
                const ids: { [providerId: string]: string } = {};
                ids[e.id] = r.fileId;
                this.files[r.fileId] = { file: file, ids: ids, pending: {} };
            }
            return r;
        });
    }

    public removeUpload(fileId: string): void {
        const flag: CompositeFile = this.files[fileId as string];
        if (!flag) {
            const state2: ProviderEntry = this.selected();
            if (state2 && state2.provider.removeUpload) {
                state2.provider.removeUpload(fileId);
            }
            return;
        }
        // The file is kept under its id at every provider it went to: drop each of them.
        for (const key of Object.keys(this.files)) {
            if (this.files[key as string] === flag) {
                delete this.files[key as string];
            }
        }
        for (const id of Object.keys(flag.ids)) {
            const error: ProviderEntry = this.entry(id);
            if (error && error.provider.removeUpload) {
                error.provider.removeUpload(flag.ids[id as string]);
            }
        }
    }

    /**
     * The request with the file ids of its provider: files uploaded to another provider are uploaded to this one first.
     *
     * @param {RunRequest} req - Request.
     * @param {ProviderEntry} e - Provider of the request.
     * @returns {*} The request (synchronously when no upload is needed), or a promise of it.
     */
    private prepare(req: RunRequest, e: ProviderEntry): RunRequest | Promise<RunRequest> {
        let ids: string[] = ((req.userMessage && req.userMessage.attachedFiles) || []).slice();
        for (const host of req.history || []) {
            ids = ids.concat(host.attachedFiles || []);
        }
        const missing: string[] = !e.provider.upload ? [] : ids.filter((id: string, i: number): boolean =>
            ids.indexOf(id) === i && !!this.files[id as string] && this.files[id as string].ids[e.id] === undefined);
        if (!missing.length) {
            return this.withIds(req, e);
        }
        return Promise.all(missing.map((id: string): Promise<void> => this.uploadTo(e, this.files[id as string])))
            .then((): RunRequest => this.withIds(req, e));
    }

    /**
     * Uploads a kept file to one more provider (once, also when two requests ask at the same time).
     *
     * @param {ProviderEntry} e - Provider.
     * @param {CompositeFile} f - Kept file.
     * @returns {Promise<void>} Done.
     */
    private uploadTo(e: ProviderEntry, f: CompositeFile): Promise<void> {
        if (!f.pending[e.id]) {
            f.pending[e.id] = e.provider.upload(f.file).then((r: { fileId: string }): void => {
                f.ids[e.id] = r && r.fileId ? r.fileId : '';
                if (r && r.fileId && !this.files[r.fileId]) {
                    this.files[r.fileId] = f;
                }
            }, (err: Error): void => {
                delete f.pending[e.id];
                throw err;
            });
        }
        return f.pending[e.id];
    }

    /**
     * The request with each kept file id replaced by the id of that file at the provider (unchanged when none differs).
     *
     * @param {RunRequest} req - Request.
     * @param {ProviderEntry} e - Provider.
     * @returns {RunRequest} Request.
     */
    private withIds(req: RunRequest, e: ProviderEntry): RunRequest {
        let changed: boolean = false;
        const map: (list: string[]) => string[] = (list: string[]): string[] => {
            if (!list) {
                return list;
            }
            return list.map((id: string): string => {
                const flag2: CompositeFile = this.files[id as string];
                const own: string = flag2 ? flag2.ids[e.id] : undefined;
                if (own && own !== id) {
                    changed = true;
                    return own;
                }
                return id;
            });
        };
        const attachments: string[] = map(req.userMessage ? req.userMessage.attachedFiles : null);
        const history: HistoryEntry[] = req.history ? req.history.map((h: HistoryEntry): HistoryEntry =>
            h.attachedFiles ? Object.assign({}, h, { attachedFiles: map(h.attachedFiles) }) : h) : req.history;
        if (!changed) {
            return req;
        }
        const out: RunRequest = Object.assign({}, req, { history: history });
        if (req.userMessage) {
            out.userMessage = Object.assign({}, req.userMessage, { attachedFiles: attachments });
        }
        return out;
    }

    // ------------------------------------------------------------------ view

    public checkConnection(): Promise<boolean> {
        const error: ProviderEntry = this.selected();
        return error && error.provider.checkConnection ? error.provider.checkConnection() : Promise.resolve(true);
    }

    public setLocalizer(t: Localizer): void {
        for (const error2 of this.entries) {
            if (error2.provider.setLocalizer) {
                error2.provider.setLocalizer(t);
            }
        }
    }

    public setSettings(settings: RunSettings): void {
        for (const error3 of this.entries) {
            if (error3.provider.setSettings) {
                error3.provider.setSettings(settings);
            }
        }
    }

    /**
     * Drops the kept files and the recorded owners (AIAssistView calls it when it is destroyed or rebuilt). Uploaded files
     * stay at the providers.
     *
     * @returns {void}
     */
    public dispose(): void {
        this.files = {};
        this.runOwner = {};
        this.endedRuns = [];
        this.messageOwner = {};
        this.checkpointOwner = {};
    }

    /**
     * Capabilities of the provider of the selected model (every capability when it has no `supportedCapabilities`).
     *
     * @returns {string[]} Capabilities.
     */
    public supportedCapabilities(): string[] {
        const error4: ProviderEntry = this.selected();
        return error4 && error4.provider.supportedCapabilities ? error4.provider.supportedCapabilities() || [] : ALL_CAPABILITIES.slice();
    }
}
