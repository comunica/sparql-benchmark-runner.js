import { Readable } from 'node:stream';
import type * as RDF from '@rdfjs/types';
import * as fetchSparqlEndpoint from 'fetch-sparql-endpoint';
import { DataFactory } from 'rdf-data-factory';
import type { IAggregateResult, IResult } from '../lib/Result';
import { SparqlBenchmarkRunner } from '../lib/SparqlBenchmarkRunner';

const streamifyArray = require('streamify-array');

const DF = new DataFactory();

const fetcher = <fetchSparqlEndpoint.SparqlEndpointFetcher> <unknown> {
  fetchBindings: () => Promise.resolve(streamifyArray([])),
  fetchRawStream: () => Promise.resolve([ 'application/sparql-results+json', undefined, streamifyArray([]) ]),
};

jest.mock<typeof fetchSparqlEndpoint>('fetch-sparql-endpoint', () => (<typeof fetchSparqlEndpoint> <unknown> {
  SparqlEndpointFetcher: jest.fn().mockImplementation(() => fetcher),
}));

describe('SparqlBenchmarkRunner', () => {
  let runner: SparqlBenchmarkRunner;
  let timer: number;

  const logger: (message: string) => void = jest.fn();
  const endpoint = 'http://localhost:4000/sparql';
  const replication = 2;
  const warmup = 1;
  const requestDelay = 1_000;
  const querySets: Record<string, string[]> = {
    a: [ 'Q1', 'Q2' ],
    b: [ 'Q3', 'Q4' ],
  };

  // The empty result hash, that should be returned every time no results are produced
  const emptyResultHash = 'd41d8cd98f00b204e9800998ecf8427e';
  const mockedResultHash = 'a1c1cffcb47a30b77b9a1be0d6882b82';
  const mockedResult: Record<string, RDF.Term>[] = [
    { a: DF.namedNode('ex:a') },
    { b: DF.namedNode('ex:b') },
    { c: DF.namedNode('ex:c') },
  ];

  beforeAll(() => {
    jest.useFakeTimers();
  });

  beforeEach(() => {
    timer = 0;
    runner = new SparqlBenchmarkRunner({
      endpoint,
      querySets,
      replication,
      warmup,
      logger,
      // The timeout is set here to lower than default 10 seconds, or the tests will take forever
      availabilityCheckTimeout: 1_000,
    });
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(<Response>({ ok: true }));
    jest.spyOn(fetcher, 'fetchBindings').mockImplementation(async() => streamifyArray([ ...mockedResult ]));
    jest.spyOn(process, 'hrtime').mockImplementation(() => [ 0, timer++ * 1_000_000 ]);
  });

  afterEach(() => {
    jest.clearAllMocks();
    jest.clearAllTimers();
  });

  afterAll(() => {
    jest.useRealTimers();
  });

  describe('run', () => {
    it('runs the whole query set', async() => {
      runner = new SparqlBenchmarkRunner({
        endpoint,
        querySets,
        replication,
        warmup,
        logger,
        // The timeout is set here to lower than default 10 seconds, or the tests will take forever
        availabilityCheckTimeout: 1_000,
      });

      const results = await runner.run();
      const resultsRaw = await runner.runWithRawResults();

      const expectedResults: IAggregateResult[] = [
        {
          name: 'a',
          id: '0',
          failures: 0,
          replication,
          hash: mockedResultHash,
          results: 3,
          resultsMax: 3,
          resultsMin: 3,
          time: 41,
          timeMax: 48,
          timeMin: 34,
          timeStd: 7,
          timestamps: [ 38, 39, 40 ],
          timestampsMax: [ 45, 46, 47 ],
          timestampsMin: [ 31, 32, 33 ],
          timestampsStd: [ 7, 7, 7 ],
          timestampsAll: [
            [ 31, 32, 33 ],
            [ 45, 46, 47 ],
          ],
          times: [ 34, 48 ],
        },
        {
          name: 'a',
          id: '1',
          failures: 0,
          replication,
          time: 48,
          timeMax: 55,
          timeMin: 41,
          timeStd: 7,
          results: 3,
          resultsMax: 3,
          resultsMin: 3,
          hash: mockedResultHash,
          timestamps: [ 45, 46, 47 ],
          timestampsMax: [ 52, 53, 54 ],
          timestampsMin: [ 38, 39, 40 ],
          timestampsAll: [
            [ 38, 39, 40 ],
            [ 52, 53, 54 ],
          ],
          timestampsStd: [ 7, 7, 7 ],
          times: [ 41, 55 ],
        },
        {
          name: 'b',
          id: '0',
          failures: 0,
          replication,
          time: 69,
          timeMax: 76,
          timeMin: 62,
          timeStd: 7,
          results: 3,
          resultsMax: 3,
          resultsMin: 3,
          hash: mockedResultHash,
          timestamps: [ 66, 67, 68 ],
          timestampsMax: [ 73, 74, 75 ],
          timestampsMin: [ 59, 60, 61 ],
          timestampsAll: [
            [ 59, 60, 61 ],
            [ 73, 74, 75 ],
          ],
          timestampsStd: [ 7, 7, 7 ],
          times: [ 62, 76 ],
        },
        {
          name: 'b',
          id: '1',
          failures: 0,
          replication,
          hash: mockedResultHash,
          results: 3,
          resultsMax: 3,
          resultsMin: 3,
          time: 76,
          timeMax: 83,
          timeMin: 69,
          timeStd: 7,
          timestamps: [ 73, 74, 75 ],
          timestampsMax: [ 80, 81, 82 ],
          timestampsMin: [ 66, 67, 68 ],
          timestampsAll: [
            [ 66, 67, 68 ],
            [ 80, 81, 82 ],
          ],
          timestampsStd: [ 7, 7, 7 ],
          times: [ 69, 83 ],
        },
      ];

      // Calls: (warmup + replication) * queryset size * 2 (accounting for both test executions)
      const expectedCalls = Object.values(querySets).flatMap(qs => qs).length * (replication + warmup) * 2;
      expect(fetcher.fetchBindings).toHaveBeenCalledTimes(expectedCalls);
      expect(fetch).toHaveBeenCalledTimes(expectedCalls);

      // Validate run()
      expect(Array.isArray(results)).toBe(true);
      expect((<{ rawResults?: any }><unknown>results).rawResults).toBeUndefined();
      expect(results).toEqual(expectedResults);

      // Validate runWithRawResults() structure and lengths
      expect(resultsRaw).toHaveProperty('aggregateResults');
      expect(resultsRaw).toHaveProperty('rawResults');
      expect(Array.isArray(resultsRaw.aggregateResults)).toBe(true);
      expect(Array.isArray(resultsRaw.rawResults)).toBe(true);
      expect(resultsRaw.aggregateResults).toHaveLength(expectedResults.length);
      expect(resultsRaw.rawResults).toHaveLength(Object.values(querySets).flatMap(qs => qs).length * replication);
    });

    it('waits until endpoint is up', async() => {
      // Simulate offline endpoint
      jest.spyOn(globalThis, 'fetch').mockResolvedValue(<Response>{ ok: false });

      // Start running
      const resolved = jest.fn();
      runner.run().then(resolved, () => {
        // Ignore errors
      });

      // Run a couple of check iterations
      expect(fetch).toHaveBeenCalledTimes(1);
      expect(fetcher.fetchBindings).not.toHaveBeenCalled();
      await jest.runOnlyPendingTimersAsync();
      expect(fetch).toHaveBeenCalledTimes(2);
      expect(fetcher.fetchBindings).not.toHaveBeenCalled();
      await jest.runOnlyPendingTimersAsync();
      expect(fetch).toHaveBeenCalledTimes(3);
      expect(fetcher.fetchBindings).not.toHaveBeenCalled();

      // Expect no results yet
      expect(resolved).not.toHaveBeenCalled();

      // Restore endpoint
      jest.spyOn(globalThis, 'fetch').mockResolvedValue(<Response>{ ok: true });
      await jest.runOnlyPendingTimersAsync();

      // Expect results
      const expectedCalls = Object.values(querySets).flatMap(qs => qs).length * (replication + warmup);
      expect(fetcher.fetchBindings).toHaveBeenCalledTimes(expectedCalls);
      expect(fetch).toHaveBeenCalledTimes(3 + expectedCalls);
      expect(resolved).toHaveBeenCalledTimes(1);
    });

    it('runs the whole query set and invokes listeners', async() => {
      const onStart = jest.fn();
      const onStop = jest.fn();
      const onQuery = jest.fn();
      await runner.run({ onStart, onStop, onQuery });
      expect(onStart).toHaveBeenCalledTimes(1);
      expect(onStop).toHaveBeenCalledTimes(1);
      expect(onQuery).toHaveBeenCalledTimes(12);
      expect(onQuery).toHaveBeenCalledWith('Q1');
    });
  });

  describe('executeAllQueries', () => {
    it('handles valid queries', async() => {
      const results = await runner.executeAllQueries(replication, false);
      const expectedCalls = replication * Object.values(querySets).flatMap(qs => qs).length;
      const expectedResults: IResult[] = [
        {
          time: 6,
          id: '0',
          name: 'a',
          results: 3,
          hash: mockedResultHash,
          timestamps: [ 3, 4, 5 ],
        },
        {
          time: 13,
          id: '1',
          name: 'a',
          results: 3,
          hash: mockedResultHash,
          timestamps: [ 10, 11, 12 ],
        },
        {
          time: 20,
          id: '0',
          name: 'a',
          results: 3,
          hash: mockedResultHash,
          timestamps: [ 17, 18, 19 ],
        },
        {
          time: 27,
          id: '1',
          name: 'a',
          results: 3,
          hash: mockedResultHash,
          timestamps: [ 24, 25, 26 ],
        },
        {
          time: 34,
          id: '0',
          name: 'b',
          results: 3,
          hash: mockedResultHash,
          timestamps: [ 31, 32, 33 ],
        },
        {
          time: 41,
          id: '1',
          name: 'b',
          results: 3,
          hash: mockedResultHash,
          timestamps: [ 38, 39, 40 ],
        },
        {
          time: 48,
          id: '0',
          name: 'b',
          results: 3,
          hash: mockedResultHash,
          timestamps: [ 45, 46, 47 ],
        },
        {
          time: 55,
          id: '1',
          name: 'b',
          results: 3,
          hash: mockedResultHash,
          timestamps: [ 52, 53, 54 ],
        },
      ];

      expect(fetcher.fetchBindings).toHaveBeenCalledTimes(expectedCalls);
      expect(fetch).toHaveBeenCalledTimes(expectedCalls);

      for (const query of Object.values(querySets).flatMap(qs => qs)) {
        expect(fetcher.fetchBindings).toHaveBeenCalledWith(endpoint, query);
      }

      expect(results).toEqual(expectedResults);
    });

    it('handles valid queries with metadata', async() => {
      runner = new SparqlBenchmarkRunner({
        endpoint,
        querySets,
        querySetsMetadata: {
          a: [
            {
              template: 'template-a',
              sequenceElement: { template: 'template-a', position: 0 },
            },
          ],
        },
        replication,
        warmup,
        logger,
      });
      jest.spyOn(fetcher, 'fetchBindings').mockImplementation(async() => {
        const stream = streamifyArray([ ...mockedResult ]);
        stream.on('newListener', () => {
          stream.emit('metadata', { httpRequests: timer * 2 });
        });
        return stream;
      });

      const results = await runner.executeAllQueries(replication, false);
      const expectedCalls = replication * Object.values(querySets).flatMap(qs => qs).length;
      const expectedResults: IResult[] = [
        {
          time: 6,
          id: '0',
          name: 'a',
          results: 3,
          hash: mockedResultHash,
          timestamps: [ 3, 4, 5 ],
          httpRequests: 6,
          template: 'template-a',
          sequenceElement: { template: 'template-a', position: 0 },
        },
        {
          time: 13,
          id: '1',
          name: 'a',
          results: 3,
          hash: mockedResultHash,
          timestamps: [ 10, 11, 12 ],
          httpRequests: 20,
        },
        {
          time: 20,
          id: '0',
          name: 'a',
          results: 3,
          hash: mockedResultHash,
          timestamps: [ 17, 18, 19 ],
          httpRequests: 34,
          template: 'template-a',
          sequenceElement: { template: 'template-a', position: 0 },
        },
        {
          time: 27,
          id: '1',
          name: 'a',
          results: 3,
          hash: mockedResultHash,
          timestamps: [ 24, 25, 26 ],
          httpRequests: 48,
        },
        {
          time: 34,
          id: '0',
          name: 'b',
          results: 3,
          hash: mockedResultHash,
          timestamps: [ 31, 32, 33 ],
          httpRequests: 62,
        },
        {
          time: 41,
          id: '1',
          name: 'b',
          results: 3,
          hash: mockedResultHash,
          timestamps: [ 38, 39, 40 ],
          httpRequests: 76,
        },
        {
          time: 48,
          id: '0',
          name: 'b',
          results: 3,
          hash: mockedResultHash,
          timestamps: [ 45, 46, 47 ],
          httpRequests: 90,
        },
        {
          time: 55,
          id: '1',
          name: 'b',
          results: 3,
          hash: mockedResultHash,
          timestamps: [ 52, 53, 54 ],
          httpRequests: 104,
        },
      ];

      expect(fetcher.fetchBindings).toHaveBeenCalledTimes(expectedCalls);
      expect(fetch).toHaveBeenCalledTimes(expectedCalls);

      for (const query of Object.values(querySets).flatMap(qs => qs)) {
        expect(fetcher.fetchBindings).toHaveBeenCalledWith(endpoint, query);
      }

      expect(results).toEqual(expectedResults);
    });

    it('handles partial query metadata', async() => {
      runner = new SparqlBenchmarkRunner({
        endpoint,
        querySets,
        querySetsMetadata: {
          a: [
            {
              template: 'template-a',
              sequenceElement: { template: 'template-a', position: 0 },
            },
          ],
        },
        replication,
        warmup,
        logger,
      });

      const results = await runner.executeAllQueries(replication, false);

      expect(results[0]).toMatchObject({
        name: 'a',
        id: '0',
        template: 'template-a',
        sequenceElement: { template: 'template-a', position: 0 },
      });
      expect(results[1]).toMatchObject({
        name: 'a',
        id: '1',
      });
      expect(results[1]).not.toHaveProperty('template');
      expect(results[4]).toMatchObject({
        name: 'b',
        id: '0',
      });
      expect(results[4]).not.toHaveProperty('template');
    });

    it('sends cache invalidation requests only when enabled', async() => {
      runner = new SparqlBenchmarkRunner({
        endpoint,
        querySets,
        replication,
        warmup,
        logger,
        invalidateCacheBetweenSetExecutions: true,
      });

      await runner.executeAllQueries(replication, false);

      const queryExecutions = replication * Object.values(querySets).flatMap(qs => qs).length;
      const invalidateExecutions = replication * Object.keys(querySets).length;
      expect(fetch).toHaveBeenCalledTimes(queryExecutions + invalidateExecutions);
      const lastCall = jest.mocked(fetch).mock.calls.at(-1);
      expect(lastCall?.[0]).toBe(endpoint);
      expect(lastCall?.[1]).toMatchObject({ method: 'GET' });
      expect(lastCall?.[1]?.headers).toBeInstanceOf(Headers);
      expect((<Headers> lastCall?.[1]?.headers).get('x-comunica-refresh-cache')).toBe('true');
    });

    it('handles valid queries when a timeout is configured', async() => {
      runner = new SparqlBenchmarkRunner({
        endpoint,
        querySets,
        replication,
        warmup,
        timeout: 10_000,
        logger,
      });

      const results = await runner.executeAllQueries(replication, false);
      const expectedCalls = replication * Object.values(querySets).flatMap(qs => qs).length;
      const expectedResults: IResult[] = [
        {
          time: 6,
          id: '0',
          name: 'a',
          results: 3,
          hash: mockedResultHash,
          timestamps: [ 3, 4, 5 ],
        },
        {
          time: 13,
          id: '1',
          name: 'a',
          results: 3,
          hash: mockedResultHash,
          timestamps: [ 10, 11, 12 ],
        },
        {
          time: 20,
          id: '0',
          name: 'a',
          results: 3,
          hash: mockedResultHash,
          timestamps: [ 17, 18, 19 ],
        },
        {
          time: 27,
          id: '1',
          name: 'a',
          results: 3,
          hash: mockedResultHash,
          timestamps: [ 24, 25, 26 ],
        },
        {
          time: 34,
          id: '0',
          name: 'b',
          results: 3,
          hash: mockedResultHash,
          timestamps: [ 31, 32, 33 ],
        },
        {
          time: 41,
          id: '1',
          name: 'b',
          results: 3,
          hash: mockedResultHash,
          timestamps: [ 38, 39, 40 ],
        },
        {
          time: 48,
          id: '0',
          name: 'b',
          results: 3,
          hash: mockedResultHash,
          timestamps: [ 45, 46, 47 ],
        },
        {
          time: 55,
          id: '1',
          name: 'b',
          results: 3,
          hash: mockedResultHash,
          timestamps: [ 52, 53, 54 ],
        },
      ];

      expect(fetcher.fetchBindings).toHaveBeenCalledTimes(expectedCalls);
      expect(fetch).toHaveBeenCalledTimes(expectedCalls);

      for (const query of Object.values(querySets).flatMap(qs => qs)) {
        expect(fetcher.fetchBindings).toHaveBeenCalledWith(endpoint, query);
      }

      expect(results).toEqual(expectedResults);
    });

    it('handles valid queries when a request delay is configured', async() => {
      runner = new SparqlBenchmarkRunner({
        endpoint,
        querySets,
        replication,
        warmup,
        requestDelay,
        logger,
      });

      jest.spyOn(runner, 'sleep').mockResolvedValue();

      const results = await runner.executeAllQueries(replication, false);
      const expectedCalls = replication * Object.values(querySets).flatMap(qs => qs).length;
      const expectedResults: IResult[] = [
        {
          time: 6,
          id: '0',
          name: 'a',
          results: 3,
          hash: mockedResultHash,
          timestamps: [ 3, 4, 5 ],
        },
        {
          time: 13,
          id: '1',
          name: 'a',
          results: 3,
          hash: mockedResultHash,
          timestamps: [ 10, 11, 12 ],
        },
        {
          time: 20,
          id: '0',
          name: 'a',
          results: 3,
          hash: mockedResultHash,
          timestamps: [ 17, 18, 19 ],
        },
        {
          time: 27,
          id: '1',
          name: 'a',
          results: 3,
          hash: mockedResultHash,
          timestamps: [ 24, 25, 26 ],
        },
        {
          time: 34,
          id: '0',
          name: 'b',
          results: 3,
          hash: mockedResultHash,
          timestamps: [ 31, 32, 33 ],
        },
        {
          time: 41,
          id: '1',
          name: 'b',
          results: 3,
          hash: mockedResultHash,
          timestamps: [ 38, 39, 40 ],
        },
        {
          time: 48,
          id: '0',
          name: 'b',
          results: 3,
          hash: mockedResultHash,
          timestamps: [ 45, 46, 47 ],
        },
        {
          time: 55,
          id: '1',
          name: 'b',
          results: 3,
          hash: mockedResultHash,
          timestamps: [ 52, 53, 54 ],
        },
      ];

      expect(fetcher.fetchBindings).toHaveBeenCalledTimes(expectedCalls);
      expect(fetch).toHaveBeenCalledTimes(expectedCalls);
      expect(runner.sleep).toHaveBeenCalledTimes(2 * expectedCalls);

      for (const query of Object.values(querySets).flatMap(qs => qs)) {
        expect(fetcher.fetchBindings).toHaveBeenCalledWith(endpoint, query);
      }

      expect(results).toEqual(expectedResults);
    });

    it('handles hanging queries when a timeout is configured', async() => {
      runner = new SparqlBenchmarkRunner({
        endpoint,
        querySets,
        replication,
        warmup,
        timeout: 1_000,
        logger,
      });

      jest.spyOn(fetcher, 'fetchBindings').mockImplementation(async() => {
        const readable = new Readable();
        readable._read = () => {
          // Do nothing
        };
        return readable;
      });

      jest.spyOn(runner, 'endpointAvailable').mockResolvedValue(true);

      // The availability check is mocked, so expected calls are one per query
      const expectedCalls = replication * Object.values(querySets).flatMap(qs => qs).length;
      const expectedError = new Error('Query timed out after 1 seconds client-side');
      const expectedResults: IResult[] = [
        {
          time: 3,
          id: '0',
          name: 'a',
          results: 0,
          hash: emptyResultHash,
          timestamps: [],
          error: expectedError,
        },
        {
          time: 7,
          id: '1',
          name: 'a',
          results: 0,
          hash: emptyResultHash,
          timestamps: [],
          error: expectedError,
        },
        {
          time: 11,
          id: '0',
          name: 'a',
          results: 0,
          hash: emptyResultHash,
          timestamps: [],
          error: expectedError,
        },
        {
          time: 15,
          id: '1',
          name: 'a',
          results: 0,
          hash: emptyResultHash,
          timestamps: [],
          error: expectedError,
        },
        {
          time: 19,
          id: '0',
          name: 'b',
          results: 0,
          hash: emptyResultHash,
          timestamps: [],
          error: expectedError,
        },
        {
          time: 23,
          id: '1',
          name: 'b',
          results: 0,
          hash: emptyResultHash,
          timestamps: [],
          error: expectedError,
        },
        {
          time: 27,
          id: '0',
          name: 'b',
          results: 0,
          hash: emptyResultHash,
          timestamps: [],
          error: expectedError,
        },
        {
          time: 31,
          id: '1',
          name: 'b',
          results: 0,
          hash: emptyResultHash,
          timestamps: [],
          error: expectedError,
        },
      ];

      const results = runner.executeAllQueries(replication, false);

      await jest.runAllTimersAsync();

      expect(fetcher.fetchBindings).toHaveBeenCalledTimes(expectedCalls);
      expect(fetch).not.toHaveBeenCalled();

      for (const query of Object.values(querySets).flatMap(qs => qs)) {
        expect(fetcher.fetchBindings).toHaveBeenCalledWith(endpoint, query);
      }

      await expect(results).resolves.toEqual(expectedResults);
    });

    it('aborts the requests of hanging queries when a timeout is configured', async() => {
      runner = new SparqlBenchmarkRunner({
        endpoint,
        querySets,
        replication,
        warmup,
        timeout: 1_000,
        logger,
      });

      const signals: AbortSignal[] = [];
      jest.spyOn(fetcher, 'fetchBindings').mockImplementation(async() => {
        signals.push((<any> runner).queryAbortController.signal);
        const readable = new Readable();
        readable._read = () => {
          // Do nothing
        };
        return readable;
      });

      const results = runner.executeAllQueries(replication, false);
      await jest.runAllTimersAsync();
      await results;

      expect(signals).toHaveLength(Object.values(querySets).flat().length * replication);
      expect(signals.every(signal => signal.aborted)).toBe(true);
      expect((<any> runner).queryAbortController).toBeUndefined();
    });

    it('does not abort the requests of completed queries when a timeout is configured', async() => {
      runner = new SparqlBenchmarkRunner({
        endpoint,
        querySets,
        replication,
        warmup,
        timeout: 1_000,
        logger,
      });

      const signals: AbortSignal[] = [];
      jest.spyOn(fetcher, 'fetchBindings').mockImplementation(async() => {
        signals.push((<any> runner).queryAbortController.signal);
        return streamifyArray([ ...mockedResult ]);
      });

      const results = runner.executeAllQueries(replication, false);
      await jest.runAllTimersAsync();
      await results;

      expect(signals.length).toBeGreaterThan(0);
      expect(signals.some(signal => signal.aborted)).toBe(false);
    });

    it('handles failing queries', async() => {
      const expectedError = new Error('SparqlBenchmarkRunner test reject');

      jest.spyOn(fetcher, 'fetchBindings').mockRejectedValue(expectedError);

      jest.spyOn(runner, 'endpointAvailable').mockResolvedValue(true);

      // The availability check is mocked, so expected calls are one per query
      const expectedCalls = replication * Object.values(querySets).flatMap(qs => qs).length;
      const expectedResults: IResult[] = [
        {
          time: 3,
          id: '0',
          name: 'a',
          results: 0,
          hash: emptyResultHash,
          timestamps: [],
          error: expectedError,
        },
        {
          time: 7,
          id: '1',
          name: 'a',
          results: 0,
          hash: emptyResultHash,
          timestamps: [],
          error: expectedError,
        },
        {
          time: 11,
          id: '0',
          name: 'a',
          results: 0,
          hash: emptyResultHash,
          timestamps: [],
          error: expectedError,
        },
        {
          time: 15,
          id: '1',
          name: 'a',
          results: 0,
          hash: emptyResultHash,
          timestamps: [],
          error: expectedError,
        },
        {
          time: 19,
          id: '0',
          name: 'b',
          results: 0,
          hash: emptyResultHash,
          timestamps: [],
          error: expectedError,
        },
        {
          time: 23,
          id: '1',
          name: 'b',
          results: 0,
          hash: emptyResultHash,
          timestamps: [],
          error: expectedError,
        },
        {
          time: 27,
          id: '0',
          name: 'b',
          results: 0,
          hash: emptyResultHash,
          timestamps: [],
          error: expectedError,
        },
        {
          time: 31,
          id: '1',
          name: 'b',
          results: 0,
          hash: emptyResultHash,
          timestamps: [],
          error: expectedError,
        },
      ];

      const results = runner.executeAllQueries(replication, false);

      await jest.runAllTimersAsync();

      expect(fetcher.fetchBindings).toHaveBeenCalledTimes(expectedCalls);
      expect(fetch).not.toHaveBeenCalled();

      for (const query of Object.values(querySets).flatMap(qs => qs)) {
        expect(fetcher.fetchBindings).toHaveBeenCalledWith(endpoint, query);
      }

      await expect(results).resolves.toEqual(expectedResults);
    });

    it('waits for the recovery query after a failed query', async() => {
      runner = new SparqlBenchmarkRunner({
        endpoint,
        querySets: { a: [ 'Q1', 'Q2', 'Q3' ]},
        replication: 1,
        warmup: 0,
        logger,
        recoveryQuery: 'ASK { ?s ?p ?o }',
      });
      jest.spyOn(runner, 'endpointAvailable').mockResolvedValue(true);
      const calls: string[] = [];
      jest.spyOn(fetcher, 'fetchBindings').mockImplementation(async(_endpoint, query) => {
        calls.push(query);
        if (query === 'Q1') {
          throw new Error('Q1 failed');
        }
        return streamifyArray([ ...mockedResult ]);
      });
      jest.spyOn(fetcher, 'fetchRawStream').mockImplementation(async(_endpoint, query) => {
        calls.push(query);
        return [ 'application/sparql-results+json', undefined, streamifyArray([ '{}' ]) ];
      });

      const results = runner.executeAllQueries(1, false);
      await jest.runAllTimersAsync();
      await results;

      // Only the failed query is followed by the recovery query
      expect(calls).toEqual([ 'Q1', 'ASK { ?s ?p ?o }', 'Q2', 'Q3' ]);
      expect(fetcher.fetchRawStream)
        .toHaveBeenCalledWith(endpoint, 'ASK { ?s ?p ?o }', 'application/sparql-results+json');
    });

    it('does not send a recovery query after a failed query when none is configured', async() => {
      jest.spyOn(runner, 'endpointAvailable').mockResolvedValue(true);
      jest.spyOn(fetcher, 'fetchBindings').mockRejectedValue(new Error('failed'));
      jest.spyOn(fetcher, 'fetchRawStream');

      const results = runner.executeAllQueries(1, false);
      await jest.runAllTimersAsync();
      await results;

      expect(fetcher.fetchRawStream).not.toHaveBeenCalled();
    });

    it('handles failing bindings streams', async() => {
      const expectedError = new Error('SparqlBenchmarkRunner test stream error');

      jest.spyOn(fetcher, 'fetchBindings').mockImplementation(async() => {
        const stream = new Readable();
        stream._read = () => {
          stream.emit('error', expectedError);
        };
        return stream;
      });

      jest.spyOn(runner, 'endpointAvailable').mockResolvedValue(true);

      // The availability check is mocked, so expected calls are one per query
      const expectedCalls = replication * Object.values(querySets).flatMap(qs => qs).length * 1;
      const expectedResults: IResult[] = [
        {
          time: 3,
          id: '0',
          name: 'a',
          results: 0,
          hash: emptyResultHash,
          timestamps: [],
          error: expectedError,
        },
        {
          time: 7,
          id: '1',
          name: 'a',
          results: 0,
          hash: emptyResultHash,
          timestamps: [],
          error: expectedError,
        },
        {
          time: 11,
          id: '0',
          name: 'a',
          results: 0,
          hash: emptyResultHash,
          timestamps: [],
          error: expectedError,
        },
        {
          time: 15,
          id: '1',
          name: 'a',
          results: 0,
          hash: emptyResultHash,
          timestamps: [],
          error: expectedError,
        },
        {
          time: 19,
          id: '0',
          name: 'b',
          results: 0,
          hash: emptyResultHash,
          timestamps: [],
          error: expectedError,
        },
        {
          time: 23,
          id: '1',
          name: 'b',
          results: 0,
          hash: emptyResultHash,
          timestamps: [],
          error: expectedError,
        },
        {
          time: 27,
          id: '0',
          name: 'b',
          results: 0,
          hash: emptyResultHash,
          timestamps: [],
          error: expectedError,
        },
        {
          time: 31,
          id: '1',
          name: 'b',
          results: 0,
          hash: emptyResultHash,
          timestamps: [],
          error: expectedError,
        },
      ];

      const results = runner.executeAllQueries(replication, false);

      await jest.runAllTimersAsync();

      expect(fetcher.fetchBindings).toHaveBeenCalledTimes(expectedCalls);
      expect(fetch).not.toHaveBeenCalled();

      for (const query of Object.values(querySets).flatMap(qs => qs)) {
        expect(fetcher.fetchBindings).toHaveBeenCalledWith(endpoint, query);
      }

      await expect(results).resolves.toEqual(expectedResults);
    });

    it('logs error for throwing query and marks it as errored', async() => {
      jest.spyOn(runner, 'endpointAvailable').mockResolvedValue(true);
      const expectedError = new Error(`Dummy error in first fetchBindings call`);

      let called = false;
      jest.spyOn(fetcher, 'fetchBindings').mockImplementation(async() => {
        if (!called) {
          called = true;
          throw expectedError;
        }
        return streamifyArray([ ...mockedResult ]);
      });

      // The availability check is mocked, so expected calls are one per query
      const expectedCalls = replication * Object.values(querySets).flatMap(qs => qs).length;
      const expectedResults: IResult[] = [
        {
          time: 3,
          id: '0',
          name: 'a',
          results: 0,
          hash: emptyResultHash,
          timestamps: [],
          error: expectedError,
        },
        {
          time: 10,
          id: '1',
          name: 'a',
          results: 3,
          hash: mockedResultHash,
          timestamps: [ 7, 8, 9 ],
        },
        {
          time: 17,
          id: '0',
          name: 'a',
          results: 3,
          hash: mockedResultHash,
          timestamps: [ 14, 15, 16 ],
        },
        {
          time: 24,
          id: '1',
          name: 'a',
          results: 3,
          hash: mockedResultHash,
          timestamps: [ 21, 22, 23 ],
        },
        {
          time: 31,
          id: '0',
          name: 'b',
          results: 3,
          hash: mockedResultHash,
          timestamps: [ 28, 29, 30 ],
        },
        {
          time: 38,
          id: '1',
          name: 'b',
          results: 3,
          hash: mockedResultHash,
          timestamps: [ 35, 36, 37 ],
        },
        {
          time: 45,
          id: '0',
          name: 'b',
          results: 3,
          hash: mockedResultHash,
          timestamps: [ 42, 43, 44 ],
        },
        {
          time: 52,
          id: '1',
          name: 'b',
          results: 3,
          hash: mockedResultHash,
          timestamps: [ 49, 50, 51 ],
        },
      ];

      const results = runner.executeAllQueries(replication, false);

      await jest.runAllTimersAsync();

      expect(fetcher.fetchBindings).toHaveBeenCalledTimes(expectedCalls);
      expect(fetch).not.toHaveBeenCalled();

      for (const query of Object.values(querySets).flatMap(qs => qs)) {
        expect(fetcher.fetchBindings).toHaveBeenCalledWith(endpoint, query);
      }

      await expect(results).resolves.toEqual(expectedResults);

      expect(logger).toHaveBeenNthCalledWith(1, 'Executing 2 query sets, containing 4 queries, with replication of 2');
      expect(logger).toHaveBeenNthCalledWith(2, 'Execute: 1 / 8 <a#0>');
      expect(logger).toHaveBeenNthCalledWith(3, `${expectedError.name}: ${expectedError.message}`);
    });

    it('logs error for throwing query in stream and marks it as errored', async() => {
      jest.spyOn(runner, 'endpointAvailable').mockResolvedValue(true);
      const expectedError = new Error(`Dummy error in first fetchBindings call`);

      let called = false;
      jest.spyOn(fetcher, 'fetchBindings').mockImplementation(async() => {
        if (!called) {
          called = true;
          const readable = new Readable();
          readable._read = () => {
            readable.emit('data', 'a');
            readable.emit('data', 'b');
            readable.emit('error', expectedError);
          };
          return readable;
        }
        return streamifyArray([ ...mockedResult ]);
      });

      // The availability check is mocked, so expected calls are one per query
      const expectedCalls = replication * Object.values(querySets).flatMap(qs => qs).length * 1;
      const expectedResults: IResult[] = [
        {
          time: 5,
          id: '0',
          name: 'a',
          results: 2,
          hash: 'c53f4ebe9b2a50bc2b52fd88a5d503e1',
          timestamps: [ 3, 4 ],
          error: expectedError,
        },
        {
          time: 12,
          id: '1',
          name: 'a',
          results: 3,
          hash: mockedResultHash,
          timestamps: [ 9, 10, 11 ],
        },
        {
          time: 19,
          id: '0',
          name: 'a',
          results: 3,
          hash: mockedResultHash,
          timestamps: [ 16, 17, 18 ],
        },
        {
          time: 26,
          id: '1',
          name: 'a',
          results: 3,
          hash: mockedResultHash,
          timestamps: [ 23, 24, 25 ],
        },
        {
          time: 33,
          id: '0',
          name: 'b',
          results: 3,
          hash: mockedResultHash,
          timestamps: [ 30, 31, 32 ],
        },
        {
          time: 40,
          id: '1',
          name: 'b',
          results: 3,
          hash: mockedResultHash,
          timestamps: [ 37, 38, 39 ],
        },
        {
          time: 47,
          id: '0',
          name: 'b',
          results: 3,
          hash: mockedResultHash,
          timestamps: [ 44, 45, 46 ],
        },
        {
          time: 54,
          id: '1',
          name: 'b',
          results: 3,
          hash: mockedResultHash,
          timestamps: [ 51, 52, 53 ],
        },
      ];

      const results = runner.executeAllQueries(replication, false);

      await jest.runAllTimersAsync();

      expect(fetcher.fetchBindings).toHaveBeenCalledTimes(expectedCalls);
      expect(fetch).not.toHaveBeenCalled();

      for (const query of Object.values(querySets).flatMap(qs => qs)) {
        expect(fetcher.fetchBindings).toHaveBeenCalledWith(endpoint, query);
      }

      await expect(results).resolves.toEqual(expectedResults);

      await expect(results).resolves.toEqual(expectedResults);

      expect(logger).toHaveBeenNthCalledWith(1, 'Executing 2 query sets, containing 4 queries, with replication of 2');
      expect(logger).toHaveBeenNthCalledWith(2, 'Execute: 1 / 8 <a#0>');
      expect(logger).toHaveBeenNthCalledWith(3, `${expectedError.name}: ${expectedError.message}`);
    });
  });

  describe('attachMetadataToResults', () => {
    it('attaches metadata when present', () => {
      expect(runner.attachMetadataToResults([
        {
          name: 'a',
          id: '0',
          results: 1,
          hash: 'hash-a',
          time: 10,
          timestamps: [ 1 ],
        },
      ], [
        { template: 'template-a' },
      ])).toEqual([
        {
          name: 'a',
          id: '0',
          results: 1,
          hash: 'hash-a',
          time: 10,
          timestamps: [ 1 ],
          template: 'template-a',
        },
      ]);
    });

    it('returns shallow copies when metadata is absent', () => {
      expect(runner.attachMetadataToResults([
        {
          name: 'a',
          id: '0',
          results: 1,
          hash: 'hash-a',
          time: 10,
          timestamps: [ 1 ],
        },
      ])).toEqual([
        {
          name: 'a',
          id: '0',
          results: 1,
          hash: 'hash-a',
          time: 10,
          timestamps: [ 1 ],
        },
      ]);
    });
  });

  describe('executeQuery', () => {
    it('handles a valid query', async() => {
      const expectedResult: IResult = {
        name: 'a',
        id: '0',
        time: 4,
        results: 3,
        timestamps: [ 1, 2, 3 ],
        hash: mockedResultHash,
      };

      const result = runner.executeQuery('a', '0', 'Q');
      await expect(result).resolves.toEqual(expectedResult);
    });

    it('records only the timestamp of the first result', async() => {
      runner = new SparqlBenchmarkRunner({
        endpoint,
        querySets,
        replication,
        warmup,
        logger,
        recordTimestamps: 'first',
      });

      const expectedResult: IResult = {
        name: 'a',
        id: '0',
        time: 2,
        results: 3,
        timestamps: [ 1 ],
        hash: mockedResultHash,
      };

      await expect(runner.executeQuery('a', '0', 'Q')).resolves.toEqual(expectedResult);
    });

    it('records no timestamps', async() => {
      runner = new SparqlBenchmarkRunner({
        endpoint,
        querySets,
        replication,
        warmup,
        logger,
        recordTimestamps: 'none',
      });

      const expectedResult: IResult = {
        name: 'a',
        id: '0',
        time: 1,
        results: 3,
        timestamps: [],
        hash: mockedResultHash,
      };

      await expect(runner.executeQuery('a', '0', 'Q')).resolves.toEqual(expectedResult);
    });

    it('handles a valid query with metadata', async() => {
      jest.spyOn(fetcher, 'fetchBindings').mockImplementation(async() => {
        const stream = streamifyArray([ ...mockedResult ]);
        stream.on('newListener', () => {
          stream.emit('metadata', { httpRequests: 10 });
        });
        return stream;
      });

      const expectedResult: IResult = {
        name: 'a',
        id: '0',
        results: 3,
        hash: mockedResultHash,
        time: 4,
        timestamps: [ 1, 2, 3 ],
        httpRequests: 10,
      };

      const result = runner.executeQuery('a', '0', 'Q');

      await expect(result).resolves.toEqual(expectedResult);
    });

    it('handles a valid query when a timeout is configured', async() => {
      runner = new SparqlBenchmarkRunner({
        endpoint,
        querySets,
        replication,
        warmup,
        timeout: 10_000,
        logger,
      });

      const expectedResult: IResult = {
        name: 'a',
        id: '0',
        results: 3,
        hash: mockedResultHash,
        time: 4,
        timestamps: [ 1, 2, 3 ],
      };

      const result = runner.executeQuery('a', '0', 'Q');

      await expect(result).resolves.toEqual(expectedResult);
    });

    it('handles a hanging query when a timeout is configured', async() => {
      runner = new SparqlBenchmarkRunner({
        endpoint,
        querySets,
        replication,
        warmup,
        timeout: 1_000,
        logger,
      });

      const expectedResult: IResult = {
        name: 'a',
        id: '0',
        results: 0,
        hash: emptyResultHash,
        timestamps: [],
        error: new Error('Query timed out after 1 seconds client-side'),
        time: 1,
      };

      jest.spyOn(fetcher, 'fetchBindings').mockImplementation(async() => {
        const readable = new Readable();
        readable._read = () => {
          // Do nothing
        };
        return readable;
      });

      const result = runner.executeQuery('a', '0', 'Q');

      await jest.runAllTimersAsync();

      await expect(result).resolves.toEqual(expectedResult);
    });

    it('handles a failing query', async() => {
      const expectedError = new Error('SparqlBenchmarkRunner test reject');

      jest.spyOn(fetcher, 'fetchBindings').mockRejectedValue(expectedError);

      const expectedResult: IResult = {
        name: 'a',
        id: '0',
        time: 1,
        results: 0,
        hash: emptyResultHash,
        timestamps: [],
        error: expectedError,
      };

      const result = runner.executeQuery('a', '0', 'Q');

      await expect(result).resolves.toEqual(expectedResult);
    });

    it('handles a failing bindings stream', async() => {
      const expectedError = new Error('SparqlBenchmarkRunner test stream error');

      jest.spyOn(fetcher, 'fetchBindings').mockImplementation(async() => {
        const stream = new Readable();
        stream._read = () => {
          stream.emit('error', expectedError);
        };
        return stream;
      });

      const expectedResult: IResult = {
        name: 'a',
        id: '0',
        time: 1,
        results: 0,
        hash: emptyResultHash,
        timestamps: [],
        error: expectedError,
      };

      const result = runner.executeQuery('a', '0', 'Q');

      await expect(result).resolves.toEqual(expectedResult);
    });
  });

  describe('countTime', () => {
    it('returns duration in milliseconds', async() => {
      process.hrtime = <any> (() => [ 1, 1_000_000 ]);
      expect(runner.countTime([ 10, 10 ])).toBe(1_001);
    });
  });

  describe('endpointAvailable', () => {
    it('returns true for a valid endpoint', async() => {
      await expect(runner.endpointAvailable()).resolves.toBeTruthy();
    });

    it('returns false for an invalid endpoint', async() => {
      jest.spyOn(globalThis, 'fetch').mockResolvedValue(<Response>{ ok: false });
      await expect(runner.endpointAvailable()).resolves.toBeFalsy();
    });

    it('returns false for a hanging request', async() => {
      jest.spyOn(globalThis, 'fetch').mockImplementation(() => new Promise<Response>(() => {
        // Do nothing
      }));
      const available = runner.endpointAvailable();
      await jest.runAllTimersAsync();
      await expect(available).resolves.toBeFalsy();
    });

    it('returns false for an erroring request', async() => {
      jest.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Endpoint fetch failed'));
      const available = runner.endpointAvailable();
      await expect(available).resolves.toBeFalsy();
    });
  });

  describe('waitForEndpoint', () => {
    it('only prints if endpoint is not immediately available', async() => {
      let call = 0;
      process.hrtime = <any> (() => [ 1, 1_000_000 ]);
      jest.spyOn(runner, 'endpointAvailable').mockImplementation(async(): Promise<boolean> => {
        return call++ !== 0;
      });
      jest.spyOn(runner, 'sleep').mockResolvedValue();
      await runner.waitForEndpoint();

      expect(logger).toHaveBeenNthCalledWith(1, `Endpoint not available yet, waited for 1 seconds...`);
      expect(logger).toHaveBeenNthCalledWith(2, `Endpoint available after 1 seconds`);
    });
  });

  describe('waitForRecovery', () => {
    beforeEach(() => {
      runner = new SparqlBenchmarkRunner({
        endpoint,
        querySets,
        replication,
        warmup,
        logger,
        recoveryQuery: 'ASK { ?s ?p ?o }',
      });
      jest.spyOn(runner, 'sleep').mockResolvedValue();
    });

    it('returns once the recovery query succeeds', async() => {
      process.hrtime = <any> (() => [ 2, 0 ]);
      await runner.waitForRecovery();

      expect(fetcher.fetchRawStream).toHaveBeenCalledTimes(1);
      expect(runner.sleep).not.toHaveBeenCalled();
      expect(logger).toHaveBeenCalledWith(`Endpoint recovered after 2 seconds`);
    });

    it('retries until the recovery query succeeds', async() => {
      jest.spyOn(fetcher, 'fetchRawStream')
        .mockRejectedValueOnce(new Error('connection refused'))
        .mockResolvedValueOnce([ '', undefined, new Readable({
          read() {
            this.destroy(new Error('stream failed'));
          },
        }) ]);
      await runner.waitForRecovery();

      expect(fetcher.fetchRawStream).toHaveBeenCalledTimes(3);
      expect(runner.sleep).toHaveBeenCalledTimes(2);
      expect(logger).toHaveBeenCalledWith(`Recovery query failed, retrying: connection refused`);
      expect(logger).toHaveBeenCalledWith(`Recovery query failed, retrying: stream failed`);
    });
  });

  describe('counters', () => {
    const countersUrl = 'http://localhost:8475/';
    let bytes: number;
    let lingering: number;

    beforeEach(() => {
      bytes = 0;
      lingering = 0;
      runner = new SparqlBenchmarkRunner({
        endpoint,
        querySets: { a: [ 'Q1', 'Q2' ]},
        replication: 1,
        warmup: 0,
        logger,
        countersUrl,
      });
      jest.spyOn(runner, 'endpointAvailable').mockResolvedValue(true);
      jest.spyOn(runner, 'sleep').mockResolvedValue();
      // Each query passes 100 bytes, and another 20 after it ended
      jest.spyOn(fetcher, 'fetchBindings').mockImplementation(async() => {
        bytes += 100;
        lingering = 20;
        return streamifyArray([ ...mockedResult ]);
      });
      jest.spyOn(globalThis, 'fetch').mockImplementation(async(url) => {
        if (url !== countersUrl) {
          return <Response>({ ok: true });
        }
        const value = bytes;
        bytes += lingering;
        lingering = 0;
        return <Response> <unknown>({ ok: true, json: async() => ({ bytes: value }) });
      });
    });

    it('records the difference of the counters once they settled', async() => {
      const results = await runner.executeAllQueries(1, false);

      expect(results.map(result => result.counters)).toEqual([{ bytes: 120 }, { bytes: 120 }]);
      // Before Q1: 1 read and 5 equal ones. After each query: 1 read, 1 changed and 5 equal ones.
      // Before Q2: 1 read, as nothing changed since the counters settled after Q1.
      expect(jest.mocked(fetch).mock.calls.filter(([ url ]) => url === countersUrl)).toHaveLength(21);
      expect(runner.sleep).toHaveBeenCalledWith(200);
    });

    it('does not read counters in warmup', async() => {
      const results = await runner.executeAllQueries(1, true);

      expect(results).toEqual([]);
      expect(fetch).not.toHaveBeenCalledWith(countersUrl);
    });

    it('does not read counters without a counters URL', async() => {
      runner = new SparqlBenchmarkRunner({ endpoint, querySets: { a: [ 'Q1' ]}, replication: 1, warmup: 0, logger });
      jest.spyOn(runner, 'endpointAvailable').mockResolvedValue(true);
      const results = await runner.executeAllQueries(1, false);

      expect(results[0].counters).toBeUndefined();
      expect(fetch).not.toHaveBeenCalledWith(countersUrl);
    });

    it('counts counters that are new after a query from zero', async() => {
      jest.spyOn(runner, 'readCountersSettled')
        .mockResolvedValueOnce({ bytes: 10 })
        .mockResolvedValueOnce({ bytes: 30, requests: 2 });
      const results = await runner.executeAllQueries(1, false);

      expect(results[0].counters).toEqual({ bytes: 20, requests: 2 });
    });

    it('stops waiting for counters that keep changing', async() => {
      jest.spyOn(globalThis, 'fetch').mockImplementation(async() =>
        <Response> <unknown>({ ok: true, json: async() => ({ bytes: bytes++ }) }));

      await expect(runner.readCountersSettled()).resolves.toEqual({ bytes: 300 });
      expect(logger).toHaveBeenCalledWith('Counters did not settle after 60 seconds');
    });

    it('throws when the counters cannot be read', async() => {
      jest.spyOn(globalThis, 'fetch').mockResolvedValue(<Response>({ ok: false, status: 500 }));

      await expect(runner.readCounters())
        .rejects.toThrow('Could not read the counters at http://localhost:8475/: HTTP status 500');
    });

    it('compares counters', () => {
      expect(runner.countersEqual({ a: 1, b: 2 }, { b: 2, a: 1 })).toBe(true);
      expect(runner.countersEqual({ a: 1 }, { a: 2 })).toBe(false);
      expect(runner.countersEqual({ a: 1 }, { a: 1, b: 2 })).toBe(false);
    });
  });

  describe('bindingsToString', () => {
    const bindings: Record<string, RDF.Term> = {
      a: DF.namedNode('ex:a'),
      b: DF.namedNode('ex:b'),
    };
    const bindingsString = '{"a":"ex:a","b":"ex:b"}';

    it('serializes bindings', async() => {
      expect(runner.bindingsToString(bindings)).toBe(bindingsString);
    });

    it('serializes bindings regardless of their order', async() => {
      const reversedBindings: Record<string, RDF.Term> = Object.fromEntries(Object.entries(bindings).reverse());
      expect(runner.bindingsToString(reversedBindings)).toBe(bindingsString);
    });
  });

  describe('sleep', () => {
    it('sleeps for a while', async() => {
      const resolved = jest.fn();
      runner.sleep(100).then(resolved, () => {
        // Do nothing
      });
      expect(resolved).not.toHaveBeenCalled();
      await jest.runAllTimersAsync();
      expect(resolved).toHaveBeenCalledTimes(1);
    });
  });

  describe('log', () => {
    it('invokes the logger', () => {
      runner.log('some message');
      expect(logger).toHaveBeenCalledWith('some message');
    });

    it('does not invoke an undefined logger', () => {
      runner = new SparqlBenchmarkRunner({
        endpoint,
        querySets,
        replication,
        warmup,
        logger: undefined,
      });
      runner.log('some message');
      expect(logger).not.toHaveBeenCalled();
    });
  });
  describe('fetchAbortable', () => {
    let fetchOption: (input: Request | string, init?: RequestInit) => Promise<Response>;

    beforeEach(() => {
      fetchOption = jest.mocked(fetchSparqlEndpoint.SparqlEndpointFetcher).mock.calls.at(-1)![0]!.fetch!;
    });

    it('passes requests through when no query is running', async() => {
      const init = { method: 'POST' };
      await fetchOption('http://example.org/', init);

      expect(fetch).toHaveBeenCalledWith('http://example.org/', init);
    });

    it('uses the signal of the running query', async() => {
      const controller = new AbortController();
      (<any> runner).queryAbortController = controller;
      await fetchOption('http://example.org/');

      expect(fetch).toHaveBeenCalledWith('http://example.org/', { signal: controller.signal });
    });

    it('aborts the running query when the original signal aborts', async() => {
      const controller = new AbortController();
      (<any> runner).queryAbortController = controller;
      const originalController = new AbortController();
      await fetchOption('http://example.org/', { method: 'POST', signal: originalController.signal });

      expect(fetch).toHaveBeenCalledWith('http://example.org/', { method: 'POST', signal: controller.signal });
      expect(controller.signal.aborted).toBe(false);
      originalController.abort();
      expect(controller.signal.aborted).toBe(true);
    });
  });
});
