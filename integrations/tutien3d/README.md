# Tu Tiên

This is a trial integration contract. Following the [Studio Demo boundaries](../../docs/planning/studio-demo.md), the contract lives under integrations and does not create a Tu Tiên project of its own in a new store. The trial commands use a separate store.

[motion.json](motion.json) is the motion contract that the game exports from tt-motion/1. The API reads both roles. The trial integration package uses the opponent's six clips and the guardian.sweep.v1 effect. Match rules, the renderer implementation and the game's lock belong to the tutien3d repo.

Run `npm.cmd run studio:check` in the game repo before updating the contract. Compare the JSON, run the API tests and verify package delivery from the recovery store, following the [guide](../../docs/operations/local.md). Do not copy game source, private files or tokens here.
