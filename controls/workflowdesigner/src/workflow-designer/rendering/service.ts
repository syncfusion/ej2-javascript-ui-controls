/**
 * ServiceLocator
 *
 * Lightweight service registry shared by the Workflow Designer shell and its
 * rendering submodules, mirroring the Diagram component's service pattern.
 * The main component registers its services (localization) once in
 * `preRender`; submodules resolve them through `getService` instead of each
 * constructing their own instances or carrying duplicate fallback defaults.
 *
 * @hidden
 * @private
 */
export class ServiceLocator {

    private services: { [x: string]: Object } = {};

    /**
     * Registers a service by name.
     *
     * @param {string} name - The service name.
     * @param {T} type - The service instance.
     * @returns {void}
     * @private
     */
    public register<T>(name: string, type: T): void {
        this.services[`${name}`] = type;
    }

    /**
     * Retrieves a service by name.
     *
     * @param {string} name - The service name.
     * @returns {T} The registered service.
     * @private
     */
    public getService<T>(name: string): T {
        return <T>this.services[`${name}`];
    }
}
