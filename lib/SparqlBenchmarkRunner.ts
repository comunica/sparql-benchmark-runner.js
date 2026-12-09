import { createHash, type Hash } from 'node:crypto';
import type * as RDF from '@rdfjs/types';
import { SparqlEndpointFetcher } from 'fetch-sparql-endpoint';
import { termToString } from 'rdf-string';
import type { IQuerySetMetadata } from './QueryLoader';
import type { IAggregateResult, IResult, IResultMetadata, IRunResult } from './Result';
import type { IResultAggregator } from './ResultAggregator';
import { ResultAggregatorComunica } from './ResultAggregatorComunica';

// The number of consecutive equal reads of the counters, spread over the settle time, after which they are settled
const COUNTERS_SETTLE_POLLS = 5;
// The number of reads after which counters that keep changing are taken as they are
const COUNTERS_SETTLE_MAX_POLLS = 300;

/**
 * Executes query sets against a SPARQL endpoint.
 */
export class SparqlBenchmarkRunner {
  protected readonly endpoint: string;
  protected readonly endpointUpCheck: string;
  protected readonly timeout?: number;
  protected readonly requestDelay?: number;
  protected readonly replication: number;
  protected readonly warmup: number;
  protected readonly querySets: Record<string, string[]>;
  protected readonly querySetsMetadata?: Record<string, IQuerySetMetadata>;
  protected readonly bindingsHashAlgorithm: string;
  protected readonly logger?: (message: string) => void;
  protected readonly resultAggregator: IResultAggregator;
  protected readonly availabilityCheckTimeout: number;
  protected readonly invalidateCacheBetweenSetExecutions: boolean;
  protected readonly recoveryQuery?: string;
  protected readonly recordTimestamps: RecordedTimestamps;
  protected readonly countersUrl?: string;
  protected readonly countersSettleTime: number;
  public readonly endpointFetcher: SparqlEndpointFetcher;
  protected queryAbortController: AbortController | undefined;
  protected recoveryNeeded = false;
  protected countersSettled?: Record<string, number>;

  public constructor(options: ISparqlBenchmarkRunnerArgs) {
    this.logger = options.logger;
    this.resultAggregator = options.resultAggregator ?? new ResultAggregatorComunica();
    this.endpoint = options.endpoint;
    this.endpointUpCheck = options.endpointUpCheck ?? options.endpoint;
    this.querySets = options.querySets;
    this.querySetsMetadata = options.querySetsMetadata;
    this.replication = options.replication;
    this.warmup = options.warmup;
    this.timeout = options.timeout;
    this.requestDelay = options.requestDelay;
    this.bindingsHashAlgorithm = 'md5';
    this.availabilityCheckTimeout = options.availabilityCheckTimeout ?? 10_000;
    this.invalidateCacheBetweenSetExecutions = options.invalidateCacheBetweenSetExecutions ?? false;
    this.recoveryQuery = options.recoveryQuery;
    this.recordTimestamps = options.recordTimestamps ?? 'all';
    this.countersUrl = options.countersUrl;
    this.countersSettleTime = options.countersSettleTime ?? 1_000;
    this.endpointFetcher = new SparqlEndpointFetcher({
      additionalUrlParams: options.additionalUrlParams,
      timeout: options.timeout,
      fetch: (input, init) => this.fetchAbortable(input, init),
    });
  }

  /**
   * Fetch that aborts requests on query timeout.
   * @param input The request input.
   * @param init The request options.
   */
  protected fetchAbortable(input: Request | string, init?: RequestInit): Promise<Response> {
    const controller = this.queryAbortController;
    if (controller) {
      init?.signal?.addEventListener('abort', () => controller.abort());
      init = { ...init, signal: controller.signal };
    }
    return fetch(input, init);
  }

  /**
   * Once the endpoint is live,
   * execute all query sets against the SPARQL endpoint.
   * Afterwards, all results are collected and averaged.
   */
  public async run(options: IRunOptions = {}): Promise<IAggregateResult[]> {
    const result = await this.runWithRawResults(options);
    return result.aggregateResults;
  }

  /**
   * Runs the queries and return aggregated and raw results
   */
  public async runWithRawResults(options: IRunOptions = {}): Promise<IRunResult> {
    // Execute queries in warmup
    if (this.warmup > 0) {
      await this.executeAllQueries(this.warmup, true, options.onQuery);
    }

    // Execute queries
    if (options.onStart) {
      await options.onStart();
    }

    const results = await this.executeAllQueries(this.replication, false, options.onQuery);

    if (options.onStop) {
      await options.onStop();
    }

    const aggregateResults = this.resultAggregator.aggregateResults(results);

    return {
      aggregateResults,
      rawResults: results,
    };
  }

  /**
   * Executes all queries from the runner's query sets, outputting the results.
   * @param replication The number of executions per individual query.
   * @param warmup Whether the executions are intended for warmup purposes only.
   * @param onQuery Callback for when a query is about to be executed.
   * @returns The query results, unless warmup is specified.
   */
  public async executeAllQueries(
    replication: number,
    warmup: boolean,
    onQuery?: (queryString: string) => Promise<void>,
  ): Promise<IResult[]> {
    const totalQuerySets = Object.keys(this.querySets).length;
    const totalQueries = Object.values(this.querySets).map(qs => qs.length).reduce((acc, qsl) => acc + qsl);
    const startTime = Date.now();

    if (warmup) {
      this.log(`Warming up by executing ${totalQuerySets} query sets, containing ${totalQueries} queries, for ${replication} rounds`);
    } else {
      this.log(`Executing ${totalQuerySets} query sets, containing ${totalQueries} queries, with replication of ${replication}`);
    }

    let finishedExecutions = 0;
    const totalExecutions = (totalQueries * replication).toString();
    const results: IResult[] = [];

    for (const [ name, queryStrings ] of Object.entries(this.querySets)) {
      for (let i = 0; i < replication; i++) {
        for (const [ id, queryString ] of queryStrings.entries()) {
          this.log(`Execute: ${(++finishedExecutions).toString().padStart(totalExecutions.length, ' ')} / ${totalExecutions} <${name}#${id}>`);

          await this.waitForEndpoint();
          if (this.recoveryNeeded) {
            await this.waitForRecovery();
          }

          if (this.requestDelay) {
            await this.sleep(this.requestDelay);
          }
          if (onQuery) {
            await onQuery(queryString);
          }

          const countersBefore = this.countersUrl && !warmup ?
            await this.readCountersSettled(this.countersSettled) :
            undefined;
          let result = await this.executeQuery(name, id.toString(), queryString);
          if (countersBefore) {
            this.countersSettled = await this.readCountersSettled();
            result.counters = Object.fromEntries(Object.entries(this.countersSettled)
              .map(([ key, value ]) => [ key, value - (countersBefore[key] ?? 0) ]));
          }
          this.recoveryNeeded = Boolean(this.recoveryQuery && result.error);

          const querySetMetadata = this.querySetsMetadata?.[name];
          const queryMetadata = querySetMetadata?.[id];
          if (queryMetadata) {
            result = { ...result, ...queryMetadata };
          }
          if (!warmup) {
            results.push(result);
          }
          if (this.requestDelay) {
            await this.sleep(this.requestDelay);
          }
        }

        // Trigger the worker restart after completing the query set execution
        if (this.invalidateCacheBetweenSetExecutions) {
          this.log(`Sending cache invalidation signal to trigger worker restart.`);
          try {
            const invalidationHeaders = new Headers();
            invalidationHeaders.set('x-comunica-refresh-cache', 'true');
            await fetch(this.endpoint, {
              method: 'GET',
              headers: invalidationHeaders,
            });
          } catch {
            // Suppress error: The server terminates the connection forcefully during shutdown.
          }
        }
      }
    }

    this.log(`${warmup ? 'Warmup' : 'Executions'} done in ${Math.round((Date.now() - startTime) / 60_000)} minutes`);

    return results;
  }

  /**
   * Executes a single query against the endpoint.
   * @param name The query set name.
   * @param id The query index within the query set.
   * @param queryString The SPARQL query string.
   * @returns The query result.
   */
  public async executeQuery(name: string, id: string, queryString: string): Promise<IResult> {
    let timeoutHandle: NodeJS.Timeout | undefined;
    const bindingsStrings: string[] = [];
    const hrstart = process.hrtime();

    const result: IResult = {
      name,
      id,
      hash: '',
      results: 0,
      time: 0,
      timestamps: [],
    };

    this.queryAbortController = new AbortController();
    const timeoutPromise = new Promise<void>((resolve, reject) => {
      if (this.timeout) {
        // When timeout is not set, this promise will never reject or resolve
        timeoutHandle = setTimeout(() => {
          // Close the connection, so that the endpoint can stop evaluating the query
          this.queryAbortController?.abort();
          reject(new Error(`Query timed out after ${Math.round(this.timeout! / 1_000)} seconds client-side`));
        }, this.timeout);
      }
    });

    const queryPromise = new Promise<void>((resolve, reject) => {
      this.endpointFetcher.fetchBindings(this.endpoint, queryString)
        .then(bindingsStream => bindingsStream
          .on('metadata', (metadata: IResultMetadata) => {
            for (const [ key, value ] of Object.entries(metadata)) {
              // eslint-disable-next-line ts/no-unsafe-assignment
              result[key] = value;
            }
          })
          .on('data', (bindings: Record<string, RDF.Term>) => {
            if (this.recordTimestamps === 'all' || (this.recordTimestamps === 'first' && result.results === 0)) {
              result.timestamps.push(Math.round(this.countTime(hrstart)));
            }
            result.results++;
            bindingsStrings.push(this.bindingsToString(bindings));
          })
          .on('end', resolve).on('error', reject)).catch(reject);
    });

    try {
      await Promise.race([ queryPromise, timeoutPromise ]);
    } catch (error: unknown) {
      result.error = <Error>error;
      this.log(`${result.error.name}: ${result.error.message}`);
    }

    clearTimeout(timeoutHandle);
    this.queryAbortController = undefined;
    result.time = Math.round(this.countTime(hrstart));

    const bindingsHash: Hash = createHash(this.bindingsHashAlgorithm, { encoding: 'utf-8' });
    for (const bindingsString of bindingsStrings.sort((bindA, bindB) => bindA.localeCompare(bindB))) {
      bindingsHash.update(bindingsString);
    }
    result.hash = bindingsHash.digest('hex');

    return result;
  }

  public attachMetadataToResults(results: IResult[], metadatas?: IQuerySetMetadata): IResult[] {
    return results.map((result, i) => {
      const metadata = metadatas?.[i];
      return metadata ? { ...result, ...metadata } : { ...result };
    });
  }

  /**
   * Convert result bindings to string, while ensuring that the keys
   * are always serialized in the same order through sorting.
   */
  public bindingsToString(bindings: Record<string, RDF.Term>): string {
    const bindingsToSerialize: Record<string, string> = Object.fromEntries(Object.entries(bindings)
      .sort(([ keyA ], [ keyB ]) => keyA.localeCompare(keyB))
      .map(([ key, term ]) => [ key, termToString(term) ]));
    return JSON.stringify(bindingsToSerialize);
  }

  /**
   * Based on a hrtime start, obtain the duration.
   * @param hrstart process.hrtime
   */
  public countTime(hrstart: [number, number]): number {
    const hrend = process.hrtime(hrstart);
    return hrend[0] * 1_000 + hrend[1] / 1_000_000;
  }

  /**
   * Check if the SPARQL endpoint is available.
   */
  public async endpointAvailable(): Promise<boolean> {
    let timeoutHandle: NodeJS.Timeout | undefined;
    const promiseTimeout = new Promise<boolean>((resolve) => {
      timeoutHandle = setTimeout(() => resolve(false), this.availabilityCheckTimeout);
    });
    const promiseFetch = new Promise<boolean>((resolve) => {
      fetch(this.endpointUpCheck, {
        method: 'GET',
      }).then(respose => resolve(respose.ok)).catch(() => resolve(false));
    });
    const available = await Promise.race([ promiseTimeout, promiseFetch ]);
    clearTimeout(timeoutHandle);
    return available;
  }

  /**
   * Wait until the SPARQL endpoint is available.
   */
  public async waitForEndpoint(): Promise<void> {
    const hrstart = process.hrtime();
    const elapsed = (): number => Math.round(this.countTime(hrstart) / 1_000);
    while (!await this.endpointAvailable()) {
      await this.sleep(1_000);
      this.log(`Endpoint not available yet, waited for ${elapsed()} seconds...`);
    }
    const seconds = elapsed();
    if (seconds > 0) {
      this.log(`Endpoint available after ${seconds} seconds`);
    }
  }

  /**
   * Wait until the endpoint answers the recovery query.
   * This is done after a failed query, as endpoints may still be busy with it, or may restart and reload their data,
   * which should not be counted in the execution time of the next query.
   */
  public async waitForRecovery(): Promise<void> {
    const hrstart = process.hrtime();
    for (;;) {
      try {
        const [ , , stream ] = await this.endpointFetcher
          .fetchRawStream(this.endpoint, this.recoveryQuery!, 'application/sparql-results+json');
        await new Promise((resolve, reject) => stream.on('error', reject).on('end', resolve).resume());
        break;
      } catch (error: unknown) {
        this.log(`Recovery query failed, retrying: ${(<Error> error).message}`);
        await this.sleep(1_000);
      }
    }
    this.log(`Endpoint recovered after ${Math.round(this.countTime(hrstart) / 1_000)} seconds`);
  }

  /**
   * Read the counters at the counters URL.
   */
  public async readCounters(): Promise<Record<string, number>> {
    const response = await fetch(this.countersUrl!);
    if (!response.ok) {
      throw new Error(`Could not read the counters at ${this.countersUrl}: HTTP status ${response.status}`);
    }
    return <Record<string, number>> await response.json();
  }

  /**
   * Read the counters once they have not changed for the settle time,
   * so that requests that outlive a query, such as those that the endpoint aborts, count for that query.
   * @param settled Counters that settled before, which need no waiting if they are unchanged.
   */
  public async readCountersSettled(settled?: Record<string, number>): Promise<Record<string, number>> {
    let counters = await this.readCounters();
    if (settled && this.countersEqual(counters, settled)) {
      return counters;
    }
    let equalPolls = 0;
    for (let poll = 0; equalPolls < COUNTERS_SETTLE_POLLS; poll++) {
      if (poll === COUNTERS_SETTLE_MAX_POLLS) {
        this.log(`Counters did not settle after ${Math.round(poll * this.countersSettleTime / COUNTERS_SETTLE_POLLS / 1_000)} seconds`);
        break;
      }
      await this.sleep(this.countersSettleTime / COUNTERS_SETTLE_POLLS);
      const next = await this.readCounters();
      if (this.countersEqual(next, counters)) {
        equalPolls++;
      } else {
        counters = next;
        equalPolls = 0;
      }
    }
    return counters;
  }

  /**
   * Check if two sets of counters are equal.
   * @param countersA Counters.
   * @param countersB Counters.
   */
  public countersEqual(countersA: Record<string, number>, countersB: Record<string, number>): boolean {
    const keys = Object.keys(countersA);
    return keys.length === Object.keys(countersB).length && keys.every(key => countersA[key] === countersB[key]);
  }

  /**
   * Sleep for a given amount of time.
   * @param durationMs A duration in milliseconds.
   */
  public async sleep(durationMs: number): Promise<void> {
    return new Promise<void>(resolve => setTimeout(resolve, durationMs));
  }

  /**
   * Log a message.
   * @param message Message to log.
   */
  public log(message: string): void {
    return this.logger?.call(this.logger, message);
  }
}

export interface ISparqlBenchmarkRunnerArgs {
  /**
   * URL of the SPARQL endpoint to send queries to.
   */
  endpoint: string;
  /**
   * URL that will be checked in a loop until it gives a 200 response, before executing queries.
   */
  endpointUpCheck?: string;
  /**
   * Mapping of query set name to an array of SPARQL query strings in this set.
   */
  querySets: Record<string, string[]>;
  /**
   * Mapping of query set name to array of JSON metadata objects
   */
  querySetsMetadata?: Record<string, IQuerySetMetadata>;
  /**
   * Number of replication runs.
   */
  replication: number;
  /**
   * Number of warmup runs.
   */
  warmup: number;
  /**
   * Destination for log messages.
   * @param message Message to log.
   */
  logger?: (message: string) => void;
  /**
   * Query result aggregator, used to average the results across replications.
   */
  resultAggregator?: IResultAggregator;
  /**
   * Additional URL parameters that must be sent to the endpoint.
   */
  additionalUrlParams?: URLSearchParams;
  /**
   * A timeout for query execution in milliseconds.
   *
   * If the timeout is reached, the query request will NOT be aborted.
   * Instead, the query is assumed to have silently failed.
   *
   * This timeout is only supposed to be used as a fallback to an endpoint-driven timeout.
   */
  timeout?: number;
  /**
   * A timeout in milliseconds for checking whether the SPARQL endpoint is up.
   */
  availabilityCheckTimeout?: number;
  /**
   * If the engine should reset the cache between executions
   */
  invalidateCacheBetweenSetExecutions?: boolean;
  /**
   * The delay between subsequent requests sent to the server.
   */
  requestDelay?: number;
  /**
   * A SELECT or ASK query that is sent after a failed query (such as a timeout),
   * and that must succeed before the next query is executed.
   * This avoids counting the time an endpoint needs to recover from the failure in the next query,
   * for example when it restarts and reloads its data.
   */
  recoveryQuery?: string;
  /**
   * Which result timestamps to record for each query execution:
   * of every result (`all`, the default), of the first result only (`first`), or none (`none`).
   * One timestamp per result takes much memory and output for queries with millions of results.
   */
  recordTimestamps?: RecordedTimestamps;
  /**
   * URL of a JSON object of numeric counters, such as the bytes that a proxy between the endpoint and its sources
   * passed on, which is read before and after each query execution, but not in warmup.
   * The difference of each counter is added to the result of the execution, in its counters.
   */
  countersUrl?: string;
  /**
   * The time in milliseconds that the counters must stay unchanged before and after a query execution,
   * so that they include requests that outlive a query, which defaults to 1 second.
   */
  countersSettleTime?: number;
}

export interface IRunOptions {
  /**
   * A listener for when the actual query executions have started.
   */
  onStart?: () => Promise<void>;
  /**
   * A listener for when the actual query executions have stopped.
   */
  onStop?: () => Promise<void>;
  /**
   * A listener for when a query is about to be executed.
   * @param queryString A query string.
   */
  onQuery?: (queryString: string) => Promise<void>;
}

/**
 * Which result timestamps a query execution records.
 */
export type RecordedTimestamps = 'all' | 'first' | 'none';
