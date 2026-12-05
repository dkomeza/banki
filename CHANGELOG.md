# Changelog

## [0.4.0](https://github.com/dkomeza/banki/compare/v0.3.0...v0.4.0) (2026-12-05)


### Features

* banki deploys with lifecycle phases, and banki migrate (BAN-123) ([#125](https://github.com/dkomeza/banki/issues/125)) ([8cbcf9d](https://github.com/dkomeza/banki/commit/8cbcf9df0834fd9d223bc746ba5611b572ea6afa))

## [0.3.0](https://github.com/dkomeza/banki/compare/v0.2.0...v0.3.0) (2026-11-29)


### Features

* every reference stays within its User's records (BAN-117) ([#119](https://github.com/dkomeza/banki/issues/119)) ([6a60d4b](https://github.com/dkomeza/banki/commit/6a60d4b50849841c5aefe540940e03f70698710d))
* invite Users from an Admin screen (BAN-118) ([#121](https://github.com/dkomeza/banki/issues/121)) ([bd68734](https://github.com/dkomeza/banki/commit/bd68734c0b48d9fd2218a35b58eab4ac824ec408))


### Fixes

* seeded Reviews keep the Write order; tests run in parallel ([#123](https://github.com/dkomeza/banki/issues/123)) ([068aa68](https://github.com/dkomeza/banki/commit/068aa681b0a5c43f1907f70a4f82cd51fa52d84e))
* the Grader requires what the Front asks, not the whole Back ([#122](https://github.com/dkomeza/banki/issues/122)) ([97db83c](https://github.com/dkomeza/banki/commit/97db83c0368aaf867045cdf7da71c03e267e69e7))

## [0.2.0](https://github.com/dkomeza/banki/compare/v0.1.0...v0.2.0) (2026-11-20)


### Features

* answer modes, typed answers and I don't know (BAN-38) ([#89](https://github.com/dkomeza/banki/issues/89)) ([041bc2e](https://github.com/dkomeza/banki/commit/041bc2e0b113b350e778181069f8720d0d6dd04d))
* automatic FSRS parameter tuning (BAN-54) ([#101](https://github.com/dkomeza/banki/issues/101)) ([604c6a8](https://github.com/dkomeza/banki/commit/604c6a8b37f83b39540747ef28ff1505947b6ff5))
* before- and after-session screens (BAN-28) ([#83](https://github.com/dkomeza/banki/issues/83)) ([49fae2f](https://github.com/dkomeza/banki/commit/49fae2f6377563004be08365d000236cc992316f))
* Card file v1 and its public JSON Schema (BAN-30) ([#72](https://github.com/dkomeza/banki/issues/72)) ([261e826](https://github.com/dkomeza/banki/commit/261e8268698cbe3b6a8648c1818b66df6100a109))
* copyable LLM prompt for card generation (BAN-35) ([#108](https://github.com/dkomeza/banki/issues/108)) ([784946a](https://github.com/dkomeza/banki/commit/784946a5922f52d84bad52114b90fdb7ab1db318))
* deadline Plans with a feasibility check (BAN-57) ([#104](https://github.com/dkomeza/banki/issues/104)) ([705854a](https://github.com/dkomeza/banki/commit/705854a09a624bf3df43cc24fa875a5b9081e3e2))
* edit cards during study, with an optional progress reset (BAN-27) ([#85](https://github.com/dkomeza/banki/issues/85)) ([b62ead2](https://github.com/dkomeza/banki/commit/b62ead22234f66317d6c4371d43b7eb963d2b375))
* export a deck as a zip (BAN-34) ([#102](https://github.com/dkomeza/banki/issues/102)) ([bd7349e](https://github.com/dkomeza/banki/commit/bd7349edb478802c1b36c2810b5fcf3df288a23a))
* follow-up chat after grading (BAN-42) ([#98](https://github.com/dkomeza/banki/issues/98)) ([84682d9](https://github.com/dkomeza/banki/commit/84682d9920a891ee15afb7e4e9b2056e41b6672e))
* FSRS scheduling core and desired retention (BAN-23) ([#73](https://github.com/dkomeza/banki/issues/73)) ([ce48d61](https://github.com/dkomeza/banki/commit/ce48d6109015dfbbf65c91e24de398c2890e3ec5))
* grading notes field on cards (BAN-37) ([#79](https://github.com/dkomeza/banki/issues/79)) ([0a719b9](https://github.com/dkomeza/banki/commit/0a719b9e45d6f30cd840c220b7713202db347027))
* grading result view and rating confirmation (BAN-40) ([#94](https://github.com/dkomeza/banki/issues/94)) ([44e30bf](https://github.com/dkomeza/banki/commit/44e30bfe27dc6bed7d7f5ad25619e895d3b285e5))
* grading retries and fallback to self-rating (BAN-41) ([#96](https://github.com/dkomeza/banki/issues/96)) ([825a753](https://github.com/dkomeza/banki/commit/825a753a9f2b9fe1e1cbe4746366fb877c9050a1))
* images in the editor: paste, drop and an Image button (BAN-20) ([#74](https://github.com/dkomeza/banki/issues/74)) ([ddbb1a3](https://github.com/dkomeza/banki/commit/ddbb1a3cc1cfc380ced02f1487cbb7f87cc87000))
* import flow with preview and report (BAN-32) ([#95](https://github.com/dkomeza/banki/issues/95)) ([a73e50b](https://github.com/dkomeza/banki/commit/a73e50b5a58b6a08c18d75cffe17bf58084dd14e))
* import history and undo (BAN-33) ([#103](https://github.com/dkomeza/banki/issues/103)) ([51e4e65](https://github.com/dkomeza/banki/commit/51e4e6514c0caac183ad890dde89001d71fb59ab))
* LaTeX autocomplete and cheatsheet (BAN-21) ([#77](https://github.com/dkomeza/banki/issues/77)) ([cb185e1](https://github.com/dkomeza/banki/commit/cb185e17071afd6af172e0641cddf1ce4d6a11f8))
* limit a Deck to 1,000 Cards (BAN-105) ([#106](https://github.com/dkomeza/banki/issues/106)) ([41287c2](https://github.com/dkomeza/banki/commit/41287c2256af58008faca13e805507f2ed228b1e))
* live-preview card editor (BAN-19) ([#71](https://github.com/dkomeza/banki/issues/71)) ([749cc44](https://github.com/dkomeza/banki/commit/749cc44b3c989c6112fd411b8aabf6129cb39241))
* LLM grader request and response (BAN-39) ([#90](https://github.com/dkomeza/banki/issues/90)) ([c5b25df](https://github.com/dkomeza/banki/commit/c5b25dfd7ad8f0f57ddadc6f819405dcb6c46bfe))
* math macros, global and per deck (BAN-22) ([#82](https://github.com/dkomeza/banki/issues/82)) ([5e0aa94](https://github.com/dkomeza/banki/commit/5e0aa94bc5077ad0840efdf01c8992000e7d8702))
* move cards between decks (BAN-15) ([#69](https://github.com/dkomeza/banki/issues/69)) ([7016a8e](https://github.com/dkomeza/banki/commit/7016a8ec76fdf09fac71ed276bf1138098821354))
* per-card review history (BAN-52) ([#112](https://github.com/dkomeza/banki/issues/112)) ([c2e9dad](https://github.com/dkomeza/banki/commit/c2e9dad6b966e2b8e20ec087c7d3ff24041f71eb))
* per-Deck FSRS parameters (BAN-55) ([#107](https://github.com/dkomeza/banki/issues/107)) ([a229673](https://github.com/dkomeza/banki/commit/a22967396f139d96007d7ace3569767ead3f520f))
* Recommended retention (BAN-56) ([#105](https://github.com/dkomeza/banki/issues/105)) ([174b295](https://github.com/dkomeza/banki/commit/174b295edd6f0508624c21603ea59a7e4be4f992))
* record grader agreement on reviews (BAN-43) ([#99](https://github.com/dkomeza/banki/issues/99)) ([49ecda3](https://github.com/dkomeza/banki/commit/49ecda3f53897d603a5a553bd90ae1357e1ca35d))
* reset Edge to Seed data from a workflow (BAN-102) ([#68](https://github.com/dkomeza/banki/issues/68)) ([bbb8b46](https://github.com/dkomeza/banki/commit/bbb8b4607a34ada55c9fe104d210e85b05f9a5a2))
* session resume, inactivity timeout and time cap (BAN-29) ([#87](https://github.com/dkomeza/banki/issues/87)) ([b3e5898](https://github.com/dkomeza/banki/commit/b3e5898084323c82ba45f07c864c0b217717dc41))
* Settings shows the version Banki is running (BAN-103) ([#67](https://github.com/dkomeza/banki/issues/67)) ([c68d736](https://github.com/dkomeza/banki/commit/c68d736e5c71fc1abab20e37b69822cf2b34e3fb))
* Settings' Answer mode every Deck follows (BAN-44) ([#100](https://github.com/dkomeza/banki/issues/100)) ([0154e22](https://github.com/dkomeza/banki/commit/0154e2220703276f50def2006ed1f92b5a1d7343))
* soft cap on new cards per session (BAN-25) ([#80](https://github.com/dkomeza/banki/issues/80)) ([45ffa99](https://github.com/dkomeza/banki/commit/45ffa99b6df0d86e6f10325516e06ea881479c1f))
* Statistics pages, global and per Deck (BAN-53) ([#115](https://github.com/dkomeza/banki/issues/115)) ([3cb67dd](https://github.com/dkomeza/banki/commit/3cb67dd383af0586940c97dbc8896887b1ced0a6))
* strict import parser with precise errors (BAN-31) ([#75](https://github.com/dkomeza/banki/issues/75)) ([c590e9c](https://github.com/dkomeza/banki/commit/c590e9cb95a3216d94d1f6a8c5643fb452c1cf00))
* study queue order and the next-card endpoint (BAN-24) ([#76](https://github.com/dkomeza/banki/issues/76)) ([2b3658b](https://github.com/dkomeza/banki/commit/2b3658b0aa7ec1f6e47a9cfadb9f70dc52c645e6))
* study screen: reveal, rate, undo (BAN-26) ([#78](https://github.com/dkomeza/banki/issues/78)) ([58b5cdc](https://github.com/dkomeza/banki/commit/58b5cdcfb8371dc083f3cdd1044767da638547a5))
* the handwriting layout's shell behind ?handwriting=1 (BAN-45) ([#110](https://github.com/dkomeza/banki/issues/110)) ([b352eea](https://github.com/dkomeza/banki/commit/b352eea9cf1ade5c6d045f47ce00ae0bbcd21b3c))
* the Runner rebases a pull request that conflicts with main ([#111](https://github.com/dkomeza/banki/issues/111)) ([eeb91ed](https://github.com/dkomeza/banki/commit/eeb91ed43f68c537c59040c7eb7e9d6903c60b65))
* **web:** a state pill for stepping through a Variant's states ([#93](https://github.com/dkomeza/banki/issues/93)) ([3f885d8](https://github.com/dkomeza/banki/commit/3f885d8262e83b75dda79fcdee32072dae77812c))


### Fixes

* Edge moves to edge.banki.dkomeza.com ([#92](https://github.com/dkomeza/banki/issues/92)) ([f49eb00](https://github.com/dkomeza/banki/commit/f49eb00e73e33bc8d894041db66060086643601e))
* grader 404s on Haiku 5.5 and GPT-6 Luna; cost in the eval ([#91](https://github.com/dkomeza/banki/issues/91)) ([39e2d2b](https://github.com/dkomeza/banki/commit/39e2d2b6705db2c52381ba2ee25493ff2797cf82))
* send temperature only to Models that take it, add cost and a drift check to the grader eval ([39e2d2b](https://github.com/dkomeza/banki/commit/39e2d2b6705db2c52381ba2ee25493ff2797cf82))
* the pull agent's self-update helper builds on the default bridge network ([#65](https://github.com/dkomeza/banki/issues/65)) ([93dfd73](https://github.com/dkomeza/banki/commit/93dfd7368478884ffb1208dcbb358b7bcd785324))
* the Runner recovers from Pangolin drops ([#109](https://github.com/dkomeza/banki/issues/109)) ([ff81414](https://github.com/dkomeza/banki/commit/ff814141e9205ca441465ff821d757b3eb8749c0))

## 0.1.0 (2026-10-28)


### Features

* an urgent issue's Stages start any time, over the Ceiling ([#43](https://github.com/dkomeza/banki/issues/43)) ([f743030](https://github.com/dkomeza/banki/commit/f74303031a1ce3cf2fbb00e7a211b9928e568c68))
* banki setup and banki seed CLI commands (BAN-85) ([#20](https://github.com/dkomeza/banki/issues/20)) ([8923bfa](https://github.com/dkomeza/banki/commit/8923bfa03fcaa18744f2302ccb0d341d8c65e689))
* bootstrap Edge and Production on the home server (BAN-98) ([#52](https://github.com/dkomeza/banki/issues/52)) ([164554a](https://github.com/dkomeza/banki/commit/164554a79e9b57d8cc67d2a8f9a771d13b0696dc))
* card list with search and tags (BAN-14) ([#58](https://github.com/dkomeza/banki/issues/58)) ([a723b30](https://github.com/dkomeza/banki/commit/a723b308c1fc255010e69add9fc8de6eb55652a3))
* create, edit and delete Cards (BAN-12) ([#48](https://github.com/dkomeza/banki/issues/48)) ([3a509d7](https://github.com/dkomeza/banki/commit/3a509d721983ab33d317610b725195cb7c661d69))
* create, edit and delete decks, with Home as the deck list (BAN-11) ([#42](https://github.com/dkomeza/banki/issues/42)) ([f5b054c](https://github.com/dkomeza/banki/commit/f5b054c884b569312d6f36fc5da6b824f3d06506))
* cut Releases with release-please and promote Edge's images to Production (BAN-101) ([#61](https://github.com/dkomeza/banki/issues/61)) ([c76995e](https://github.com/dkomeza/banki/commit/c76995e5c01cbf870f275139c5345bd0007f7ff3))
* Docker deployment behind one origin, with a smoke script (BAN-76) ([#17](https://github.com/dkomeza/banki/issues/17)) ([156f965](https://github.com/dkomeza/banki/commit/156f9651bf6d80ea273b125a8d5d9a02c8cc0895))
* duplicate card warning (BAN-16) ([#50](https://github.com/dkomeza/banki/issues/50)) ([d492ee3](https://github.com/dkomeza/banki/commit/d492ee3e1c5a17d2e50b150a1fde5c32cc899eab))
* email and password sign-in with Setup and a CLI reset (BAN-7) ([#18](https://github.com/dkomeza/banki/issues/18)) ([fb3555c](https://github.com/dkomeza/banki/commit/fb3555c299d6cfeb75ed5f80d3157e258490c48c))
* folders for organizing decks (BAN-10) ([#45](https://github.com/dkomeza/banki/issues/45)) ([ccc86eb](https://github.com/dkomeza/banki/commit/ccc86eb7fa8255a8d694ffbce030d720f391c48f))
* image upload for cards (BAN-17) ([#57](https://github.com/dkomeza/banki/issues/57)) ([a20f1de](https://github.com/dkomeza/banki/commit/a20f1dec88df694c25b7b1292e8e86bf615a5dce))
* installable PWA shell with Paper & ink theme (BAN-8) ([#28](https://github.com/dkomeza/banki/issues/28)) ([5f1c62b](https://github.com/dkomeza/banki/commit/5f1c62becef144168fddaf92e1a4e30c33b56563))
* multi-arch main images and Edge Deployments (BAN-97) ([#54](https://github.com/dkomeza/banki/issues/54)) ([994cf76](https://github.com/dkomeza/banki/commit/994cf76619b25f597668de860664dfb01095ce4e))
* OpenRouter API key and curated Model list in Settings (BAN-36) ([#39](https://github.com/dkomeza/banki/issues/39)) ([37016fd](https://github.com/dkomeza/banki/commit/37016fdcc8f9e55f34f17cc6481f05425a07a75f))
* Preview limits and a pull agent that updates itself (BAN-90) ([#25](https://github.com/dkomeza/banki/issues/25)) ([20e5085](https://github.com/dkomeza/banki/commit/20e508537bfe5be7d878c9e760f122b14a84a734))
* Preview pull agent that deploys and tears down Previews (BAN-89) ([#24](https://github.com/dkomeza/banki/issues/24)) ([dcfd9bc](https://github.com/dkomeza/banki/commit/dcfd9bcb828d36842ef68638946cd4552ed554cf))
* Recently deleted, Restore and Removal by Deletion, and Undo for Deck and Folder deletes (BAN-13) ([#53](https://github.com/dkomeza/banki/issues/53)) ([4c63d27](https://github.com/dkomeza/banki/commit/4c63d2721e54a12b2877cd0b73fe6fa1e8075344))
* render Cards' Markdown and Formulas with KaTeX (BAN-18) ([#60](https://github.com/dkomeza/banki/issues/60)) ([a626537](https://github.com/dkomeza/banki/commit/a62653751e298f1561dbbfa76872453a481441be))
* Settings page with Timezone, Day start and Account (BAN-9) ([#30](https://github.com/dkomeza/banki/issues/30)) ([ed4ade5](https://github.com/dkomeza/banki/commit/ed4ade5e38c26163a27350113594bd3ada206058))
* Slug Previews, a Preview from any branch in a pool of its own (BAN-91) ([#31](https://github.com/dkomeza/banki/issues/31)) ([9eb357d](https://github.com/dkomeza/banki/commit/9eb357d9e9656f53e54ea299cccb5fd739c1ff8c))
* SQLite data directory and migrations on startup (BAN-75) ([#16](https://github.com/dkomeza/banki/issues/16)) ([c4469de](https://github.com/dkomeza/banki/commit/c4469de9e1424a94e4f197b43ee65cf20520cf37))
* the Dashboard, a read-only page of what the Runner is doing (BAN-96) ([#41](https://github.com/dkomeza/banki/issues/41)) ([81061a0](https://github.com/dkomeza/banki/commit/81061a00c8c4a4f12f6cd05a9654219c477cedcc))
* the Dispatcher picks the next Stage, gates it on usage, and waits without tokens (BAN-95) ([#35](https://github.com/dkomeza/banki/issues/35)) ([2850432](https://github.com/dkomeza/banki/commit/2850432eb60d834a0e6805ef103954cfce9efdac))
* the pull agent deploys Edge and Production (BAN-100) ([#59](https://github.com/dkomeza/banki/issues/59)) ([a0457d6](https://github.com/dkomeza/banki/commit/a0457d651f469d894718b90ecd6b897b8b0b09ac))
* the Runner's containers, Broker and credentials (BAN-94) ([#34](https://github.com/dkomeza/banki/issues/34)) ([3cb7f07](https://github.com/dkomeza/banki/commit/3cb7f07be8193b1d5cddfd2b7ea34ae42c318bdc))
* the sign-in cookie uses the __Host- prefix (BAN-99) ([#51](https://github.com/dkomeza/banki/issues/51)) ([f0ccc66](https://github.com/dkomeza/banki/commit/f0ccc6671a2226a748d5b8b037d66c4e3b8f3584))
* the sign-in cookie uses the __Host- prefix on https (BAN-99) ([f0ccc66](https://github.com/dkomeza/banki/commit/f0ccc6671a2226a748d5b8b037d66c4e3b8f3584))
* ui compare with before/after shots in PR bodies (BAN-88) ([#23](https://github.com/dkomeza/banki/issues/23)) ([2c4cc47](https://github.com/dkomeza/banki/commit/2c4cc47cd6ca7dcc69f6ebd9120bffee60f60dae))
* ui script and the ui-reviewer agent (BAN-87) ([#22](https://github.com/dkomeza/banki/issues/22)) ([2ec09b2](https://github.com/dkomeza/banki/commit/2ec09b275579090c3520f934d9abd6b6d203e2b7))
* walking skeleton with a typed health check (BAN-74) ([#15](https://github.com/dkomeza/banki/issues/15)) ([8cf2ace](https://github.com/dkomeza/banki/commit/8cf2ace261b8df6315d175f3d81de7464b0402b0))


### Fixes

* cut the first Release as v0.1.0 ([#62](https://github.com/dkomeza/banki/issues/62)) ([ccb9f55](https://github.com/dkomeza/banki/commit/ccb9f55f8ac4a3a279a31720d444248a4d17e9dc))
* the Dashboard's log page reads only its tail, and a failed stream stops instead of reloading ([#49](https://github.com/dkomeza/banki/issues/49)) ([a052e44](https://github.com/dkomeza/banki/commit/a052e444e9898a5d0f59a29edbf12a662a10b9b6))
* the Dashboard's log page reads only its tail, and a failed stream stops instead of reloading (BAN-96) ([a052e44](https://github.com/dkomeza/banki/commit/a052e444e9898a5d0f59a29edbf12a662a10b9b6))
* the Runner takes an issue's branch under any prefix, whoever started it (BAN-95) ([#36](https://github.com/dkomeza/banki/issues/36)) ([4c468f3](https://github.com/dkomeza/banki/commit/4c468f310ee9a5792087735085924394b0d2b8c9))
* the Runner waits out a fresh Linear token's blindness, and a Stage that never started costs nothing (BAN-95) ([#37](https://github.com/dkomeza/banki/issues/37)) ([990e9a8](https://github.com/dkomeza/banki/commit/990e9a8e3f6efea99ccef3fdc757492099283752))
