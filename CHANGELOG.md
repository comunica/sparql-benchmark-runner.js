# Changelog
All notable changes to this project will be documented in this file.

<a name="v5.7.0"></a>
## [v5.7.0](https://github.com/comunica/sparql-benchmark-runner.js/compare/v5.6.0...v5.7.0) - 2026-12-09

### Changed
* [Update fetch-sparql-endpoint to 7 (#25)](https://github.com/comunica/sparql-benchmark-runner.js/commit/25cc4ba8a91a89c3a69085320ff2281a1aea529d)

<a name="v5.6.0"></a>
## [v5.6.0](https://github.com/comunica/sparql-benchmark-runner.js/compare/v5.5.0...v5.6.0) - 2026-12-09

### Added
* [Add counters that are read before and after each query (#24)](https://github.com/comunica/sparql-benchmark-runner.js/commit/1d681d01b1e6331a2ed1d705b9b194d14a004696)

<a name="v5.5.0"></a>
## [v5.5.0](https://github.com/comunica/sparql-benchmark-runner.js/compare/v5.4.0...v5.5.0) - 2026-11-15

### Added
* [Add option to record only the first result timestamp, or none (#23)](https://github.com/comunica/sparql-benchmark-runner.js/commit/930d3852ac8a70a52b11bdaeea074b19e687f3d6)

<a name="v5.4.0"></a>
## [v5.4.0](https://github.com/comunica/sparql-benchmark-runner.js/compare/v5.3.0...v5.4.0) - 2026-11-14

### Changed
* [Write CSV results in a streaming manner (#21)](https://github.com/comunica/sparql-benchmark-runner.js/commit/8954caf87b339c7a73edf15bdb833fba89225a8e)

<a name="v5.3.0"></a>
## [v5.3.0](https://github.com/comunica/sparql-benchmark-runner.js/compare/v5.2.0...v5.3.0) - 2026-11-07

### Added
* [Add optional recovery query param after failed queries (#19)](https://github.com/comunica/sparql-benchmark-runner.js/commit/cb57114cde0aeeacab6f3ef093f06f26fae400de)

<a name="v5.2.0"></a>
## [v5.2.0](https://github.com/comunica/sparql-benchmark-runner.js/compare/v5.1.1...v5.2.0) - 2026-11-01

### Changed
* [Abort query requests on time out (#17)](https://github.com/comunica/sparql-benchmark-runner.js/commit/c54a03f07a6b5a2004a6a646e47b1b12d182039b)

### Fixed
* [Fix Docker build on Node.js versions without bundled yarn (#18)](https://github.com/comunica/sparql-benchmark-runner.js/commit/0c3ad21c9c8d36074b7a31b7eb159b3fafb4ee33)

<a name="v5.1.1"></a>
## [v5.1.1](https://github.com/comunica/sparql-benchmark-runner.js/compare/v5.1.0...v5.1.1) - 2026-09-28

### Fixed
* [Escape all newlines, separators and quotes in CSV values (#16)](https://github.com/comunica/sparql-benchmark-runner.js/commit/848e2f2908f13f173da5cf01689f8bbd8d6f5a05)

<a name="v5.1.0"></a>
## [v5.1.0](https://github.com/comunica/sparql-benchmark-runner.js/compare/v5.0.1...v5.1.0) - 2026-05-12

### Added
* [Add support for running query sequences (#14)](https://github.com/comunica/sparql-benchmark-runner.js/commit/f777bc50bce7b5539577fe5a2a1073ccca632c0b)

<a name="v5.0.1"></a>
## [v5.0.1](https://github.com/comunica/sparql-benchmark-runner.js/compare/v5.0.0...v5.0.1) - 2025-09-12

### Fixed
* [Fix newlines in error messages not being escaped](https://github.com/comunica/sparql-benchmark-runner.js/commit/9f6028bf93cc7ab61aa0cd419aeaf86ded73af89)

<a name="v5.0.0"></a>
## [v5.0.0](https://github.com/comunica/sparql-benchmark-runner.js/compare/v4.5.0...v5.0.0) - 2025-03-07

### BREAKING CHANGES
* [Include raw timestamps in aggregate results](https://github.com/comunica/sparql-benchmark-runner.js/commit/25246b887b4d68bd7b4f8bf48003750eb5997acd)
	Strictly a breaking change, but won't be for most users, as it just adds a new column (as last column) to the resulting CSV file.

<a name="v4.5.0"></a>
## [v4.5.0](https://github.com/comunica/sparql-benchmark-runner.js/compare/v4.4.0...v4.5.0) - 2025-02-28

### Changed
* [Send alive requests using GET instead of HEAD](https://github.com/comunica/sparql-benchmark-runner.js/commit/fc19cdbc577d1bef3805917f69306aa453ee70f0)

<a name="v4.4.0"></a>
## [v4.4.0](https://github.com/comunica/sparql-benchmark-runner.js/compare/v4.3.0...v4.4.0) - 2024-10-23

### Added
* [Add endpointUpCheck option](https://github.com/comunica/sparql-benchmark-runner.js/commit/a4138d328731ea4e63215a1e6cdb70da5e321b44)

<a name="v4.3.0"></a>
## [v4.3.0](https://github.com/comunica/sparql-benchmark-runner.js/compare/v4.2.0...v4.3.0) - 2024-09-27

### Added
* [Add times and timesStd to output](https://github.com/comunica/sparql-benchmark-runner.js/commit/c11a13f7d2350473c88a31a3bef636e1e06c910b)

<a name="v4.2.0"></a>
## [v4.2.0](https://github.com/comunica/sparql-benchmark-runner.js/compare/v4.1.0...v4.2.0) - 2024-07-02

### Added
* [Add onQuery run listener](https://github.com/comunica/sparql-benchmark-runner.js/commit/ebffa577f2dbea81c618765097ffc85256e5021e)
* [Load queries recursively in subdirectories](https://github.com/comunica/sparql-benchmark-runner.js/commit/31a4582b9b9f4553b3c8a69e346e40e54ed3e19a)

<a name="v4.1.0"></a>
## [v4.1.0](https://github.com/comunica/sparql-benchmark-runner.js/compare/v4.0.2...v4.1.0) - 2024-06-05

### Changed
* [Include timestamps of for timed-out queries](https://github.com/comunica/sparql-benchmark-runner.js/commit/902ca9f9178bb9ad8177e731d9682ae8d6ce4a07)

<a name="v4.0.2"></a>
## [v4.0.2](https://github.com/comunica/sparql-benchmark-runner.js/compare/v4.0.1...v4.0.2) - 2024-05-15

### Fixed
* [Remove the use of Dirent.path as deprecated](https://github.com/comunica/sparql-benchmark-runner.js/commit/916dbf67ff3c7bc7c8c115f7c94eba5f9f98ede0)

<a name="v4.0.1"></a>
## [v4.0.1](https://github.com/comunica/sparql-benchmark-runner.js/compare/v4.0.0...v4.0.1) - 2024-05-14

### Fixed
* [Ignore empty queries in QueryLoaderFile](https://github.com/comunica/sparql-benchmark-runner.js/commit/43b25f9dfe349b2dcb2e11865acb9b027c12d3d1)

<a name="v4.0.0"></a>
## [v4.0.0](https://github.com/comunica/sparql-benchmark-runner.js/compare/v3.0.0...v4.0.0) - 2024-05-08

### BREAKING CHANGES
* [Revert result entry names to v2 for tooling compatibility](https://github.com/comunica/sparql-benchmark-runner.js/commit/76d4ea42d16a8af75be3e5d28e1b4fc1086e431a)
    * This means that breaking changes to output CSV files introduced in the previous release have been reverted, so things remain compatible with v2.

<a name="v3.0.0"></a>
## [v3.0.0](https://github.com/comunica/sparql-benchmark-runner.js/compare/v2.9.4...v3.0.0) - 2024-04-30

### BREAKING CHANGES
* [Rewrite into more modular components with additional metrics (#7)](https://github.com/comunica/sparql-benchmark-runner.js/commit/8fd9b182b57a9d3a042d5bb57fccf5943ae4b4de)

### Changed
* [Remove redundant index.ts copy step from Dockerfile](https://github.com/comunica/sparql-benchmark-runner.js/commit/a62d388d7fb7aab1d88cc2b73961d44e03d04bde)
* [Relocate index.ts to lib](https://github.com/comunica/sparql-benchmark-runner.js/commit/ba88f8a06567a437f0bbb2fcf205f0057ae1c1d3)

<a name="v2.9.4"></a>
## [v2.9.4](https://github.com/comunica/sparql-benchmark-runner.js/compare/v2.9.3...v2.9.4) - 2023-02-11

### Fixed
* [Fix isUp timeout not being applied](https://github.com/comunica/sparql-benchmark-runner.js/commit/f927bfecc5f6f74fcfb4086dde3067e47241d4d0)

<a name="v2.9.3"></a>
## [v2.9.3](https://github.com/comunica/sparql-benchmark-runner.js/compare/v2.9.2...v2.9.3) - 2023-02-09

### Fixed
* [Update fetch-sparql-endpoint to 3.2.1 with timeout fix](https://github.com/comunica/sparql-benchmark-runner.js/commit/943a47d4d31bc9b146b4c538cf5f6e8cff034e72)

<a name="v2.9.2"></a>
## [v2.9.2](https://github.com/comunica/sparql-benchmark-runner.js/compare/v2.9.1...v2.9.2) - 2023-02-06

### Fixed
* [Apply a default timeout on isUp check for slow fetchBindings](https://github.com/comunica/sparql-benchmark-runner.js/commit/6139b8396cddae05a4a9c90b31330b6d6de60f98)

<a name="v2.9.1"></a>
## [v2.9.1](https://github.com/comunica/sparql-benchmark-runner.js/compare/v2.9.0...v2.9.1) - 2023-02-06

### Fixed
* [Fix timeout being uncaught if fetchBindings is slow](https://github.com/comunica/sparql-benchmark-runner.js/commit/10b3427148fc7113955ed7a806bddffdf8375202)

<a name="v2.9.0"></a>
## [v2.9.0](https://github.com/comunica/sparql-benchmark-runner.js/compare/v2.8.2...v2.9.0) - 2023-02-06

### Added
* [Allow fallback timeout to be configured](https://github.com/comunica/sparql-benchmark-runner.js/commit/3e8caea5277193df714df2ca6dc70bcf37f09eac)

<a name="v2.8.2"></a>
## [v2.8.2](https://github.com/comunica/sparql-benchmark-runner.js/compare/v2.8.1...v2.8.2) - 2022-11-09

### Fixed
* [Include source map files in packed files](https://github.com/comunica/sparql-benchmark-runner.js/commit/14036142200fe7865f33fd2ba9c410b1aeba0022)

<a name="v2.8.1"></a>
## [v2.8.1](https://github.com/comunica/sparql-benchmark-runner.js/compare/v2.8.0...v2.8.1) - 2022-08-04

### Fixed
* [Fix metadata not being accumulated](https://github.com/comunica/sparql-benchmark-runner.js/commit/3ed192dfb5e640fe12814d5beaf0ab151594cfde)

<a name="v2.8.0"></a>
## [v2.8.0](https://github.com/comunica/sparql-benchmark-runner.js/compare/v2.7.0...v2.8.0) - 2022-08-04

### Added
* [Handle and serialize metadata from query executions](https://github.com/comunica/sparql-benchmark-runner.js/commit/370f3ed611b2389cc4869d733c1daeb91f84a805)

<a name="v2.7.0"></a>
## [v2.7.0](https://github.com/comunica/sparql-benchmark-runner.js/compare/v2.6.0...v2.7.0) - 2022-07-19

### Changed
* [Allow partial results to be stored after query error](https://github.com/comunica/sparql-benchmark-runner.js/commit/0c7197f44cc96b7c016b14ec4349bc54c967cc3a)

<a name="v2.6.0"></a>
## [v2.6.0](https://github.com/comunica/sparql-benchmark-runner.js/compare/v2.5.0...v2.6.0) - 2022-07-14

### Added
* [Allow additional URL parameters to be passed to endpoints](https://github.com/comunica/sparql-benchmark-runner.js/commit/77a578990eaa6a4e7b0c6bd8714b9a55bde4a439)

<a name="v2.5.0"></a>
## [v2.5.0](https://github.com/comunica/sparql-benchmark-runner.js/compare/v2.4.0...v2.5.0) - 2022-07-13

### Changed
* [Only print a single line when waiting for endpoint to be up](https://github.com/comunica/sparql-benchmark-runner.js/commit/25406e2689712f8a501ec4ee353e0f18728093d4)

<a name="v2.4.0"></a>
## [v2.4.0](https://github.com/comunica/sparql-benchmark-runner.js/compare/v2.3.0...v2.4.0) - 2022-06-29

### Added
* [Mark errored results in output](https://github.com/comunica/sparql-benchmark-runner.js/commit/f5f72e543060fa0610fb8fc8304e0e50d9a8f351)

<a name="v2.3.0"></a>
## [v2.3.0](https://github.com/comunica/sparql-benchmark-runner.js/compare/v2.2.1...v2.3.0) - 2022-06-22

### Added
* [Allow overriding query to check if endpoint is up](https://github.com/comunica/sparql-benchmark-runner.js/commit/29a84d9adf7c639a21d8eeedba1988e0fdb889f3)

<a name="v2.2.1"></a>
## [v2.2.1](https://github.com/comunica/sparql-benchmark-runner.js/compare/v2.2.0...v2.2.1) - 2021-08-10

### Fixed
* [Delay next query exec after error](https://github.com/comunica/sparql-benchmark-runner.js/commit/516af7c3d7c7636e3c7bdac7f7d8816ac59b452c)

<a name="v2.2.0"></a>
## [v2.2.0](https://github.com/comunica/sparql-benchmark-runner.js/compare/v2.1.0...v2.2.0) - 2021-08-02

### Added
* [Log query exec errors](https://github.com/comunica/sparql-benchmark-runner.js/commit/9d619f6a88773cac13354aed0865739f15362a21)

<a name="v2.1.0"></a>
## [v2.1.0](https://github.com/comunica/sparql-benchmark-runner.js/compare/v2.0.0...v2.1.0) - 2021-06-03

### Added
* [Add listeners for when query exec starts and stops](https://github.com/comunica/sparql-benchmark-runner.js/commit/1ccfc94cb879254a26dc73360ef0d6da739475c4)

<a name="v2.0.0"></a>
## [v2.0.0](https://github.com/comunica/sparql-benchmark-runner.js/compare/v1.0.1...v2.0.0) - 2021-05-05

### Changed
* [Rewrite in TypeScript](https://github.com/comunica/sparql-benchmark-runner.js/commit/f006723c7c915272347813e2bce7f0e637a9209a)

<a name="v1.0.0"></a>
## [v1.0.0] - 2021-04-29

Initial release
