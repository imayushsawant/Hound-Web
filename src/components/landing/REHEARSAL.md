# Hound Stageshow rehearsal

Reference: Stageshow dark-hero, copied into reference/ before adaptation. Kept the stable window, a row that opens space for its neighbors, restrained status color, and a result held on screen. Replaced deployments with job applications and added the kit's cursor, fields, popover, button, badges, rows, and rolling count. Kit and artwork licenses are retained in src/components/kit.

Story: Add application → company → role → save → new row and updated count. Playback runs once and holds the result. Replay explicitly restarts it. Reduced motion shows the complete added-application poster.

Composition: 660 × 512 desktop, 358 × 346 compact. The full rounded frame sits inside the stage at both sizes. The compact scene uses its own app header, row count, and form position. The light preparation document remains distinct from the darker product.

The lower dashboard and Applications still use real Workspace components with shared in-memory state. The illustration has its own scene state; no account records, files, Neon, or R2 are read or written. Preparation notes in the landing section now edit the same interview round shown in the workspace.

Rehearsal results:

- Rounded windows: the desktop and compact framing gates passed at 1125 px and 390 px. Sampling gaps still prevented a complete motion verdict.
- Desktop motion gate: rehearsal passed; motion coverage inconclusive due to recorder sampling gaps.
- Phone motion gate after crop fixes: rehearsal passed; motion coverage inconclusive due to sampling gaps.
- Marked-state capture: rehearsal passed; motion coverage inconclusive due to sampling gaps.
- Reduced-motion phone poster: rehearsal passed; no issues detected, complete still capture.
- Reduced-motion desktop poster: rehearsal passed; rolling-count internals produced a spacing candidate, corrected by separating the number and its label.

Frames are in ignored .cache/stageshow/. Reviewed desktop contact sheet, compact popup in the live browser, and final compact poster. Fixed the right-edge sliver, unequal gutter, compact window shape, form crop, and odd-sized button icon. Remaining non-gate candidates describe typed field text changing width and the stock kit button's asymmetric icon inset. The typed labels stayed correctly inside the field in reviewed frames.

The toolkit's CSS detector now recognizes its official stageshow cascade layer because Next bundles vendor and authored CSS into one sheet. Authored unlayered geometry overrides remain checked.

Validation: TypeScript, 13 unit tests and production build. Not verified: a gap-free full animation trace, offscreen interruption behavior on physical mobile hardware, or live Clerk/Neon/R2.
