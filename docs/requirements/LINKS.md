# Links between requirements

Version 1.0 (draft for review), Vikunja v2.8.0. This document records how the requirements of the BRD and the SRS relate to each other, so that the same links can be created in SquashTM and used for impact analysis (a change to one requirement shows which others must be reviewed).

## 1. Link vocabulary
| Relation | Meaning | Direction |
|---|---|---|
| refines | The requirement(s) on the right make the business rule on the left verifiable. | BR to SRS |
| constrains | A non-functional requirement that sets a quality the functional clause on the right must satisfy. | SRS-NF to SRS-F |
| depends on | The left requirement cannot be checked or cannot work without the right one (a prerequisite or a step that comes first). | any |
| related | The two requirements govern the same behaviour, the same error code or the same data, so a change to one calls for reviewing the other. | any (read both ways) |

**Basis of a link.** *Explicit*: written in the documents (SRS section 6, the group headers, the text of a requirement); verified mechanically by `tools/squash/build_links.py`. *Inferred*: not written anywhere, deduced from the content, with the reason given; to be reviewed.

## 2. Business rules to requirements (explicit, refines)
Source: SRS section 6, confirmed by the group headers of SRS section 3 (they agree for all 21 rules). A link at group level applies to **every clause of the group**; the loader expands it (a group of 10 clauses gives 10 links).

| Business rule | Relation | Requirements | Basis |
|---|---|---|---|
| BR-01 | refines | SRS-F-001, SRS-NF-001, SRS-NF-005 | Explicit |
| BR-02 | refines | SRS-F-002 | Explicit |
| BR-03 | refines | SRS-F-002 | Explicit |
| BR-04 | refines | SRS-F-003 | Explicit |
| BR-05 | refines | SRS-F-003.6 | Explicit |
| BR-06 | refines | SRS-F-004 | Explicit |
| BR-07 | refines | SRS-F-005 | Explicit |
| BR-08 | refines | SRS-F-006 | Explicit |
| BR-09 | refines | SRS-F-007 | Explicit |
| BR-10 | refines | SRS-F-008 | Explicit |
| BR-11 | refines | SRS-F-009 | Explicit |
| BR-12 | refines | SRS-F-010 | Explicit |
| BR-13 | refines | SRS-F-011 | Explicit |
| BR-14 | refines | SRS-F-012 | Explicit |
| BR-15 | refines | SRS-F-013 | Explicit |
| BR-16 | refines | SRS-F-014, SRS-NF-006 | Explicit |
| BR-17 | refines | SRS-F-015 | Explicit |
| BR-18 | refines | SRS-F-016 | Explicit |
| BR-19 | refines | SRS-F-017, SRS-NF-004 | Explicit |
| BR-20 | refines | SRS-F-018, SRS-NF-003 | Explicit |
| BR-21 | refines | SRS-F-019, SRS-NF-002 | Explicit |

The client-contract group (SRS-F-020, SRS-NF-007, SRS-NF-009) belongs to no business rule (SRS section 6); it has no link in this table on purpose.

## 3. Non-functional requirements to clauses (explicit, constrains)
Source: the text of each non-functional requirement names the clause.

| From | Relation | To | Basis | Rationale |
|---|---|---|---|---|
| SRS-NF-002 | constrains | SRS-F-019 | Explicit | "Credential guessing shall be limited by the per-IP limit and the account lock (SRS-F-019)" |
| SRS-NF-003 | constrains | SRS-F-018.1 | Explicit | Same answer for wrong password and unknown user |
| SRS-NF-004 | constrains | SRS-F-017.3 | Explicit | The export archive contains no credentials |
| SRS-NF-005 | constrains | SRS-F-001.4 | Explicit | A refused update leaves the data unchanged |
| SRS-NF-007 | constrains | SRS-F-020 | Explicit | Both API versions stay available, with the documented differences |

## 4. Further links between clauses and non-functional requirements (inferred)
| From | Relation | To | Basis | Rationale |
|---|---|---|---|---|
| SRS-NF-001 | constrains | SRS-F-001.1 | Inferred | A refusal must carry no data: the clause defines the refusal, the requirement its content |
| SRS-NF-001 | constrains | SRS-F-001.2 | Inferred | Lists must not disclose other users' projects |
| SRS-NF-001 | constrains | SRS-F-001.3 | Inferred | Search must not disclose other users' tasks |
| SRS-NF-006 | constrains | SRS-F-014.6 | Inferred | Its text fixes the 30-day trash retention |
| SRS-NF-006 | constrains | SRS-F-017.2 | Inferred | Its text fixes the 7-day export expiry |
| SRS-F-001.1 | related | SRS-F-002.5 | Inferred | Instance administrators are the exception to the isolation rule |
| SRS-F-001.4 | related | SRS-F-002.2 | Inferred | Same 403 refusal for a reader who tries to change a task |
| SRS-F-001.4 | related | SRS-F-002.3 | Inferred | Same 403 refusal for project deletion at level 1 |
| SRS-F-001.5 | related | SRS-F-018.4 | Inferred | Same answer (401, code 11) for a token used outside its granted routes |
| SRS-F-001.5 | related | SRS-F-018.5 | Inferred | Same answer (401) for a revoked or expired token |
| SRS-F-001.6 | related | SRS-F-007.5 | Inferred | A relation across projects needs access to both tasks |
| SRS-F-001.6 | related | SRS-F-008.4 | Inferred | A project cannot be placed under a parent the person cannot access or write to |
| SRS-F-004.1 | depends on | SRS-F-002.1 | Inferred | Inheritance passes on the level of a share, so the share levels must exist first |
| SRS-F-003.6 | related | SRS-F-002.2 | Inferred | A team administrator at level 0 is still refused like any reader |
| SRS-F-003.2 | related | SRS-F-003.5 | Inferred | A link share is never edited: it is deleted and recreated, and deleting it kills the link |
| SRS-F-005.1 | depends on | SRS-F-003.4 | Inferred | Removing a share is what makes a person lose access and triggers the cleanup |
| SRS-F-006.1 | related | SRS-F-005.1 | Inferred | Assignment needs access, and losing access removes the assignment |
| SRS-F-008.3 | related | SRS-F-020.5 | Inferred | Both use code 3001 for a project that does not exist |
| SRS-F-010.1 | depends on | SRS-F-009.1 | Inferred | The done bucket is defined with the default buckets |
| SRS-F-010.3 | depends on | SRS-F-009.1 | Inferred | Reopening returns the task to the default bucket defined there |
| SRS-F-011.2 | related | SRS-F-009.2 | Inferred | Both govern where a newly created task is placed |
| SRS-F-012.1 | related | SRS-F-010.2 | Inferred | A repeating task is reopened on completion while a done task goes to the done bucket; the combined behaviour is not specified (candidate gap) |
| SRS-F-013.2 | related | SRS-F-007.1 | Inferred | The "copied from" relation of a duplicate is one of the eleven relation kinds |
| SRS-F-013.4 | related | SRS-F-002.1 | Inferred | Copying shares on request concerns the three kinds of share |
| SRS-F-014.1 | related | SRS-F-020.4 | Inferred | Both state the delete answer (200 with a message on v1, 204 on v2) |
| SRS-F-014.2 | related | SRS-F-020.5 | Inferred | Not-found answers of trashed (4040) and missing (4002, 3001) items |
| SRS-F-014.5 | related | SRS-F-020.5 | Inferred | A permanent delete answers not found with code 4002 |
| SRS-F-014.4 | related | SRS-F-002.4 | Inferred | Restoring needs administrator rights on the project (BR-03, BR-16) |
| SRS-F-014.7 | related | SRS-F-015.5 | Inferred | The default Inbox project has special rules for deletion and archiving |
| SRS-F-016.2 | depends on | SRS-F-016.1 | Inferred | The preview uses the layout detected in the first step |
| SRS-F-016.3 | depends on | SRS-F-016.2 | Inferred | The import follows the previewed configuration |
| SRS-F-016.4 | related | SRS-F-016.3 | Inferred | The one-run-at-a-time rule concerns the asynchronous import |
| SRS-F-016.5 | related | SRS-F-016.3 | Inferred | The new "Imported from CSV" project is a result of the import run |
| SRS-F-017.1 | related | SRS-F-018.1 | Inferred | Same error (403, code 1011) for a wrong password |
| SRS-F-017.2 | related | SRS-F-017.1 | Inferred | Download asks for the password again, like the request |
| SRS-F-017.4 | depends on | SRS-F-017.3 | Inferred | Re-import reads the archive whose content is defined there |
| SRS-F-017.5 | related | SRS-F-017.4 | Inferred | Duplicates are a consequence of the re-import |
| SRS-F-017.5 | related | SRS-F-014.7 | Inferred | Both concern the user's default Inbox project |
| SRS-F-018.1 | related | SRS-F-019.2 | Inferred | The failed sign-ins that cause the lock are wrong-credential answers |
| SRS-F-019.2 | depends on | SRS-F-018.1 | Inferred | The lock counts consecutive failed sign-ins |
| SRS-F-019.3 | related | SRS-F-018.2 | Inferred | A lock revokes the sessions whose lifetime is defined there |
| SRS-F-019.4 | related | SRS-F-019.2 | Inferred | The lock of one account must not affect others |
| SRS-F-018.7 | related | SRS-F-018.5 | Inferred | Both concern the expiry date of an API token |
| SRS-F-018.7 | related | SRS-F-018.6 | Inferred | Both concern the validation of a token at creation |
| SRS-F-020.1 | related | SRS-F-020.2 | Inferred | The replace rule of v1 and the partial update of v2 are two sides of one contract |
| SRS-F-020.1 | related | SRS-F-010.2 | Inferred | Marking a task done through v1 needs a complete body (used by the smoke test TC-SMK-03) |

## 5. Business rules to business rules (inferred, related)
| From | Relation | To | Basis | Rationale |
|---|---|---|---|---|
| BR-02 | related | BR-03 | Inferred | Levels (BR-02) and what each level allows (BR-03) |
| BR-03 | related | BR-04 | Inferred | Administrators manage sharing |
| BR-05 | related | BR-02 | Inferred | The team administrator flag concerns the team kind of share |
| BR-06 | related | BR-03 | Inferred | Inheritance passes on the permission levels |
| BR-06 | related | BR-10 | Inferred | Inheritance follows the project hierarchy |
| BR-07 | related | BR-04 | Inferred | Removing a share triggers the cleanup |
| BR-07 | related | BR-08 | Inferred | The cleanup removes assignments |
| BR-08 | related | BR-01 | Inferred | Assignment depends on access to the project |
| BR-09 | related | BR-15 | Inferred | A task duplicate adds a "copied from" relation |
| BR-10 | related | BR-17 | Inferred | Archiving covers all descendants in the hierarchy |
| BR-10 | related | BR-16 | Inferred | Trashing a project hides its descendants |
| BR-11 | related | BR-12 | Inferred | The done bucket and the done state |
| BR-11 | related | BR-13 | Inferred | Limits apply to buckets |
| BR-12 | related | BR-14 | Inferred | Completing a repeating task reopens it |
| BR-16 | related | BR-17 | Inferred | The default Inbox project is treated specially by both |
| BR-15 | related | BR-04 | Inferred | Shares are copied only on request |
| BR-18 | related | BR-19 | Inferred | Both belong to the process "Move data in and out" (BP-06) |
| BR-19 | related | BR-20 | Inferred | The export asks for the account password |
| BR-20 | related | BR-21 | Inferred | Both belong to the process "Access the system securely" (BP-07) |
| BR-01 | related | BR-20 | Inferred | A request without a valid token is refused (401) |

## 6. Requirements and recorded discrepancies (explicit, informational)
Source: the text of the clause cites an entry of the defect register (`docs/defects/DEFECT-REGISTER.md`). SquashTM links defects to requirements through the bug tracker (MantisBT), not through requirement links, so these are kept for the later defect integration.

| Clause | Discrepancy | Summary |
|---|---|---|
| SRS-F-012.5 | D-08 | A repeat mode outside 0 to 2 is accepted |
| SRS-F-013.4 | D-01 | Help page says a project duplicate includes sub-projects |
| SRS-F-016.10 | D-03 | Help page says the title mapping is required |
| SRS-F-017.2 | D-09 | Export message promises an e-mail |
| SRS-F-017.4 | D-04 | Documented POST for re-import answers 405, PUT works |
| SRS-F-017.5 | D-05 | Re-import duplicates the Inbox and "My Open Tasks" |
| SRS-F-018.7 | D-06 | A token can be created with an expiry date in the past |
