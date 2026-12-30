# Working on PulseBench

English and Chinese reports are welcome. Please omit private project files, serial numbers and contact information from traces.

## Triage

1. Reproduce with the same release, component units, tolerances, scan interval, phase and initial input. Record the first divergent row. If data is missing, ask for the smallest example that exposes it.
2. Use `bug` for a reproducible mismatch with the defined model, `documentation` for ambiguous wording or evidence, `enhancement` for a new model and `question` for usage. Apply `help wanted` when a specific independent test is needed.
3. Link duplicates to the original report. Separate trace provenance from interpretation. Record whether the source is a software model, PLC runtime or bench measurement.
4. Close a bug when a fix and regression case are linked. Keep unverified work open. A simulator result alone cannot establish a hardware result.

## Verify a change

From the repository root, use Node.js 22 or newer.

```sh
node pulsebench/scripts/build.mjs
node pulsebench/scripts/figure.mjs
node pulsebench/scripts/check.mjs
```

The first two commands regenerate the offline file and diagram. Commit the generated files with their sources. The check compares both against source, runs the reference examples, cross-checks 600 deterministic cases with a separate scan loop and tests CLI errors.

With Chrome installed, run `node pulsebench/scripts/check.mjs --browser`. Override `CHROME_BIN` with your browser executable if necessary. Inspect both languages, a narrow screen and CSV export. Changes to `src/timing.js` should include a failing case that passes after the fix.

## Review a pull request

- Reproduce the author's example from the diff. Check zero, the falling boundary, the last sample and the first point outside the window.
- For a calculation change, verify units, phase convention, tolerance behavior and CSV compatibility. For a UI change, compare both languages and input validation.
- Report any blocking finding with a concrete input and expected result. Recheck it after the author updates the patch. Keep independent approval separate from automated checks and author testing.

## Prepare a version

1. Set the semantic version in `src/timing.js`. Use a patch for a compatible fix, a minor version for a new feature and document any breaking change.
2. Add `pulsebench/releases/<version>.md` with reproducible examples and known limits. Update the guide links and rebuild. Review the release files in the pull request.
3. Run the checks above before merging. Confirm that the HTML embeds the correct MIT notice and version.
4. On main, the [workflow](../.github/workflows/pulsebench.yml) publishes only after the checks pass and the matching release note is newly added. A manual workflow run tests only. Existing tags are never replaced.
5. Verify the `pulsebench-v<version>` tag points to the tested commit. Compare the downloaded `pulsebench.html` with the tagged file. For a correction, document the problem and cut a new version.
