# Usability test plan and template QA

## Participants

Recruit at least 3 representative participants: one mobile developer, one product designer and
one non-designer app founder. Remote, moderated sessions of 30 minutes are sufficient.

## Tasks and measurements

1. **Quick start:** create an account, pick a template and open the studio. Target ≤ 5 minutes.
   Record completion time, blockers and whether the participant needed help.
2. **Make a real screenshot:** replace the capture, edit the headline, apply a brand colour and
   export a validated PNG. Record errors and recovery path.
3. **Multilingual set:** add German, translate or edit strings, check RTL/Persian if relevant and
   export the locale bundle.
4. **Release workflow:** duplicate the release, replace one capture and restore an earlier revision.
5. **Privacy:** scan a capture/text for sensitive information, add a redaction, export and verify.
6. **Local-only:** create a local project, export a portable bundle, import it in a fresh profile.

Collect the System Usability Scale (SUS), two or three verbatim quotes, completion time, error
count and any feature the participant expected but could not find. Do not invent metrics; if the
sample is small, report it as directional.

## Template QA checklist

- 4–10 real screens per set, unique copy and palette, no placeholder lorem ipsum.
- Valid schema, unique layer/artboard IDs, capture bindings and render warnings reviewed.
- Licence record states original artwork, built-in provenance and attribution where required.
- Preview generated at review size and checked on light/dark backgrounds.
- Store targets and device families are honest; no fake ratings, awards or user counts.
- Publish only after a named reviewer signs off. Record exceptions in the sprint review.

## v1.0 status

The plan is written and ready to execute. A representative session was **not** completed in
this implementation environment because it requires external participants. Treat the five-minute
quick-start target as unverified until measured; do not publish it as a guarantee.
