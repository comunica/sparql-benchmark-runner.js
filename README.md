# SPARQL Benchmark Runner

[![Build](https://github.com/comunica/sparql-benchmark-runner.js/workflows/CI/badge.svg)](https://github.com/comunica/sparql-benchmark-runner.js/actions?query=workflow%3ACI)
[![Coverage](https://coveralls.io/repos/github/comunica/sparql-benchmark-runner.js/badge.svg?branch=master)](https://coveralls.io/github/comunica/sparql-benchmark-runner.js?branch=master)
[![NPM](https://badge.fury.io/js/sparql-benchmark-runner.svg)](https://www.npmjs.com/package/sparql-benchmark-runner)
[![Docker](https://img.shields.io/docker/automated/comunica/sparql-benchmark-runner.svg)](https://hub.docker.com/r/comunica/sparql-benchmark-runner/)

This is a simple tool to run a query set against a given SPARQL endpoint, and measure its execution time.

Concretely, the query set is a directory containing any number of files,
where each file contains a number of SPARQL queries seperated by empty lines.

Example directory of a query set:
```text
watdiv-10M/
  C1.txt
  C2.txt
  C3.txt
  F1.txt
  ...
```

Example contents of `C1.txt`:
```sparql
SELECT * WHERE {
  ?v0 <http://schema.org/caption> ?v1 .
  ?v0 <http://schema.org/text> ?v2 .
}

SELECT * WHERE {
  ?v0 <http://schema.org/caption> ?v1 .
  ?v0 <http://schema.org/text> ?v2 .
}

SELECT * WHERE {
  ?v0 <http://schema.org/caption> ?v1 .
  ?v0 <http://schema.org/text> ?v2 .
}
```

By default, it generates CSV output in a form similar to:
```csv
name;id;error;errorDescription;failures;hash;replication;results;resultsMax;resultsMin;time;timeMax;timeMin;times;timestamps;timestampsMax;timestampsMin;timestampsStd;timeStd;timestampsAll
C1;0;false;;0;6e0f167d2eb0e61a;5;5;5;5;25.8;33;20;28 33 26 22 20;25.4 25.4 25.4 25.4 25.4;32 32 32 32 32;20 20 20 20 20;4.176122603564219 4.176122603564219 4.176122603564219 4.176122603564219 4.176122603564219;4.578209256903839;"[[32, 32, 32, 32, 32],[20, 20, 20, 20, 20], [21, 21, 21, 21, 21], [30, 30, 30, 30, 30], [26, 26, 26, 26, 26]]"
C1;1;false;;0;3e279701df97583c;5;5;5;5;38.6;90;20;27 28 28 20 90;38.4 38.4 38.6 38.6 38.6;89 89 90 90 90;20 20 20 20 20;25.476263462289754 25.476263462289754 25.873538606073968 25.873538606073968 25.873538606073968;25.873538606073968;"[[38.4, 38.4, 38.6, 38.6, 38.6],[50, 50, 51, 52, 53.3], [20, 20, 20, 20, 20], [89, 89, 90, 90, 90], [66, 76, 76, 76, 77]]"
C1;2;false;;0;4783aeaa4ce9950e;5;5;5;5;35.8;80;20;28 26 80 20 25;35.8 35.8 35.8 35.8 35.8;80 80 80 80 80;20 20 20 20 20;22.25668438918969 22.25668438918969 22.25668438918969 22.25668438918969 22.25668438918969;22.25668438918969;"[[35.4, 35.4, 35.6, 35.6, 35.6],[50, 50, 51, 52, 53.3], [20, 20, 20, 20, 20], [80, 80, 80, 80, 80], [66, 76, 76, 76, 77]]"
```

The `hash` of a query is a hash of its results that does not depend on their order, so executions with the same results have the same hash.

## Installation

```bash
npm install sparql-benchmark-runner
```

## Usage

### Command Line Interface (CLI)

`sparql-benchmark-runner` can be used from the CLI with the the following options.

```
Options:
  --version      Show version number                                   [boolean]
  --endpoint     URL of the SPARQL endpoint to send queries to
                                                             [string] [required]
  --queries      Directory of the queries                    [string] [required]
  --replication  Number of replication runs                [number] [default: 5]
  --warmup       Number of warmup runs                     [number] [default: 1]
  --output       Destination for the output CSV file
                                               [string] [default: "./output.csv"]
  --outputRaw    Destination for the raw JSON output file                 [string]
  --metadata     Load query metadata files (*.metadata.json) and enable
                 sequence aggregation                   [boolean] [default: false]
  --invalidateCacheAfterQuerySet  Send a cache invalidation request after each query set
                 execution                              [boolean] [default: false]
  --timeout      Timeout value in seconds to use for individual queries [number]
  --recoveryQuery  SELECT or ASK query that must succeed after a failed query,
                 before the next query is executed                       [string]
  --timestamps   Record the time of every result, of the first result only, or
                 of none     [choices: "all", "first", "none"] [default: "all"]
  --countersUrl  URL of a JSON object of numeric counters to read before and
                 after each query execution                              [string]
  --countersSettleTime  Seconds that the counters must stay unchanged before and
                 after a query execution                  [number] [default: 1]
  ----help
```
An example input is the following.

```bash
sparql-benchmark-runner \
  --endpoint http://example.org/sparql \
  --queries ./watdiv-10M/ \
  --output ./output.csv \
  --replication 5 \
  --warmup 1
```

### As a JavaScript Library

When used as a JavaScript library, the runner can be configured with different query loaders,
result aggregators and result serializers to accommodate special use cases.
By default, when no specific result aggregator is provided,
the runner uses `ResultAggregatorComunica` that handles basic aggregation,
as well as the `httpRequests` metadata field from a Comunica SPARQL endpoint, if such metadata is provided.
Metadata-based sequence aggregation is optional and can be enabled by passing
query metadata to the runner together with `ResultAggregatorComunicaQuerySequence`.

```javascript
import {
  SparqlBenchmarkRunner,
  ResultSerializerCsv,
  ResultAggregatorComunica,
  QueryLoaderFile,
} from 'sparql-benchmark-runner';

async function executeQueries(pathToQueries, pathToOutputCsv) {
  const queryLoader = new QueryLoaderFile(pathToQueries);
  const resultSerializer = new ResultSerializerCsv();
  const resultAggregator = new ResultAggregatorComunica();

  const querySets = await queryLoader.loadQueries();

  const runner = new SparqlBenchmarkRunner({
    endpoint: 'https://localhost:8080/sparql',
    querySets,
    replication: 4,
    warmup: 1,
    timeout: 60_000,
    availabilityCheckTimeout: 1_000,
    recoveryQuery: 'ASK { ?s ?p ?o }',
    logger: (message) => console.log(message),
    resultAggregator,
  });

  const results = await runner.run();

  await resultSerializer.serialize(pathToOutputCsv, results.aggregateResults);
}
```

### Result Timestamps

By default, the time of every result of every execution is recorded, for the `timestamps` columns of the output.
For queries with millions of results, this takes much memory and makes the output files large.
`--timestamps first` (or `recordTimestamps: 'first'` in the library) only records the time of the first result,
and `--timestamps none` records none.

### Counters

Some measures of a query execution can only be read elsewhere,
such as the bytes that a proxy between the endpoint and its sources passed on.
With `--countersUrl` (or `countersUrl` in the library), the runner reads a JSON object of numeric counters from that URL
before and after each query execution, outside the warmup rounds,
and records the difference of each counter in the `counters` of the raw result of that execution.
The aggregated results have the mean of each counter over the successful executions,
with its minimum, maximum and standard deviation, such as `bytes`, `bytesMin`, `bytesMax` and `bytesStd`.

As requests can outlive a query, such as those that the endpoint aborts after the query ends,
the counters are only read once they have not changed for one second, or for `--countersSettleTime` seconds.

### Sequence Metadata

To enable sequence metadata from the CLI, add `--metadata`. Raw JSON output is
only written when `--outputRaw` is provided, or automatically to
`./output-raw.json` when `--metadata` is enabled. Cache invalidation requests are
disabled by default and can be enabled with `--invalidateCacheAfterQuerySet`.

An example metadata file for a two-query sequence is structured as follows:

```json
{
  "user": {
    "user": "http://solidbench-server:3000/pods/00000000000000000933/profile/card#me",
    "transitionProbability": 0.09954255358650524
  },
  "sequenceElements": [
    {
      "session": {
        "task": "Messages",
        "sessionLength": 5,
        "sessionId": 0
      },
      "template": "interactive-short-6",
      "nOpenSessions": 1
    },
    {
      "session": {
        "task": "Messages",
        "sessionLength": 3,
        "sessionId": 1
      },
      "template": "interactive-discover-2",
      "nOpenSessions": 2
    }
  ]
}
```

Here, the `"user"` field provides sequence-level metadata, while `"sequenceElements"` contains metadata for individual queries within that sequence.

If the `--outputRaw` flag is enabled, the runner appends this metadata to the raw data output. Based on the previous example, the resulting output is structured as follows:

```json
[
  {
    "name": "<querySequenceName>",
    "id": "0",
    "hash": "0000000000000000",
    "results": 0,
    "time": 3400,
    "timestamps": [],
    "httpRequests": 2579,
    "user": {
      "user": "http://solidbench-server:3000/pods/00000000000000000933/profile/card#me",
      "transitionProbability": 0.09954255358650524
    },
    "sequenceElement": {
      "session": {
        "task": "Messages",
        "sessionLength": 5,
        "sessionId": 0
      },
      "template": "interactive-short-6",
      "nOpenSessions": 1
    }
  },
  {
    "name": "<querySequenceName>",
    "id": "1",
    "hash": "0000000000000000",
    "results": 0,
    "time": 43888,
    "timestamps": [
      300, 3500, 40000
    ],
    "httpRequests": 2579,
    "user": {
      "user": "http://solidbench-server:3000/pods/00000000000000000933/profile/card#me",
      "transitionProbability": 0.09954255358650524
    },
    "sequenceElement": {
      "session": {
        "task": "Messages",
        "sessionLength": 3,
        "sessionId": 1
      },
      "template": "interactive-discover-2",
      "nOpenSessions": 2
    }
  }
]
```

## Docker

This tool is also available as a Docker image:

```bash
touch output.csv
docker run \
  --rm \
  --interactive \
  --tty \
  --volume $(pwd)/output.csv:/output.csv \
  --volume $(pwd)/queries:/queries \
  comunica/sparql-benchmark-runner \
  --endpoint https://dbpedia.org/sparql \
  --queries /queries \
  --output /output.csv \
  --replication 5 \
  --warmup 1
```

## Contributing

AI-assisted contributions are welcome, but they must be motivated by the need of a real human.
Contributions from AI bots that scan issue trackers and make PRs just to increase their contribution count are not allowed.
That is because it's easier for us maintainers to generate a PR with AI and review it,
than it is to review an AI-generated PR by someone else.

## License

This code is copyrighted by [Ghent University – imec](http://idlab.ugent.be/)
and released under the [MIT license](http://opensource.org/licenses/MIT).
